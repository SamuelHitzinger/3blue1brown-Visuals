import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useState } from 'react'
import { ArrowRight, ArrowUpRight, Check, MenuGlyph } from './Icons'
import NavigationDrawer from './NavigationDrawer'
import SettingsPage from './SettingsPage'
import WorkspacePage from './WorkspacePage'
import LibraryPage, { useLibraryFilters } from './LibraryPage'
import { VideoThumbnail } from './VideoCard'
import { courseForSubject, loadRecentPlayback, overviewLessons, recentPlaybackKey, recordPlayback } from './courses'
import type { SubjectColor } from './curriculum'
import type { Lesson } from './data'
import type { TopicVideoRequest } from './subjectPlans'
import { useCourses } from './useCourses'
import { readStored, usePersistentState } from './usePersistentState'
import { useRoute } from './useRoute'
import { useVideoLibrary } from './useVideoLibrary'
import { loadLessonPlayer, preloadLessonRuntime } from './lessonRuntime'

const LessonPlayer = lazy(loadLessonPlayer)
const loadCoursesPage = () => import('./CoursesPage')
const CoursesPage = lazy(loadCoursesPage)

type Theme = 'light' | 'dark'
const titles = { workspace: 'Aha! — Make it click.', library: 'Library — Aha!', courses: 'Courses — Aha!', settings: 'Settings — Aha!' }

