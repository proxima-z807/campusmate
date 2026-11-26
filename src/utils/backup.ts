import type { CalendarEvent } from '@/types'

export interface BackupFile {
  app: 'campusmate'
  version: 1
  exported_at: number
  events: CalendarEvent[]
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const TIME_RE = /^\d{2}:\d{2}$/

export function buildBackup(events: CalendarEvent[]): string {
  const file: BackupFile = {
    app: 'campusmate',
    version: 1,
    exported_at: Date.now(),
    events,
  }
  return JSON.stringify(file, null, 2)
}

function normalizeEvent(raw: unknown): CalendarEvent | null {
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Record<string, unknown>
  const { id, title, date } = item
  if (typeof id !== 'string' || typeof title !== 'string' || typeof date !== 'string') return null
  if (!DATE_RE.test(date)) return null

  const hasStart = item.startTime !== undefined && item.startTime !== null
  const hasEnd = item.endTime !== undefined && item.endTime !== null
  if (hasStart && (typeof item.startTime !== 'string' || !TIME_RE.test(item.startTime))) return null
  if (hasEnd && (typeof item.endTime !== 'string' || !TIME_RE.test(item.endTime))) return null

  const event: CalendarEvent = {
    id,
    title,
    date,
    done: typeof item.done === 'boolean' ? item.done : false,
    createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
  }
  if (hasStart) event.startTime = item.startTime as string
  if (hasEnd) event.endTime = item.endTime as string
  if (typeof item.description === 'string') event.description = item.description
  if (typeof item.color === 'string') event.color = item.color
  return event
}

export function parseBackup(text: string): { ok: true; events: CalendarEvent[] } | { ok: false; error: string } {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { ok: false, error: '不是有效的 JSON 文件' }
  }

  let list: unknown[]
  if (Array.isArray(data)) {
    list = data
  } else if (data && typeof data === 'object' && Array.isArray((data as BackupFile).events)) {
    list = (data as BackupFile).events
  } else {
    return { ok: false, error: '文件中没有可识别的日程数据' }
  }

  const events: CalendarEvent[] = []
  for (const item of list) {
    const event = normalizeEvent(item)
    if (event) events.push(event)
  }

  if (events.length === 0) return { ok: false, error: '文件中没有可识别的日程数据' }
  return { ok: true, events }
}

export function downloadText(filename: string, content: string, mime?: string): void {
  const blob = new Blob([content], { type: mime ?? 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)
  URL.revokeObjectURL(url)
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;')
}

function toIcsDate(date: string): string {
  return date.replace(/-/g, '')
}

function toIcsDateTime(date: string, time: string): string {
  return `${toIcsDate(date)}T${time.replace(/:/g, '')}00`
}

export function buildIcs(events: CalendarEvent[]): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//CampusMate//CN',
    'CALSCALE:GREGORIAN',
  ]

  for (const event of events) {
    lines.push('BEGIN:VEVENT')
    lines.push(`UID:${event.id}@campusmate`)
    lines.push(`SUMMARY:${escapeIcsText(event.title)}`)
    if (event.startTime) {
      lines.push(`DTSTART:${toIcsDateTime(event.date, event.startTime)}`)
      if (event.endTime) lines.push(`DTEND:${toIcsDateTime(event.date, event.endTime)}`)
    } else {
      lines.push(`DTSTART;VALUE=DATE:${toIcsDate(event.date)}`)
    }
    if (event.description) lines.push(`DESCRIPTION:${escapeIcsText(event.description)}`)
    lines.push('END:VEVENT')
  }

  lines.push('END:VCALENDAR')
  return `${lines.join('\r\n')}\r\n`
}