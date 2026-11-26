import type { CalendarEvent } from '@/types'
import { useCalendarStore } from '@/stores/calendar'
import { useCompetitionsStore } from '@/stores/competitions'
import { useFavoritesStore } from '@/stores/favorites'
import { usePomodoroStore, type PomodoroHistoryEntry } from '@/stores/pomodoro'
import { addDays, formatDate, todayStr } from '@/utils/dateParser'

export interface DemoSeedResult {
  events: number
  todos: number
  favorites: number
  reviews: number
}

/** 演示写入的日程统一带此前缀，清除时据此识别 */
export const DEMO_MARK = '[demo]'

const REVIEWS_KEY = 'campusmate.reviews.v1'
const REVIEW_ID_PREFIX = 'demo-review-'
const FAVORITE_COUNT = 4
const HISTORY_DAYS = 14

type DemoEvent = Omit<CalendarEvent, 'id' | 'createdAt' | 'done'> & { done?: boolean }

interface DemoReview {
  id: string
  date: string
  time: string
  minutes: number
  learned: string
  difficulty: string
}

function offsetDate(days: number): string {
  return formatDate(addDays(new Date(), days))
}

function buildTodayEvents(): DemoEvent[] {
  const today = offsetDate(0)
  return [
    {
      title: '数据结构 · 实验课',
      date: today,
      startTime: '09:00',
      endTime: '10:30',
      description: `${DEMO_MARK} 实验楼 A302，记得带电脑`,
      color: 'blue',
    },
    {
      title: '离散数学 · 习题课',
      date: today,
      startTime: '09:30',
      endTime: '11:00',
      description: `${DEMO_MARK} 与实验课时间重叠，可用 AI 错开建议`,
      color: 'violet',
    },
    {
      title: '英语四级 · 听力精听',
      date: today,
      startTime: '14:00',
      endTime: '15:00',
      description: `${DEMO_MARK} 已完成一组真题`,
      color: 'green',
      done: true,
    },
    {
      title: '提交课程作业',
      date: today,
      description: `${DEMO_MARK} 全天 · 截止到今晚 23:59`,
      color: 'orange',
    },
  ]
}

function buildUpcomingEvents(): DemoEvent[] {
  return [
    {
      title: '小组项目 · 迭代评审',
      date: offsetDate(1),
      startTime: '10:00',
      endTime: '11:30',
      description: `${DEMO_MARK} 会议室 B201，带上前端进度`,
      color: 'violet',
    },
    {
      title: '图书馆还书日',
      date: offsetDate(1),
      description: `${DEMO_MARK} 全天 · 三本书到期`,
      color: 'orange',
    },
    {
      title: '高等数学 · 第七章复习',
      date: offsetDate(2),
      startTime: '19:00',
      endTime: '21:00',
      description: `${DEMO_MARK} 多元函数微分，配套课后题`,
      color: 'blue',
    },
    {
      title: '线性代数 · 错题复盘',
      date: offsetDate(2),
      startTime: '20:00',
      endTime: '21:30',
      description: `${DEMO_MARK} 与高数复习重叠，可演示冲突处理`,
      color: 'violet',
    },
    {
      title: '算法训练 · 双指针专题',
      date: offsetDate(3),
      startTime: '08:30',
      endTime: '10:00',
      description: `${DEMO_MARK} 已完成 5 道题`,
      color: 'green',
      done: true,
    },
    {
      title: '专业课 · 课程答疑',
      date: offsetDate(5),
      startTime: '15:00',
      endTime: '16:30',
      description: `${DEMO_MARK} 教学楼 C108`,
      color: 'orange',
    },
  ]
}

/** 近 14 天专注历史：每天 2~5 个番茄、40~160 分钟，确定性生成 */
function buildHistory(): Record<string, PomodoroHistoryEntry> {
  const history: Record<string, PomodoroHistoryEntry> = {}
  for (let i = 0; i < HISTORY_DAYS; i += 1) {
    const completed = 2 + ((i * 5 + 3) % 4)
    const perRound = 24 + ((i * 7) % 12)
    const minutes = Math.min(160, Math.max(40, completed * perRound))
    history[offsetDate(-i)] = { completed, minutes }
  }
  return history
}

