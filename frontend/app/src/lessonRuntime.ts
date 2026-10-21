let runtime: Promise<typeof import('animlib')> | undefined
let player: Promise<typeof import('./LessonPlayer')> | undefined

/** Share the download across hover, navigation, and player startup; failed loads can retry. */
export function loadLessonRuntime() {
  return runtime ??= import('animlib').catch(error => { runtime = undefined; throw error })
}

/** The player UI is a separate chunk so other pages do not download it. */
export function loadLessonPlayer() {
  return player ??= import('./LessonPlayer').catch(error => { player = undefined; throw error })
}

/** Start both downloads in parallel when a lesson is likely to open. */
export function preloadLessonRuntime() {
  void loadLessonPlayer().catch(() => {})
  void loadLessonRuntime().catch(() => {})
}
