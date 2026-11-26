import { addDays, formatDate, parseDateStr } from '@/utils/dateParser'

export interface InsightsFocusDay {
  date: string // YYYY-MM-DD
  minutes: number // 整数 >= 0
  completed: number // 整数 >= 0
}

export interface InsightsTag {
  tag: string
  count: number
}

export interface InsightsInput {
  history: Record<string, { completed?: number; minutes?: number }>
  events: Array<{ date: string; startTime?: string; endTime?: string; done?: boolean }>
  favoriteTags: string[]
  today: string // YYYY-MM-DD
  focusGoalMinutes?: number // 每日专注目标，默认 120
}

export interface InsightsData {
  focusDays: InsightsFocusDay[]
  weekTrend: InsightsFocusDay[]
  weekMinutes: number
  prevWeekMinutes: number
  weekDeltaPct: number
  totalMinutes: number
  todayMinutes: number
  streakDays: number
  bestDay: { date: string; minutes: number } | null
  heatMax: number
  focusScore: number
  schedule: {
    total: number
    done: number
    pending: number
    rate: number
    weekTotal: number
    weekDone: number
    weekRate: number
  }
  tags: InsightsTag[]
  headline: string
  tips: string[]
}

const DEFAULT_FOCUS_GOAL = 120
const FOCUS_WINDOW_DAYS = 14
const WEEK_DAYS = 7
const STREAK_SCAN_LIMIT = 3650
const FALLBACK_TIPS = ['保持每天一个番茄，学习曲线会自己浮出来。', '把洞察里的数字截图放进周报，复盘会更有说服力。']

function toNonNegativeInt(value: unknown): number {
  const n = Math.round(Number(value))
  return Number.isFinite(n) && n > 0 ? n : 0
}

function pct(part: number, whole: number): number {
  return whole === 0 ? 0 : Math.min(100, Math.round((part / whole) * 100))
}

function buildTags(favoriteTags: string[]): InsightsTag[] {
  const buckets = new Map<string, InsightsTag>()
  for (const raw of favoriteTags) {
    const tag = typeof raw === 'string' ? raw.trim() : ''
    if (!tag) continue
    const key = tag.toLowerCase()
    const hit = buckets.get(key)
    if (hit) hit.count += 1
    else buckets.set(key, { tag, count: 1 })
  }
  return [...buckets.values()]
    .sort((a, b) => b.count - a.count || (a.tag < b.tag ? -1 : a.tag > b.tag ? 1 : 0))
    .slice(0, 6)
}

export function heatLevel(minutes: number, max: number): 0 | 1 | 2 | 3 | 4 {
  const value = toNonNegativeInt(minutes)
  if (value === 0) return 0
  const ceiling = toNonNegativeInt(max) || 1
  const level = Math.ceil((Math.min(value, ceiling) / ceiling) * 4)
  return Math.min(4, Math.max(1, level)) as 1 | 2 | 3 | 4
}

