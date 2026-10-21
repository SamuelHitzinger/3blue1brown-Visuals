import { useEffect, useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'

/** Read a JSON value from localStorage, falling back when it is missing, damaged, or invalid. */
export function readStored<T>(key: string, fallback: T, valid: (value: unknown) => boolean = () => true): T {
  try {
    const raw = localStorage.getItem(key)
    if (raw === null) return fallback
    const value: unknown = JSON.parse(raw)
    return valid(value) ? value as T : fallback
  } catch { return fallback }
}

/** React state mirrored to localStorage as JSON. Storage failures keep the in-memory value for this session. */
export function usePersistentState<T>(key: string, load: () => T): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState(load)
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* Unavailable or full storage. */ }
  }, [key, value])
  return [value, setValue]
}
