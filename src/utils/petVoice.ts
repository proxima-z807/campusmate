/**
 * 桌宠语音播报。
 *
 * 三级策略（默认第一级，最稳、最低延迟）：
 * 1) **离线语音包**：播放随包交付的 `语音/*.mp3`（或 `*.wav`）——不依赖浏览器/系统语音包、
 *    不需要联网、没有引擎启动延迟；播放前只按语义匹配固定片段，因此不会逐字念稿。
 * 2) 浏览器本机语音：语音包片段缺失时兜底（Web Speech API，本地合成，零费用）。
 * 3) 在线 Natural 音色：仅在用户显式开启「更自然的语音（需联网）」时优先使用；断网自动回退。
 *
 * 所有路径都不消耗任何 API token、不经过智谱 / 大模型接口。
 */

const SPEECH_LANG = 'zh-CN'
const SPEECH_VOLUME = 0.94
const BASE_RATE = 0.93
const BASE_PITCH = 1.08
const DEDUPE_MS = 1000
const MAX_SENTENCES = 6
const GAP_MIN = 180
const GAP_MAX = 400

/** 语音包目录（相对 preview.html；file:// 与 http 均可用） */
const CLIP_DIR = './语音'


/** 语音包片段优先级：越靠前越自然 */
const VOICE_PRIORITY: RegExp[] = [
  /Xiaoxiao/i,
  /Xiaoyi/i,
  /Natural|Neural/i,
  /Yunxi|Yunyang|Yunxia|Yunjian|Yunfeng|Xiaochen|Xiaohan|Xiaomeng|Xiaomo|Xiaoshuang/i,
  /Yaoyao/i,
  /Tingting|Meijia|Sinji|晓晓|晓伊|瑶瑶|婷婷|慧慧|美佳/i,
  /Huihui/i,
  /Kangkang/i,
]

/**
 * 文案 → 语音片段的语义匹配表（顺序重要）。
 * 命中后播放对应固定片段：语音只做陪伴，不逐字复述气泡里的数字，因此可以完全离线、零延迟。
 */
const CLIP_RULES: Array<{ test: RegExp; clips: string[] }> = [
  { test: /分钟后要出发|要出发|别忘了看今天的安排/, clips: ['departure-1'] },
  { test: /重叠/, clips: ['nag-overlap'] },
  {
    test: /又一个番茄|第 \d+ 个|连续完成|专注很值|手感正好|再推一轮/,
    clips: ['celebrate-1', 'celebrate-2', 'celebrate-3'],
  },
  {
    test: /待办|还挂着|\d+ 项|二十五分钟|做 25 分钟|五分钟/,
    clips: ['nag-todos-1', 'nag-todos-2', 'nag-todos-3'],
  },
  { test: /休息|伸个懒腰|喝水|看看远处/, clips: ['rest-1', 'rest-2', 'rest-3'] },
  { test: /点|睡|熬/, clips: ['sleep-1', 'sleep-2', 'sleep-3'] },
  { test: /早上好|^早/, clips: ['greet-morning-1', 'greet-morning-2', 'greet-morning-3'] },
  { test: /下午好|下午/, clips: ['greet-afternoon-1', 'greet-afternoon-2', 'greet-afternoon-3'] },
  { test: /晚上好|晚上/, clips: ['greet-evening-1', 'greet-evening-2', 'greet-evening-3'] },
  { test: /嘿嘿|发现|加油/, clips: ['interaction-1', 'interaction-2', 'interaction-3'] },
  { test: /先做|动起来|别让待办攒/, clips: ['nag-generic-1', 'nag-generic-2'] },
]

export type VoiceMode = 'local' | 'natural'

let cachedVoice: SpeechSynthesisVoice | null = null
let voiceMode: VoiceMode = 'local'
let voicesHooked = false
let lastText = ''
let lastAt = 0
let batchToken = 0
let pendingTimer: number | null = null

