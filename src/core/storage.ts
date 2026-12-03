import type { PersistedSession } from '../types'

const KEY = 'yearmix:derived-session:v1'

export const saveSession = (session: PersistedSession): void => {
  localStorage.setItem(KEY, JSON.stringify(session))
}

export const loadSession = (): PersistedSession | null => {
  const raw = localStorage.getItem(KEY)
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as PersistedSession
    return Array.isArray(parsed.events) && Array.isArray(parsed.reports) ? parsed : null
  } catch {
    return null
  }
}

export const clearSession = (): void => localStorage.removeItem(KEY)
