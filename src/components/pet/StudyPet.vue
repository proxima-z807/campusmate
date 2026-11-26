<script lang="ts">
export type PetMode = 'greet' | 'idle' | 'focus' | 'rest' | 'celebrate' | 'nag' | 'sleep'

export type PetActionType = 'focus' | 'schedule' | 'insights' | 'stagger'

/** 情绪信号，与聊天 store 的 lastMood 保持同一联合类型 */
export type PetMood = 'neutral' | 'tired' | 'anxious' | 'happy'

/** 成长形态：1 幼崽 / 2 学徒 / 3 学者 */
export type PetLevel = 1 | 2 | 3

export interface PetContext {
  todosLeft: number
  todayEventCount: number
  nextEventTitle: string
  /** 距下一项日程的出发分钟（开始时间 − 通勤 − 现在），可为负表示已开始/已过，-1 表示今天已无 */
  nextEventMinutes: number
  /** 下一项日程地点，空串表示无 */
  nextEventPlace?: string
  weekMinutes: number
  completedToday: number
  hasOverlap: boolean
}
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  cancelSpeech,
  getVoiceMode,
  hasNaturalVoice,
  isSpeechSupported,
  setVoiceMode,
  speak,
  warmUpVoicePack,
} from '@/utils/petVoice'

const BUBBLE_REPEAT_WINDOW = 90_000
const INTERACTION_BUBBLE_DURATION = 3_800
const QUIET_HINT_DURATION = 1_500
const HEART_DURATION = 1_200
const GAZE_RANGE = 2
const GAZE_REFERENCE = 90
const GAZE_THROTTLE = 16
const DRAG_THRESHOLD = 4

const DEPARTURE_WINDOW = 15

const SKIN_NAMES = ['默认紫', '薄荷', '落日'] as const
const SKIN_CLASSES = ['', 'skin-mint', 'skin-sunset'] as const

const ACTION_LABELS: Record<PetActionType, string> = {
  focus: '开始 25 分钟',
  schedule: '看今天安排',
  insights: '看本周专注',
  stagger: '帮我顺延',
}

const INTERACTION_LINES = ['嘿嘿', '被你发现了', '今天也要加油']

const EMPTY_CONTEXT: PetContext = {
  todosLeft: 0,
  todayEventCount: 0,
  nextEventTitle: '',
  nextEventMinutes: -1,
  nextEventPlace: '',
  weekMinutes: 0,
  completedToday: 0,
  hasOverlap: false,
}

const props = defineProps<{
  mode: PetMode
  context?: PetContext
  level?: PetLevel
  mood?: PetMood
}>()

const emit = defineEmits<{
  (e: 'dismiss'): void
  (e: 'action', action: { type: PetActionType }): void
}>()

const context = computed(() => props.context ?? EMPTY_CONTEXT)

/* ---- 文案引擎：随机取一条，90 秒内不重复 ---- */
interface Bubble {
  text: string
  action: PetActionType | null
}

const bubble = ref<Bubble | null>(null)
const lastLine = ref('')
const lastLineAt = ref(0)
const interactionUntil = ref(0)
const quietMode = ref(false)
const quietHintVisible = ref(false)

const clockNow = ref(Date.now())
const currentHour = computed(() => new Date(clockNow.value).getHours())

type TimeSlot = 'morning' | 'afternoon' | 'evening' | 'night'

const timeSlot = computed<TimeSlot>(() => {
  if (currentHour.value >= 5 && currentHour.value < 11) return 'morning'
  if (currentHour.value >= 11 && currentHour.value < 18) return 'afternoon'
  if (currentHour.value >= 18 && currentHour.value < 23) return 'evening'
  return 'night'
})

function pickLine(candidates: string[], now: number): string {
  const pool = candidates.filter((line) => line.length > 0)
  if (pool.length === 0) return ''
  const cooled = now - lastLineAt.value >= BUBBLE_REPEAT_WINDOW
  const usable = cooled ? pool : pool.filter((line) => line !== lastLine.value)
  const source = usable.length > 0 ? usable : pool
  const picked = source[Math.floor(Math.random() * source.length)] ?? ''
  lastLine.value = picked
  lastLineAt.value = now
  return picked
}

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

