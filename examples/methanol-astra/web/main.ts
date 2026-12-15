import { createPlayer } from '../../../output/methanol-interactive/vendor/shared/animlib/dist/index.js';
import type { PlayerState, ControlDefinition } from '../../../output/methanol-interactive/vendor/shared/animlib/dist/types.js';
import { palette } from '../interactive/palette.mjs';
import combustion from '../interactive/live-combustion.js?raw';
import { MolecularInteraction } from '../interactive/live-interaction';
import './styles.css';
let canvas = document.getElementById('canvas') as HTMLCanvasElement;
const stage = document.getElementById('stage')!;
const panel = document.getElementById('panel')!;
const playButton = document.getElementById('play') as HTMLButtonElement;
const backgroundMode = document.getElementById('background-mode') as HTMLSelectElement;
const resetButton = document.getElementById('reset') as HTMLButtonElement;
const scrubber = document.getElementById('scrubber') as HTMLInputElement;
const timeLabel = document.getElementById('time')!;
const hint = document.getElementById('hint')!;
const errorMessage = document.getElementById('error')!;
const inputs = document.getElementById('inputs')!;
const sources = [{ id: 'combustion', source: combustion }];
let busy = true;
const widgets = new Map<string, HTMLInputElement | HTMLSelectElement>();
let canRefresh = false;
let resizeFrame: number | undefined;
const interaction = new MolecularInteraction(message => {
  document.getElementById('interaction-status')!.textContent = message;
});
const player = createPlayer({ canvas, palette, controlsRoot: false, executionLimitMs: 20000,
  frameTransform: (frame, context) => {
    const u = Math.min(1, Math.max(0, (context.time - 18) / 8));
    const progress = u * u * (3 - 2 * u);
    const height = 5.8 + 6 * progress;
    const target: [number, number, number] = [0, .1 + .6 * progress, 0];
    // The scene's verified longest annotation ink is 484px; 520px reserves its local margin.
    const screenScale = Math.min(1, Math.max(.1, (canvas.clientWidth - 48) / 520));
    const elements = frame.elements.map(element => element.space === 'screen' ? {
      ...element, scale: element.scale * screenScale,
      position: element.position.map(value => value * screenScale) as [number, number, number]
    } : element);
    return interaction.transform({ ...frame, elements, camera: { ...frame.camera, height, target } });
  },
  onCanvasChange(next) { canvas = next; bindCanvas(); interaction.attach(player, canvas); fitStage(); } });