export default function App() {
  const [menu, setMenu] = useState(false)
  const { path, route, navigate } = useRoute(() => setMenu(false))
  const [theme, setTheme] = usePersistentState<Theme>('aha-theme', () => readStored('aha-theme', 'light', value => value === 'light' || value === 'dark'))
  const [bookmarks, setBookmarks] = usePersistentState<string[]>('aha-bookmarks', () => readStored('aha-bookmarks', [], Array.isArray))
  const [playHistory, setPlayHistory] = usePersistentState(recentPlaybackKey, () => loadRecentPlayback(localStorage))
  const [toast, setToast] = useState('')
  const [topicRequest, setTopicRequest] = useState<TopicVideoRequest | null>(null)
  const filters = useLibraryFilters()
  const library = useVideoLibrary({ refreshKey: path, poll: route.page === 'library', onError: setToast })
  const course = useCourses(library.saved)

  const selected = route.page === 'watch' ? library.lessons.find(lesson => lesson.id === route.lessonId) : undefined
  // An unknown lesson shows the workspace with a link back to the library.
  const page = route.page === 'watch' ? (selected ? 'lesson' : 'workspace') : route.page

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#f5f4f8' : '#000000')
  }, [theme])
  // Courses is a separate chunk; fetch it once the first page has settled.
  useEffect(() => { const timer = setTimeout(() => { void loadCoursesPage().catch(() => {}) }, 2000); return () => clearTimeout(timer) }, [])
  // Fetch the player and animation runtime together rather than one after the other.
  useEffect(() => { if (route.page === 'watch') preloadLessonRuntime() }, [route.page])
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(''), 3500); return () => clearTimeout(timer) }, [toast])
  useEffect(() => { document.title = selected ? `${selected.title} — Aha!` : titles[page as keyof typeof titles] }, [selected, page])

  const openLesson = (lesson: Lesson) => navigate(`/watch/${encodeURIComponent(lesson.id)}`)
  const goLibrary = () => navigate('/library')
  const goWorkspace = () => { setTopicRequest(null); navigate('/') }
  const onPlayed = useCallback((id: string) => setPlayHistory(old => recordPlayback(old, id)), [setPlayHistory])
  const toggleSaved = (id: string) => setBookmarks(old => old.includes(id) ? old.filter(value => value !== id) : [...old, id])

  const createCourse = (name: string, color: SubjectColor) => navigate(`/courses/${course.create(name, color)}`, false)
  const removeCourse = (id: string) => {
    const removed = course.remove(id)
    if (!removed) return
    filters.setFilter('All subjects')
    navigate('/courses')
    setToast(`${removed.title} deleted. Your videos are still in Library.`)
  }
  const removeLesson = async (lesson: Lesson) => {
    const permanent = filters.view === 'archive' && !!lesson.archivedAt
    try {
      if (!await library.remove(lesson, permanent)) return
      if (permanent) {
        setBookmarks(old => old.filter(id => id !== lesson.id))
        setPlayHistory(old => old.filter(id => id !== lesson.id))
      }
      setToast(permanent ? 'Video permanently deleted.' : 'Video moved to Archive.')
    } catch (error) { setToast(error instanceof Error ? error.message : permanent ? 'Could not delete the video.' : 'Could not archive the video.') }
  }
  const createLesson = (lesson: Lesson) => {
    library.add(lesson)
    setTopicRequest(null)
    filters.reset()
    openLesson(lesson)
    setToast('Your video is being prepared. Saved to your library.')
  }
  const makeTopicVideo = (request: TopicVideoRequest) => { setTopicRequest(request); navigate('/') }
  const subjectTitle = (lesson: Lesson) => courseForSubject(course.courses, lesson.subject)?.title ?? lesson.subject

  const menuContent = <NavigationDrawer
    open={menu}
    theme={theme}
    onTheme={setTheme}
    current={page}
    onClose={() => setMenu(false)}
    onWorkspace={goWorkspace}
    onLibrary={goLibrary}
    onCourses={() => navigate('/courses')}
    onCreate={() => { goWorkspace(); requestAnimationFrame(() => document.getElementById('video-topic')?.focus()) }}
  />

  return <>
    {selected ? <Suspense fallback={<div className="player-page"/>}><LessonPlayer key={selected.id} lesson={selected} onPlayed={onPlayed} overlayOpen={false} menuOpen={menu} onMenu={() => setMenu(!menu)} menuContent={menuContent} onHome={goLibrary}/></Suspense>
    : <div className={`app-shell ${page === 'settings' ? 'settings-shell' : page === 'workspace' ? 'workspace-shell' : ''}`}>
      <header className="header">
        <div className="header-start"><div className="menu-anchor"><button className={`icon-button menu-toggle ${menu ? 'is-open' : ''}`} aria-label="Open navigation" aria-expanded={menu} aria-controls="navigation-drawer" onClick={() => setMenu(!menu)}><MenuGlyph/></button>{menuContent}</div><button className="wordmark" onClick={goWorkspace}>Aha!</button></div>
        {page === 'workspace' && <button className="workspace-library-link" onClick={goLibrary}>Your library <ArrowUpRight size={15}/></button>}
      </header>
      {route.page === 'settings' ? <SettingsPage theme={theme} onTheme={setTheme}/>
      : route.page === 'courses' ? <Suspense fallback={<main className="plan-page courses-page"/>}><CoursesPage curriculum={course.courses} selectedId={route.courseId} onSelect={id => navigate(id ? `/courses/${id}` : '/courses', false)}
          plans={course.plans} onAddMaterial={course.addMaterial} onAddTopic={course.addTopic} onDeleteTopic={course.removeTopic}
          onAddLesson={(subjectId, parent, title) => course.addTopic(subjectId, title, parent)} onDeleteLesson={course.removeLesson}
          pendingLessons={library.pendingCourseLessons} onMakeVideo={makeTopicVideo} onAddCourse={createCourse} onDeleteCourse={removeCourse} onNewVideo={goWorkspace}
          recent={overviewLessons(playHistory, library.lessons.filter(lesson => !lesson.archivedAt), course.courses)}
          renderVideo={lesson => <VideoThumbnail lesson={lesson} color={lesson.color} onOpen={() => openLesson(lesson)}/>} storageNote={course.storageNote}/></Suspense>
      : route.page === 'library' ? <LibraryPage lessons={library.lessons} bookmarks={bookmarks} deleting={library.deleting} filters={filters} subjectTitle={subjectTitle}
          onOpen={openLesson} onToggleSaved={toggleSaved} onDelete={lesson => { void removeLesson(lesson) }}/>
      : <>
        {route.page === 'watch' && <div className="not-found"><p>This explanation isn’t in your library yet.</p><button onClick={goLibrary}>Open your library <ArrowRight size={16}/></button></div>}
        <WorkspacePage key={topicRequest ? `${topicRequest.sourceName}:${topicRequest.chapter}:${topicRequest.title}` : 'workspace'} initialTopic={topicRequest} onCreate={createLesson}/>
      </>}
      <footer><span className="footer-logo">Aha!</span></footer>
    </div>}
    {toast && <div className="toast" role="status"><span><Check size={16}/></span>{toast}</div>}
  </>
}
