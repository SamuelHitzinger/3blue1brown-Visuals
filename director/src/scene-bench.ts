/**
 * The workbench as one scene sees it: every operation evaluates the author's source with the scene's
 * read-only narration prelude (timing.ts) on its first line, so compile errors keep the author's line numbers
 * and what is checked is exactly what is rendered.
 */
import type { Workbench } from './workbench.ts';
import type { Assertion } from './assertions.ts';
import { withNarration } from './timing.ts';
import { lookFor } from './plan.ts';
import type { Kit } from './plan.ts';
import type { BeatTiming } from './timing.ts';

export interface NarratedScene { beats: BeatTiming[]; duration: number; kit?: Kit }
export class SceneBench {
  readonly bench: Workbench;
  readonly scene: NarratedScene;
  constructor(bench: Workbench, scene: NarratedScene) { this.bench = bench; this.scene = scene; }
  full(source: string) { return withNarration(source, this.scene); }
  /** The look a kit renders in must be the one the scene declares (fades and backgrounds assume it), read from the compiled scene. */
  async compile(source: string, expected?: { ids?: string[]; duration?: number }) {
    let report = await this.bench.compile(this.full(source), expected);
    // A narrated scene may not end before its narration: the clip would cut the last words.
    if (report.ok && this.scene.beats.length && report.duration! < this.scene.duration - 0.02)
      report = { ...report, warnings: [...report.warnings, `The scene ends at ${report.duration!.toFixed(2)} s but its narration runs to ${this.scene.duration.toFixed(2)} s: end with s.wait to __narration.at('end') so the last words are not cut.`] };
    if (!report.ok || !this.scene.kit || lookFor(this.scene.kit) !== 'schematic') return report; // molecular stages set the cinematic look themselves
    const want = lookFor(this.scene.kit), got = report.look;
    return got === want ? report : { ...report, warnings: [...report.warnings, `Declare look: '${want}' in the scene options (kit ${this.scene.kit}${got ? `, not '${got}'` : ''}).`] };
  }
  check(source: string, assertions: Assertion[]) { return this.bench.check(this.full(source), assertions); }
  look(source: string, times: number[], stripAt?: number[], layout?: { columns: number; cellWidth: number }) { return this.bench.look(this.full(source), times, stripAt, layout); }
  composition(source: string, ids: string[], times: number[]) { return this.bench.composition(this.full(source), ids, times); }
  continuity(previous: { scene: NarratedScene; source: string }, source: string) { return this.bench.continuity(withNarration(previous.source, previous.scene), this.full(source)); }
  render(source: string, out: string, options: Parameters<Workbench['render']>[2]) { return this.bench.render(this.full(source), out, options); }
}