/** 把「当前时间 + 分钟偏移」格式化为 HH:MM，用于「第一件事 9:00」这类文案 */
function clockFromOffset(offsetMinutes: number): string {
  const now = new Date(clockNow.value)
  const total = (((now.getHours() * 60 + now.getMinutes() + offsetMinutes) % 1440) + 1440) % 1440
  return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`
}

function sleepLines(): string[] {
  const { nextEventTitle } = context.value
  return [
    nextEventTitle ? `23 点了，明天还有「${nextEventTitle}」，早点睡？` : '23 点了，明天还有安排，早点睡？',
    '这个点还在，明天会累',
    '把今天收个尾就睡吧',
  ]
}

function greetLines(): string[] {
  const { todosLeft, todayEventCount, nextEventTitle, nextEventMinutes, weekMinutes, completedToday } =
    context.value
  const lines: string[] = []

  switch (timeSlot.value) {
    case 'morning':
      if (todosLeft > 0) lines.push(`早，今天 ${todosLeft} 件事，先从最小的开始？`)
      if (nextEventTitle && nextEventMinutes >= 0) {
        lines.push(`早上好，第一件事 ${clockFromOffset(nextEventMinutes)}，别卡点`)
      }
      if (todayEventCount > 0) lines.push(`早上好，今天 ${todayEventCount} 项安排，慢慢来`)
      lines.push(
        '早上好，先定一个 25 分钟的小目标？',
        '早，趁头脑清醒先啃最难的那件事',
        '早上好，喝口水，开始今天的第一段专注？',
      )
      break
    case 'afternoon':
      if (todosLeft > 0) lines.push(`下午好，今天还剩 ${todosLeft} 项待办`)
      if (weekMinutes > 0) lines.push(`下午好，本周已专注 ${weekMinutes} 分钟，节奏不错`)
      lines.push(
        '下午好，要不要先扫一眼今天的安排？',
        '下午容易犯困，起来站两分钟再继续',
        '下午好，来一个 25 分钟把进度往前推一点？',
      )
      break
    case 'evening':
      if (completedToday > 0) lines.push(`晚上好，今天已完成 ${completedToday} 个番茄，再收个尾？`)
      if (weekMinutes > 0) lines.push(`晚上好，本周已专注 ${weekMinutes} 分钟，稳`)
      if (todosLeft > 0) lines.push(`晚上好，还剩 ${todosLeft} 项待办，挑一件收个尾？`)
      lines.push(
        '晚上好，今天辛苦了，复盘一下？',
        '晚上好，收个尾就可以休息了',
        '晚上好，别熬太晚，明天的状态更重要',
      )
      break
    default:
      lines.push(...sleepLines())
      break
  }
  return lines
}

function nagLines(): string[] {
  const { todosLeft, hasOverlap } = context.value
  const lines: string[] = []
  if (todosLeft > 0) {
    if (hasOverlap) lines.push(`今天还有 ${todosLeft} 项待办，日程还有点重叠，要理一下吗？`)
    lines.push(
      `今天还有 ${todosLeft} 项待办，要不要先来 25 分钟？`,
      `${todosLeft} 项待办还挂着，先挑一件做 25 分钟？`,
      `待办还剩 ${todosLeft} 项，开一个番茄把它们推掉？`,
    )
  } else if (hasOverlap) {
    lines.push('今天日程有点重叠，先理一下时间再开始？')
  }
  if (lines.length === 0) {
    lines.push('要不要先来 25 分钟？', '先做 5 分钟，动起来就不难了', '别让待办攒到明天')
  }
  return lines
}

function celebrateLines(): string[] {
  const { completedToday, weekMinutes } = context.value
  const lines: string[] = []
  if (completedToday > 0) lines.push(`又一个番茄，今天第 ${completedToday} 个 🌱`)
  if (weekMinutes > 0) lines.push(`本周已专注 ${weekMinutes} 分钟，稳`)
  lines.push(
    '连续完成，喝口水再继续',
    '手感正好，趁热再推一轮？',
    '这一轮专注很值，伸个手放松下',
  )
  return lines
}

const REST_LINES = ['休息 5 分钟，别刷手机', '站起来伸个懒腰', '喝口水，眼睛看看远处']

function ambientLines(mode: PetMode): string[] {
  switch (mode) {
    case 'greet':
      return greetLines()
    case 'nag':
      return nagLines()
    case 'celebrate':
      return celebrateLines()
    case 'rest':
      return REST_LINES
    case 'sleep':
      return sleepLines()
    default:
      return []
  }
}

/** 安静模式下仅休息与庆祝允许主动开口 */
function allowsAmbientBubble(mode: PetMode): boolean {
  if (!quietMode.value) return true
  return mode === 'rest' || mode === 'celebrate'
}

function ambientAction(): PetActionType | null {
  const { todosLeft, nextEventMinutes, hasOverlap } = context.value
  if (props.mode === 'celebrate') return 'insights'
  if (props.mode !== 'nag') return null
  if (hasOverlap) return 'stagger'
  if (nextEventMinutes >= 1 && nextEventMinutes <= 15) return 'schedule'
  if (todosLeft > 0) return 'focus'
  return null
}

let interactionTimer = 0
let quietHintTimer = 0

/** 出发提醒：临近出发窗口内优先播报，不受安静模式影响 */
function departureBubble(): Bubble | null {
  const { nextEventMinutes, nextEventPlace, nextEventTitle } = context.value
  if (nextEventMinutes < 1 || nextEventMinutes > DEPARTURE_WINDOW) return null
  const place = nextEventPlace || nextEventTitle
  if (!place) return null
  return { text: `${nextEventMinutes} 分钟后要出发去「${place}」`, action: 'schedule' }
}

function refreshAmbientBubble(): void {
  if (Date.now() < interactionUntil.value) return
  const departure = departureBubble()
  if (departure) {
    bubble.value = departure
    return
  }
  if (!allowsAmbientBubble(props.mode)) {
    bubble.value = null
    return
  }
  const line = pickLine(ambientLines(props.mode), Date.now())
  bubble.value = line ? { text: line, action: ambientAction() } : null
}

const ambientKey = computed(() =>
  [
    props.mode,
    context.value.todosLeft,
    context.value.todayEventCount,
    context.value.nextEventMinutes,
    context.value.nextEventPlace ?? '',
    context.value.completedToday,
    context.value.weekMinutes,
    context.value.hasOverlap ? 1 : 0,
    currentHour.value,
  ].join('|'),
)

watch(ambientKey, refreshAmbientBubble, { immediate: true })

/* ---- 成长形态 / 情绪姿态 ---- */
const level = computed<PetLevel>(() => props.level ?? 1)

/** mode 优先：只有在 idle 时才应用情绪姿态，避免与专注/休息等动画叠加 */
const activeMood = computed<PetMood>(() => {
  if (props.mode !== 'idle') return 'neutral'
  return props.mood ?? 'neutral'
})

/* ---- 皮肤（仅会话内） ---- */
const skinIndex = ref(0)
const skinClass = computed(() => SKIN_CLASSES[skinIndex.value] ?? '')

function cycleSkin(): void {
  skinIndex.value = (skinIndex.value + 1) % SKIN_CLASSES.length
}

/* ---- 右键菜单 / 语音陪伴 ---- */
const menuVisible = ref(false)
const menuPos = ref({ x: 0, y: 0 })
const speechSupported = ref(false)
const voiceEnabled = ref(false)
const naturalVoiceAvailable = ref(false)
const naturalVoiceEnabled = ref(getVoiceMode() === 'natural')

function openMenuAt(x: number, y: number): void {
  const margin = 8
  menuVisible.value = true
  naturalVoiceAvailable.value = hasNaturalVoice()
  menuPos.value = {
    x: Math.min(Math.max(margin, x), window.innerWidth - 168 - margin),
    y: Math.min(Math.max(margin, y), window.innerHeight - 232 - margin),
  }
}

function openMenu(event: MouseEvent): void {
  event.preventDefault()
  openMenuAt(event.clientX, event.clientY)
}

function closeMenu(): void {
  menuVisible.value = false
}

function cycleSkinFromMenu(): void {
  cycleSkin()
  closeMenu()
}

function toggleQuietModeFromMenu(): void {
  toggleQuietMode()
  closeMenu()
}

const voiceLabel = computed(() =>
  speechSupported.value ? `语音陪伴：${voiceEnabled.value ? '开' : '关'}` : '当前浏览器不支持',
)

function toggleVoice(): void {
  if (!speechSupported.value) return
  voiceEnabled.value = !voiceEnabled.value
  if (voiceEnabled.value) {
    warmUpVoicePack()
    // 必须在用户手势的同步调用栈里触发一次播放，解锁浏览器的自动播放限制；
    // 同时给出即时反馈，不用等下一个气泡。
    speak('今天也要加油哦')
  } else {
    cancelSpeech()
  }
  closeMenu()
}

const naturalVoiceLabel = computed(() => {
  if (!speechSupported.value) return '更自然的语音：不可用'
  if (!naturalVoiceAvailable.value) return '更自然的语音：当前无在线音色'
  return `更自然的语音（需联网）：${naturalVoiceEnabled.value ? '开' : '关'}`
})

function toggleNaturalVoice(): void {
  if (!speechSupported.value || !naturalVoiceAvailable.value) return
  naturalVoiceEnabled.value = !naturalVoiceEnabled.value
  setVoiceMode(naturalVoiceEnabled.value ? 'natural' : 'local')
  closeMenu()
}

/* 新气泡文案出现时朗读；关闭语音时立即取消 */
watch(
  () => bubble.value?.text,
  (text) => {
    if (text && voiceEnabled.value && speechSupported.value) speak(text)
  },
)

/* ---- 拖动（仅会话内，松手吸附左右两侧） ---- */
const rootEl = ref<HTMLElement | null>(null)
const dockSide = ref<'left' | 'right'>('right')
const dragging = ref(false)
const dragPos = ref({ x: 0, y: 0 })

let dragOrigin: {
  pointerX: number
  pointerY: number
  left: number
  top: number
  width: number
  height: number
} | null = null
let dragMoved = false
let suppressClick = false
let longPressTimer = 0

function clearLongPress(): void {
  if (longPressTimer) {
    window.clearTimeout(longPressTimer)
    longPressTimer = 0
  }
}

/** 手机没有右键：在桌宠上长按 0.55 秒打开同一个菜单 */
function onPetPressStart(event: PointerEvent): void {
  clearLongPress()
  const { clientX, clientY } = event
  longPressTimer = window.setTimeout(() => {
    longPressTimer = 0
    suppressClick = true
    dragging.value = false
    dragOrigin = null
    window.removeEventListener('pointermove', onDragMove)
    window.removeEventListener('pointerup', onDragEnd)
    openMenuAt(clientX, clientY)
  }, 550)
  onDragStart(event)
}

function onDragStart(event: PointerEvent): void {
  if (event.button !== 0 || !rootEl.value) return
  const rect = rootEl.value.getBoundingClientRect()
  dragOrigin = {
    pointerX: event.clientX,
    pointerY: event.clientY,
    left: rect.left,
    top: rect.top,
    width: rect.width,
    height: rect.height,
  }
  dragMoved = false
  suppressClick = false
  dragging.value = true
  dragPos.value = { x: rect.left, y: rect.top }
  window.addEventListener('pointermove', onDragMove)
  window.addEventListener('pointerup', onDragEnd)
}

function onDragMove(event: PointerEvent): void {
  if (!dragOrigin) return
  const dx = event.clientX - dragOrigin.pointerX
  const dy = event.clientY - dragOrigin.pointerY
  if (!dragMoved && Math.hypot(dx, dy) > DRAG_THRESHOLD) dragMoved = true
  if (!dragMoved) return
  const maxX = Math.max(0, window.innerWidth - dragOrigin.width)
  const maxY = Math.max(0, window.innerHeight - dragOrigin.height)
  dragPos.value = {
    x: Math.min(Math.max(0, dragOrigin.left + dx), maxX),
    y: Math.min(Math.max(0, dragOrigin.top + dy), maxY),
  }
}

function onDragEnd(): void {
  if (dragOrigin && dragMoved) {
    suppressClick = true
    const centerX = dragPos.value.x + dragOrigin.width / 2
    dockSide.value = centerX < window.innerWidth / 2 ? 'left' : 'right'
  }
  dragging.value = false
  dragOrigin = null
  window.removeEventListener('pointermove', onDragMove)
  window.removeEventListener('pointerup', onDragEnd)
}

const rootClass = computed(() => [
  `is-${props.mode}`,
  skinClass.value,
  {
    'is-quiet': quietMode.value,
    'is-dragging': dragging.value,
    [`dock-${dockSide.value}`]: true,
    'level-2': level.value === 2,
    'level-3': level.value === 3,
    [`mood-${activeMood.value}`]: activeMood.value !== 'neutral',
  },
])

/* ---- 拟人小动作 ---- */
const stageEl = ref<SVGSVGElement | null>(null)
const lookX = ref(0)
const lookY = ref(0)
const prefersReducedMotion = ref(false)
const blinkDelay = ref('0s')

const rootStyle = computed<Record<string, string>>(() => {
  const style: Record<string, string> = { '--pet-blink-delay': blinkDelay.value }
  if (dragging.value) {
    style.left = `${dragPos.value.x}px`
    style.top = `${dragPos.value.y}px`
    style.right = 'auto'
    style.bottom = 'auto'
  }
  return style
})

const tracksGaze = computed(
  () =>
    !prefersReducedMotion.value &&
    (props.mode === 'idle' ||
      props.mode === 'greet' ||
      props.mode === 'celebrate' ||
      props.mode === 'nag'),
)


let lastPointerSample = 0

function clampUnit(value: number): number {
  return Math.min(1, Math.max(-1, value))
}

function onPointerMove(event: MouseEvent): void {
  const now = Date.now()
  if (now - lastPointerSample < GAZE_THROTTLE) return
  lastPointerSample = now
  if (!tracksGaze.value) {
    lookX.value = 0
    lookY.value = 0
    return
  }
  const rect = stageEl.value?.getBoundingClientRect()
  if (!rect) return
  const offsetX = event.clientX - (rect.left + rect.width / 2)
  const offsetY = event.clientY - (rect.top + rect.height / 2)
  lookX.value = Math.round(clampUnit(offsetX / GAZE_REFERENCE) * GAZE_RANGE * 10) / 10
  lookY.value = Math.round(clampUnit(offsetY / GAZE_REFERENCE) * GAZE_RANGE * 10) / 10
}

watch(tracksGaze, (active) => {
  if (active) return
  lookX.value = 0
  lookY.value = 0
})

/* ---- 点击互动 / 安静模式 ---- */
const heartVisible = ref(false)
const heartSeed = ref(0)
let heartTimer = 0

function popHeart(): void {
  heartVisible.value = true
  heartSeed.value += 1
  window.clearTimeout(heartTimer)
  heartTimer = window.setTimeout(() => {
    heartVisible.value = false
  }, HEART_DURATION)
}

function showInteractionBubble(text: string, action: PetActionType | null): void {
  interactionUntil.value = Date.now() + INTERACTION_BUBBLE_DURATION
  bubble.value = { text, action }
  window.clearTimeout(interactionTimer)
  interactionTimer = window.setTimeout(() => {
    bubble.value = null
  }, INTERACTION_BUBBLE_DURATION)
}

function onPetClick(): void {
  if (suppressClick) {
    suppressClick = false
    return
  }
  popHeart()
  if (props.mode === 'focus') return
  const overlapping = context.value.hasOverlap
  const line = pickLine(
    overlapping ? ['今天日程有点重叠，要我帮你顺延吗？', ...INTERACTION_LINES] : INTERACTION_LINES,
    Date.now(),
  )
  showInteractionBubble(line, overlapping ? 'stagger' : null)
}

function toggleQuietMode(): void {
  quietMode.value = !quietMode.value
  if (quietMode.value) {
    quietHintVisible.value = true
    window.clearTimeout(quietHintTimer)
    quietHintTimer = window.setTimeout(() => {
      quietHintVisible.value = false
    }, QUIET_HINT_DURATION)
  }
  refreshAmbientBubble()
}

function onBubbleActionClick(): void {
  const action = bubble.value?.action
  if (!action) return
  window.clearTimeout(interactionTimer)
  interactionUntil.value = 0
  bubble.value = null
  emit('action', { type: action })
}

const bubbleActionLabel = computed(() => {
  const action = bubble.value?.action
  return action ? ACTION_LABELS[action] : ''
})

/* ---- 生命周期 ---- */
let clockTimer = 0
let motionQuery: MediaQueryList | null = null

function syncMotionPreference(event?: MediaQueryListEvent): void {
  prefersReducedMotion.value = event ? event.matches : motionQuery?.matches ?? false
  if (prefersReducedMotion.value) {
    lookX.value = 0
    lookY.value = 0
  }
}

onMounted(() => {
  blinkDelay.value = `${(Math.random() * 3).toFixed(2)}s`
  speechSupported.value = isSpeechSupported()
  naturalVoiceAvailable.value = hasNaturalVoice()
  // 应用一打开就预热语音包，用户点开「语音陪伴」时即可秒响
  if (speechSupported.value) warmUpVoicePack()
  clockTimer = window.setInterval(() => {
    clockNow.value = Date.now()
  }, 60_000)
  window.addEventListener('mousemove', onPointerMove, { passive: true })
  motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
  syncMotionPreference()
  motionQuery.addEventListener('change', syncMotionPreference)
})

onBeforeUnmount(() => {
  window.clearInterval(clockTimer)
  window.clearTimeout(interactionTimer)
  window.clearTimeout(quietHintTimer)
  window.clearTimeout(heartTimer)
  window.removeEventListener('mousemove', onPointerMove)
  window.removeEventListener('pointermove', onDragMove)
  window.removeEventListener('pointerup', onDragEnd)
  motionQuery?.removeEventListener('change', syncMotionPreference)
  motionQuery = null
  cancelSpeech()
})
</script>

<template>
  <div
    ref="rootEl"
    class="study-pet"
    :class="rootClass"
    :style="rootStyle"
    @contextmenu.prevent="openMenu"
  >
    <button class="pet-close" type="button" aria-label="关闭桌宠" @click="emit('dismiss')">×</button>

    <transition name="pet-bubble">
      <div v-if="bubble" class="pet-bubble" role="status">
        <p>{{ bubble.text }}</p>
        <button
          v-if="bubble.action"
          class="pet-bubble-action"
          type="button"
          @click="onBubbleActionClick"
        >
          {{ bubbleActionLabel }}
        </button>
      </div>
    </transition>

    <svg
      ref="stageEl"
      class="pet-stage"
      viewBox="0 0 120 120"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id="studyPetShell" cx="34%" cy="24%" r="82%">
          <stop class="pet-stop-light" offset="0%" />
          <stop class="pet-stop-mid" offset="58%" />
          <stop class="pet-stop-deep" offset="100%" />
        </radialGradient>
      </defs>

      <ellipse class="pet-shadow" cx="60" cy="111" rx="26" ry="4.5" />

      <g class="pet-figure">
        <circle class="pet-ear" cx="30" cy="30" r="9.5" />
        <circle class="pet-ear" cx="90" cy="30" r="9.5" />
        <path
          class="pet-shell"
          d="M60 20c27 0 44 19 44 44 0 26-17 42-44 42S16 90 16 64c0-25 17-44 44-44Z"
        />
        <ellipse class="pet-gloss" cx="43" cy="42" rx="15" ry="10" />

        <g
          class="pet-gaze"
          :style="{ '--pet-look-x': `${lookX}px`, '--pet-look-y': `${lookY}px` }"
        >
          <g class="pet-eyes pet-eyes--open">
            <circle cx="46" cy="68" r="5.6" />
            <circle cx="74" cy="68" r="5.6" />
            <circle class="pet-glint" cx="47.8" cy="66" r="1.9" />
            <circle class="pet-glint" cx="75.8" cy="66" r="1.9" />
          </g>
          <g class="pet-eyes pet-eyes--closed">
            <path d="M40.5 68q5.5 5.5 11 0" />
            <path d="M68.5 68q5.5 5.5 11 0" />
          </g>
        </g>

        <g class="pet-glasses">
          <circle cx="46" cy="68" r="8.6" />
          <circle cx="74" cy="68" r="8.6" />
          <path d="M54.6 68h10.8" />
          <path d="M37.4 68l-6.2-3" />
          <path d="M82.6 68l6.2-3" />
        </g>

        <ellipse class="pet-blush" cx="32" cy="79" rx="6" ry="3.6" />
        <ellipse class="pet-blush" cx="88" cy="79" rx="6" ry="3.6" />
        <path class="pet-mouth" d="M56 79q4 3.6 8 0" />

        <g class="pet-hug">
          <path d="M32 92c5-7 14-10 28-10s23 3 28 10" />
          <path d="M37 97c4-5 11-7 23-7s19 2 23 7" />
        </g>

        <g class="pet-book">
          <path class="pet-page pet-page--left" d="M60 84 38 78v20l22 6Z" />
          <path class="pet-page pet-page--right" d="M60 84l22-6v20l-22 6Z" />
          <path class="pet-spine" d="M60 84v20" />
          <path class="pet-line" d="M44 85.5l11 3M44 92l11 3" />
          <path class="pet-line" d="M65 88.5l11-3M65 95l11-3" />
        </g>

        <g class="pet-stack">
          <rect x="40" y="103" width="40" height="6" rx="2" />
          <rect x="44" y="109" width="32" height="5" rx="2" />
        </g>

        <g class="pet-level-star">
          <path d="M60 6l2.2 5.4 5.4 2.2-5.4 2.2-2.2 5.4-2.2-5.4-5.4-2.2 5.4-2.2Z" />
        </g>

        <g class="pet-mood-star">
          <path d="M92 14l1.9 4.6 4.6 1.9-4.6 1.9-1.9 4.6-1.9-4.6-4.6-1.9 4.6-1.9Z" />
        </g>
      </g>

      <g class="pet-zzz">
        <text class="pet-z pet-z--1" x="86" y="34">z</text>
        <text class="pet-z pet-z--2" x="96" y="23">z</text>
        <text class="pet-z pet-z--3" x="105" y="13">Z</text>
      </g>

      <g class="pet-sparkles">
        <path class="pet-sparkle" d="M22 42l2.2 5.4 5.4 2.2-5.4 2.2-2.2 5.4-2.2-5.4-5.4-2.2 5.4-2.2Z" />
        <path
          class="pet-sparkle pet-sparkle--2"
          d="M97 48l1.7 4.2 4.2 1.7-4.2 1.7-1.7 4.2-1.7-4.2-4.2-1.7 4.2-1.7Z"
        />
      </g>
    </svg>

    <span v-if="heartVisible" :key="heartSeed" class="pet-heart">♥</span>

    <p v-if="mode === 'focus'" class="pet-focus-hint">专注中</p>
    <p v-if="quietHintVisible" class="pet-quiet-hint">安静模式</p>

    <button
      class="pet-hit"
      type="button"
      aria-label="摸摸桌宠（长按打开菜单）"
      @pointerdown="onPetPressStart"
      @pointerup="clearLongPress"
      @pointercancel="clearLongPress"
      @pointerleave="clearLongPress"
      @click="onPetClick"
    />

    <div v-if="menuVisible" class="pet-menu-mask" @pointerdown="closeMenu" />
    <div
      v-if="menuVisible"
      class="pet-menu"
      role="menu"
      :style="{ left: `${menuPos.x}px`, top: `${menuPos.y}px` }"
      @pointerdown.stop
    >
      <button class="pet-menu-item" type="button" role="menuitem" @click="toggleQuietModeFromMenu">
        安静模式：{{ quietMode ? '开' : '关' }}
      </button>
      <button class="pet-menu-item" type="button" role="menuitem" @click="cycleSkinFromMenu">
        换皮肤（{{ SKIN_NAMES[skinIndex] }}）
      </button>
      <button
        class="pet-menu-item"
        type="button"
        role="menuitem"
        :disabled="!speechSupported"
        @click="toggleVoice"
      >
        {{ voiceLabel }}
      </button>
      <button
        class="pet-menu-item"
        type="button"
        role="menuitem"
        :disabled="!naturalVoiceAvailable"
        @click="toggleNaturalVoice"
      >
        {{ naturalVoiceLabel }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.study-pet {
  position: fixed;
  bottom: 18px;
  z-index: 40;
  width: 112px;
  height: 120px;
  pointer-events: none;
  transition: left 240ms cubic-bezier(0.22, 1, 0.36, 1), right 240ms cubic-bezier(0.22, 1, 0.36, 1);

  --pet-body-light: var(--primary-2);
  --pet-body-mid: var(--primary);
  --pet-body-deep: var(--brand-strong);
  --pet-page: #f6f4ff;
  --pet-ink: rgba(24, 20, 54, 0.9);
  --pet-shadow: rgba(23, 26, 45, 0.16);
  --pet-bubble-bg: var(--panel);
  --pet-bubble-text: var(--text);
  --pet-bubble-border: var(--primary-line);
  --pet-look-x: 0px;
  --pet-look-y: 0px;
  --pet-blink-delay: 0s;
}

.study-pet.dock-right {
  right: 18px;
  left: auto;
}

.study-pet.dock-left {
  left: 18px;
  right: auto;
}

.study-pet.is-dragging {
  transition: none;
}

/* 皮肤配色：默认紫沿用主色变量，其余两套通过 CSS 变量覆盖 */
.skin-mint {
  --pet-body-light: #6ee7b7;
  --pet-body-mid: #34d399;
  --pet-body-deep: #10b981;
}

.skin-sunset {
  --pet-body-light: #fdba74;
  --pet-body-mid: #fb923c;
  --pet-body-deep: #f43f5e;
}

/* 深色模式压暗身体，避免在星空底上刺眼 */
:global(html[data-theme='dark']) .study-pet {
  --pet-body-light: var(--primary-2);
  --pet-body-mid: var(--primary);
  --pet-body-deep: var(--primary);
  --pet-page: var(--bg-hover);
  --pet-shadow: rgba(0, 0, 0, 0.42);
}

:global(html[data-theme='dark']) .pet-shell {
  opacity: 0.88;
}

.pet-stage {
  display: block;
  width: 112px;
  height: 120px;
}

.pet-figure {
  transform-box: fill-box;
  transform-origin: 50% 100%;
}

.pet-stop-light {
  stop-color: var(--pet-body-light);
}

.pet-stop-mid {
  stop-color: var(--pet-body-mid);
}

.pet-stop-deep {
  stop-color: var(--pet-body-deep);
}

.pet-shadow {
  fill: var(--pet-shadow);
}

.pet-ear {
  fill: var(--pet-body-mid);
}

.pet-shell {
  fill: url(#studyPetShell);
}

.pet-gloss {
  fill: rgba(255, 255, 255, 0.34);
}

/* 视线跟随：位移写在 CSS 变量里，由 JS 节流写入 */
.pet-gaze {
  transform: translate(var(--pet-look-x), var(--pet-look-y));
  transition: transform 120ms ease-out;
}

.pet-eyes circle {
  fill: var(--pet-ink);
}

.pet-glint {
  fill: rgba(255, 255, 255, 0.92);
}

.pet-eyes {
  transform-box: fill-box;
  transform-origin: 50% 50%;
}

.is-idle .pet-eyes--open,
.is-greet .pet-eyes--open {
  animation: petBlink 4.6s ease-in-out var(--pet-blink-delay) infinite;
}

.pet-eyes--closed path {
  fill: none;
  stroke: var(--pet-ink);
  stroke-width: 3;
  stroke-linecap: round;
}

.pet-eyes--closed {
  display: none;
}

.is-rest .pet-eyes--open,
.is-sleep .pet-eyes--open {
  display: none;
}

.is-rest .pet-eyes--closed,
.is-sleep .pet-eyes--closed {
  display: block;
}

.pet-blush {
  fill: rgba(255, 255, 255, 0.3);
}

.pet-mouth {
  fill: none;
  stroke: var(--pet-ink);
  stroke-width: 2.6;
  stroke-linecap: round;
}

.pet-book {
  display: none;
}

.is-focus .pet-book {
  display: block;
}

.pet-page {
  fill: var(--pet-page);
  stroke: var(--pet-body-deep);
  stroke-width: 1.2;
  stroke-linejoin: round;
  transform-box: fill-box;
}

.pet-page--left {
  transform-origin: 100% 0%;
  animation: petPageOpen 2.6s ease-in-out infinite;
}

.pet-page--right {
  transform-origin: 0% 0%;
  animation: petPageOpen 2.6s ease-in-out infinite;
}

.pet-spine {
  fill: none;
  stroke: var(--pet-body-deep);
  stroke-width: 1.6;
  stroke-linecap: round;
}

.pet-line {
  fill: none;
  stroke: var(--pet-body-mid);
  stroke-width: 1.1;
  stroke-linecap: round;
  opacity: 0.7;
}

.pet-zzz {
  display: none;
}

.is-rest .pet-zzz,
.is-sleep .pet-zzz {
  display: block;
}

.pet-z {
  font-family: var(--font-sans);
  font-weight: 600;
  fill: var(--text-3);
  opacity: 0;
  transform-box: fill-box;
}

.pet-z--1 {
  font-size: 9px;
  animation: petZFloat 3.2s ease-in-out infinite;
}

.pet-z--2 {
  font-size: 11px;
  animation: petZFloat 3.2s ease-in-out 1.05s infinite;
}

.pet-z--3 {
  font-size: 13px;
  animation: petZFloat 3.2s ease-in-out 2.1s infinite;
}

.pet-sparkles {
  display: none;
}

.is-celebrate .pet-sparkles {
  display: block;
}

.pet-sparkle {
  fill: var(--primary-2);
  opacity: 0;
  transform-box: fill-box;
  transform-origin: 50% 50%;
  animation: petSparkle 1.4s ease-out infinite;
}

.pet-sparkle--2 {
  animation-delay: 0.7s;
}

.is-idle .pet-figure {
  animation: petBreathe 4.2s ease-in-out infinite;
}

.is-greet .pet-figure {
  animation: petGreet 2.4s ease-in-out infinite;
}

.is-focus .pet-figure {
  animation: petFocusSway 3.4s ease-in-out infinite;
}

.is-rest .pet-figure,
.is-sleep .pet-figure {
  animation: petRestFloat 5.4s ease-in-out infinite;
}

.is-nag .pet-figure {
  animation: petNagBounce 1.8s ease-in-out infinite;
}

.is-celebrate .pet-figure {
  animation: petCelebrate 1.1s ease-in-out infinite;
}

.pet-bubble {
  position: absolute;
  right: 20px;
  bottom: calc(100% - 4px);
  width: 214px;
  padding: 10px 12px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--pet-bubble-border);
  background: var(--pet-bubble-bg);
  color: var(--pet-bubble-text);
  font-size: 12px;
  line-height: 1.5;
  box-shadow: var(--shadow-md);
  backdrop-filter: blur(6px);
}

.pet-bubble p {
  margin: 0;
}

.pet-bubble-action {
  margin-top: 8px;
  padding: 4px 10px;
  border: 1px solid var(--primary-line);
  border-radius: var(--radius-full);
  background: var(--primary-soft);
  color: var(--primary);
  font-size: 11px;
  font-family: inherit;
  line-height: 1.4;
  cursor: pointer;
  pointer-events: auto;
  transition: background 160ms ease, transform 160ms ease;
}

.pet-bubble-action:hover {
  background: var(--primary-line);
}

.pet-bubble-action:active {
  transform: scale(0.96);
}

.pet-bubble-action:focus-visible {
  outline: 2px solid var(--primary-line);
  outline-offset: 2px;
}

.pet-bubble::after {
  content: '';
  position: absolute;
  right: 26px;
  bottom: -6px;
  width: 10px;
  height: 10px;
  border-right: 1px solid var(--pet-bubble-border);
  border-bottom: 1px solid var(--pet-bubble-border);
  border-radius: 0 0 3px 0;
  background: var(--pet-bubble-bg);
  transform: rotate(45deg);
}

.pet-bubble-enter-active,
.pet-bubble-leave-active {
  transition: opacity 180ms ease, transform 180ms ease;
}

.pet-bubble-enter-from,
.pet-bubble-leave-to {
  opacity: 0;
  transform: translateY(6px) scale(0.96);
}

.pet-heart {
  position: absolute;
  left: 52%;
  top: 18px;
  color: var(--primary-2);
  font-size: 15px;
  line-height: 1;
  pointer-events: none;
  animation: petHeart 1.2s ease-out forwards;
}

.pet-focus-hint,
.pet-quiet-hint {
  position: absolute;
  left: 50%;
  margin: 0;
  color: var(--text-3);
  font-size: 10px;
  line-height: 1.2;
  white-space: nowrap;
  pointer-events: none;
  transform: translateX(-50%);
}

.pet-focus-hint {
  bottom: -12px;
}

.pet-quiet-hint {
  bottom: -24px;
  padding: 2px 7px;
  border-radius: var(--radius-full);
  background: var(--panel-2);
  box-shadow: var(--shadow-sm);
  animation: petHintIn 200ms ease-out both;
}

.pet-hit {
  position: absolute;
  inset: 0;
  z-index: 1;
  padding: 0;
  border: none;
  background: transparent;
  cursor: pointer;
  pointer-events: auto;
}

.pet-hit:focus-visible {
  outline: 2px solid var(--primary-line);
  outline-offset: 2px;
  border-radius: var(--radius-lg);
}

.pet-close {
  position: absolute;
  top: -4px;
  right: 0;
  z-index: 2;
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  padding: 0;
  border: 1px solid var(--border-strong);
  border-radius: 50%;
  background: var(--panel);
  color: var(--text-3);
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
  opacity: 0.72;
  pointer-events: auto;
  transition: opacity 160ms ease, color 160ms ease, border-color 160ms ease;
}

.pet-close:hover {
  opacity: 1;
  color: var(--text);
  border-color: var(--primary-line);
}

.pet-close:focus-visible {
  outline: 2px solid var(--primary-line);
  outline-offset: 2px;
}

@keyframes petBreathe {
  0%,
  100% {
    transform: translateY(0) scale(1);
  }
  50% {
    transform: translateY(-2.5px) scale(1.02, 0.985);
  }
}

@keyframes petGreet {
  0%,
  100% {
    transform: rotate(0deg) translateY(0);
  }
  30% {
    transform: rotate(-2.4deg) translateY(-1.5px);
  }
  70% {
    transform: rotate(2.4deg) translateY(-1.5px);
  }
}

@keyframes petFocusSway {
  0%,
  100% {
    transform: translateY(0) rotate(0deg);
  }
  50% {
    transform: translateY(-1.5px) rotate(1.4deg);
  }
}

@keyframes petRestFloat {
  0%,
  100% {
    transform: translateY(0) scale(1);
  }
  50% {
    transform: translateY(-3px) scale(0.995, 1.01);
  }
}

@keyframes petNagBounce {
  0%,
  100% {
    transform: translateY(0) scale(1);
  }
  30% {
    transform: translateY(-5px) scale(1.015, 0.985);
  }
  60% {
    transform: translateY(0) scale(0.99, 1.01);
  }
}

@keyframes petCelebrate {
  0%,
  100% {
    transform: translateY(0) rotate(0deg);
  }
  35% {
    transform: translateY(-7px) rotate(-3deg);
  }
  70% {
    transform: translateY(-2px) rotate(3deg);
  }
}

@keyframes petBlink {
  0%,
  90%,
  100% {
    transform: scaleY(1);
  }
  94% {
    transform: scaleY(0.12);
  }
}

@keyframes petPageOpen {
  0%,
  100% {
    transform: scaleX(1);
  }
  50% {
    transform: scaleX(0.86);
  }
}

@keyframes petZFloat {
  0% {
    opacity: 0;
    transform: translate(0, 6px);
  }
  35% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: translate(4px, -8px);
  }
}

@keyframes petSparkle {
  0% {
    opacity: 0;
    transform: scale(0.4) rotate(0deg);
  }
  40% {
    opacity: 1;
    transform: scale(1) rotate(90deg);
  }
  100% {
    opacity: 0;
    transform: scale(0.5) rotate(180deg);
  }
}

@keyframes petHeart {
  0% {
    opacity: 0;
    transform: translate(-50%, 6px) scale(0.6);
  }
  25% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: translate(-50%, -26px) scale(1.1);
  }
}

@keyframes petHintIn {
  from {
    opacity: 0;
    transform: translateX(-50%) translateY(4px);
  }
  to {
    opacity: 1;
    transform: translateX(-50%) translateY(0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .pet-figure,
  .pet-page,
  .pet-eyes--open,
  .pet-sparkle,
  .pet-heart {
    animation: none !important;
  }

  .pet-z {
    animation: none !important;
    opacity: 1;
  }

  .pet-gaze {
    transform: none !important;
    transition: none !important;
  }

  .pet-bubble-enter-active,
  .pet-bubble-leave-active,
  .pet-quiet-hint {
    transition: none !important;
    animation: none !important;
  }

  .pet-bubble {
    backdrop-filter: none;
  }
}

/* ---- 深色模式皮肤压暗一档 ---- */
:global(html[data-theme='dark']) .skin-mint {
  --pet-body-light: #34d399;
  --pet-body-mid: #10b981;
  --pet-body-deep: #047857;
}

:global(html[data-theme='dark']) .skin-sunset {
  --pet-body-light: #fb923c;
  --pet-body-mid: #f97316;
  --pet-body-deep: #be123c;
}

/* ---- 成长形态 ---- */
.pet-glasses,
.pet-stack,
.pet-level-star,
.pet-mood-star,
.pet-hug {
  opacity: 0;
  transition: opacity 260ms ease, transform 260ms ease;
  transform-box: fill-box;
  transform-origin: 50% 50%;
}

.pet-glasses {
  transform: scale(0.86);
}

.level-2 .pet-glasses,
.level-3 .pet-glasses {
  opacity: 1;
  transform: scale(1);
}

.level-3 .pet-stack,
.level-3 .pet-level-star {
  opacity: 1;
}

.pet-glasses circle,
.pet-glasses path {
  fill: none;
  stroke: var(--pet-ink);
  stroke-width: 2.2;
  stroke-linecap: round;
}

.pet-stack rect {
  fill: var(--pet-page);
  stroke: var(--pet-body-deep);
  stroke-width: 1.1;
  stroke-linejoin: round;
}

.pet-level-star path,
.pet-mood-star path {
  fill: var(--primary-2);
}

.pet-hug path {
  fill: none;
  stroke: var(--pet-body-deep);
  stroke-width: 3;
  stroke-linecap: round;
  opacity: 0.9;
}

/* ---- 情绪姿态（mode 优先，仅 idle 生效） ---- */
.mood-tired .pet-ear {
  transform-box: fill-box;
  transform-origin: 50% 20%;
  transform: translateY(2.5px) scaleY(0.72);
  transition: transform 260ms ease;
}

.mood-tired .pet-eyes--open {
  animation: none;
  transform-box: fill-box;
  transform-origin: 50% 50%;
  transform: scaleY(0.42);
}

.is-idle.mood-anxious .pet-figure {
  animation: petAnxiousShake 0.9s ease-in-out infinite;
}

.mood-happy .pet-mood-star {
  opacity: 1;
  animation: petStarPop 1.1s ease-in-out infinite;
}

.is-idle.mood-happy .pet-figure {
  animation: petHappyHop 0.95s ease-in-out infinite;
}

@keyframes petAnxiousShake {
  0%,
  100% {
    transform: translateX(0);
  }
  25% {
    transform: translateX(-2px);
  }
  75% {
    transform: translateX(2px);
  }
}

@keyframes petHappyHop {
  0%,
  100% {
    transform: translateY(0) scale(1);
  }
  30% {
    transform: translateY(-8px) scale(1.02, 0.98);
  }
  55% {
    transform: translateY(0) scale(1);
  }
  70% {
    transform: translateY(-3px) scale(1);
  }
}

@keyframes petStarPop {
  0%,
  100% {
    transform: scale(0.72);
    opacity: 0.45;
  }
  50% {
    transform: scale(1.1);
    opacity: 1;
  }
}

/* ---- 右键菜单 ---- */
.pet-menu-mask {
  position: fixed;
  inset: 0;
  z-index: 55;
  pointer-events: auto;
}

.pet-menu {
  position: fixed;
  z-index: 60;
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 156px;
  padding: 6px;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-lg);
  background: var(--panel);
  box-shadow: var(--shadow-md);
  pointer-events: auto;
}

.pet-menu-item {
  padding: 7px 10px;
  border: none;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--text);
  font-family: inherit;
  font-size: 12px;
  line-height: 1.4;
  text-align: left;
  cursor: pointer;
  transition: background 140ms ease;
}

.pet-menu-item:hover:not(:disabled) {
  background: var(--bg-hover);
}

.pet-menu-item:disabled {
  color: var(--text-3);
  cursor: not-allowed;
}

.pet-menu-item:focus-visible {
  outline: 2px solid var(--primary-line);
  outline-offset: 1px;
}

.pet-hit {
  touch-action: none;
  user-select: none;
  cursor: grab;
}

.study-pet.is-dragging .pet-hit {
  cursor: grabbing;
}

@media (prefers-reduced-motion: reduce) {
  .is-idle.mood-anxious .pet-figure,
  .is-idle.mood-happy .pet-figure,
  .mood-happy .pet-mood-star,
  .pet-glasses,
  .pet-stack,
  .pet-level-star,
  .pet-hug,
  .mood-tired .pet-ear {
    animation: none !important;
    transition: none !important;
  }

  .study-pet {
    transition: none !important;
  }
}
</style>