function buildReviews(): DemoReview[] {
  return [
    {
      id: `${REVIEW_ID_PREFIX}today`,
      date: offsetDate(0),
      time: '16:20',
      minutes: 25,
      learned: '梳理了二叉树的三种遍历，能独立写出非递归中序。',
      difficulty: '递归转栈的边界条件容易写错，需要再练两遍。',
    },
    {
      id: `${REVIEW_ID_PREFIX}prev`,
      date: offsetDate(-1),
      time: '20:05',
      minutes: 25,
      learned: '总结出四级听力同义替换的常见套路。',
      difficulty: '长对话语速偏快，容易漏掉转折关系。',
    },
  ]
}

function normalizeReview(raw: unknown): DemoReview | null {
  if (!raw || typeof raw !== 'object') return null
  const record = raw as Record<string, unknown>
  if (typeof record.id !== 'string' || !record.id) return null
  if (typeof record.date !== 'string' || !record.date) return null
  return {
    id: record.id,
    date: record.date,
    time: typeof record.time === 'string' ? record.time : '',
    minutes: Math.max(0, Math.round(Number(record.minutes)) || 0),
    learned: typeof record.learned === 'string' ? record.learned : '',
    difficulty: typeof record.difficulty === 'string' ? record.difficulty : '',
  }
}

function readReviews(): DemoReview[] {
  try {
    const raw = localStorage.getItem(REVIEWS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.map(normalizeReview).filter((item): item is DemoReview => item !== null)
  } catch {
    return []
  }
}

function writeReviews(list: DemoReview[]): void {
  try {
    localStorage.setItem(REVIEWS_KEY, JSON.stringify(list.slice(0, 200)))
  } catch {
    // 存储不可用时忽略
  }
}

function demoFavoriteIds(): string[] {
  return useCompetitionsStore()
    .items.slice(0, FAVORITE_COUNT)
    .map((item) => item.id)
}

export async function seedDemoData(): Promise<DemoSeedResult> {
  const calendar = useCalendarStore()
  const favorites = useFavoritesStore()
  const pomodoro = usePomodoroStore()

  const todos = calendar.addMany(buildTodayEvents())
  const events = todos + calendar.addMany(buildUpcomingEvents())

  const favoriteIds = demoFavoriteIds()
  const merged = Array.from(new Set([...favorites.ids, ...favoriteIds]))
  const favoriteCount = merged.length - favorites.ids.length
  if (favoriteCount > 0) favorites.restore(merged)

  const existingReviews = readReviews()
  const existingIds = new Set(existingReviews.map((review) => review.id))
  const freshReviews = buildReviews().filter((review) => !existingIds.has(review.id))
  const reviews = [...freshReviews, ...existingReviews].sort((a, b) =>
    `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`),
  )
  writeReviews(reviews)

  const history = { ...pomodoro.history, ...buildHistory() }
  const today = todayStr()
  const todayEntry = history[today] ?? { completed: 0, minutes: 0 }
  pomodoro.$patch({
    date: today,
    history,
    completed: todayEntry.completed,
    minutes: todayEntry.minutes,
  })
  pomodoro.persist()

  return {
    events,
    todos,
    favorites: favoriteCount,
    reviews: freshReviews.length,
  }
}

/** 仅移除演示写入的数据：日程按 description 标记识别，其余按确定性 id / 日期识别 */
export function clearDemoData(): void {
  const calendar = useCalendarStore()
  const kept = calendar.events.filter((event) => !(event.description ?? '').startsWith(DEMO_MARK))
  if (kept.length !== calendar.events.length) calendar.replaceAll(kept)

  const favorites = useFavoritesStore()
  const demoIds = new Set(demoFavoriteIds())
  const nextIds = favorites.ids.filter((id) => !demoIds.has(id))
  if (nextIds.length !== favorites.ids.length) favorites.restore(nextIds)

  const reviews = readReviews().filter((review) => !review.id.startsWith(REVIEW_ID_PREFIX))
  writeReviews(reviews)

  const pomodoro = usePomodoroStore()
  const history = { ...pomodoro.history }
  for (let i = 0; i < HISTORY_DAYS; i += 1) delete history[offsetDate(-i)]
  const historyChanged = Object.keys(history).length !== Object.keys(pomodoro.history).length
  if (historyChanged || pomodoro.completed > 0 || pomodoro.minutes > 0) {
    pomodoro.$patch({ history, completed: 0, minutes: 0 })
    pomodoro.persist()
  }
}