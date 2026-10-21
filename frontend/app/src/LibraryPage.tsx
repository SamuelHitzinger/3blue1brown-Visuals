import { useState } from 'react'
import { Archive, ArrowUpRight, Atom, Bookmark, ChevronDown, FileText, Search, SlidersHorizontal, X } from './Icons'
import type { Lesson } from './data'
import { libraryViewLessons } from './libraryArchive'
import type { LibraryView } from './libraryArchive'
import { VideoCard } from './VideoCard'

const allSubjects = 'All subjects'
// Five colours keep neighbours distinct in the one-, two-, and three-column grids.
const libraryColors = ['sage', 'lavender', 'butter', 'blue', 'peach'] as const

/** Library view, subject filter, search, and sort. Lives in App so it survives page changes. */
export function useLibraryFilters() {
  const [view, setView] = useState<LibraryView>('all')
  const [filter, setFilter] = useState(allSubjects)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('recent')
  return {
    view, filter, query, sort, setFilter, setQuery, setSort,
    /** Toggle the Saved or Archive view; switching clears the filter and search. */
    toggleView: (next: LibraryView) => { setView(current => current === next ? 'all' : next); setFilter(allSubjects); setQuery('') },
    reset: () => { setView('all'); setFilter(allSubjects); setQuery('') },
  }
}
export type LibraryFilters = ReturnType<typeof useLibraryFilters>

type LibraryPageProps = {
  lessons: Lesson[]
  bookmarks: string[]
  deleting: string[]
  filters: LibraryFilters
  subjectTitle: (lesson: Lesson) => string
  onOpen: (lesson: Lesson) => void
  onToggleSaved: (id: string) => void
  onDelete: (lesson: Lesson) => void
}

export default function LibraryPage({ lessons, bookmarks, deleting, filters, subjectTitle, onOpen, onToggleSaved, onDelete }: LibraryPageProps) {
  const { view, filter, query, sort, setFilter, setQuery, setSort, toggleView } = filters
  const scoped = libraryViewLessons(lessons, view, bookmarks)
  const visible = scoped.filter(l => (filter === allSubjects || subjectTitle(l) === filter) && `${l.title} ${l.subject} ${subjectTitle(l)}`.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => sort === 'az' ? a.title.localeCompare(b.title) : sort === 'duration' ? a.duration - b.duration : 0)
  const subjects = [...new Set(scoped.map(subjectTitle))]
  const groups = subjects.map(subject => ({ subject, lessons: visible.filter(l => subjectTitle(l) === subject) })).filter(group => group.lessons.length)
  // Follow the rendered order across subject groups, after filtering and sorting.
  const colors = new Map(groups.flatMap(group => group.lessons).map((lesson, index) => [lesson.id, libraryColors[index % libraryColors.length]]))
  const filtered = !!query || filter !== allSubjects

  return <main className="library-page">
    <section className="library-section" id="library">
      <div className="section-heading">
        <h1>Library</h1>
        <div className="library-actions">
          <button className={`saved-button ${view === 'saved' ? 'active' : ''}`} onClick={() => toggleView('saved')} aria-label="Saved videos" aria-pressed={view === 'saved'}><Bookmark size={16} fill={view === 'saved' ? 'currentColor' : 'none'}/><span>Saved</span></button>
          <button className={`saved-button ${view === 'archive' ? 'active' : ''}`} onClick={() => toggleView('archive')} aria-label="Archived videos" aria-pressed={view === 'archive'}><Archive size={16}/><span>Archive</span></button>
          <label className="sort-select"><SlidersHorizontal size={16}/><select aria-label="Sort videos" value={sort} onChange={e => setSort(e.target.value)}><option value="recent">Recently added</option><option value="az">Title A–Z</option><option value="duration">Shortest first</option></select><ChevronDown size={13}/></label>
        </div>
      </div>
      <div className="library-toolbar">
        <div className="filter-tabs" role="group" aria-label="Filter by subject">{[allSubjects, ...subjects].map(subject => <button key={subject} className={filter === subject ? 'active' : ''} aria-pressed={filter === subject} onClick={() => setFilter(subject)}>{subject}</button>)}</div>
        <label className="search-box"><Search size={17}/><input placeholder="Search videos" aria-label="Search your library" value={query} onChange={e => setQuery(e.target.value)}/>{query && <button aria-label="Clear search" onClick={() => setQuery('')}><X size={14}/></button>}</label>
      </div>
      {view === 'archive' && <p className="archive-note">Deleted videos stay here. Deleting a video from Archive removes it permanently.</p>}
      {groups.map(({ subject, lessons: groupLessons }) => <div className="subject-group" key={subject}>
        <div className="subject-heading"><span className="subject-symbol">{subject === 'Organic chemistry' ? <Atom size={20}/> : (subject === 'Linear algebra' || subject === 'Lineare Algebra') ? <ArrowUpRight size={19}/> : <FileText size={18}/>}</span><h3>{subject}</h3></div>
        <div className="video-grid">{groupLessons.map((lesson, index) => <VideoCard key={lesson.id} lesson={lesson} color={colors.get(lesson.id)!} saved={bookmarks.includes(lesson.id)} archived={view === 'archive'} deleting={deleting.includes(lesson.id)} index={index}
          onOpen={() => onOpen(lesson)} onToggleSaved={() => onToggleSaved(lesson.id)} onDelete={() => onDelete(lesson)}/>)}</div>
      </div>)}
      {!visible.length && <div className="empty-library"><h3>{filtered ? 'No videos found' : view === 'archive' ? 'No archived videos' : view === 'saved' ? 'No saved videos' : 'No videos found'}</h3>{filtered && <button className="secondary-button" onClick={() => { setQuery(''); setFilter(allSubjects) }}>Clear filters</button>}</div>}
    </section>
  </main>
}
