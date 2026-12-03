import { unzipSync } from 'fflate'
import { dedupeEvents } from '../core/analytics'
import type { ImportReport, ImportResult, NormalizedEvent, SourceId } from '../types'

const MAX_COMPRESSED_BYTES = 80 * 1024 * 1024
const MAX_EXPANDED_BYTES = 250 * 1024 * 1024
const MAX_FILES = 200
const VERSION = '1.0.0'

const hash = (input: string): string => {
  let value = 2166136261
  for (let index = 0; index < input.length; index += 1) {
    value ^= input.charCodeAt(index)
    value = Math.imul(value, 16777619)
  }
  return (value >>> 0).toString(36)
}

const normalizeDate = (value: unknown): string | undefined => {
  if (typeof value === 'number') {
    const date = new Date(value < 10_000_000_000 ? value * 1000 : value)
    return Number.isNaN(date.getTime()) ? undefined : date.toISOString()
  }
  if (typeof value !== 'string' || !value.trim()) return undefined
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString()
}

const makeEvent = (
  source: SourceId,
  filename: string,
  importId: string,
  index: number,
  data: Partial<NormalizedEvent> & Pick<NormalizedEvent, 'eventType'>,
): NormalizedEvent => {
  const identity = [source, data.eventType, data.occurredAt, data.dateOnly, data.itemLabel, data.durationMs, index].join('|')
  return {
    id: data.id ?? `${source}-${hash(identity)}`,
    source,
    eventType: data.eventType,
    occurredAt: data.occurredAt,
    dateOnly: data.dateOnly,
    timestampPrecision: data.occurredAt ? 'instant' : data.dateOnly ? 'date' : 'unknown',
    durationMs: data.durationMs,
    itemId: data.itemId,
    itemLabel: data.itemLabel,
    categoryTags: data.categoryTags,
    attributes: data.attributes,
    provenance: {
      importId,
      adapterVersion: VERSION,
      sourceFile: filename,
      recordIndex: index,
      certainty: 'measured',
      limitations: data.provenance?.limitations ?? [],
    },
  }
}

const parseCsvRows = (text: string): Record<string, string>[] => {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (char === '"') {
      if (quoted && text[index + 1] === '"') {
        cell += '"'
        index += 1
      } else quoted = !quoted
    } else if (char === ',' && !quoted) {
      row.push(cell)
      cell = ''
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && text[index + 1] === '\n') index += 1
      row.push(cell)
      if (row.some((value) => value.trim())) rows.push(row)
      row = []
      cell = ''
    } else cell += char
  }
  row.push(cell)
  if (row.some((value) => value.trim())) rows.push(row)
  const headers = rows.shift()?.map((header) => header.trim().replace(/^\uFEFF/, '')) ?? []
  return rows.map((values) => Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ''])))
}

const pick = (record: Record<string, unknown>, candidates: string[]): unknown => {
  const normalized = new Map(Object.entries(record).map(([key, value]) => [key.toLowerCase().replace(/[^a-z0-9]/g, ''), value]))
  for (const candidate of candidates) {
    const value = normalized.get(candidate.toLowerCase().replace(/[^a-z0-9]/g, ''))
    if (value !== undefined && value !== '') return value
  }
  return undefined
}

const flattenObjects = (value: unknown, result: Record<string, unknown>[] = []): Record<string, unknown>[] => {
  if (Array.isArray(value)) value.forEach((item) => flattenObjects(item, result))
  else if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>
    const looksLikeEvent = ['time', 'timestamp', 'date', 'endTime', 'create_time', 'played_at', 'title'].some((key) => key in record)
    if (looksLikeEvent) result.push(record)
    else Object.values(record).forEach((item) => flattenObjects(item, result))
  }
  return result
}