/* ---- 离线语音包状态 ---- */
const audioCache = new Map<string, HTMLAudioElement>()
const extCache = new Map<string, string>()
let currentAudio: HTMLAudioElement | null = null
let clipToken = 0
let warmed = false

function getSynth(): SpeechSynthesis | null {
  if (typeof window === 'undefined') return null
  return window.speechSynthesis ?? null
}

function hookVoices(synth: SpeechSynthesis): void {
  if (voicesHooked) return
  voicesHooked = true
  try {
    synth.addEventListener('voiceschanged', () => {
      cachedVoice = null
    })
  } catch {
    // 老浏览器不支持也照常播报
  }
}

function isLocalVoice(voice: SpeechSynthesisVoice): boolean {
  return voice.localService !== false
}

function isOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false
}

function hasAudioSupport(): boolean {
  return typeof window !== 'undefined' && typeof window.Audio === 'function'
}

function pickVoice(synth: SpeechSynthesis): SpeechSynthesisVoice | null {
  if (cachedVoice && cachedVoice.localService === false && isOffline()) cachedVoice = null
  if (cachedVoice) return cachedVoice
  const zh = (synth.getVoices() || []).filter((voice) =>
    voice.lang.toLowerCase().startsWith('zh'),
  )
  if (zh.length === 0) return null
  const local = zh.filter(isLocalVoice)
  const online = zh.filter((voice) => voice.localService === false)
  const pool =
    voiceMode === 'natural' && !isOffline() && online.length > 0
      ? online
      : local.length > 0
        ? local
        : zh
  for (const pattern of VOICE_PRIORITY) {
    const hit = pool.find((voice) => pattern.test(voice.name))
    if (hit) {
      cachedVoice = hit
      return hit
    }
  }
  cachedVoice = pool[0]
  return cachedVoice
}

/* ---------------- 离线语音包 ---------------- */

function clipAudio(file: string): HTMLAudioElement {
  let el = audioCache.get(file)
  if (!el) {
    el = new Audio(`${CLIP_DIR}/${file}`)
    el.preload = 'auto'
    el.volume = SPEECH_VOLUME
    audioCache.set(file, el)
  }
  return el
}

function matchClip(text: string): string | null {
  for (const rule of CLIP_RULES) {
    if (!rule.test.test(text)) continue
    const index = Math.floor(Math.random() * rule.clips.length)
    return rule.clips[index] ?? null
  }
  return null
}

function stopAudio(): void {
  clipToken += 1
  if (currentAudio) {
    try {
      currentAudio.pause()
      currentAudio.currentTime = 0
    } catch {
      // 某些浏览器暂停未加载的音频会抛错，忽略
    }
    currentAudio = null
  }
}

function allClipIds(): string[] {
  const ids = new Set<string>()
  for (const rule of CLIP_RULES) for (const id of rule.clips) ids.add(id)
  return Array.from(ids)
}

function preloadClips(ids: string[], ext: string): void {
  for (const id of ids) {
    const el = clipAudio(`${id}${ext}`)
    try {
      el.load()
    } catch {
      // 预加载失败不影响后续按需加载
    }
  }
}

/** 最可能立刻用到的片段：优先加载，保证「点开语音 / 临近日程 / 完成番茄」即点即响 */
const PRIORITY_CLIPS = [
  'interaction-1',
  'interaction-2',
  'interaction-3',
  'greet-morning-1',
  'greet-afternoon-1',
  'greet-evening-1',
  'departure-1',
  'nag-todos-1',
  'celebrate-1',
  'rest-1',
  'sleep-1',
]

/**
 * 预加载语音包：先把高频片段读进内存，其余延后加载（不抢首屏带宽）。
 * 交付形态优先 mp3（自然人声、约 20 KB/段、加载快）；mp3 缺失时自动回退同名的 wav。
 */
