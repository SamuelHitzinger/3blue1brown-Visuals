import { detectSceneOverlaps, evaluateScene, validateRenderableScene } from 'animlib/core';
import type { CompiledScene } from 'animlib/core';

/** Reuse the renderer's projected glyph geometry; repairs remain authored source. */
export function validateSceneQuality(compiled: CompiledScene): void {
  validateRenderableScene(compiled);
  if (compiled.options.orbit) throw new Error('Disable whole-scene orbit with orbit:false. Put the visual model in an orbitable s.view with orbitHitTest:"geometry"; text and empty canvas must not be rotation handles.');
  for (const view of compiled.views ?? []) {
    if (view.orbit && view.orbitHitTest !== 'geometry') throw new Error(`Orbitable view ${JSON.stringify(view.id)} must use orbitHitTest:"geometry" so text and empty space cannot rotate the model.`);
  }
  validateTextReplacements(compiled);
  validateHeldAtomOpacity(compiled);
  validateAtomPopulations(compiled);
  // Include short transition interiors as well as a regular grid. Endpoints alone
  // miss labels crossing during camera moves and otherwise clean relocations.
  const times = new Set([0, compiled.duration, ...compiled.lifecycle.map(event => event.time)]);
  for (let t = .5; t < compiled.duration; t += .5) times.add(t);
  for (const track of compiled.tracks) for (const fraction of [0, .25, .5, .75, 1]) {
    times.add(track.start + track.duration * fraction);
  }
  for (const width of [1280, 960]) {
    const samples = detectSceneOverlaps(compiled, { width, height: 720, times: [...times], includeAnimating: true });
    const pairs = new Map<string, string>();
    for (const sample of samples) {
      for (const overlap of sample.overlaps) {
        const key = JSON.stringify(overlap.elements);
        if (pairs.has(key)) continue;
        const { left, top, right, bottom } = overlap.bounds;
        pairs.set(key, `${overlap.elements.map(id => JSON.stringify(id)).join(' and ')} at ${sample.time.toFixed(3)} seconds; intersection pixels [${[left, top, right, bottom].map(n => n.toFixed(1)).join(', ')}]`);
        if (pairs.size === 8) break;
      }
      if (pairs.size === 8) break;
    }
    if (pairs.size) throw new Error(`Text overlap during scene playback (${width}x720):\n${[...pairs.values()].join('\n')}\nSeparate these labels, remove obsolete text, or use a single text/LaTeX element for one expression. Preserve semantic IDs, inherited state, narration and exact duration. Repair the source and call validate_output again. Checks include moving glyphs and transition interiors. Text-shape collisions and unsampled motion still require rendered visual review.`);
  }
}

/** Whole-expression fades paint two glyph layers under one ID, so pairwise
 * overlap detection cannot catch them. Meaningful named-part morphs stay valid. */
function validateTextReplacements(scene: CompiledScene): void {
  for (const track of scene.tracks) {
    if (track.action.type !== 'morph' || track.duration <= 0 || Object.keys(track.action.map ?? {}).length) continue;
    if (!['text', 'latex'].includes(track.action.geometry?.kind ?? '') &&
        !Object.values(track.from).some(element => ['text', 'latex'].includes(element.geometry.kind))) continue;
    for (const fraction of [.1, .25, .5, .75, .9]) {
      const time = track.start + track.duration * fraction, frame = evaluateScene(scene, time);
      const elements = new Map(frame.elements.map(element => [element.id, element]));
      const parents = new Map<string, string>();
      for (const element of frame.elements) for (const child of element.geometry.children ?? []) parents.set(child, element.id);
      for (const id of track.action.ids) {
        const element = elements.get(id);
        if (!element?.morph || !['text', 'latex'].includes(element.morph.from.kind) ||
            !['text', 'latex'].includes(element.morph.to.kind)) continue;
        let opacity = element.opacity, parent = parents.get(id);
        const seen = new Set([id]);
        while (parent && !seen.has(parent)) {
          seen.add(parent); opacity *= elements.get(parent)?.opacity ?? 1; parent = parents.get(parent);
        }
        if (opacity >= .01) throw new Error(`Visible whole-expression replacement on ${JSON.stringify(id)} at ${time.toFixed(3)} seconds. Fade out completely, change content at zero opacity, then reveal within the same narration cue. Use nonempty named-part mapping only for meaningful conserved terms.`);
      }
    }
  }
}