const parseChatGpt = (json: unknown, filename: string, importId: string): NormalizedEvent[] => {
  const conversations = Array.isArray(json) ? json : (json && typeof json === 'object' && Array.isArray((json as Record<string, unknown>).conversations) ? (json as { conversations: unknown[] }).conversations : [])
  const events: NormalizedEvent[] = []
  conversations.forEach((conversationValue, conversationIndex) => {
    if (!conversationValue || typeof conversationValue !== 'object') return
    const conversation = conversationValue as Record<string, unknown>
    const mapping = conversation.mapping && typeof conversation.mapping === 'object' ? conversation.mapping as Record<string, Record<string, unknown>> : {}
    const currentNode = typeof conversation.current_node === 'string' ? conversation.current_node : undefined
    const activeIds = new Set<string>()
    if (currentNode && mapping[currentNode]) {
      let cursor: string | undefined = currentNode
      while (cursor && mapping[cursor] && !activeIds.has(cursor)) {
        activeIds.add(cursor)
        cursor = typeof mapping[cursor].parent === 'string' ? mapping[cursor].parent as string : undefined
      }
    } else Object.keys(mapping).forEach((id) => activeIds.add(id))

    activeIds.forEach((nodeId) => {
      const node = mapping[nodeId]
      const message = node?.message && typeof node.message === 'object' ? node.message as Record<string, unknown> : null
      if (!message) return
      const author = message.author && typeof message.author === 'object' ? (message.author as Record<string, unknown>).role : undefined
      if (author !== 'user') return
      const content = message.content && typeof message.content === 'object' ? message.content as Record<string, unknown> : {}
      const parts = Array.isArray(content.parts) ? content.parts.filter((part): part is string => typeof part === 'string') : []
      const text = parts.join(' ').trim()
      const occurredAt = normalizeDate(message.create_time ?? conversation.create_time)
      events.push(makeEvent('chatgpt', filename, importId, events.length, {
        id: typeof message.id === 'string' ? `chatgpt-${message.id}` : undefined,
        eventType: 'user_message',
        occurredAt,
        itemLabel: typeof conversation.title === 'string' ? conversation.title : 'Untitled conversation',
        attributes: { wordCount: text ? text.split(/\s+/).length : 0, conversationIndex },
        provenance: { limitations: ['Topics are inferred only from local labels; raw message text is not retained.'] } as NormalizedEvent['provenance'],
      }))
    })
  })
  return events
}

const parseSpotify = (json: unknown, filename: string, importId: string): NormalizedEvent[] => {
  const records = flattenObjects(json)
  return records.flatMap((record, index) => {
    const occurredAt = normalizeDate(pick(record, ['endTime', 'ts', 'played_at', 'timestamp']))
    const track = pick(record, ['trackName', 'master_metadata_track_name', 'track', 'episode_name'])
    const artist = pick(record, ['artistName', 'master_metadata_album_artist_name', 'artist'])
    const duration = Number(pick(record, ['msPlayed', 'ms_played', 'durationMs']) ?? 0)
    if (!occurredAt && !track) return []
    return [makeEvent('spotify', filename, importId, index, {
      eventType: 'stream', occurredAt,
      durationMs: Number.isFinite(duration) && duration >= 0 ? duration : undefined,
      itemLabel: [artist, track].filter((value) => typeof value === 'string').join(' — ') || 'Unknown track',
    })]
  })
}

const parseYoutubeJson = (json: unknown, filename: string, importId: string): NormalizedEvent[] => flattenObjects(json).flatMap((record, index) => {
  const occurredAt = normalizeDate(pick(record, ['time', 'timestamp', 'date']))
  const titleRaw = pick(record, ['title', 'name'])
  const title = typeof titleRaw === 'string' ? titleRaw.replace(/^Watched\s+/i, '').trim() : undefined
  if (!occurredAt && !title) return []
  return [makeEvent('youtube', filename, importId, index, { eventType: 'view', occurredAt, itemLabel: title ?? 'Unknown video', provenance: { limitations: ['Watch duration is not present in standard activity exports.'] } as NormalizedEvent['provenance'] })]
})

