/** 实时合成的学习氛围音：不依赖音频文件、可离线、无版权问题 */

export type AmbientStyle = 'piano' | 'chime' | 'guitar' | 'noise'

export interface AmbientStyleOption {
  key: AmbientStyle
  label: string
  hint: string
}

export const AMBIENT_STYLES: AmbientStyleOption[] = [
  { key: 'piano', label: '轻音乐', hint: '和弦 + 琶音' },
  { key: 'chime', label: '风铃', hint: '清脆泛音' },
  { key: 'guitar', label: '吉他', hint: '分解和弦' },
  { key: 'noise', label: '白噪音', hint: '稳定底噪' },
]

export const MUSIC_KEY = 'campusmate.music.v1'

export interface MusicPrefs {
  style: AmbientStyle
  volume: number
}

const DEFAULT_PREFS: MusicPrefs = { style: 'piano', volume: 0.35 }

function clampVolume(value: number): number {
  return Math.min(1, Math.max(0, value))
}

export function loadMusicPrefs(): MusicPrefs {
  if (typeof window === 'undefined') return { ...DEFAULT_PREFS }
  try {
    const raw = window.localStorage.getItem(MUSIC_KEY)
    if (!raw) return { ...DEFAULT_PREFS }
    const parsed = JSON.parse(raw) as Partial<MusicPrefs>
    const rawStyle: string = typeof parsed.style === 'string' ? parsed.style : ''
    const stored = rawStyle === 'rain' ? 'guitar' : rawStyle
    const style = AMBIENT_STYLES.some((item) => item.key === stored)
      ? (stored as AmbientStyle)
      : DEFAULT_PREFS.style
    return {
      style,
      volume: Number.isFinite(parsed.volume) ? clampVolume(Number(parsed.volume)) : DEFAULT_PREFS.volume,
    }
  } catch {
    return { ...DEFAULT_PREFS }
  }
}

export function saveMusicPrefs(prefs: MusicPrefs): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(MUSIC_KEY, JSON.stringify(prefs))
  } catch {
    // 忽略存储失败
  }
}

function createNoiseBuffer(ctx: AudioContext, brown: boolean, seconds = 2): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds)
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  let last = 0
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1
    if (brown) {
      last = (last + 0.02 * white) / 1.02
      data[i] = last * 3.5
    } else {
      data[i] = white
    }
  }
  return buffer
}

class AmbientEngine {
  private ctx: AudioContext | null = null

  private master: GainNode | null = null

  private timer: ReturnType<typeof setTimeout> | null = null

  private suspendTimer: ReturnType<typeof setTimeout> | null = null

  private sources: AudioScheduledSourceNode[] = []

  private style: AmbientStyle = DEFAULT_PREFS.style

  private volume = DEFAULT_PREFS.volume

  private playing = false

  isPlaying(): boolean {
    return this.playing
  }

  currentStyle(): AmbientStyle {
    return this.style
  }

