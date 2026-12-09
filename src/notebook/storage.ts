export type Storage = {
  get(key: string): string | null
  set(key: string, value: string): void
}

export function memoryStorage(initial: Record<string, string> = {}): Storage {
  const data = new Map(Object.entries(initial))
  return {
    get: (key) => data.get(key) ?? null,
    set: (key, value) => void data.set(key, value),
  }
}

/** localStorage that degrades to "nothing saved" when it is unavailable (private mode, blocked site data). */
export function browserStorage(): Storage {
  return {
    get(key) {
      try {
        return localStorage.getItem(key)
      } catch {
        return null
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(key, value)
      } catch {
        // not persisted; the session still works
      }
    },
  }
}
