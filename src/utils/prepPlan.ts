import type { CalendarEvent, CompetitionItem } from '@/types'
import { addDays, formatDate, parseDateStr, todayStr } from '@/utils/dateParser'
import { summarizeSeason } from '@/utils/competitionSeason'
import type { SeasonWindow } from '@/utils/competitionSeason'

export interface PrepPlanMilestone {
  title: string
  date: string
  startTime?: string
  endTime?: string
  description?: string
  color?: string
}

/** 与 calendar store 的 addMany 入参一致：日历会自动补齐 id / createdAt / done */
export type NewEvent = Omit<CalendarEvent, 'id' | 'createdAt' | 'done'> & { done?: boolean }

const MILESTONES = [
  { offset: 3, name: '报名与材料' },
  { offset: 10, name: '初稿/作品' },
  { offset: 17, name: '打磨与测试' },
  { offset: 24, name: '提交与答辩' },
] as const

const SEASON_NOTE = '月份粒度，按官方通知确认'

/** 把一条竞赛拆成 4 个全天里程碑日程 */
export function buildPrepPlan(item: CompetitionItem, today = todayStr()): PrepPlanMilestone[] {
  const base = parseDateStr(today)
  const descriptionParts = [`赛事时间：${item.time || '待定'}`]
  if (item.link) descriptionParts.push(`官网：${item.link}`)
  const description = descriptionParts.join('\n')

  return MILESTONES.map((milestone) => ({
    title: `${item.name} · ${milestone.name}`,
    date: formatDate(addDays(base, milestone.offset)),
    description,
    color: 'orange',
  }))
}

/**
 * 赛程只有月份粒度，年份由当前时间推断：
 * 未来窗口落在今年已过去的月份时视为明年；跨年窗口（如 11-2 月）按当前月份补齐起止年份。
 */
function resolveSeasonYears(window: SeasonWindow, now: Date): { startYear: number; endYear: number } {
  const currentMonth = now.getMonth() + 1
  let startYear = now.getFullYear()

  if (window.state === 'upcoming' && window.startMonth < currentMonth) {
    startYear += 1
  } else if (window.state === 'active' && window.crossesYear && currentMonth <= window.endMonth) {
    startYear -= 1
  }

  const crossesYear = window.crossesYear || window.endMonth < window.startMonth
  return { startYear, endYear: crossesYear ? startYear + 1 : startYear }
}

/** 把收藏赛事的赛程窗口拆成 3 条报名提醒日程；窗口不可解析时返回空数组 */
export function buildSeasonReminders(item: CompetitionItem, now: Date): NewEvent[] {
  const summary = summarizeSeason(item, now)
  const window = summary.activeWindow ?? summary.nextWindow
  if (!window) return []

  const { startYear, endYear } = resolveSeasonYears(window, now)
  const windowStart = new Date(startYear, window.startMonth - 1, 1)
  const windowEnd = new Date(endYear, window.endMonth, 0)
  const description = `赛程：${window.raw}；${SEASON_NOTE}`

  const candidates: NewEvent[] = [
    {
      title: `报名提醒：${item.name}（${window.raw}）`,
      date: formatDate(windowStart),
      description,
      color: 'orange',
    },
    {
      title: `组队/选题启动：${item.name}`,
      date: formatDate(addDays(windowStart, 7)),
      description,
      color: 'orange',
    },
    {
      title: `提交截止前确认：${item.name}`,
      date: formatDate(windowEnd),
      description,
      color: 'orange',
    },
  ]

  const seen = new Set<string>()
  return candidates.filter((event) => {
    const key = `${event.date}|${event.title}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}