  getVolume(): number {
    return this.volume
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return null
      this.ctx = new Ctor()
      this.master = this.ctx.createGain()
      this.master.gain.value = 0
      this.master.connect(this.ctx.destination)
    }
    return this.ctx
  }

  async play(style: AmbientStyle): Promise<boolean> {
    const ctx = this.ensureContext()
    if (!ctx || !this.master) return false

    this.style = style
    this.playing = true
    if (this.suspendTimer) {
      clearTimeout(this.suspendTimer)
      this.suspendTimer = null
    }
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume()
      } catch {
        this.playing = false
        return false
      }
    }

    this.stopStyle()
    this.master.gain.cancelScheduledValues(ctx.currentTime)
    this.master.gain.setTargetAtTime(this.volume * 0.6, ctx.currentTime, 0.15)
    this.startStyle(style)
    return true
  }

  pause(): void {
    this.playing = false
    this.stopStyle()
    const ctx = this.ctx
    if (!ctx || !this.master) return
    this.master.gain.cancelScheduledValues(ctx.currentTime)
    this.master.gain.setTargetAtTime(0, ctx.currentTime, 0.08)
    this.suspendTimer = setTimeout(() => {
      if (!this.playing && this.ctx?.state === 'running') {
        this.ctx.suspend().catch(() => undefined)
      }
    }, 400)
  }

  setStyle(style: AmbientStyle): void {
    this.style = style
    if (!this.playing) return
    this.stopStyle()
    this.startStyle(style)
  }

  setVolume(value: number): void {
    this.volume = clampVolume(value)
    const ctx = this.ctx
    if (!this.playing || !ctx || !this.master) return
    this.master.gain.setTargetAtTime(this.volume * 0.6, ctx.currentTime, 0.05)
  }

  private stopStyle(): void {
    if (this.timer) {
      clearTimeout(this.timer)
      this.timer = null
    }
    for (const source of this.sources) {
      try {
        source.stop()
      } catch {
        // 已停止
      }
    }
    this.sources = []
  }

  private startStyle(style: AmbientStyle): void {
    if (style === 'piano') this.startPiano()
    else if (style === 'chime') this.startChime()
    else if (style === 'guitar') this.startGuitar()
    else this.startNoise()
  }

  /** 轻音乐：C–G–Am–F 和弦进行 + 低音 + 铺底 + 琶音，4 秒一小节循环 */
  private startPiano(): void {
    const ctx = this.ctx
    const master = this.master
    if (!ctx || !master) return

    const chords = [
      [261.63, 329.63, 392.0],
      [196.0, 246.94, 392.0],
      [220.0, 261.63, 329.63],
      [174.61, 220.0, 349.23],
    ]
    const basses = [130.81, 98.0, 110.0, 87.31]
    const barSeconds = 4
    let bar = 0

    const playBar = () => {
      if (!this.playing) return
      const chord = chords[bar % chords.length]
      const bass = basses[bar % basses.length]
      const now = ctx.currentTime

      const bassOsc = ctx.createOscillator()
      bassOsc.type = 'sine'
      bassOsc.frequency.value = bass
      const bassGain = ctx.createGain()
      bassGain.gain.setValueAtTime(0.0001, now)
      bassGain.gain.linearRampToValueAtTime(0.2, now + 0.06)
      bassGain.gain.exponentialRampToValueAtTime(0.001, now + 3.8)
      bassOsc.connect(bassGain)
      bassGain.connect(master)
      bassOsc.start(now)
      bassOsc.stop(now + 4)

      for (const frequency of chord) {
        const pad = ctx.createOscillator()
        pad.type = 'triangle'
        pad.frequency.value = frequency
        const padGain = ctx.createGain()
        padGain.gain.setValueAtTime(0.0001, now)
        padGain.gain.linearRampToValueAtTime(0.05, now + 1.2)
        padGain.gain.linearRampToValueAtTime(0.04, now + 3.2)
        padGain.gain.exponentialRampToValueAtTime(0.001, now + 4.2)
        pad.connect(padGain)
        padGain.connect(master)
        pad.start(now)
        pad.stop(now + 4.3)
      }

      chord.forEach((frequency, index) => {
        const at = now + 0.35 + index * 0.45
        const note = ctx.createOscillator()
        note.type = 'sine'
        note.frequency.value = frequency * 2
        const noteGain = ctx.createGain()
        noteGain.gain.setValueAtTime(0.0001, at)
        noteGain.gain.linearRampToValueAtTime(0.065, at + 0.02)
        noteGain.gain.exponentialRampToValueAtTime(0.001, at + 1.3)
        note.connect(noteGain)
        noteGain.connect(master)
        note.start(at)
        note.stop(at + 1.4)
      })

      bar += 1
      this.timer = setTimeout(playBar, barSeconds * 1000)
    }
    playBar()
  }

  /** 风铃：高频、长衰减、更稀疏 */
  private startChime(): void {
    const ctx = this.ctx
    const master = this.master
    if (!ctx || !master) return
    const tones = [880, 1174.66, 1318.51, 1567.98, 1760]

    const ring = () => {
      if (!this.playing) return
      const now = ctx.currentTime
      const freq = tones[Math.floor(Math.random() * tones.length)]

      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.value = freq
      const gain = ctx.createGain()
      gain.gain.setValueAtTime(0.0001, now)
      gain.gain.linearRampToValueAtTime(0.16, now + 0.01)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 3)
      osc.connect(gain)
      gain.connect(master)
      osc.start(now)
      osc.stop(now + 3.2)

      const overtone = ctx.createOscillator()
      overtone.type = 'sine'
      overtone.frequency.value = freq * 2.5
      const overtoneGain = ctx.createGain()
      overtoneGain.gain.setValueAtTime(0.0001, now)
      overtoneGain.gain.linearRampToValueAtTime(0.05, now + 0.01)
      overtoneGain.gain.exponentialRampToValueAtTime(0.001, now + 1.8)
      overtone.connect(overtoneGain)
      overtoneGain.connect(master)
      overtone.start(now)
      overtone.stop(now + 2)

      this.timer = setTimeout(ring, 1400 + Math.random() * 1600)
    }
    ring()
  }

  /** 吉他：Am–F–C–G 分解和弦，每 0.32 秒一个拨弦，带轻微泛音 */
  private startGuitar(): void {
    const ctx = this.ctx
    const master = this.master
    if (!ctx || !master) return

    const chords = [
      [220.0, 261.63, 329.63, 440.0],
      [174.61, 220.0, 261.63, 349.23],
      [261.63, 329.63, 392.0, 523.25],
      [196.0, 246.94, 293.66, 392.0],
    ]
    const pattern = [0, 1, 2, 3, 2, 1]
    let step = 0

    const pluck = () => {
      if (!this.playing) return
      const chord = chords[Math.floor(step / pattern.length) % chords.length]
      const freq = chord[pattern[step % pattern.length]]
      const now = ctx.currentTime

      const osc = ctx.createOscillator()
      osc.type = 'triangle'
      osc.frequency.value = freq
      const gain = ctx.createGain()
      gain.gain.setValueAtTime(0.0001, now)
      gain.gain.linearRampToValueAtTime(0.18, now + 0.008)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.9)
      osc.connect(gain)
      gain.connect(master)
      osc.start(now)
      osc.stop(now + 1)

      const overtone = ctx.createOscillator()
      overtone.type = 'sine'
      overtone.frequency.value = freq * 2
      const overtoneGain = ctx.createGain()
      overtoneGain.gain.setValueAtTime(0.0001, now)
      overtoneGain.gain.linearRampToValueAtTime(0.035, now + 0.01)
      overtoneGain.gain.exponentialRampToValueAtTime(0.001, now + 0.5)
      overtone.connect(overtoneGain)
      overtoneGain.connect(master)
      overtone.start(now)
      overtone.stop(now + 0.6)

      step += 1
      this.timer = setTimeout(pluck, 320)
    }
    pluck()
  }

  /** 白噪音：棕噪声 + 低通，稳定不刺耳 */
  private startNoise(): void {
    const ctx = this.ctx
    const master = this.master
    if (!ctx || !master) return

    const source = ctx.createBufferSource()
    source.buffer = createNoiseBuffer(ctx, true)
    source.loop = true
    const low = ctx.createBiquadFilter()
    low.type = 'lowpass'
    low.frequency.value = 900
    const gain = ctx.createGain()
    gain.gain.value = 0.24
    source.connect(low)
    low.connect(gain)
    gain.connect(master)
    source.start()
    this.sources.push(source)
  }
}

let engine: AmbientEngine | null = null

export function getAmbientEngine(): AmbientEngine {
  if (!engine) engine = new AmbientEngine()
  return engine
}