const parseYoutubeHtml = (html: string, filename: string, importId: string): NormalizedEvent[] => {
  const blocks = html.match(/<div[^>]+class=["'][^"']*outer-cell[^"']*["'][^>]*>[\s\S]*?<\/div>\s*<\/div>/gi) ?? []
  return blocks.flatMap((block, index) => {
    const safe = block.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '')
    const text = safe.replace(/<br\s*\/?\s*>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim()
    const titleMatch = text.match(/Watched\s+(.+?)(?:\s{2,}|\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b)/i)
    const dateMatch = text.match(/(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2},\s+\d{4}(?:,?\s+\d{1,2}:\d{2}:\d{2}\s+[AP]M\s+\w+)?/i)
    if (!titleMatch && !dateMatch) return []
    return [makeEvent('youtube', filename, importId, index, { eventType: 'view', occurredAt: normalizeDate(dateMatch?.[0]), itemLabel: titleMatch?.[1]?.trim() ?? 'YouTube view', provenance: { limitations: ['Watch duration is not present in standard activity exports.'] } as NormalizedEvent['provenance'] })]
  })
}

const parseCsvSource = (text: string, source: SourceId, filename: string, importId: string): NormalizedEvent[] => {
  const records = parseCsvRows(text)
  return records.flatMap((record, index) => {
    const occurredAt = normalizeDate(pick(record, ['Date', 'Time', 'Timestamp', 'Start Time', 'Last Updated', 'Contribution Date']))
    const dateOnlyValue = pick(record, ['Date'])
    const dateOnly = !occurredAt && typeof dateOnlyValue === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateOnlyValue) ? dateOnlyValue : undefined
    const label = pick(record, source === 'netflix' ? ['Title', 'Profile Name'] : source === 'github' ? ['Repository', 'Title', 'Type'] : ['Title', 'Name', 'Item', 'Label', 'Repository'])
    const durationValue = Number(pick(record, ['msPlayed', 'ms_played', 'Duration Ms', 'Duration']) ?? 0)
    if (!occurredAt && !dateOnly && !label) return []
    const limitations = source === 'netflix' ? ['Netflix viewing activity CSV does not include watch duration or completion.'] : []
    return [makeEvent(source, filename, importId, index, {
      eventType: source === 'netflix' ? 'view' : source === 'github' ? 'contribution' : 'record',
      occurredAt,
      dateOnly,
      durationMs: Number.isFinite(durationValue) && durationValue > 0 ? durationValue : undefined,
      itemLabel: typeof label === 'string' && label.trim() ? label.trim() : `${source} record`,
      provenance: { limitations } as NormalizedEvent['provenance'],
    })]
  })
}

const parseGenericJson = (json: unknown, source: SourceId, filename: string, importId: string): NormalizedEvent[] => flattenObjects(json).flatMap((record, index) => {
  const occurredAt = normalizeDate(pick(record, ['timestamp', 'time', 'date', 'createdAt', 'created_at', 'endTime', 'ts']))
  const labelValue = pick(record, ['title', 'name', 'label', 'item', 'repository'])
  if (!occurredAt && !labelValue) return []
  return [makeEvent(source, filename, importId, index, { eventType: 'record', occurredAt, itemLabel: typeof labelValue === 'string' ? labelValue : `${source} record` })]
})

const parseSingle = (bytes: Uint8Array, filename: string, source: SourceId, importId: string): NormalizedEvent[] => {
  const lower = filename.toLowerCase()
  const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes)
  if (lower.endsWith('.csv')) return parseCsvSource(text, source, filename, importId)
  if (lower.endsWith('.html') || lower.endsWith('.htm')) return source === 'youtube' ? parseYoutubeHtml(text, filename, importId) : []
  if (!lower.endsWith('.json')) return []
  const json = JSON.parse(text) as unknown
  if (source === 'chatgpt') return parseChatGpt(json, filename, importId)
  if (source === 'spotify') return parseSpotify(json, filename, importId)
  if (source === 'youtube') return parseYoutubeJson(json, filename, importId)
  return parseGenericJson(json, source, filename, importId)
}

export const parseImport = (buffer: ArrayBuffer, filename: string, source: SourceId): ImportResult => {
  if (buffer.byteLength > MAX_COMPRESSED_BYTES) throw new Error('This file is larger than the 80 MB local import limit.')
  const importId = `import-${Date.now().toString(36)}-${hash(filename)}`
  const warnings: string[] = []
  let rawEvents: NormalizedEvent[] = []

  if (filename.toLowerCase().endsWith('.zip')) {
    const archive = unzipSync(new Uint8Array(buffer), { filter: (file) => !file.name.startsWith('__MACOSX/') })
    const entries = Object.entries(archive)
    if (entries.length > MAX_FILES) throw new Error(`Archive contains ${entries.length} files; the safety limit is ${MAX_FILES}.`)
    let expanded = 0
    for (const [path, bytes] of entries) {
      if (path.startsWith('/') || path.split('/').includes('..')) throw new Error('Archive contains an unsafe path and was rejected.')
      expanded += bytes.byteLength
      if (expanded > MAX_EXPANDED_BYTES) throw new Error('Expanded archive exceeds the 250 MB safety limit.')
      if (!/\.(json|csv|html?)$/i.test(path)) continue
      try {
        rawEvents.push(...parseSingle(bytes, path, source, importId))
      } catch {
        warnings.push(`Skipped unsupported or malformed file: ${path.split('/').at(-1)}`)
      }
    }
  } else {
    rawEvents = parseSingle(new Uint8Array(buffer), filename, source, importId)
  }

  const { events, duplicates } = dedupeEvents(rawEvents)
  const dates = events.map((event) => event.occurredAt ?? event.dateOnly).filter((value): value is string => Boolean(value)).sort()
  if (events.length === 0) warnings.push('No supported records were found. Check the platform and export format.')
  const report: ImportReport = {
    id: importId,
    source,
    importedAt: new Date().toISOString(),
    valid: events.length,
    skipped: Math.max(0, rawEvents.length - events.length),
    duplicates,
    dateMin: dates[0],
    dateMax: dates.at(-1),
    warnings,
    availableMetrics: ['event count', 'active days', 'streak', 'top items', ...(events.some((event) => event.durationMs !== undefined) ? ['duration'] : [])],
    filename,
  }
  return { events, report }
}
