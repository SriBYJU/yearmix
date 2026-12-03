import { parseImport } from '../adapters'
import type { SourceId } from '../types'

interface ImportMessage {
  id: string
  buffer: ArrayBuffer
  filename: string
  source: SourceId
}

self.onmessage = (event: MessageEvent<ImportMessage>) => {
  const { id, buffer, filename, source } = event.data
  try {
    const result = parseImport(buffer, filename, source)
    self.postMessage({ id, ok: true, result })
  } catch (error) {
    self.postMessage({ id, ok: false, error: error instanceof Error ? error.message : 'The file could not be parsed.' })
  }
}

export {}
