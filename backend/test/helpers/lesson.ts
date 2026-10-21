import { parseStoryline } from '../../src/narration/markdown.js';
import type { PlannedLesson } from '../../src/agents/planning.js';

/** A minimal valid saved lesson envelope for a Markdown script, as written by the editorial stage. */
export function savedLesson(markdown: string): string {
  const story = parseStoryline(markdown);
  const lesson: PlannedLesson = { schemaVersion: 1, markdown, plan: {
    audience: 'Newcomer', prerequisites: [], learningGoal: story.title, centralQuestion: story.title, keyInsight: story.title,
    runningExample: story.title, misconceptions: [], entities: [],
    scenes: story.beats.map(beat => ({ id: beat.id, purpose: beat.title, whyNow: 'Test fixture', keyPoints: [beat.title],
      visualDescription: beat.context, endsWith: beat.title, carry: [], cleanup: [], sourceRefs: [], interactions: [] })),
  } };
  return JSON.stringify(lesson);
}
