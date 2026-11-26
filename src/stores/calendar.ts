import { defineStore } from 'pinia'
import type { CalendarEvent } from '@/types'
import { addDays, formatDate, parseDateStr, startOfWeek, timeToMinutes, todayStr } from '@/utils/dateParser'
import { uid } from '@/utils/id'

const STORAGE_KEY = 'campusmate.events.v1'
const PERSIST_DELAY = 120
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

/** 重复日程的实例数与间隔天数：每天 30 天、每周 16 周 */
const REPEAT_SPAN = {
  daily: { count: 30, step: 1 },
  weekly: { count: 16, step: 7 },
} as const

export const EVENT_COLORS = ['blue', 'violet', 'green', 'orange'] as const
export type EventColor = (typeof EVENT_COLORS)[number]

type NewEvent = Omit<CalendarEvent, 'id' | 'createdAt' | 'done'> & { done?: boolean }

let persistTimer: ReturnType<typeof setTimeout> | null = null

function cancelPendingPersist(): void {
  if (persistTimer !== null) {
    clearTimeout(persistTimer)
    persistTimer = null
  }
}

function seedEvents(): CalendarEvent[] {
  const now = new Date()
  const created = Date.now()
  const today = formatDate(now)
  const tomorrow = formatDate(addDays(now, 1))
  const monday = startOfWeek(now)

  return [
    {
      id: uid('evt'),
      title: '数据结构 · 上机实验',
      date: today,
      startTime: '10:00',
      endTime: '11:40',
      description: '实验楼 A305',
      color: 'blue',
      done: false,
      createdAt: created,
    },
    {
      id: uid('evt'),
      title: '小组项目讨论',
      date: today,
      startTime: '16:00',
      endTime: '17:00',
      description: '确定本周迭代分工',
      color: 'violet',
      done: false,
      createdAt: created,
    },
    {
      id: uid('evt'),
      title: '背 50 个四级单词',
      date: today,
      startTime: '21:00',
      endTime: '21:30',
      description: '高频词表 Unit 3',
      color: 'green',
      done: true,
      createdAt: created,
    },
    {
      id: uid('evt'),
      title: '提交大学物理实验报告',
      date: tomorrow,
      startTime: '23:59',
      description: '电子版上传教学平台',
      color: 'orange',
      done: false,
      createdAt: created,
    },
    {
      id: uid('evt'),
      title: '高等数学 · 期末复习',
      date: formatDate(addDays(monday, 2)),
      startTime: '19:00',
      endTime: '21:00',
      description: '第五章 多元函数微分',
      color: 'blue',
      done: false,
      createdAt: created,
    },
    {
      id: uid('evt'),
      title: '蓝桥杯校赛模拟',
      date: formatDate(addDays(monday, 5)),
      startTime: '09:00',
      endTime: '11:00',
      description: '线上模拟赛，提前 15 分钟进考场',
      color: 'orange',
      done: false,
      createdAt: created,
    },
  ]
}

function loadEvents(): CalendarEvent[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      const seeded = seedEvents()
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded))
      return seeded
    }
    const parsed = JSON.parse(raw) as CalendarEvent[]
    if (!Array.isArray(parsed)) return seedEvents()
    return parsed
  } catch {
    return seedEvents()
  }
}

function sortByTime(list: CalendarEvent[]): CalendarEvent[] {
  return [...list].sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime))
}

/** 事件占用的分钟区间；无 startTime 返回 null（视为全天） */
function minuteRange(event: Pick<CalendarEvent, 'startTime' | 'endTime'>): [number, number] | null {
  if (!event.startTime) return null
  const start = timeToMinutes(event.startTime)
  const rawEnd = event.endTime ? timeToMinutes(event.endTime) : start + 60
  return [start, rawEnd > start ? rawEnd : start + 60]
}

