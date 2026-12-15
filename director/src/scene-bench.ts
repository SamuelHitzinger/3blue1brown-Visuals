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
/** The look a kit renders in must be the one the scene declares (fades and backgrounds assume it). */
const LOOK = /\blook\s*:\s*(['"])(schematic|cinematic)\1/;

export class SceneBench {
  readonly bench: Workbench;
  readonly scene: NarratedScene;
  constructor(bench: Workbench, scene: NarratedScene) { this.bench = bench; this.scene = scene; }
  full(source: string) { return withNarration(source, this.scene); }
  async compile(source: string, expected?: { ids?: string[]; duration?: number }) {
    const report = await this.bench.compile(this.full(source), expected);
    if (!report.ok || !this.scene.kit || lookFor(this.scene.kit) !== 'schematic') return report; // molecular stages set the cinematic look themselves
    const want = lookFor(this.scene.kit), got = LOOK.exec(source)?.[2];
    return got === want ? report : { ...report, warnings: [...report.warnings, `Declare look: '${want}' in the scene options (kit ${this.scene.kit}${got ? `, not '${got}'` : ''}).`] };
  }
  check(source: string, assertions: Assertion[]) { return this.bench.check(this.full(source), assertions); }
  look(source: string, times: number[], stripAt?: number[], layout?: { columns: number; cellWidth: number }) { return this.bench.look(this.full(source), times, stripAt, layout); }
  composition(source: string, ids: string[], times: number[]) { return this.bench.composition(this.full(source), ids, times); }
  continuity(previous: { scene: NarratedScene; source: string }, source: string) { return this.bench.continuity(withNarration(previous.source, previous.scene), this.full(source)); }
  render(source: string, out: string, options: Parameters<Workbench['render']>[2]) { return this.bench.render(this.full(source), out, options); }
}
