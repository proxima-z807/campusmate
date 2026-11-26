<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import CalendarSidebar from '@/components/calendar/CalendarSidebar.vue'
import ReminderWatcher from '@/components/calendar/ReminderWatcher.vue'
import ChatArea from '@/components/chat/ChatArea.vue'
import CommandPalette, { type PaletteAction } from '@/components/command/CommandPalette.vue'
import LandingPage from '@/components/landing/LandingPage.vue'
import HeaderBar from '@/components/layout/HeaderBar.vue'
import MainLayout from '@/components/layout/MainLayout.vue'
import ToastHost from '@/components/layout/ToastHost.vue'
import StudyPet, {
  type PetActionType,
  type PetContext,
  type PetLevel,
  type PetMode,
  type PetMood,
} from '@/components/pet/StudyPet.vue'
import PomodoroPanel from '@/components/pomodoro/PomodoroPanel.vue'
import SplashScreen from '@/components/splash/SplashScreen.vue'
import StagePanel from '@/components/stage/StagePanel.vue'
import ToolPanel from '@/components/tools/ToolPanel.vue'
import { useToast } from '@/composables/useToast'
import { useCalendarStore } from '@/stores/calendar'
import { useChatStore } from '@/stores/chat'
import { usePomodoroStore } from '@/stores/pomodoro'
import type { AppView, CenterView, FeaturePayload, MobilePanel, StageKey, Theme } from '@/types'
import { buildBackup, buildIcs, downloadText, parseBackup } from '@/utils/backup'
import { applyFullBackup, buildFullBackup, parseFullBackup } from '@/utils/backupAll'
import { addDays, formatDate, pad2, timeToMinutes, todayStr } from '@/utils/dateParser'

const THEME_KEY = 'campusmate.theme'
const SPLASH_DURATION = 700

const chat = useChatStore()
const calendar = useCalendarStore()
const pomodoro = usePomodoroStore()
const toast = useToast()

const theme = ref<Theme>(readTheme())
const view = ref<AppView>('home')
const centerView = ref<CenterView>('chat')
const stageKey = ref<StageKey>('schedule')
const showSplash = ref(true)
const leftCollapsed = ref(false)
const rightCollapsed = ref(false)
const mobilePanel = ref<MobilePanel>(null)
const chatRef = ref<InstanceType<typeof ChatArea> | null>(null)
const importInput = ref<HTMLInputElement | null>(null)
const fullImportInput = ref<HTMLInputElement | null>(null)

let splashTimer = 0

