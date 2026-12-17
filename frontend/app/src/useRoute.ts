import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

export type Route =
  | { page: 'workspace' }
  | { page: 'library' }
  | { page: 'courses'; courseId?: string }
  | { page: 'settings' }
  | { page: 'watch'; lessonId: string }

const decode = (value: string) => { try { return decodeURIComponent(value) } catch { return value } }

/** Pages are `/`, `/library`, `/courses[/id]` (legacy `/plan[/id]`), `/settings`, and `/watch/:id`. */
export function parseRoute(path: string): Route {
  if (path === '/library') return { page: 'library' }
  if (path === '/settings') return { page: 'settings' }
  if (/^\/(courses|plan)(\/|$)/.test(path)) return { page: 'courses', courseId: path.split('/')[2] || undefined }
  if (path.startsWith('/watch/')) return { page: 'watch', lessonId: decode(path.split('/')[2] || '') }
  return { page: 'workspace' }
}

/** History-API routing. `onNavigate` runs after every navigation, including back/forward. */
export function useRoute(onNavigate?: () => void) {
  const [path, setPath] = useState(() => window.location.pathname)
  const callback = useRef(onNavigate)
  callback.current = onNavigate
  useEffect(() => {
    const listener = () => { setPath(window.location.pathname); callback.current?.() }
    window.addEventListener('popstate', listener)
    return () => window.removeEventListener('popstate', listener)
  }, [])
  const navigate = useCallback((url: string, scroll = true) => {
    window.history.pushState({}, '', url)
    setPath(url)
    callback.current?.()
    if (scroll) window.scrollTo({ top: 0, behavior: 'instant' })
  }, [])
  const route = useMemo(() => parseRoute(path), [path])
  return { path, route, navigate }
}
