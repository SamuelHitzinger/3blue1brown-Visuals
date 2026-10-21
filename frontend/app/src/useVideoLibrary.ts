import { useEffect, useMemo, useRef, useState } from 'react'
import { artworkForTitle } from './data'
import type { Lesson } from './data'
import { applyLocalLibrary, loadLocalLibrary, localLibraryKey } from './libraryArchive'
import type { LocalLibraryState } from './libraryArchive'
import { readStored, usePersistentState } from './usePersistentState'
import { archiveVideo, deleteVideo, listVideos, mergeVideoLessons } from './videos'

const lessonsKey = 'aha-lessons'

/**
 * Server videos merged with browser-local lesson context (`aha-lessons`) and legacy local
 * archive state. Refreshes on mount, whenever `refreshKey` changes, on window focus, and every
 * 3 s while `poll` is set or a course video is still generating.
 */
export function useVideoLibrary({ refreshKey, poll, onError }: { refreshKey: string; poll: boolean; onError: (message: string) => void }) {
  const [saved, setSaved] = usePersistentState<Lesson[]>(lessonsKey, () => readStored(lessonsKey, [], Array.isArray))
  const [localLibrary, setLocalLibrary] = useState(() => loadLocalLibrary(localStorage))
  const [deleting, setDeleting] = useState<string[]>([])
  const deletedIds = useRef(new Set<string>())
  const busyIds = useRef(new Set<string>())
  const current = useRef(saved)
  current.current = saved
  const reportError = useRef(onError)
  reportError.current = onError

  const lessons = useMemo(() => applyLocalLibrary(saved.map(lesson => ({ ...lesson, artwork: artworkForTitle(lesson.title, lesson.artwork) })), localLibrary), [saved, localLibrary])
  const pendingCourseLessons = saved.flatMap(lesson => lesson.courseLesson && (lesson.generationStatus === 'queued' || lesson.generationStatus === 'generating') ? [lesson.courseLesson] : [])
  const generating = pendingCourseLessons.length > 0

  useEffect(() => {
    let active = true
    let refreshing = false
    const refresh = async () => {
      if (refreshing) return
      refreshing = true
      const knownIds = new Set(current.current.map(lesson => lesson.id))
      try {
        const videos = await listVideos()
        if (active) setSaved(old => mergeVideoLessons(videos.filter(video => !deletedIds.current.has(video.id)), old,
          old.filter(lesson => !knownIds.has(lesson.id)).map(lesson => lesson.id)))
      } catch { if (active) reportError.current('Could not refresh your saved videos.') }
      finally { refreshing = false }
    }
    void refresh()
    const interval = poll || generating ? setInterval(() => { void refresh() }, 3000) : undefined
    window.addEventListener('focus', refresh)
    return () => { active = false; clearInterval(interval); window.removeEventListener('focus', refresh) }
  }, [refreshKey, poll, generating, setSaved])

  useEffect(() => {
    const sync = (event: StorageEvent) => { if (event.key === localLibraryKey || event.key === null) setLocalLibrary(loadLocalLibrary(localStorage)) }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  const saveLocalLibrary = (update: (stored: LocalLibraryState) => LocalLibraryState) => {
    const next = update(loadLocalLibrary(localStorage))
    // Commit before hiding the card so a storage failure cannot silently lose it.
    localStorage.setItem(localLibraryKey, JSON.stringify(next))
    setLocalLibrary(next)
  }

  /** Archive a lesson, or delete it permanently. Resolves false if it is already being removed. */
  const remove = async (lesson: Lesson, permanent: boolean) => {
    if (busyIds.current.has(lesson.id)) return false
    busyIds.current.add(lesson.id)
    setDeleting(old => [...old, lesson.id])
    try {
      if (!permanent) {
        if (lesson.videoId) {
          const archived = await archiveVideo(lesson.videoId)
          setSaved(old => old.map(item => item.id === lesson.id ? { ...item, archivedAt: archived.archivedAt } : item))
        } else saveLocalLibrary(stored => ({ ...stored, archived: { ...stored.archived, [lesson.id]: new Date().toISOString() } }))
      } else {
        if (lesson.videoId) await deleteVideo(lesson.videoId)
        else saveLocalLibrary(stored => {
          const archived = { ...stored.archived }
          delete archived[lesson.id]
          return { archived, deleted: [...new Set([...stored.deleted, lesson.id])] }
        })
        deletedIds.current.add(lesson.id)
        setSaved(old => old.filter(item => item.id !== lesson.id))
      }
      return true
    } finally {
      busyIds.current.delete(lesson.id)
      setDeleting(old => old.filter(id => id !== lesson.id))
    }
  }

  const add = (lesson: Lesson) => setSaved(old => [lesson, ...old])

  return { lessons, saved, pendingCourseLessons, deleting, add, remove }
}