/** Atoms fade by ordered dithering: a held partial opacity shows as a stipple pattern. Fades are fine; holds
 * longer than a second must use `recede` (haze) instead. Inherited group opacity counts. */
function validateHeldAtomOpacity(scene: CompiledScene): void {
  if (![...scene.initial, ...scene.lifecycle.flatMap(event => event.elements ?? [])].some(element => element.geometry.kind === 'atoms')) return;
  // Reactive-owned opacity is frozen in compiled frames (callbacks run in the live program), so it is not judged here.
  const reactive = new Set((scene.reactiveBindings ?? []).filter(b => Object.hasOwn(b.properties, 'opacity')).map(b => b.target));
  const step = .25, runs = new Map<string, { start: number; value: number }>();
  for (let t = 0; t <= scene.duration + 1e-9; t += step) {
    const frame = evaluateScene(scene, Math.min(t, scene.duration));
    const elements = new Map(frame.elements.map(element => [element.id, element])), parents = new Map<string, string>();
    for (const element of frame.elements) for (const child of element.geometry.children ?? []) parents.set(child, element.id);
    const seen = new Set<string>();
    for (const element of frame.elements) {
      if (element.geometry.kind !== 'atoms') continue;
      seen.add(element.id);
      let opacity = element.opacity, parent = parents.get(element.id), dynamic = reactive.has(element.id);
      for (const visited = new Set([element.id]); parent && !visited.has(parent); parent = parents.get(parent)) { visited.add(parent); dynamic ||= reactive.has(parent); opacity *= elements.get(parent)?.opacity ?? 1; }
      if (dynamic) continue;
      const run = runs.get(element.id);
      if (opacity <= .05 || opacity >= .95) { runs.delete(element.id); continue; }
      if (!run || Math.abs(run.value - opacity) > .02) { runs.set(element.id, { start: t, value: opacity }); continue; }
      if (t - run.start >= 1) throw new Error(`Atoms element ${JSON.stringify(element.id)} holds partial opacity ${opacity.toFixed(2)} from ${run.start.toFixed(2)} s; atoms fade by dithering, so a held partial opacity shows a stipple pattern. Use opacity only to fade fully in or out, and use recede (0–1, animatable) to push a molecule back into the haze.`);
    }
    for (const id of runs.keys()) if (!seen.has(id)) runs.delete(id);
  }
}

/** Background populations belong to st.crowd (instanced, hazed, clear of the camera's sightline and protagonists).
 * Hand-rolled instanced populations get none of that and are the usual cause of busy, flat backgrounds. */
function validateAtomPopulations(scene: CompiledScene): void {
  const reactive = new Set((scene.reactiveBindings ?? []).filter(b => Object.hasOwn(b.properties, 'instances')).map(b => b.target));
  for (const element of [...scene.initial, ...scene.lifecycle.flatMap(event => event.elements ?? [])]) {
    const g = element.geometry as { kind: string; instances?: { transforms: number[] }; clearView?: boolean; source?: { type: string; name?: string } };
    if (g.kind !== 'atoms' || !g.instances || g.clearView || reactive.has(element.id)) continue;
    if (g.instances.transforms.length / 8 < 100 || g.source?.type === 'generator' && g.source.name === 'subunit') continue;
    throw new Error(`Atoms element ${JSON.stringify(element.id)} is a hand-built population of ${g.instances.transforms.length / 8} instances. Build background molecules with st.crowd({ center, volume, density, species }) (once per region): it hazes them back and keeps the camera's sightline and the protagonists clear. Instanced tracks use st.filament({ instanced: true }).`);
  }
}