export function warmUpVoicePack(): void {
  if (warmed || !hasAudioSupport()) return
  warmed = true
  const ids = allClipIds()
  for (const id of ids) extCache.set(id, '.mp3')
  const priority = PRIORITY_CLIPS.filter((id) => ids.includes(id))
  preloadClips(priority, '.mp3')
  window.setTimeout(() => {
    const rest = ids.filter((id) => !priority.includes(id))
    preloadClips(rest, '.mp3')
  }, 1200)
}

/** 播放一个片段：按压测结果直接选扩展名，失败才换另一个；都失败回退浏览器语音 */
function playClip(id: string, fallbackText: string): void {
  const token = (clipToken += 1)
  stopAudio()
  clipToken = token

  // 优先 mp3（自然人声、体积小、加载快）；缺失时回退同名 wav
  const preferred = extCache.get(id) ?? '.mp3'
  const order: Array<'.mp3' | '.wav'> = preferred === '.mp3' ? ['.mp3', '.wav'] : ['.wav', '.mp3']

  const tryAt = (index: number): void => {
    if (token !== clipToken) return
    const ext = order[index]
    if (!ext) {
      speakWithSynth(fallbackText)
      return
    }

    const el = clipAudio(`${id}${ext}`)
    currentAudio = el
    el.onerror = () => {
      if (token !== clipToken) return
      el.onerror = null
      tryAt(index + 1)
    }
    try {
      // 只在明显已播放过时才回到开头，避免未加载音频触发一次多余 seek
      if (el.currentTime > 0.05) el.currentTime = 0
    } catch {
      // 尚未加载完成时设置 currentTime 可能抛错，忽略
    }
    const played = el.play()
    if (played && typeof played.then === 'function') {
      played.catch(() => {
        // 文件缺失 → 换下一个扩展名；自动播放被拦截 → 保持静默，等用户手势
        if (token !== clipToken) return
        if (el.error) tryAt(index + 1)
      })
    }
  }

  tryAt(0)
}

/* ---------------- 浏览器语音（兜底 / 在线自然音色） ---------------- */

/** 把数字时间读成口语（15:00 → 15 点；15:30 → 15 点 30 分） */
function speakableTime(text: string): string {
  return text.replace(/(\d{1,2}):(\d{2})/g, (_match, hour: string, minute: string) => {
    const h = Number(hour)
    const m = Number(minute)
    return m === 0 ? `${h} 点` : `${h} 点 ${m} 分`
  })
}