export const useCalendarStore = defineStore('calendar', {
  state: () => ({
    events: loadEvents(),
    selectedDate: todayStr(),
  }),

  getters: {
    eventsOfSelectedDate: (state): CalendarEvent[] =>
      sortByTime(state.events.filter((e) => e.date === state.selectedDate)),

    todayTodos: (state): CalendarEvent[] =>
      sortByTime(state.events.filter((e) => e.date === todayStr() && !e.done)),

    todayPendingCount: (state): number =>
      state.events.filter((e) => e.date === todayStr() && !e.done).length,

    eventDates: (state): Set<string> => new Set(state.events.map((e) => e.date)),

    /** 今日即将开始（0..minutes 分钟内）的未完成日程 */
    upcoming:
      (state) =>
      (minutes = 15): CalendarEvent[] => {
        const now = new Date()
        const current = now.getHours() * 60 + now.getMinutes()
        const today = todayStr()
        return state.events.filter((e) => {
          if (e.date !== today || e.done || !e.startTime) return false
          const diff = timeToMinutes(e.startTime) - current
          return diff >= 0 && diff <= minutes
        })
      },
  },

  actions: {
    addEvent(payload: NewEvent): CalendarEvent {
      const repeat = payload.repeat ?? 'none'
      const span = repeat === 'none' ? null : REPEAT_SPAN[repeat]
      const useSeries = span !== null && DATE_RE.test(payload.date)
      const seriesId = useSeries && span ? uid('series') : undefined
      const created = Date.now()
      const dates =
        useSeries && span
          ? Array.from({ length: span.count }, (_, i) =>
              formatDate(addDays(parseDateStr(payload.date), i * span.step)),
            )
          : [payload.date]

      const batch: CalendarEvent[] = dates.map((date) => ({
        ...payload,
        id: uid('evt'),
        date,
        done: payload.done ?? false,
        createdAt: created,
        repeat,
        ...(seriesId ? { seriesId } : {}),
      }))
      this.events.push(...batch)
      this.persistNow()
      return batch[0]
    },

    addMany(payloads: NewEvent[]): number {
      let count = 0
      for (const payload of payloads) {
        const exists = this.events.some(
          (e) => e.title === payload.title && e.date === payload.date && e.startTime === payload.startTime,
        )
        if (exists) continue
        this.events.push({
          ...payload,
          id: uid('evt'),
          done: payload.done ?? false,
          createdAt: Date.now(),
        })
        count += 1
      }
      if (count > 0) this.persistNow()
      return count
    },

    /** 与同一天未完成日程时间重叠的事件；任一方无 startTime 视为全天冲突 */
    findConflicts(payload: NewEvent): CalendarEvent[] {
      const target = minuteRange(payload)
      return this.events.filter((e) => {
        if (e.date !== payload.date || e.done) return false
        const range = minuteRange(e)
        if (!target || !range) return true
        return target[0] < range[1] && range[0] < target[1]
      })
    },

    updateEvent(id: string, patch: Partial<CalendarEvent>) {
      const target = this.events.find((e) => e.id === id)
      if (!target) return
      Object.assign(target, patch)
      this.persist()
    },

    removeEvent(id: string) {
      const index = this.events.findIndex((e) => e.id === id)
      if (index >= 0) {
        this.events.splice(index, 1)
        this.persist()
      }
    },

    toggleDone(id: string) {
      const target = this.events.find((e) => e.id === id)
      if (!target) return
      target.done = !target.done
      this.persist()
    },

    /** 幂等标记完成：已完成的日程、不存在的 id 都不改变状态 */
    markDone(id: string) {
      const target = this.events.find((e) => e.id === id)
      if (!target || target.done === true) return
      target.done = true
      this.persist()
    },

    clearCompleted(): number {
      const before = this.events.length
      this.events = this.events.filter((e) => e.done !== true)
      const removed = before - this.events.length
      this.persistNow()
      return removed
    },

    /** 删除 date 落在 [start, end]（含端点）内的日程；参数顺序颠倒会自动纠正 */
    clearRange(start: string, end: string): number {
      const from = start <= end ? start : end
      const to = start <= end ? end : start
      const before = this.events.length
      this.events = this.events.filter((e) => e.date < from || e.date > to)
      const removed = before - this.events.length
      this.persistNow()
      return removed
    },

    replaceAll(next: CalendarEvent[]): number {
      this.events = [...next]
      this.persistNow()
      return this.events.length
    },

    stats(): { total: number; done: number; pending: number; today: number } {
      const total = this.events.length
      const done = this.events.filter((e) => e.done === true).length
      const today = todayStr()
      return {
        total,
        done,
        pending: total - done,
        today: this.events.filter((e) => e.date === today).length,
      }
    },

    selectDate(date: string) {
      this.selectedDate = date
    },

    exportJson(): string {
      return JSON.stringify(this.events, null, 2)
    },

    /** 120ms 去抖写盘，频繁变更只落一次 */
    persist() {
      cancelPendingPersist()
      persistTimer = setTimeout(() => {
        persistTimer = null
        this.persistNow()
      }, PERSIST_DELAY)
    },

    persistNow() {
      cancelPendingPersist()
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.events))
      } catch {
        /* 忽略写入失败 */
      }
    },
  },
})