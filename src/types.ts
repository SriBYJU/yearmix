export type SourceId = 'chatgpt' | 'youtube' | 'netflix' | 'spotify' | 'github' | 'generic'

export type TimestampPrecision = 'instant' | 'date' | 'unknown'
export type Certainty = 'measured' | 'user_confirmed' | 'estimated'

export interface NormalizedEvent {
  id: string
  source: SourceId
  eventType: string
  occurredAt?: string
  dateOnly?: string
  timestampPrecision: TimestampPrecision
  durationMs?: number
  itemId?: string
  itemLabel?: string
  categoryTags?: string[]
  attributes?: Record<string, string | number | boolean | null>
  provenance: {
    importId: string
    adapterVersion: string
    sourceFile: string
    recordIndex?: number
    certainty: Certainty
    limitations: string[]
  }
}

export interface ImportReport {
  id: string
  source: SourceId
  importedAt: string
  valid: number
  skipped: number
  duplicates: number
  dateMin?: string
  dateMax?: string
  warnings: string[]
  availableMetrics: string[]
  filename: string
}

export interface ImportResult {
  events: NormalizedEvent[]
  report: ImportReport
}

export interface TopItem {
  label: string
  value: number
  durationMs: number
}

export interface SourceMetrics {
  source: SourceId | 'combined'
  eventCount: number
  activeDays: number
  longestStreak: number
  durationMs: number
  topItems: TopItem[]
  peakMonth?: { label: string; count: number }
  peakHour?: { hour: number; count: number }
  dateMin?: string
  dateMax?: string
  sampleSize: number
  limitations: string[]
}

export interface StoryCardData {
  id: string
  eyebrow: string
  headline: string
  body: string
  stat?: string
  detail?: string
  kind: 'opening' | 'scale' | 'top' | 'timeline' | 'streak' | 'archetype' | 'finale'
}

export type ThemeId = 'forest' | 'neon' | 'editorial' | 'retro' | 'midnight'

export interface PersistedSession {
  events: NormalizedEvent[]
  reports: ImportReport[]
  savedAt: string
}
