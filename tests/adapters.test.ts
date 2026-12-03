import { describe, expect, it } from 'vitest'
import { parseImport } from '../src/adapters'

const encode = (value: string) => new TextEncoder().encode(value).buffer

describe('local adapters', () => {
  it('parses Netflix viewing activity without inventing duration', () => {
    const csv = 'Title,Date\nThe Long Game,12/1/2026\nSignal,12/2/2026\n'
    const result = parseImport(encode(csv), 'ViewingActivity.csv', 'netflix')
    expect(result.events).toHaveLength(2)
    expect(result.events[0].itemLabel).toBe('The Long Game')
    expect(result.events[0].durationMs).toBeUndefined()
    expect(result.report.availableMetrics).not.toContain('duration')
  })

  it('counts only the active ChatGPT branch', () => {
    const json = JSON.stringify([{
      title: 'Planning', current_node: 'current', mapping: {
        root: { parent: null, message: null },
        old: { parent: 'root', message: { id: 'old-message', author: { role: 'user' }, create_time: 1764547200, content: { parts: ['old branch'] } } },
        current: { parent: 'root', message: { id: 'current-message', author: { role: 'user' }, create_time: 1764633600, content: { parts: ['active branch'] } } },
      },
    }])
    const result = parseImport(encode(json), 'conversations.json', 'chatgpt')
    expect(result.events).toHaveLength(1)
    expect(result.events[0].id).toBe('chatgpt-current-message')
  })

  it('sums only actual Spotify milliseconds', () => {
    const json = JSON.stringify([
      { endTime: '2026-12-01 12:00', artistName: 'Artist', trackName: 'Track', msPlayed: 120000 },
      { endTime: '2026-12-01 12:04', artistName: 'Artist', trackName: 'Track', msPlayed: 180000 },
    ])
    const result = parseImport(encode(json), 'StreamingHistory0.json', 'spotify')
    expect(result.events.map((item) => item.durationMs)).toEqual([120000, 180000])
    expect(result.report.availableMetrics).toContain('duration')
  })

  it('rejects over-limit inputs before parsing', () => {
    const oversized = new ArrayBuffer(80 * 1024 * 1024 + 1)
    expect(() => parseImport(oversized, 'large.json', 'generic')).toThrow(/80 MB/)
  })
})
