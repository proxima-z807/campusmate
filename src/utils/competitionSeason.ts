export type SeasonState = 'active' | 'upcoming' | 'past' | 'unknown'

export interface SeasonWindow {
  raw: string
  startMonth: number
  endMonth: number
  crossesYear: boolean
  state: SeasonState
  monthsUntil: number
}

export interface SeasonSummary {
  id: string
  name: string
  raw: string
  state: SeasonState
  activeWindow: SeasonWindow | null
  nextWindow: SeasonWindow | null
  progress: number
}

const RANGE_PATTERN = /(\d{1,2})\s*[-–~至]\s*(\d{1,2})\s*月/
const SINGLE_PATTERN = /(\d{1,2})\s*月/
const SEGMENT_SEPARATOR = /[·;；]/

function clampMonth(month: number): number {
  return Math.min(12, Math.max(1, month))
}

function normalizeEnd(start: number, end: number, crossesYear: boolean): number {
  return crossesYear && end < start ? end + 12 : end
}

function resolveState(
  start: number,
  end: number,
  crossesYear: boolean,
  month: number,
): { state: SeasonState; monthsUntil: number } {
  const normalizedEnd = normalizeEnd(start, end, crossesYear)
  const inWindow = crossesYear
    ? month >= start || month <= end
    : month >= start && month <= normalizedEnd

  if (inWindow) return { state: 'active', monthsUntil: 0 }
  if (start > month) return { state: 'upcoming', monthsUntil: start - month }
  return { state: 'past', monthsUntil: 0 }
}

export function parseSeasonWindows(raw: string, now: Date): SeasonWindow[] {
  if (!raw) return []
  const month = now.getMonth() + 1
  const windows: SeasonWindow[] = []

  for (const piece of raw.split(SEGMENT_SEPARATOR)) {
    const segment = piece.trim()
    if (!segment) continue

    const range = RANGE_PATTERN.exec(segment)
    const single = range ? null : SINGLE_PATTERN.exec(segment)
    if (!range && !single) continue

    const startMonth = clampMonth(Number(range ? range[1] : single![1]))
    const endMonth = clampMonth(Number(range ? range[2] : single![1]))
    const crossesYear = segment.includes('次年') || endMonth < startMonth
    const { state, monthsUntil } = resolveState(startMonth, endMonth, crossesYear, month)

    windows.push({
      raw: segment,
      startMonth,
      endMonth,
      crossesYear,
      state,
      monthsUntil,
    })
  }

  return windows
}

function activeProgress(window: SeasonWindow, month: number): number {
  const normalizedEnd = normalizeEnd(window.startMonth, window.endMonth, window.crossesYear)
  const current = window.crossesYear && month < window.startMonth ? month + 12 : month
  const span = normalizedEnd - window.startMonth
  if (span <= 0) return 100
  return Math.min(100, Math.max(0, Math.round(((current - window.startMonth) / span) * 100)))
}

export function summarizeSeason(
  item: { id: string; name: string; time: string },
  now: Date,
): SeasonSummary {
  const raw = item.time ?? ''
  const month = now.getMonth() + 1
  const windows = parseSeasonWindows(raw, now)

  if (windows.length === 0) {
    return {
      id: item.id,
      name: item.name,
      raw,
      state: 'unknown',
      activeWindow: null,
      nextWindow: null,
      progress: 0,
    }
  }

  const activeWindow = windows.find((window) => window.state === 'active') ?? null
  const upcomingWindows = windows.filter((window) => window.state === 'upcoming')
  const nextWindow =
    upcomingWindows.length > 0
      ? upcomingWindows.reduce((best, current) =>
          current.monthsUntil < best.monthsUntil ? current : best,
        )
      : null

  if (activeWindow) {
    return {
      id: item.id,
      name: item.name,
      raw,
      state: 'active',
      activeWindow,
      nextWindow,
      progress: activeProgress(activeWindow, month),
    }
  }

  if (nextWindow) {
    return {
      id: item.id,
      name: item.name,
      raw,
      state: 'upcoming',
      activeWindow: null,
      nextWindow,
      progress: 0,
    }
  }

  return {
    id: item.id,
    name: item.name,
    raw,
    state: 'past',
    activeWindow: null,
    nextWindow: null,
    progress: 0,
  }
}