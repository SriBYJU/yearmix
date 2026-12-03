import type { NormalizedEvent, SourceId, SourceMetrics, TopItem } from '../types'

const safeDate = (event: NormalizedEvent): Date | null => {
  const raw = event.occurredAt ?? event.dateOnly
  if (!raw) return null
  const date = new Date(event.dateOnly ? `${raw}T12:00:00Z` : raw)
  return Number.isNaN(date.getTime()) ? null : date
}

const dateKey = (event: NormalizedEvent, timeZone: string): string | null => {
  if (event.dateOnly) return event.dateOnly.slice(0, 10)
  const date = safeDate(event)
  if (!date) return null
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const get = (type: string) => parts.find((part) => part.type === type)?.value
  return `${get('year')}-${get('month')}-${get('day')}`
}

const monthKey = (event: NormalizedEvent, timeZone: string): string | null => {
  const key = dateKey(event, timeZone)
  return key ? key.slice(0, 7) : null
}

const longestStreak = (keys: string[]): number => {
  const unique = [...new Set(keys)].sort()
  let best = 0
  let current = 0
  let previous: number | null = null
  for (const key of unique) {
    const day = Math.floor(new Date(`${key}T12:00:00Z`).getTime() / 86_400_000)
    current = previous !== null && day === previous + 1 ? current + 1 : 1
    best = Math.max(best, current)
    previous = day
  }
  return best
}

const ranked = <T extends string | number>(values: T[]): [T, number][] => {
  const counts = new Map<T, number>()
  values.forEach((value) => counts.set(value, (counts.get(value) ?? 0) + 1))
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0])))
}

export const dedupeEvents = (events: NormalizedEvent[]): { events: NormalizedEvent[]; duplicates: number } => {
  const seen = new Set<string>()
  const unique: NormalizedEvent[] = []
  let duplicates = 0
  for (const event of events) {
    const fingerprint = event.id || [event.source, event.eventType, event.occurredAt, event.itemLabel, event.durationMs].join('|')
    if (seen.has(fingerprint)) {
      duplicates += 1
      continue
    }
    seen.add(fingerprint)
    unique.push(event)
  }
  return { events: unique, duplicates }
}

export const filterPeriod = (events: NormalizedEvent[], start?: string, end?: string): NormalizedEvent[] => {
  if (!start && !end) return events
  const startMs = start ? new Date(`${start}T00:00:00`).getTime() : Number.NEGATIVE_INFINITY
  const endMs = end ? new Date(`${end}T23:59:59.999`).getTime() : Number.POSITIVE_INFINITY
  return events.filter((event) => {
    const date = safeDate(event)
    return date ? date.getTime() >= startMs && date.getTime() <= endMs : false
  })
}

export const computeMetrics = (
  events: NormalizedEvent[],
  source: SourceId | 'combined',
  timeZone: string,
): SourceMetrics => {
  const scoped = source === 'combined' ? events : events.filter((event) => event.source === source)
  const keys = scoped.map((event) => dateKey(event, timeZone)).filter((value): value is string => Boolean(value))
  const dates = scoped.map(safeDate).filter((value): value is Date => Boolean(value)).sort((a, b) => a.getTime() - b.getTime())
  const month = ranked(scoped.map((event) => monthKey(event, timeZone)).filter((value): value is string => Boolean(value)))[0]
  const hours = ranked(scoped.flatMap((event) => {
    if (!event.occurredAt || event.timestampPrecision !== 'instant') return []
    const date = safeDate(event)
    if (!date) return []
    return [Number(new Intl.DateTimeFormat('en-US', { timeZone, hour: '2-digit', hour12: false }).format(date)) % 24]
  }))[0]

  const items = new Map<string, TopItem>()
  for (const event of scoped) {
    if (!event.itemLabel) continue
    const label = event.itemLabel.trim()
    const existing = items.get(label) ?? { label, value: 0, durationMs: 0 }
    existing.value += 1
    existing.durationMs += event.durationMs ?? 0
    items.set(label, existing)
  }

  const limitations = new Set(scoped.flatMap((event) => event.provenance.limitations))
  if (scoped.some((event) => !event.occurredAt && !event.dateOnly)) limitations.add('Some records have no usable date.')

  return {
    source,
    eventCount: scoped.length,
    activeDays: new Set(keys).size,
    longestStreak: longestStreak(keys),
    durationMs: scoped.reduce((sum, event) => sum + Math.max(0, event.durationMs ?? 0), 0),
    topItems: [...items.values()].sort((a, b) => b.value - a.value || b.durationMs - a.durationMs || a.label.localeCompare(b.label)).slice(0, 5),
    peakMonth: month ? {
      label: new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(new Date(`${month[0]}-15T12:00:00Z`)),
      count: month[1],
    } : undefined,
    peakHour: hours ? { hour: hours[0], count: hours[1] } : undefined,
    dateMin: dates[0]?.toISOString(),
    dateMax: dates.at(-1)?.toISOString(),
    sampleSize: scoped.length,
    limitations: [...limitations],
  }
}

export const formatDuration = (milliseconds: number): string => {
  const hours = Math.floor(milliseconds / 3_600_000)
  const minutes = Math.round((milliseconds % 3_600_000) / 60_000)
  if (hours > 0) return `${hours.toLocaleString()}h ${minutes}m`
  return `${minutes.toLocaleString()}m`
}