function readTheme(): Theme {
  try {
    return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

function applyTheme(next: Theme) {
  document.documentElement.dataset.theme = next
  try {
    localStorage.setItem(THEME_KEY, next)
  } catch {
    /* 忽略 */
  }
}

function toggleTheme() {
  theme.value = theme.value === 'light' ? 'dark' : 'light'
}

watch(theme, applyTheme)

function dismissSplash() {
  window.clearTimeout(splashTimer)
  showSplash.value = false
}

/* ---- 学习桌宠：仅会话内可见，不写存储 ---- */
const PET_NAG_DELAY = 30 * 60 * 1000
const PET_ACTIVITY_THROTTLE = 5 * 1000
const PET_GREET_DURATION = 8 * 1000
const PET_CELEBRATE_DURATION = 6 * 1000
const PET_SLEEP_START_HOUR = 23
const PET_SLEEP_END_HOUR = 6
const PET_NAG_EVENT_WINDOW = 15
const PET_WEEK_SPAN = 7

const petVisible = ref(true)
const petClock = ref(Date.now())
const petActiveAt = ref(Date.now())
const petGreetUntil = ref(0)
const petCelebrateUntil = ref(0)

/** 近 7 天专注分钟；当天取 history 与累计分钟中的较大值（restore 后 history 可能落后） */
const petWeekMinutes = computed(() => {
  const base = new Date(petClock.value)
  const todayKey = formatDate(base)
  let total = 0
  for (let offset = 1; offset < PET_WEEK_SPAN; offset += 1) {
    total += pomodoro.history[formatDate(addDays(base, -offset))]?.minutes ?? 0
  }
  return total + Math.max(pomodoro.history[todayKey]?.minutes ?? 0, pomodoro.minutes)
})

/** 成长形态：累计专注分钟的阈值映射 */
const petLevel = computed<PetLevel>(() => {
  let total = 0
  for (const entry of Object.values(pomodoro.history)) total += entry.minutes ?? 0
  if (total < 300) return 1
  if (total < 1500) return 2
  return 3
})

const PET_HAPPY_DURATION = 3000
const petHappyUntil = ref(0)
const petMoodTick = ref(Date.now())
let petMoodTimer = 0

/** 刚完成番茄的 3 秒内为 happy，否则跟随聊天情绪 */
const petMood = computed<PetMood>(() => {
  void petMoodTick.value
  return Date.now() < petHappyUntil.value ? 'happy' : (chat.lastMood as PetMood)
})

function markPetHappy(): void {
  petHappyUntil.value = Date.now() + PET_HAPPY_DURATION
  window.clearTimeout(petMoodTimer)
  petMoodTimer = window.setTimeout(() => {
    petMoodTick.value = Date.now()
  }, PET_HAPPY_DURATION + 60)
}

const petHasOverlap = computed(() => {
  const todayEvents = calendar.events.filter((event) => event.date === todayStr() && !event.done)
  return todayEvents.some((event) =>
    calendar.findConflicts(event).some((other) => other.id !== event.id),
  )
})

const petContext = computed<PetContext>(() => {
  const now = new Date(petClock.value)
  const currentMinutes = now.getHours() * 60 + now.getMinutes()
  const todayEvents = calendar.events.filter((event) => event.date === todayStr())
  const candidates = todayEvents
    .filter((event) => !event.done && event.startTime)
    .map((event) => {
      const extra = event as typeof event & { location?: string; commuteMinutes?: number }
      return {
        title: event.title,
        place: extra.location ?? '',
        offset: timeToMinutes(event.startTime) - (extra.commuteMinutes ?? 0) - currentMinutes,
      }
    })
    .sort((a, b) => a.offset - b.offset)
  // 优先取下一个尚未出发的日程；若今天都已过，则回退到最近刚过的一项（offset 为负）
  const nextEvent = candidates.find((item) => item.offset >= 0) ?? candidates[candidates.length - 1]

  return {
    todosLeft: calendar.todayTodos.length,
    todayEventCount: todayEvents.length,
    nextEventTitle: nextEvent?.title ?? '',
    nextEventMinutes: nextEvent ? nextEvent.offset : -1,
    nextEventPlace: nextEvent?.place ?? '',
    weekMinutes: petWeekMinutes.value,
    completedToday: pomodoro.completed,
    hasOverlap: petHasOverlap.value,
  }
})

const petMode = computed<PetMode>(() => {
  if (pomodoro.running) return pomodoro.phase === 'focus' ? 'focus' : 'rest'

  const now = petClock.value
  if (now < petCelebrateUntil.value) return 'celebrate'

  const hour = new Date(now).getHours()
  if (hour >= PET_SLEEP_START_HOUR || hour < PET_SLEEP_END_HOUR) return 'sleep'

  const { todosLeft, nextEventMinutes } = petContext.value
  const idleTooLong = todosLeft > 0 && now - petActiveAt.value >= PET_NAG_DELAY
  const eventSoon = nextEventMinutes >= 1 && nextEventMinutes <= PET_NAG_EVENT_WINDOW
  if (idleTooLong || eventSoon) return 'nag'

  if (now < petGreetUntil.value) return 'greet'
  return 'idle'
})

let petTimer = 0
let petDeadlineTimer = 0
let petActivityStamp = 0

function markPetActive() {
  petActiveAt.value = Date.now()
  petClock.value = petActiveAt.value
  petActivityStamp = petActiveAt.value
}

function onPetActivity() {
  if (Date.now() - petActivityStamp < PET_ACTIVITY_THROTTLE) return
  markPetActive()
}

/** greet / celebrate 是限时状态，到期后主动刷新时钟，不必等 30 秒心跳 */
function schedulePetDeadline() {
  window.clearTimeout(petDeadlineTimer)
  const now = Date.now()
  const deadlines = [petGreetUntil.value, petCelebrateUntil.value].filter((time) => time > now)
  if (deadlines.length === 0) return
  petDeadlineTimer = window.setTimeout(() => {
    petClock.value = Date.now()
    schedulePetDeadline()
  }, Math.min(...deadlines) - now + 80)
}

watch(
  () => pomodoro.completed,
  (next, prev) => {
    if (next > prev) {
      petCelebrateUntil.value = Date.now() + PET_CELEBRATE_DURATION
      markPetHappy()
      schedulePetDeadline()
    }
    markPetActive()
  },
)

onMounted(() => {
  applyTheme(theme.value)
  pomodoro.init()
  markPetActive()
  petGreetUntil.value = Date.now() + PET_GREET_DURATION
  schedulePetDeadline()
  petTimer = window.setInterval(() => {
    petClock.value = Date.now()
  }, 30_000)
  window.addEventListener('pointerdown', onPetActivity, { passive: true })
  splashTimer = window.setTimeout(() => {
    showSplash.value = false
  }, SPLASH_DURATION)
})

onBeforeUnmount(() => {
  window.clearTimeout(splashTimer)
  window.clearInterval(petTimer)
  window.clearTimeout(petDeadlineTimer)
  window.clearTimeout(petMoodTimer)
  window.removeEventListener('pointerdown', onPetActivity)
})

function isMobileViewport() {
  return window.matchMedia('(max-width: 900px)').matches
}

function toggleLeft() {
  if (isMobileViewport()) {
    mobilePanel.value = mobilePanel.value === 'calendar' ? null : 'calendar'
    return
  }
  leftCollapsed.value = !leftCollapsed.value
}

function toggleRight() {
  if (isMobileViewport()) {
    mobilePanel.value = mobilePanel.value === 'tools' ? null : 'tools'
    return
  }
  rightCollapsed.value = !rightCollapsed.value
}

function goHome() {
  view.value = 'home'
  mobilePanel.value = null
}

async function enterWorkspace(prompt?: string) {
  mobilePanel.value = null
  centerView.value = 'chat'
  view.value = 'workspace'
  if (!prompt) return
  await nextTick()
  window.setTimeout(() => {
    chatRef.value?.sendQuick(prompt)
  }, 90)
}

function openPomodoro() {
  centerView.value = 'pomodoro'
  mobilePanel.value = null
}

function openStage(key: StageKey) {
  mobilePanel.value = null
  centerView.value = 'stage'
  stageKey.value = key
}

function onPetAction(action: { type: PetActionType }) {
  if (action.type === 'focus') {
    openPomodoro()
    return
  }
  view.value = 'workspace'
  openStage(action.type === 'insights' ? 'insights' : 'schedule')
}

function backToChat() {
  centerView.value = 'chat'
}

const activeFeature = ref('')

const STAGE_KEYS: StageKey[] = [
  'schedule',
  'todos',
  'cleanup',
  'competitions',
  'favorites',
  'outline',
  'data',
  'music',
  'insights',
]

function isStageKey(value: string): value is StageKey {
  return (STAGE_KEYS as string[]).includes(value)
}

const FN_PROMPTS: Record<string, string> = {
  schedule: '明天下午三点去图书馆复习',
  competition: '最近有什么适合大二的前端比赛',
  outline: '生成一个项目汇报PPT大纲',
}

function onFeature(payload: FeaturePayload) {
  activeFeature.value = payload.feature ?? ''
  if (payload.action === 'import') {
    view.value = 'workspace'
    mobilePanel.value = null
    rightCollapsed.value = false
    toast.show('把 txt / csv 课表拖到右侧「导入课表」区域即可')
    return
  }
  if (payload.action === 'stage' && payload.stage && isStageKey(payload.stage)) {
    view.value = 'workspace'
    openStage(payload.stage)
    return
  }
  void enterWorkspace(payload.prompt)
}

function onChatFeature(fn: string) {
  activeFeature.value = fn
  if (fn === 'import') {
    rightCollapsed.value = false
    toast.show('把 txt / csv 课表拖到右侧「导入课表」区域即可')
    return
  }
  chatRef.value?.sendQuick(FN_PROMPTS[fn] ?? '')
}

function clearChat() {
  if (chat.messages.length === 0) {
    toast.show('对话已经是空的')
    return
  }
  chat.clearMessages()
  toast.success('对话记录已清空')
}

function exportSchedule() {
  const now = new Date()
  downloadText(
    `campusmate-schedule-${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}.json`,
    buildBackup(calendar.events),
    'application/json;charset=utf-8',
  )
  toast.success('日程已导出为 JSON')
}

function exportIcs() {
  const now = new Date()
  downloadText(
    `campusmate-${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}.ics`,
    buildIcs(calendar.events),
    'text/calendar;charset=utf-8',
  )
  toast.success('日程已导出为 ICS')
}

function triggerImport() {
  importInput.value?.click()
}

async function onImportFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  let text = ''
  try {
    text = await file.text()
  } catch {
    toast.warn('文件读取失败，请重新选择')
    input.value = ''
    return
  }

  const result = parseBackup(text)
  if (!result.ok) {
    toast.warn(result.error)
    input.value = ''
    return
  }
  if (result.events.length === 0) {
    toast.warn('文件中没有可识别的日程数据')
    input.value = ''
    return
  }

  const proceed = window.confirm(`导入将替换当前 ${calendar.events.length} 项日程，确定继续？`)
  if (proceed) {
    const count = calendar.replaceAll(result.events)
    calendar.selectDate(todayStr())
    toast.success(`已导入 ${count} 项日程`)
  }
  input.value = ''
}

function exportAll() {
  const now = new Date()
  downloadText(
    `campusmate-backup-${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}.json`,
    buildFullBackup(),
    'application/json;charset=utf-8',
  )
  toast.success('全部数据已导出')
}

function triggerFullImport() {
  fullImportInput.value?.click()
}

async function onFullImportFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return

  let text = ''
  try {
    text = await file.text()
  } catch {
    toast.warn('文件读取失败，请重新选择')
    return
  }

  const result = parseFullBackup(text)
  if (!result.ok) {
    toast.warn(result.error)
    return
  }
  if (!window.confirm('导入将覆盖当前全部本地数据，确定继续？')) return

  toast.success('备份已恢复，正在刷新页面…')
  applyFullBackup(result.data)
}

