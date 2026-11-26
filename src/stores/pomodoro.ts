import { defineStore } from 'pinia'
import { todayStr } from '@/utils/dateParser'
import { useCalendarStore } from '@/stores/calendar'

export type PomodoroPhase = 'focus' | 'short' | 'long'

export interface PomodoroSettings {
  focus: number
  short: number
  long: number
  rounds: number
  autoStart: boolean
  sound: boolean
}

/** 每日专注统计，键为 YYYY-MM-DD */
export interface PomodoroHistoryEntry {
  completed: number
  minutes: number
}

export const POMODORO_KEY = 'campusmate.pomodoro.v1'

const DEFAULT_SETTINGS: PomodoroSettings = {
  focus: 25,
  short: 5,
  long: 15,
  rounds: 4,
  autoStart: false,
  sound: true,
}

export interface PomodoroState {
  settings: PomodoroSettings
  date: string
  completed: number
  minutes: number
  goal: string
  /** 当前专注关联的日程 id，空串表示未关联 */
  focusEventId: string
  phase: PomodoroPhase
  remaining: number
  running: boolean
  endAt: number
  history: Record<string, PomodoroHistoryEntry>
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

function clampMinutes(value: unknown, fallback: number): number {
  const n = Math.round(Number(value))
  return Number.isFinite(n) ? Math.min(90, Math.max(1, n)) : fallback
}

function normalizeSettings(input: Partial<PomodoroSettings> | undefined): PomodoroSettings {
  const settings = input ?? {}
  return {
    focus: clampMinutes(settings.focus, DEFAULT_SETTINGS.focus),
    short: clampMinutes(settings.short, DEFAULT_SETTINGS.short),
    long: clampMinutes(settings.long, DEFAULT_SETTINGS.long),
    rounds: Math.min(8, Math.max(1, Math.round(Number(settings.rounds)) || DEFAULT_SETTINGS.rounds)),
    autoStart: Boolean(settings.autoStart),
    sound: settings.sound !== false,
  }
}

function normalizeHistory(input: unknown): Record<string, PomodoroHistoryEntry> {
  const result: Record<string, PomodoroHistoryEntry> = {}
  if (!input || typeof input !== 'object' || Array.isArray(input)) return result
  for (const [date, value] of Object.entries(input as Record<string, unknown>)) {
    if (!DATE_RE.test(date) || !value || typeof value !== 'object') continue
    const entry = value as Record<string, unknown>
    result[date] = {
      completed: Math.max(0, Math.round(Number(entry.completed)) || 0),
      minutes: Math.max(0, Math.round(Number(entry.minutes)) || 0),
    }
  }
  return result
}

function readStored(): PomodoroState {
  const fallback: PomodoroState = {
    settings: { ...DEFAULT_SETTINGS },
    date: '',
    completed: 0,
    minutes: 0,
    goal: '',
    focusEventId: '',
    phase: 'focus',
    remaining: DEFAULT_SETTINGS.focus * 60,
    running: false,
    endAt: 0,
    history: {},
  }
  if (typeof window === 'undefined') return fallback
  try {
    const raw = window.localStorage.getItem(POMODORO_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as Partial<PomodoroState>
    return {
      settings: normalizeSettings(parsed.settings),
      date: typeof parsed.date === 'string' ? parsed.date : '',
      completed: Number(parsed.completed) || 0,
      minutes: Number(parsed.minutes) || 0,
      goal: typeof parsed.goal === 'string' ? parsed.goal.slice(0, 60) : '',
      focusEventId: typeof parsed.focusEventId === 'string' ? parsed.focusEventId : '',
      phase: parsed.phase === 'short' || parsed.phase === 'long' ? parsed.phase : 'focus',
      remaining: Number.isFinite(parsed.remaining) ? Math.max(0, Number(parsed.remaining)) : DEFAULT_SETTINGS.focus * 60,
      running: Boolean(parsed.running),
      endAt: Number(parsed.endAt) || 0,
      history: normalizeHistory(parsed.history),
    }
  } catch {
    return fallback
  }
}

let timer: ReturnType<typeof setInterval> | null = null

export const usePomodoroStore = defineStore('pomodoro', {
  state: (): PomodoroState => ({ ...readStored() }),
  getters: {
    totalSeconds(state): number {
      return state.settings[state.phase] * 60
    },
    progress(state): number {
      const total = state.settings[state.phase] * 60
      if (total <= 0) return 0
      return Math.min(1, Math.max(0, 1 - state.remaining / total))
    },
    phaseLabel(state): string {
      return state.phase === 'focus' ? '专注中' : state.phase === 'short' ? '短休息' : '长休息'
    },
    formatted(state): string {
      const minutes = Math.floor(state.remaining / 60)
      const seconds = state.remaining % 60
      return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
    },
  },
  actions: {
    init() {
      this.ensureToday()
      if (this.running && this.endAt > 0) {
        const left = Math.max(0, Math.ceil((this.endAt - Date.now()) / 1000))
        this.remaining = left
        if (left <= 0) {
          this.finish()
        } else {
          this.startTicking()
        }
      } else {
        this.running = false
        this.endAt = 0
        if (this.remaining <= 0 || this.remaining > this.totalSeconds) {
          this.remaining = this.totalSeconds
        }
      }
      this.persist()
    },

    ensureToday() {
      const today = todayStr()
      if (this.date !== today) {
        this.date = today
        this.completed = 0
        this.minutes = 0
      }
    },

    persist() {
      if (typeof window === 'undefined') return
      try {
        window.localStorage.setItem(POMODORO_KEY, JSON.stringify({ ...this.$state }))
      } catch {
        // 存储不可用时忽略
      }
    },

    /** 全量恢复：一次性写入设置、目标、阶段与统计，计时器停在待机 */
    restore(patch: Partial<PomodoroState>) {
      const next = patch && typeof patch === 'object' ? patch : {}
      if (next.settings) this.settings = normalizeSettings(next.settings)
      if (typeof next.goal === 'string') this.goal = next.goal.slice(0, 60)
      if (typeof next.focusEventId === 'string') this.focusEventId = next.focusEventId
      if (next.phase === 'focus' || next.phase === 'short' || next.phase === 'long') this.phase = next.phase
      if (next.remaining !== undefined) {
        this.remaining = Math.max(0, Math.round(Number(next.remaining)) || 0)
      }
      if (next.completed !== undefined) {
        this.completed = Math.max(0, Math.round(Number(next.completed)) || 0)
      }
      if (next.minutes !== undefined) {
        this.minutes = Math.max(0, Math.round(Number(next.minutes)) || 0)
      }
      if (typeof next.date === 'string' && DATE_RE.test(next.date)) this.date = next.date
      if (next.history) this.history = normalizeHistory(next.history)
      this.running = false
      this.endAt = 0
      this.stopTicking()
      this.persist()
    },

    startTicking() {
      if (timer) return
      timer = setInterval(() => this.tick(), 250)
    },

    stopTicking() {
      if (timer) {
        clearInterval(timer)
        timer = null
      }
    },

    tick() {
      if (!this.running) {
        this.stopTicking()
        return
      }
      this.ensureToday()
      const left = Math.max(0, Math.ceil((this.endAt - Date.now()) / 1000))
      this.remaining = left
      if (left <= 0) {
        this.finish()
        return
      }
      if (left % 5 === 0) this.persist()
    },

    start() {
      this.ensureToday()
      if (this.remaining <= 0) this.remaining = this.totalSeconds
      this.endAt = Date.now() + this.remaining * 1000
      this.running = true
      this.persist()
      this.startTicking()
    },

    pause() {
      if (this.running && this.endAt) {
        this.remaining = Math.max(0, Math.ceil((this.endAt - Date.now()) / 1000))
      }
      this.running = false
      this.endAt = 0
      this.stopTicking()
      this.persist()
    },

    reset() {
      this.running = false
      this.endAt = 0
      this.remaining = this.totalSeconds
      this.stopTicking()
      this.persist()
    },

    skip() {
      this.stopTicking()
      this.running = false
      this.endAt = 0
      this.advance(false)
      this.persist()
    },

    finish() {
      this.stopTicking()
      this.running = false
      this.endAt = 0

      const finishedFocus = this.phase === 'focus'
      const linkedEventId = this.focusEventId

      if (finishedFocus) {
        this.completed += 1
        this.minutes += this.settings.focus
        // 当日累计即历史值，重复写同一天不会翻倍
        this.history = {
          ...this.history,
          [todayStr()]: { completed: this.completed, minutes: this.minutes },
        }
        this.playSound()
        this.notify('番茄完成', `已完成第 ${this.completed} 个番茄，休息一下。`)
      } else {
        this.playSound()
        this.notify('休息结束', '准备好开始下一轮专注。')
      }

      if (finishedFocus && linkedEventId) {
        // 日程可能已被删除，markDone 对不存在的 id 静默忽略
        useCalendarStore().markDone(linkedEventId)
        this.focusEventId = ''
      }

      this.advance(true)
      this.persist()
    },

    advance(completedFocus: boolean) {
      if (this.phase === 'focus') {
        this.phase =
          completedFocus && this.completed > 0 && this.completed % this.settings.rounds === 0
            ? 'long'
            : 'short'
      } else {
        this.phase = 'focus'
      }
      this.remaining = this.settings[this.phase] * 60
      if (completedFocus && this.settings.autoStart) {
        this.start()
      } else {
        this.running = false
        this.endAt = 0
      }
    },

    setPhase(phase: PomodoroPhase) {
      if (this.phase === phase) return
      this.pause()
      this.phase = phase
      this.remaining = this.settings[phase] * 60
      this.persist()
    },

    updateSettings(patch: Partial<PomodoroSettings>) {
      const next: PomodoroSettings = { ...this.settings, ...patch }
      next.focus = clampMinutes(next.focus, this.settings.focus)
      next.short = clampMinutes(next.short, this.settings.short)
      next.long = clampMinutes(next.long, this.settings.long)
      next.rounds = Math.min(8, Math.max(1, Math.round(Number(next.rounds)) || this.settings.rounds))
      next.autoStart = Boolean(next.autoStart)
      next.sound = Boolean(next.sound)
      this.settings = next
      if (!this.running) this.remaining = this.settings[this.phase] * 60
      this.persist()
    },

    setGoal(goal: string) {
      this.goal = goal.slice(0, 60)
      this.persist()
    },

    /** 关联一个日程作为本轮专注对象：回到专注待机并同步目标文案 */
    setFocusEvent(id: string, label: string) {
      this.focusEventId = id
      this.goal = label.slice(0, 60)
      if (this.running) this.pause()
      this.phase = 'focus'
      this.remaining = this.settings.focus * 60
      this.persist()
    },

    clearFocusEvent() {
      this.focusEventId = ''
      this.persist()
    },

    playSound() {
      if (!this.settings.sound || typeof window === 'undefined') return
      try {
        const Ctor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        if (!Ctor) return
        const ctx = new Ctor()
        const now = ctx.currentTime
        ;[0, 0.28].forEach((offset, index) => {
          const osc = ctx.createOscillator()
          const gain = ctx.createGain()
          osc.type = 'sine'
          osc.frequency.value = index === 0 ? 880 : 1174.66
          gain.gain.setValueAtTime(0.0001, now + offset)
          gain.gain.linearRampToValueAtTime(0.18, now + offset + 0.02)
          gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.35)
          osc.connect(gain)
          gain.connect(ctx.destination)
          osc.start(now + offset)
          osc.stop(now + offset + 0.4)
        })
        window.setTimeout(() => {
          ctx.close().catch(() => undefined)
        }, 900)
      } catch {
        // 浏览器不支持音频时忽略
      }
    },

    notify(title: string, body: string) {
      try {
        if ('Notification' in window && Notification.permission === 'granted') {
          new Notification(title, { body })
        }
      } catch {
        // 忽略通知异常
      }
    },
  },
})