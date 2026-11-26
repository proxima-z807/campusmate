export const WEEKDAY_LABELS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
const WEEK_ORDER = ['日', '一', '二', '三', '四', '五', '六']

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n)
}

/** 本地时区安全的 YYYY-MM-DD */
export function formatDate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

export function parseDateStr(value: string): Date {
  const [y, m, d] = value.split('-').map((n) => Number(n))
  return new Date(y || 1970, (m || 1) - 1, d || 1)
}

export function todayStr(): string {
  return formatDate(new Date())
}

export function addDays(base: Date, n: number): Date {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate())
  d.setDate(d.getDate() + n)
  return d
}

/** 本周一 */
export function startOfWeek(base: Date): Date {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate())
  const offset = (d.getDay() + 6) % 7
  d.setDate(d.getDate() - offset)
  return d
}

/** 人类可读日期，如 “明天 · 周三” */
export function formatHumanDate(dateStr: string): string {
  const date = parseDateStr(dateStr)
  const now = new Date()
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const diff = Math.round((date.getTime() - base.getTime()) / 86400000)
  const wd = WEEKDAY_LABELS[date.getDay()]
  if (diff === 0) return `今天 · ${wd}`
  if (diff === 1) return `明天 · ${wd}`
  if (diff === 2) return `后天 · ${wd}`
  if (diff === -1) return `昨天 · ${wd}`
  if (diff > 2 && diff < 7) return wd
  return `${date.getMonth() + 1}月${date.getDate()}日 · ${wd}`
}

export interface CalendarCell {
  date: string
  day: number
  inMonth: boolean
  isToday: boolean
}

/** 生成 6×7 月历网格（周一开头） */
export function buildMonthGrid(year: number, month: number): CalendarCell[][] {
  const first = new Date(year, month, 1)
  const offset = (first.getDay() + 6) % 7
  const start = addDays(first, -offset)
  const today = todayStr()
  const cells: CalendarCell[] = []
  for (let i = 0; i < 42; i++) {
    const d = addDays(start, i)
    const date = formatDate(d)
    cells.push({
      date,
      day: d.getDate(),
      inMonth: d.getMonth() === month,
      isToday: date === today,
    })
  }
  const weeks: CalendarCell[][] = []
  for (let i = 0; i < 42; i += 7) weeks.push(cells.slice(i, i + 7))
  return weeks
}

/* ------------------------- 自然语言时间解析 ------------------------- */

const CN_DIGITS: Record<string, number> = {
  零: 0,
  一: 1,
  二: 2,
  两: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
  十: 10,
}

function cnToNumber(raw: string): number | null {
  if (/^\d+$/.test(raw)) return Number(raw)
  if (raw === '十') return 10
  if (raw.includes('十')) {
    const [a, b] = raw.split('十')
    const tens = a ? CN_DIGITS[a] ?? 0 : 1
    const ones = b ? CN_DIGITS[b] ?? 0 : 0
    return tens * 10 + ones
  }
  return CN_DIGITS[raw] ?? null
}

interface DateHit {
  date: string
  text: string
  hasDate: boolean
}

function extractDate(raw: string, base: Date): DateHit {
  const text = raw.replace(/：/g, ':')
  let m: RegExpMatchArray | null

  m = text.match(/大后天/)
  if (m) return { date: formatDate(addDays(base, 3)), text: m[0], hasDate: true }
  m = text.match(/后天/)
  if (m) return { date: formatDate(addDays(base, 2)), text: m[0], hasDate: true }
  m = text.match(/明天|明日|明早|明晚/)
  if (m) return { date: formatDate(addDays(base, 1)), text: m[0], hasDate: true }
  m = text.match(/今天|今日|今早|今晚/)
  if (m) return { date: formatDate(base), text: m[0], hasDate: true }

  m = text.match(/(上|下|这|本)?(?:周|星期|礼拜)([一二三四五六日天])/)
  if (m) {
    const label = m[2] === '天' ? '日' : m[2]
    const target = WEEK_ORDER.indexOf(label)
    let diff = target - base.getDay()
    if (m[1] === '下') diff += 7
    if (m[1] === '上') diff -= 7
    if (diff < 0 && m[1] !== '上') diff += 7
    return { date: formatDate(addDays(base, diff)), text: m[0], hasDate: true }
  }

  m = text.match(/(\d{1,2})\s*月\s*(\d{1,2})\s*[日号]?/)
  if (m) {
    const month = Number(m[1]) - 1
    const day = Number(m[2])
    const baseDay = new Date(base.getFullYear(), base.getMonth(), base.getDate())
    let date = new Date(base.getFullYear(), month, day)
    if (date.getTime() < baseDay.getTime()) date = new Date(base.getFullYear() + 1, month, day)
    return { date: formatDate(date), text: m[0], hasDate: true }
  }

  m = text.match(/(\d{1,2})\/(\d{1,2})/)
  if (m) {
    const month = Number(m[1]) - 1
    const day = Number(m[2])
    const baseDay = new Date(base.getFullYear(), base.getMonth(), base.getDate())
    let date = new Date(base.getFullYear(), month, day)
    if (date.getTime() < baseDay.getTime()) date = new Date(base.getFullYear() + 1, month, day)
    return { date: formatDate(date), text: m[0], hasDate: true }
  }

  m = text.match(/(\d+|一|二|两|三|四|五|六|七)\s*天(?:以)?后/)
  if (m) {
    const n = cnToNumber(m[1]) ?? 0
    return { date: formatDate(addDays(base, n)), text: m[0], hasDate: true }
  }

  return { date: formatDate(base), text: '', hasDate: false }
}