export function buildInsights(input: InsightsInput): InsightsData {
  const history = input.history ?? {}
  const events = Array.isArray(input.events) ? input.events : []
  const favoriteTags = Array.isArray(input.favoriteTags) ? input.favoriteTags : []
  const today = typeof input.today === 'string' && input.today ? input.today : formatDate(new Date())
  const goalRaw = Number(input.focusGoalMinutes)
  const goal = Number.isFinite(goalRaw) && goalRaw >= 0 ? Math.round(goalRaw) : DEFAULT_FOCUS_GOAL
  const todayDate = parseDateStr(today)

  const focusDays: InsightsFocusDay[] = []
  for (let i = FOCUS_WINDOW_DAYS - 1; i >= 0; i--) {
    const date = formatDate(addDays(todayDate, -i))
    const entry = history[date]
    focusDays.push({
      date,
      minutes: toNonNegativeInt(entry?.minutes),
      completed: toNonNegativeInt(entry?.completed),
    })
  }

  const weekTrend = focusDays.slice(FOCUS_WINDOW_DAYS - WEEK_DAYS)
  const prevDays = focusDays.slice(0, FOCUS_WINDOW_DAYS - WEEK_DAYS)
  const weekMinutes = weekTrend.reduce((sum, d) => sum + d.minutes, 0)
  const prevWeekMinutes = prevDays.reduce((sum, d) => sum + d.minutes, 0)
  const weekDeltaPct =
    prevWeekMinutes === 0 ? 0 : Math.round(((weekMinutes - prevWeekMinutes) / prevWeekMinutes) * 100)
  const totalMinutes = Object.values(history).reduce((sum, e) => sum + toNonNegativeInt(e?.minutes), 0)

  const weekDates = new Set(weekTrend.map((d) => d.date))
  const minutesByDate = new Map(focusDays.map((d) => [d.date, d.minutes]))

  let streakDays = 0
  const todayMinutes = minutesByDate.get(today) ?? 0
  if (todayMinutes > 0) {
    for (let i = 0; i < STREAK_SCAN_LIMIT; i++) {
      const date = formatDate(addDays(todayDate, -i))
      if (toNonNegativeInt(history[date]?.minutes) > 0) streakDays += 1
      else break
    }
  } else {
    for (let i = 1; i <= STREAK_SCAN_LIMIT; i++) {
      const date = formatDate(addDays(todayDate, -i))
      if (toNonNegativeInt(history[date]?.minutes) > 0) streakDays += 1
      else break
    }
  }

  let bestDay: { date: string; minutes: number } | null = null
  for (const day of focusDays) {
    if (day.minutes <= 0) continue
    if (!bestDay || day.minutes > bestDay.minutes) bestDay = { date: day.date, minutes: day.minutes }
  }

  const heatMax = Math.max(1, ...focusDays.map((d) => d.minutes))
  const focusScore =
    goal * 7 === 0 ? 0 : Math.min(100, Math.round((weekMinutes / (goal * 7)) * 100))

  const total = events.length
  const done = events.filter((e) => e.done === true).length
  const weekEvents = events.filter((e) => weekDates.has(e.date))
  const weekDone = weekEvents.filter((e) => e.done === true).length

  const schedule = {
    total,
    done,
    pending: Math.max(0, total - done),
    rate: pct(done, total),
    weekTotal: weekEvents.length,
    weekDone,
    weekRate: pct(weekDone, weekEvents.length),
  }

  const tags = buildTags(favoriteTags)
  const hasAnyFocus = Object.values(history).some((e) => toNonNegativeInt(e?.minutes) > 0)

  let headline: string
  if (!hasAnyFocus) {
    headline = '还没有专注记录，跑完一个番茄就会生成洞察。'
  } else if (weekMinutes > prevWeekMinutes) {
    headline = `本周专注 ${weekMinutes} 分钟，比前 7 天多 ${Math.abs(weekDeltaPct)}%，日程完成率 ${schedule.rate}%。`
  } else {
    headline = `本周专注 ${weekMinutes} 分钟，比前 7 天少 ${Math.abs(weekDeltaPct)}%，日程完成率 ${schedule.rate}%。`
  }

  const candidates: string[] = []
  if (streakDays >= 3) candidates.push(`已连续 ${streakDays} 天保持专注，别让节奏断掉。`)
  if (schedule.weekRate < 50 && schedule.weekTotal > 0)
    candidates.push('本周还有未完成日程，先去「今日待办」挑一件最小的开始。')
  if (tags.length === 0) candidates.push('还没有收藏赛事，去「竞赛库」收藏 2 个方向，洞察会更有针对性。')
  if (weekMinutes === 0) candidates.push('可以开一个 25 分钟番茄，把「今日待办」第一项做掉。')

  const tips = candidates.slice(0, 2)
  for (const fallback of FALLBACK_TIPS) {
    if (tips.length >= 2) break
    tips.push(fallback)
  }

  return {
    focusDays,
    weekTrend,
    weekMinutes,
    prevWeekMinutes,
    weekDeltaPct,
    totalMinutes,
    todayMinutes,
    streakDays,
    bestDay,
    heatMax,
    focusScore,
    schedule,
    tags,
    headline,
    tips,
  }
}