import { pad2, todayStr } from '@/utils/dateParser'

export interface FocusReview {
  id: string
  date: string
  time: string
  minutes: number
  learned: string
  difficulty: string
}

export const REVIEW_STORAGE_KEY = 'campusmate.reviews.v1'

const MAX_REVIEWS = 200
const MAX_TEXT_LENGTH = 200
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const TIME_RE = /^\d{2}:\d{2}$/

function normalizeText(value: unknown): string {
  return typeof value === 'string' ? value.slice(0, MAX_TEXT_LENGTH) : ''
}

function normalizeReview(input: unknown): FocusReview | null {
  if (!input || typeof input !== 'object') return null
  const entry = input as Record<string, unknown>
  const date = typeof entry.date === 'string' && DATE_RE.test(entry.date) ? entry.date : ''
  if (!date) return null
  return {
    id: typeof entry.id === 'string' && entry.id ? entry.id : `review_${date}_${Math.random().toString(36).slice(2, 8)}`,
    date,
    time: typeof entry.time === 'string' && TIME_RE.test(entry.time) ? entry.time : '00:00',
    minutes: Math.max(0, Math.round(Number(entry.minutes)) || 0),
    learned: normalizeText(entry.learned),
    difficulty: normalizeText(entry.difficulty),
  }
}

/** 读取全部复盘记录，最新在前（同一天按记录时间倒序） */
export function loadReviews(): FocusReview[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(REVIEW_STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    const list: FocusReview[] = []
    for (const item of parsed) {
      const review = normalizeReview(item)
      if (review) list.push(review)
    }
    // Array.prototype.sort 在 ES2019 起保证稳定，同日同时刻保留写入顺序
    list.sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time))
    return list.slice(0, MAX_REVIEWS)
  } catch {
    return []
  }
}

function persist(reviews: FocusReview[]) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(REVIEW_STORAGE_KEY, JSON.stringify(reviews.slice(0, MAX_REVIEWS)))
  } catch {
    // 存储不可用（隐私模式/配额已满）时静默忽略，本次记录仅存在于内存
  }
}

/** 追加一条复盘记录，返回写入后的记录 */
export function addReview(input: { learned: string; difficulty: string; minutes: number }): FocusReview {
  const now = new Date()
  const review: FocusReview = {
    id: `review_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
    date: todayStr(),
    time: `${pad2(now.getHours())}:${pad2(now.getMinutes())}`,
    minutes: Math.max(0, Math.round(Number(input.minutes)) || 0),
    learned: (input.learned ?? '').trim().slice(0, MAX_TEXT_LENGTH),
    difficulty: (input.difficulty ?? '').trim().slice(0, MAX_TEXT_LENGTH),
  }
  persist([review, ...loadReviews()])
  return review
}