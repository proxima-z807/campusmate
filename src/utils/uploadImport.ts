import type { CompetitionItem } from '@/types'
import { parseCourseLine } from '@/utils/dateParser'

export type ImportKind = 'competition' | 'schedule'

/** 上传文件大小上限 */
export const MAX_IMPORT_BYTES = 1024 * 1024

type CompetitionField = 'name' | 'time' | 'tags' | 'suitable' | 'link' | 'description'

const FIELD_ALIASES: Record<CompetitionField, string[]> = {
  name: ['name', 'title', '竞赛名称', '名称', '赛事'],
  time: ['time', '时间', '赛程'],
  tags: ['tags', 'direction', '方向', '标签'],
  suitable: ['suitable', '年级', '适合年级'],
  link: ['link', 'url', '官网', '链接'],
  description: ['description', '简介', '描述', '备注'],
}

/** 无表头时的列序：名称,时间,方向,链接,简介 */
const COLUMN_ORDER: CompetitionField[] = ['name', 'time', 'tags', 'link', 'description']
const COLUMN_FIELDS = Object.keys(FIELD_ALIASES) as CompetitionField[]
const DEFAULT_SUITABLE = ['大一', '大二', '大三', '大四']
const DEFAULT_TAGS = ['综合']

function normalizeKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, '')
}

function matchField(cell: string): CompetitionField | null {
  const key = normalizeKey(cell)
  if (!key) return null
  for (const field of COLUMN_FIELDS) {
    if (FIELD_ALIASES[field].some((alias) => normalizeKey(alias) === key)) return field
  }
  return null
}

function toText(value: unknown): string {
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number') return String(value)
  if (Array.isArray(value)) {
    return value
      .filter((item) => typeof item === 'string' || typeof item === 'number')
      .map((item) => String(item).trim())
      .filter(Boolean)
      .join('、')
  }
  return ''
}

function toList(value: unknown): string[] {
  const split = (text: string): string[] =>
    text
      .split(/[,，、;；/]/)
      .map((item) => item.trim())
      .filter(Boolean)
  if (Array.isArray(value)) {
    return value.flatMap((item) => split(toText(item)))
  }
  return split(toText(value))
}

function buildItem(fields: Partial<Record<CompetitionField, unknown>>, index: number): CompetitionItem | null {
  const name = toText(fields.name)
  if (!name) return null
  const tags = toList(fields.tags)
  const suitable = toList(fields.suitable)
  const item: CompetitionItem = {
    id: `custom-${Date.now()}-${index}`,
    name,
    time: toText(fields.time),
    suitable: suitable.length ? suitable : [...DEFAULT_SUITABLE],
    tags: tags.length ? tags : [...DEFAULT_TAGS],
    link: toText(fields.link),
    custom: true,
  }
  const description = toText(fields.description)
  if (description) item.description = description
  return item
}

function pickValue(record: Record<string, unknown>, field: CompetitionField): unknown {
  for (const alias of FIELD_ALIASES[field]) {
    const target = normalizeKey(alias)
    for (const [key, value] of Object.entries(record)) {
      if (normalizeKey(key) === target) return value
    }
  }
  return undefined
}

function parseCompetitionJson(text: string): CompetitionItem[] {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return []
  }

  let list: unknown[] = []
  if (Array.isArray(parsed)) {
    list = parsed
  } else if (parsed && typeof parsed === 'object') {
    const nested = (parsed as { competitions?: unknown }).competitions
    if (Array.isArray(nested)) list = nested
  }

  const items: CompetitionItem[] = []
  let index = 0
  for (const raw of list) {
    if (!raw || typeof raw !== 'object') continue
    const record = raw as Record<string, unknown>
    const fields: Partial<Record<CompetitionField, unknown>> = {}
    for (const field of COLUMN_FIELDS) fields[field] = pickValue(record, field)
    const item = buildItem(fields, index)
    if (item) {
      items.push(item)
      index += 1
    }
  }
  return items
}

/** 支持双引号包裹与 "" 转义的简单 CSV 行切分 */
function splitCsvLine(line: string): string[] {
  const cells: string[] = []
  let current = ''
  let quoted = false
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i]
    if (quoted) {
      if (char === '"') {
        if (line[i + 1] === '"') {
          current += '"'
          i += 1
        } else {
          quoted = false
        }
      } else {
        current += char
      }
      continue
    }
    if (char === '"') {
      quoted = true
    } else if (char === ',') {
      cells.push(current)
      current = ''
    } else {
      current += char
    }
  }
  cells.push(current)
  return cells.map((cell) => cell.trim())
}

function splitLoose(line: string): string[] {
  if (line.includes('|')) return line.split('|').map((cell) => cell.trim())
  if (line.includes('\t')) return line.split('\t').map((cell) => cell.trim())
  return splitCsvLine(line)
}

function parseCompetitionRows(text: string, csvMode: boolean): CompetitionItem[] {
  const rows = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
  if (rows.length === 0) return []

  const split = (line: string): string[] => (csvMode ? splitCsvLine(line) : splitLoose(line))
  const headerCells = split(rows[0]).map((cell) => matchField(cell))
  const recognized = headerCells.filter((field): field is CompetitionField => field !== null)
  const hasHeader = recognized.length >= 2
  const columns: (CompetitionField | null)[] = hasHeader ? headerCells : COLUMN_ORDER
  const body = hasHeader ? rows.slice(1) : rows

  const items: CompetitionItem[] = []
  let index = 0
  for (const row of body) {
    const cells = split(row)
    if (cells.every((cell) => !cell)) continue
    const fields: Partial<Record<CompetitionField, unknown>> = {}
    cells.forEach((cell, column) => {
      const field = columns[column]
      if (field) fields[field] = cell
    })
    const item = buildItem(fields, index)
    if (item) {
      items.push(item)
      index += 1
    }
  }
  return items
}

/** 按扩展名/内容识别 JSON、CSV、TXT 的竞赛清单，无法识别返回 [] */
export function parseCompetitionText(text: string, fileName: string): CompetitionItem[] {
  if (!text || !text.trim()) return []
  const trimmed = text.trim()
  const ext = (fileName.split('.').pop() ?? '').toLowerCase()
  if (ext === 'json' || trimmed.startsWith('[') || trimmed.startsWith('{')) {
    return parseCompetitionJson(trimmed)
  }
  const csvMode = !(trimmed.includes('|') || trimmed.includes('\t'))
  return parseCompetitionRows(trimmed, csvMode)
}

export interface ImportedScheduleRow {
  title: string
  date: string
  startTime?: string
  endTime?: string
  description?: string
  color?: string
}

/** 逐行解析课表，如「周一 08:00-09:40 高等数学」 */
export function parseScheduleText(text: string): ImportedScheduleRow[] {
  if (!text) return []
  const rows: ImportedScheduleRow[] = []
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line) continue
    const parsed = parseCourseLine(line)
    if (!parsed) continue
    const row: ImportedScheduleRow = {
      title: parsed.title,
      date: parsed.date,
      description: line,
      color: 'blue',
    }
    if (parsed.startTime) row.startTime = parsed.startTime
    if (parsed.endTime) row.endTime = parsed.endTime
    rows.push(row)
  }
  return rows
}