interface TimeHit {
  start?: string
  end?: string
  text: string
}

const PERIOD_SRC = '(上午|下午|中午|晚上|傍晚|凌晨|早上|早晨)'

function normalizeHour(hour: number, period?: string): number {
  if (!period) return hour
  if (period === '下午' || period === '晚上' || period === '傍晚') return hour < 12 ? hour + 12 : hour
  if (period === '中午') return hour > 0 && hour < 11 ? hour + 12 : hour
  if (period === '凌晨' && hour === 12) return 0
  return hour
}

function toHm(hour: number, minute: number): string {
  const h = ((hour % 24) + 24) % 24
  return `${pad2(h)}:${pad2(Math.max(0, Math.min(59, minute)))}`
}

function parseMinuteToken(raw?: string): number {
  if (!raw) return 0
  if (raw === '半') return 30
  const n = Number(raw.replace(/[分整]/g, ''))
  return Number.isFinite(n) ? n : 0
}

function extractTime(raw: string): TimeHit {
  const text = raw.replace(/：/g, ':')
  const CN_NUM_SRC = '(\\d{1,2}|[一二三四五六七八九十两]{1,3})'

  let m = text.match(
    new RegExp(
      `${PERIOD_SRC}?\\s*(\\d{1,2}):(\\d{2})\\s*(?:-|~|—|到|至)\\s*${PERIOD_SRC}?\\s*(\\d{1,2}):(\\d{2})`,
    ),
  )
  if (m) {
    return {
      start: toHm(normalizeHour(Number(m[2]), m[1]), Number(m[3])),
      end: toHm(normalizeHour(Number(m[5]), m[4] ?? m[1]), Number(m[6])),
      text: m[0],
    }
  }

  m = text.match(
    new RegExp(
      `${PERIOD_SRC}?\\s*${CN_NUM_SRC}\\s*[点时]\\s*(半|[0-5]?\\d分?)?\\s*(?:-|~|—|到|至)\\s*${PERIOD_SRC}?\\s*${CN_NUM_SRC}\\s*[点时]\\s*(半|[0-5]?\\d分?)?`,
    ),
  )
  if (m) {
    const h1 = cnToNumber(m[2]) ?? 0
    const h2 = cnToNumber(m[5]) ?? 0
    return {
      start: toHm(normalizeHour(h1, m[1]), parseMinuteToken(m[3])),
      end: toHm(normalizeHour(h2, m[4] ?? m[1]), parseMinuteToken(m[6])),
      text: m[0],
    }
  }

  m = text.match(new RegExp(`${PERIOD_SRC}?\\s*${CN_NUM_SRC}\\s*[点时]\\s*(半|[0-5]?\\d分?)?`))
  if (m) {
    const h = cnToNumber(m[2]) ?? 0
    return {
      start: toHm(normalizeHour(h, m[1]), parseMinuteToken(m[3])),
      text: m[0],
    }
  }

  return { text: '' }
}

function cleanupTitle(raw: string, removeParts: string[]): string {
  let text = raw
  for (const part of removeParts) {
    if (!part) continue
    text = text.split(part).join(' ')
  }
  text = text
    .replace(
      /^(?:帮我|帮忙|请你|请|麻烦|我想|我要|想要|需要|记得|提醒我|给我|把|将|在|于|安排|添加|新增|创建|建个|设置|每)+/g,
      '',
    )
    .replace(
      /(?:加入日历|加进日历|记到日历|放进日历|添加到日历|提醒我|一下|好吗|好不好|谢谢|辛苦|吧|呢|啊|呀|哦|呗|截止|之前|以前|左右)/g,
      ' ',
    )
    .replace(/^每\s*/g, '')
    .replace(/[，,。.；;！!？?、]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return text
}

export interface ParsedSchedule {
  title: string
  date: string
  startTime?: string
  endTime?: string
  hasTime: boolean
  hasDate: boolean
}

/** 从一句话里抽取「日期 + 时间段 + 任务名」 */
export function parseSchedule(raw: string, base: Date = new Date()): ParsedSchedule {
  const dateHit = extractDate(raw, base)
  const timeHit = extractTime(raw)
  const title = cleanupTitle(raw, [dateHit.text, timeHit.text]) || '未命名任务'
  return {
    title,
    date: dateHit.date,
    startTime: timeHit.start,
    endTime: timeHit.end,
    hasTime: Boolean(timeHit.start),
    hasDate: dateHit.hasDate,
  }
}

/** 解析一行课表文本，如「周一 08:00-09:40 高等数学 A101」 */
export function parseCourseLine(line: string, base: Date = new Date()): ParsedSchedule | null {
  const trimmed = line.trim()
  if (!trimmed || !/(?:周|星期|礼拜)[一二三四五六日天]/.test(trimmed)) return null
  const parsed = parseSchedule(trimmed, base)
  if (!parsed.title || /^\d+$/.test(parsed.title)) parsed.title = '课程'
  return parsed
}

export function formatTimeRange(start?: string, end?: string): string {
  if (!start) return '全天'
  return end ? `${start} - ${end}` : start
}

/** 排序用：把 "09:00" 变成分钟数 */
export function timeToMinutes(time?: string): number {
  if (!time) return 24 * 60
  const [h, m] = time.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}