interaction.attach(player, canvas);
canRefresh = true;
let state = player.getState();
function fitStage() {
  const available = stage.getBoundingClientRect();
  const width = Math.min(available.width, available.height * 16 / 9);
  canvas.style.width = `${width}px`; canvas.style.height = `${width * 9 / 16}px`;
  if (canRefresh) {
    if (resizeFrame !== undefined) cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(() => { resizeFrame = undefined; player.invalidateFrame(); });
  }
}
new ResizeObserver(() => {
  document.documentElement.style.setProperty('--panel-height', `${panel.getBoundingClientRect().height}px`); fitStage();
}).observe(panel);
new ResizeObserver(fitStage).observe(stage);
function reportError(error: unknown) {
  errorMessage.textContent = error instanceof Error ? error.message : String(error); errorMessage.hidden = false;
}
function clock(time: number) {
  const seconds = Math.max(0, Math.floor(time + 1e-6));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
function reconcileControls(controls: ControlDefinition[]) {
  for (const [id, widget] of widgets) if (!controls.some(control => control.id === id)) {
    widget.parentElement!.remove(); widgets.delete(id);
  }
  for (const control of controls) {
    let widget = widgets.get(control.id);
    if (!widget) {
      const label = document.createElement('label'); label.className = 'parameter';
      const text = document.createElement('span'); text.textContent = control.label; label.append(text);
      if (control.kind === 'select') {
        widget = document.createElement('select');
        for (const value of control.options ?? []) {
          const option = document.createElement('option'); option.value = value;
          option.textContent = value[0].toUpperCase() + value.slice(1); widget.append(option);
        }
      } else {
        widget = document.createElement('input'); widget.type = control.kind === 'toggle' ? 'checkbox' : 'range';
        if (control.kind === 'slider') {
          widget.min = String(control.min); widget.max = String(control.max); widget.step = String(control.step);
        }
      }
      widget.id = `control-${control.id}`;
      widget.setAttribute('aria-label', control.label);
      widget.addEventListener('change', () => {
        const value = control.kind === 'toggle' ? (widget as HTMLInputElement).checked :
          control.kind === 'slider' ? Number(widget!.value) : widget!.value;
        void transaction(async () => {
          if (control.id === 'fuel') interaction.clear();
          await player.setControl({ scene: 'combustion', id: control.id, value });
        });
      });
      label.append(widget); inputs.append(label); widgets.set(control.id, widget);
    }
    if (control.kind === 'toggle') (widget as HTMLInputElement).checked = Boolean(control.value);
    else widget.value = String(control.value);
    widget.disabled = busy;
  }
}
function update(next: PlayerState) {
  state = next;
  const playing = next.status === 'playing';
  document.getElementById('play-icon')!.toggleAttribute('hidden', playing);
  document.getElementById('pause-icon')!.toggleAttribute('hidden', !playing);
  playButton.setAttribute('aria-label', playing ? 'Pause' : 'Play');
  playButton.title = playing ? 'Pause' : 'Play';
  playButton.disabled = busy || !next.scene; scrubber.disabled = busy || !next.scene;
  resetButton.disabled = busy || !next.scene; backgroundMode.disabled = busy;
  scrubber.max = String(next.duration || 120); scrubber.value = String(next.time);
  scrubber.setAttribute('aria-valuetext', `${next.time.toFixed(3)} seconds`);
  timeLabel.textContent = `${clock(next.time)} / 2:00`;
  hint.textContent = busy ? 'Loading…' : 'Drag atoms · Release to spring back · Playful, not molecular dynamics';
  reconcileControls(next.controls);
  if (next.error) reportError(next.error);
}
player.subscribe(update);
async function transaction(action: () => Promise<void>) {
  if (busy) return;
  const focused = document.activeElement instanceof HTMLElement && inputs.contains(document.activeElement)
    ? document.activeElement : null;
  let newerFocus = false;
  const noticeFocus = (event: Event) => {
    if (event.target !== focused && event.target !== document.body && event.target !== document.documentElement) newerFocus = true;
  };
  document.addEventListener('focusin', noticeFocus);
  document.addEventListener('pointerdown', noticeFocus, true);
  busy = true; errorMessage.hidden = true; update(state);
  try { await action(); } catch (error) { reportError(error); }
  finally {
    busy = false; update(player.getState());
    document.removeEventListener('focusin', noticeFocus);
    document.removeEventListener('pointerdown', noticeFocus, true);
    if (focused?.isConnected && !newerFocus && (document.activeElement === document.body || document.activeElement === document.documentElement)) {
      focused.focus({ preventScroll: true });
    }
  }
}
async function load() {
  const result = await player.submit({ type: 'load', scenes: sources });
  if (!result.ok) throw new Error(result.diagnostics.map(item => item.message).join('\n'));
}
backgroundMode.addEventListener('change', () => {
  interaction.backgroundMode = backgroundMode.value as 'rotate' | 'pan';
});
resetButton.addEventListener('click', () => { interaction.clear(); player.resetView(); });
playButton.addEventListener('click', () => {
  if (state.status === 'playing') { player.pause(); return; }
  void transaction(async () => {
    if (state.time >= state.duration) await player.seek({ scene: 'combustion', time: 0 });
    await player.play();
  });
});
scrubber.addEventListener('input', () => {
  void player.seek({ scene: 'combustion', time: Number(scrubber.value) }).catch(reportError);
});
function bindCanvas() {
  canvas.setAttribute('aria-label', 'Interactive combustion in 3D: drag atoms or rotate and pan the background'); canvas.tabIndex = 0;
  canvas.addEventListener('keydown', event => {
    if (event.code === 'Space') { event.preventDefault(); playButton.click(); }
  });
}
bindCanvas(); fitStage();
const ready = load().then(() => player.play()).catch(reportError).finally(() => { busy = false; update(player.getState()); });
Object.assign(window, { animlibDemo: { player, ready, sources, interaction } });
window.addEventListener('pagehide', () => {
  canRefresh = false;
  if (resizeFrame !== undefined) cancelAnimationFrame(resizeFrame);
  interaction.dispose(); player.dispose();
}, { once: true });
