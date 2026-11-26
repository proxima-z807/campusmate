import { pad2 } from '@/utils/dateParser'

export type ClearRangeMode = 'before' | 'today' | 'next7' | 'month' | 'all' | 'custom'

export interface DateRange {
  start: string
  end: string
}

export interface ClearRangeOption {
  key: ClearRangeMode
  label: string
  hint: string
}

export const CLEAR_RANGE_OPTIONS: ClearRangeOption[] = [
  { key: 'before', label: '今天之前', hint: '今天以前的全部日程' },
  { key: 'today', label: '今天', hint: '只清除今天的日程' },
  { key: 'next7', label: '未来 7 天', hint: '含今天，共 7 天' },
  { key: 'month', label: '本月', hint: '本月 1 号至月底' },
  { key: 'all', label: '全部日程', hint: '清空所有日程' },
  { key: 'custom', label: '自定义', hint: '指定起止日期' },
]

function parseDate(value: string): Date {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year || 2000, (month || 1) - 1, day || 1)
}

function formatDate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

export function shiftDate(value: string, days: number): string {
  const date = parseDate(value)
  date.setDate(date.getDate() + days)
  return formatDate(date)
}

export function monthRange(value: string): DateRange {
  const date = parseDate(value)
  const start = new Date(date.getFullYear(), date.getMonth(), 1)
  const end = new Date(date.getFullYear(), date.getMonth() + 1, 0)
  return { start: formatDate(start), end: formatDate(end) }
}

/** 把预设/自定义选择转换成确定的日期区间（含端点） */
export function resolveClearRange(
  mode: ClearRangeMode,
  today: string,
  customStart = today,
  customEnd = today,
): DateRange {
  switch (mode) {
    case 'before':
      return { start: '0000-01-01', end: shiftDate(today, -1) }
    case 'today':
      return { start: today, end: today }
    case 'next7':
      return { start: today, end: shiftDate(today, 6) }
    case 'month':
      return monthRange(today)
    case 'all':
      return { start: '0000-01-01', end: '9999-12-31' }
    case 'custom': {
      const start = customStart || today
      const end = customEnd || today
      return start <= end ? { start, end } : { start: end, end: start }
    }
  }
}

export interface RangeCountable {
  date: string
}

export function countInRange(events: RangeCountable[], range: DateRange): number {
  return events.filter((event) => event.date >= range.start && event.date <= range.end).length
}