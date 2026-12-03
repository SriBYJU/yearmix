import type { NormalizedEvent, SourceId } from '../types'

const items: Record<Exclude<SourceId, 'generic' | 'github'>, string[]> = {
  chatgpt: ['College planning', 'Coding projects', 'SAT practice', 'Research writing'],
  spotify: ['Night Drive', 'Paper Planes', 'Open Window', 'After Hours'],
  youtube: ['Design breakdown', 'Calculus lesson', 'Product documentary', 'Pickleball match'],
  netflix: ['The Long Game', 'Signal', 'Halfway Home', 'Northbound'],
}

export const buildDemoEvents = (): NormalizedEvent[] => {
  const sources = Object.keys(items) as (keyof typeof items)[]
  const events: NormalizedEvent[] = []
  for (let day = 0; day < 220; day += 1) {
    const date = new Date(Date.UTC(2026, 0, 1 + day, 12 + (day % 9)))
    const source = sources[day % sources.length]
    const count = 1 + ((day * 7) % 4)
    for (let index = 0; index < count; index += 1) {
      const itemLabel = items[source][(day + index) % items[source].length]
      events.push({
        id: `demo-${source}-${day}-${index}`,
        source,
        eventType: source === 'chatgpt' ? 'user_message' : source === 'spotify' ? 'stream' : 'view',
        occurredAt: new Date(date.getTime() + index * 3_600_000).toISOString(),
        timestampPrecision: 'instant',
        durationMs: source === 'spotify' ? 160_000 + ((day + index) % 80) * 1_000 : undefined,
        itemLabel,
        provenance: {
          importId: 'sample-demo',
          adapterVersion: 'demo-1',
          sourceFile: 'clearly-labeled-sample-data',
          certainty: 'measured',
          limitations: ['This is fictional sample data for the interactive demo.'],
        },
      })
    }
  }
  return events
}
