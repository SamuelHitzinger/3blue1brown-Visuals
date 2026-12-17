# Aha! frontend

React 19 + Vite app for creating and watching narrated, interactive lessons. It is the
`aha` npm workspace; `npm run build -w aha` writes to `../site`, which the backend serves
at `/static/`. See the [root README](../../README.md) for running the whole app.

```sh
npm run app:dev            # Vite dev server; proxies /api to the backend on :8080
npm run typecheck -w aha
npm test -w aha            # node --test tests/*.test.ts
npm run build -w aha       # needs animlib built first: npm run build -w animlib
```

## Pages

| URL | Module | |
| --- | --- | --- |
| `/` | `WorkspacePage.tsx` | Text, drag-and-drop, and photo inputs; submits a video job and opens its player. |
| `/library` | `LibraryPage.tsx` | Search, subject filter, sort, Saved and Archive views. |
| `/courses[/id]` | `CoursesPage.tsx` | Courses with AI-planned topics and lessons (legacy `/plan` links work). |
| `/settings` | `SettingsPage.tsx` | Light and dark appearance. |
| `/watch/:id` | `LessonPlayer.tsx` | animlib player, captions, scrubbing, and canvas questions. |

`App.tsx` composes the pages. Routing is `useRoute.ts` (History API). The player and
Courses are lazy chunks; animlib loads only when a lesson opens (`lessonRuntime.ts`).

## Data

- Videos are server jobs (`videos.ts`, `/api/videos`); manifests stream over SSE and
  `lessonPlayback.ts` turns revisions into seamless playback, including inserted scenes
  (`sceneRequests.ts`).
- Course material is planned by `/api/study-plans` (`studyPlanClient.ts`).
- Browser state lives in localStorage (`usePersistentState.ts`, `useVideoLibrary.ts`,
  `useCourses.ts`): `aha-theme`, `aha-bookmarks`, `aha-lessons`, `aha-courses-v1`,
  `aha-subject-plans-v1`, `aha-recent-playback-v1`, and `aha-library-archive-v1`.
  Keep these keys and formats backwards compatible.

## Styles

`main.tsx` imports every stylesheet once, in cascade order: the player component sheets,
then `styles.css` (theme variables, shell, drawer, library, settings, player),
`courses.css`, and `workspace.css`. Later sheets may override earlier ones, so keep this
order when moving rules.
