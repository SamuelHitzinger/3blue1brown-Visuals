import { Bookmark, X } from './Icons'
import ThumbnailArtwork from './ThumbnailArtwork'
import { formatTime } from './data'
import type { Lesson } from './data'
import { preloadLessonRuntime } from './lessonRuntime'

const statusLabels = { complete: 'Ready', failed: 'Generation failed', queued: 'Queued', generating: 'Generating…' }

export function VideoThumbnail({ lesson, color, onOpen }: { lesson: Lesson, color: string, onOpen: () => void }) {
  const progress = Math.max(0, Math.min(lesson.progress ?? 0, 1))
  const barFill = progress === 0 ? 1 : progress
  // Start fetching the player runtime as soon as a lesson is likely to open.
  return <button className={`video-thumbnail ${color}`} aria-label={`Play ${lesson.title}`} onPointerEnter={preloadLessonRuntime} onFocus={preloadLessonRuntime} onPointerDown={preloadLessonRuntime} onClick={onOpen}>
      <span className="thumbnail-art"><ThumbnailArtwork drawing={lesson.thumbnail} fallback={lesson.artwork}/></span>
      <span className="thumbnail-bottom">
        <h4 className="thumbnail-title">{lesson.title}</h4>
        <span className="thumbnail-playback" aria-hidden="true"><span className="thumbnail-progress"><span style={{ width: `${barFill * 100}%` }}/></span><span className="thumbnail-time">{formatTime(lesson.duration)}</span></span>
      </span>
    </button>
}

type VideoCardProps = {
  lesson: Lesson
  color: string
  saved: boolean
  archived: boolean
  deleting: boolean
  index: number
  onOpen: () => void
  onToggleSaved: () => void
  onDelete: () => void
}

export function VideoCard({ lesson, color, saved, archived, deleting, index, onOpen, onToggleSaved, onDelete }: VideoCardProps) {
  return <article className="video-card" style={{ animationDelay: `${index * 45}ms` }}>
    <VideoThumbnail lesson={lesson} color={color} onOpen={onOpen}/>
    {!archived && <button className={`bookmark-button ${saved ? 'saved' : ''}`} onClick={onToggleSaved} aria-label={`${saved ? 'Unsave' : 'Save'} ${lesson.title}`} aria-pressed={saved}><Bookmark size={16} fill={saved ? 'currentColor' : 'none'}/></button>}
    <button className="delete-video-button" disabled={deleting} onClick={onDelete} aria-label={`${archived ? 'Permanently delete' : 'Delete'} ${lesson.title}`} title={archived ? 'Delete permanently' : 'Move to Archive'}><X size={14}/></button>
    {lesson.generationStatus && <span className="video-generation-status">{statusLabels[lesson.generationStatus]}</span>}
  </article>
}
