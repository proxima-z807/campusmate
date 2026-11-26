import type { CalendarEvent } from '@/types'
import { pad2, timeToMinutes } from '@/utils/dateParser'

const SHIFT_STEP_MINUTES = 15
const MAX_SHIFT_ATTEMPTS = 8
/** 缺少 endTime 但仍需判定重叠时，按「开始后 60 分钟」估算区间，与 calendar store 的 minuteRange 保持一致 */
const DEFAULT_DURATION_MINUTES = 60
const MINUTES_PER_DAY = 24 * 60

interface TimeSpan {
  id: string
  start: number
  end: number
}

export interface OverlapPatch {
  id: string
  patch: { startTime?: string; endTime?: string }
}

export interface StaggerSuggestion {
  id: string
  title: string
  conflictWithId: string
  conflictWithTitle: string
  /** 原开始 HH:mm */
  fromTime: string
  /** 建议开始 HH:mm */
  toTime: string
  /** 顺延分钟数 */
  minutes: number
  /** 中文解释 */
  reason: string
}

function parseHm(raw?: string): number | null {
  const value = raw?.trim()
  if (!value || !/^\d{1,2}:\d{2}$/.test(value)) return null
  const minutes = timeToMinutes(value)
  return minutes >= 0 && minutes < MINUTES_PER_DAY ? minutes : null
}

function toSpan(event: CalendarEvent): TimeSpan | null {
  const start = parseHm(event.startTime)
  if (start === null) return null
  const rawEnd = parseHm(event.endTime)
  const end = rawEnd !== null && rawEnd > start ? rawEnd : start + DEFAULT_DURATION_MINUTES
  return { id: event.id, start, end }
}

function overlaps(a: TimeSpan, b: TimeSpan): boolean {
  return a.start < b.end && b.start < a.end
}

function toHm(minutes: number): string {
  const wrapped = ((minutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY
  return `${pad2(Math.floor(wrapped / 60))}:${pad2(wrapped % 60)}`
}

/** 所有与他项时间区间重叠的日程 id；缺少 startTime 的日程不参与判定 */
export function findConflictIds(events: CalendarEvent[]): Set<string> {
  const spans = events.map(toSpan).filter((span): span is TimeSpan => span !== null)
  const ids = new Set<string>()
  for (let i = 0; i < spans.length; i++) {
    for (let j = i + 1; j < spans.length; j++) {
      if (overlaps(spans[i], spans[j])) {
        ids.add(spans[i].id)
        ids.add(spans[j].id)
      }
    }
  }
  return ids
}

/**
 * 按开始时间升序贪心地放置日程，冲突的后项整体顺延 15 分钟，
 * 每次最多尝试 8 次；只返回真正发生位移的日程 patch。
 */
export function shiftOverlaps(events: CalendarEvent[]): OverlapPatch[] {
  const ordered = events
    .map((event, index) => ({ event, span: toSpan(event), index }))
    .filter((item): item is { event: CalendarEvent; span: TimeSpan; index: number } => item.span !== null)
    .sort((a, b) => a.span.start - b.span.start || a.index - b.index)

  const placed: TimeSpan[] = []
  const patches: OverlapPatch[] = []

  for (const { event, span } of ordered) {
    const duration = span.end - span.start
    let start = span.start
    let attempts = 0
    const candidate: TimeSpan = { id: event.id, start, end: start + duration }
    while (attempts < MAX_SHIFT_ATTEMPTS && placed.some((item) => overlaps(candidate, item))) {
      start += SHIFT_STEP_MINUTES
      attempts += 1
      candidate.start = start
      candidate.end = start + duration
    }
    placed.push({ id: event.id, start, end: start + duration })
    if (start !== span.start) {
      patches.push({
        id: event.id,
        patch: {
          startTime: toHm(start),
          ...(event.endTime ? { endTime: toHm(start + duration) } : {}),
        },
      })
    }
  }

  return patches
}
/**
 * 按开始时间升序贪心放置，冲突的后项以 15 分钟为步长（最多 8 次）顺延到第一个不冲突的开始时间。
 * 只为真正需要顺延的日程产生建议，供界面「AI 错开建议」展示。
 */
export function suggestStagger(events: CalendarEvent[]): StaggerSuggestion[] {
  const ordered = events
    .map((event, index) => ({ event, span: toSpan(event), index }))
    .filter((item): item is { event: CalendarEvent; span: TimeSpan; index: number } => item.span !== null)
    .sort((a, b) => a.span.start - b.span.start || a.index - b.index)

  const placed: TimeSpan[] = []
  const suggestions: StaggerSuggestion[] = []

  for (const { event, span } of ordered) {
    const duration = span.end - span.start
    let start = span.start
    let attempts = 0
    const candidate: TimeSpan = { id: event.id, start, end: start + duration }
    let blocker: TimeSpan | undefined = placed.find((item) => overlaps(candidate, item))
    const firstConflict = blocker
    while (blocker && attempts < MAX_SHIFT_ATTEMPTS) {
      start += SHIFT_STEP_MINUTES
      attempts += 1
      candidate.start = start
      candidate.end = start + duration
      blocker = placed.find((item) => overlaps(candidate, item))
    }

    if (firstConflict && start !== span.start) {
      const conflictWithTitle = events.find((item) => item.id === firstConflict.id)?.title ?? ''
      const fromTime = toHm(span.start)
      const toTime = toHm(start)
      suggestions.push({
        id: event.id,
        title: event.title,
        conflictWithId: firstConflict.id,
        conflictWithTitle,
        fromTime,
        toTime,
        minutes: start - span.start,
        reason: `「${event.title}」与「${conflictWithTitle}」时间重叠，前者预计需要 ${duration} 分钟，建议顺延到 ${toTime}。`,
      })
    }

    placed.push({ id: event.id, start, end: start + duration })
  }

  return suggestions
}