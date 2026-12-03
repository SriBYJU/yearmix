import { describe, expect, it } from 'vitest'
import { computeMetrics, dedupeEvents, filterPeriod } from '../src/core/analytics'
import type { NormalizedEvent } from '../src/types'

const event = (id: string, date: string, label = 'Alpha', durationMs?: number): NormalizedEvent => ({
  id,
  source: 'spotify',
  eventType: 'stream',
  occurredAt: date,
  timestampPrecision: 'instant',
  itemLabel: label,
  durationMs,
  provenance: { importId: 'fixture', adapterVersion: 'test', sourceFile: 'fixture.json', certainty: 'measured', limitations: [] },
})

describe('analytics', () => {
  it('deduplicates only matching event identities', () => {
    const first = event('same', '2026-01-01T12:00:00Z')
    const second = { ...first }
    const repeatedPlay = event('different', '2026-01-01T12:00:00Z')
    const result = dedupeEvents([first, second, repeatedPlay])
    expect(result.events).toHaveLength(2)
    expect(result.duplicates).toBe(1)
  })

  it('calculates measured duration, streak and top items', () => {
    const events = [
      event('1', '2026-02-01T12:00:00Z', 'Alpha', 60_000),
      event('2', '2026-02-02T12:00:00Z', 'Alpha', 90_000),
      event('3', '2026-02-03T12:00:00Z', 'Beta', 30_000),
      event('4', '2026-02-05T12:00:00Z', 'Beta'),
    ]
    const metrics = computeMetrics(events, 'combined', 'UTC')
    expect(metrics.eventCount).toBe(4)
    expect(metrics.activeDays).toBe(4)
    expect(metrics.longestStreak).toBe(3)
    expect(metrics.durationMs).toBe(180_000)
    expect(metrics.topItems[0]).toMatchObject({ label: 'Alpha', value: 2 })
  })

  it('uses inclusive user-facing date filters', () => {
    const events = [event('1', '2026-03-01T05:00:00Z'), event('2', '2026-03-02T05:00:00Z')]
    expect(filterPeriod(events, '2026-03-02', '2026-03-02').map((item) => item.id)).toEqual(['2'])
  })
})