function onCommand(prompt: string) {
  mobilePanel.value = null
  centerView.value = 'chat'
  chatRef.value?.sendQuick(prompt)
}

function onPaletteAction(action: PaletteAction) {
  switch (action.type) {
    case 'stage':
      view.value = 'workspace'
      openStage(action.key)
      break
    case 'pomodoro':
      view.value = 'workspace'
      openPomodoro()
      break
    case 'chat':
      view.value = 'workspace'
      backToChat()
      break
    case 'home':
      goHome()
      break
    case 'prompt':
      void enterWorkspace(action.prompt)
      break
    case 'theme':
      toggleTheme()
      break
    case 'export':
      exportAll()
      break
  }
}
</script>

<template>
  <div class="app-shell">
    <transition name="splash-fade">
      <SplashScreen v-if="showSplash" @skip="dismissSplash" />
    </transition>

    <StudyPet
      v-if="petVisible && !showSplash"
      :mode="petMode"
      :context="petContext"
      :level="petLevel"
      :mood="petMood"
      @dismiss="petVisible = false"
      @action="onPetAction"
    />

    <template v-if="!showSplash">
      <HeaderBar
        :theme="theme"
        :view="view"
        :pending-count="calendar.todayPendingCount"
        :left-collapsed="leftCollapsed"
        :right-collapsed="rightCollapsed"
        @toggle-theme="toggleTheme"
        @toggle-left="toggleLeft"
        @toggle-right="toggleRight"
        @clear-chat="clearChat"
        @export-schedule="exportSchedule"
        @export-ics="exportIcs"
        @import-schedule="triggerImport"
        @export-all="exportAll"
        @import-all="triggerFullImport"
        @go-home="goHome"
        @go-workspace="enterWorkspace()"
      />

      <ReminderWatcher />

      <input
        ref="importInput"
        type="file"
        accept=".json,application/json"
        hidden
        @change="onImportFile"
      />

      <input
        ref="fullImportInput"
        type="file"
        accept=".json,application/json"
        hidden
        @change="onFullImportFile"
      />

      <LandingPage
        v-if="view === 'home'"
        @enter="enterWorkspace"
        @feature="onFeature"
      />

      <MainLayout
        v-else
        :left-collapsed="leftCollapsed"
        :right-collapsed="rightCollapsed"
        :mobile-panel="mobilePanel"
      >
        <template #left>
          <CalendarSidebar
            :active-stage="centerView === 'stage' ? stageKey : null"
            :pomodoro-active="centerView === 'pomodoro'"
            @open-pomodoro="openPomodoro"
            @open-stage="openStage"
          />
        </template>

        <ChatArea
          v-if="centerView === 'chat'"
          ref="chatRef"
          :active-feature="activeFeature"
          @feature="onChatFeature"
          @go-home="goHome"
        />
        <PomodoroPanel v-else-if="centerView === 'pomodoro'" @back="backToChat" />
        <StagePanel
          v-else
          :stage="stageKey"
          @back="backToChat"
          @command="onCommand"
          @export-all="exportAll"
          @import-all="triggerFullImport"
          @open-pomodoro="openPomodoro"
        />

        <template #right>
          <ToolPanel
            :active-stage="centerView === 'stage' ? stageKey : null"
            @open-stage="openStage"
            @command="onCommand"
            @export-all="exportAll"
            @import-all="triggerFullImport"
          />
        </template>
      </MainLayout>

      <transition name="fade-up">
        <div v-if="mobilePanel" class="mobile-mask" @click="mobilePanel = null" />
      </transition>

      <CommandPalette @action="onPaletteAction" />

      <ToastHost />
    </template>
  </div>
</template>

<style scoped>
.app-shell {
  height: 100%;
}

.splash-fade-leave-active {
  transition: opacity 0.5s ease, filter 0.5s ease, transform 0.5s ease;
}

.splash-fade-leave-to {
  opacity: 0;
  filter: blur(10px);
  transform: scale(1.035);
}

.mobile-mask {
  display: none;
}

@media (max-width: 900px) {
  .mobile-mask {
    display: block;
    position: fixed;
    inset: var(--header-h) 0 0;
    z-index: 55;
    background: rgba(10, 14, 22, 0.45);
    backdrop-filter: blur(2px);
  }
}
</style>