function soften(text: string): string {
  return speakableTime(
    text
      .replace(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F]/gu, ' ')
      .replace(/[「」『』“”"'（）()【】\[\]]/g, ' ')
      .replace(/[!！]+/g, '。')
      .replace(/\.{3,}/g, '……')
      .replace(/[,]{2,}/g, '，')
      .replace(/[。]{2,}/g, '。')
      .replace(/\s+/g, ' '),
  )
    .replace(/^[\s。，、]+/, '')
    .trim()
}

function splitSentences(text: string): string[] {
  const rough = text.match(/[^。！？；!?;]+[。！？；!?;]?/g) ?? [text]
  const result: string[] = []
  for (const piece of rough) {
    const sentence = piece.trim()
    if (sentence.length === 0) continue
    if (sentence.length > 22) {
      const clauses = sentence.match(/[^，,、]+[，,、]?/g) ?? [sentence]
      for (const clause of clauses) {
        const trimmed = clause.trim()
        if (trimmed.length > 0) result.push(trimmed)
      }
    } else {
      result.push(sentence)
    }
  }
  return result.slice(0, MAX_SENTENCES)
}

function jitter(base: number, spread: number, min: number, max: number): number {
  const value = base + (Math.random() * 2 - 1) * spread
  return Math.min(max, Math.max(min, Number(value.toFixed(3))))
}

function clearPending(): void {
  if (pendingTimer !== null) {
    window.clearTimeout(pendingTimer)
    pendingTimer = null
  }
}

function speakWithSynth(content: string): boolean {
  if (!isSpeechSupportedSynth()) return false
  try {
    const synth = getSynth()
    if (synth === null) return false
    hookVoices(synth)
    batchToken += 1
    const token = batchToken
    clearPending()
    try {
      synth.cancel()
    } catch {
      // ignore
    }

    const voice = pickVoice(synth)
    const sentences = splitSentences(content)
    if (sentences.length === 0) return false

    let index = 0
    const playNext = (): void => {
      if (token !== batchToken || index >= sentences.length) return
      const sentence = sentences[index]
      const isLast = index === sentences.length - 1
      index += 1

      const utterance = new window.SpeechSynthesisUtterance(sentence)
      utterance.lang = SPEECH_LANG
      utterance.rate = jitter(BASE_RATE + (sentence.length <= 8 ? 0.02 : -0.01), 0.02, 0.86, 1)
      utterance.pitch = jitter(BASE_PITCH - (isLast ? 0.05 : 0), 0.02, 1.0, 1.14)
      utterance.volume = SPEECH_VOLUME
      if (voice) utterance.voice = voice
      utterance.onerror = () => {
        if (token === batchToken) pendingTimer = window.setTimeout(playNext, GAP_MIN)
      }
      utterance.onend = () => {
        if (token !== batchToken || index >= sentences.length) return
        pendingTimer = window.setTimeout(playNext, GAP_MIN + Math.random() * (GAP_MAX - GAP_MIN))
      }
      synth.speak(utterance)
    }

    playNext()
    return true
  } catch {
    return false
  }
}

function isSpeechSupportedSynth(): boolean {
  if (getSynth() === null) return false
  return typeof window.SpeechSynthesisUtterance === 'function'
}

/* ---------------- 对外 API ---------------- */

/** 当前环境是否可发声（离线语音包或浏览器语音任一可用即可） */
export function isSpeechSupported(): boolean {
  if (typeof window === 'undefined') return false
  return hasAudioSupport() || isSpeechSupportedSynth()
}

export function listChineseVoices(): string[] {
  const synth = getSynth()
  if (synth === null) return []
  return (synth.getVoices() || [])
    .filter((voice) => voice.lang.toLowerCase().startsWith('zh'))
    .map((voice) => `${voice.name}${isLocalVoice(voice) ? '' : '（需联网）'}`)
}

export function setVoiceMode(mode: VoiceMode): void {
  if (mode === voiceMode) return
  voiceMode = mode
  cachedVoice = null
  cancelSpeech()
}

export function getVoiceMode(): VoiceMode {
  return voiceMode
}

export function hasNaturalVoice(): boolean {
  const synth = getSynth()
  if (synth === null) return false
  return (synth.getVoices() || []).some(
    (voice) =>
      voice.lang.toLowerCase().startsWith('zh') &&
      voice.localService === false &&
      /Natural|Online|Neural/i.test(voice.name),
  )
}

export function cancelSpeech(): void {
  stopAudio()
  batchToken += 1
  clearPending()
  try {
    getSynth()?.cancel()
  } catch {
    // ignore
  }
}

/**
 * 播报一段中文文案：
 * - 默认走离线语音包（零延迟、不依赖系统语音包）；
 * - 开启「更自然的语音」且环境支持在线 Natural 时走浏览器在线语音；
 * - 语音包片段缺失时回退浏览器本机语音。
 */
export function speak(text: string): boolean {
  const content = soften(typeof text === 'string' ? text : '')
  if (content.length === 0) return false
  if (!isSpeechSupported()) return false

  const now = Date.now()
  if (content === lastText && now - lastAt < DEDUPE_MS) return false
  lastText = content
  lastAt = now

  if (voiceMode === 'natural' && hasNaturalVoice() && !isOffline()) {
    return speakWithSynth(content)
  }

  if (hasAudioSupport()) {
    const clip = matchClip(content)
    if (clip) {
      playClip(clip, content)
      return true
    }
  }

  return speakWithSynth(content)
}