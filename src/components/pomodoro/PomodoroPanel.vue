<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { usePomodoroStore, type PomodoroPhase } from '@/stores/pomodoro'
import { useCalendarStore } from '@/stores/calendar'
import { useMusicStore } from '@/stores/music'
import { useToast } from '@/composables/useToast'
import { pad2, todayStr } from '@/utils/dateParser'
import { addReview } from '@/utils/reviewLog'

const emit = defineEmits<{ back: [] }>()
const pomodoro = usePomodoroStore()
const calendar = useCalendarStore()
const music = useMusicStore()
const toast = useToast()

const settingsOpen = ref(false)
const goalDraft = ref(pomodoro.goal)

const radius = 128
const circumference = 2 * Math.PI * radius
const dashOffset = computed(() => circumference * (1 - pomodoro.progress))
const roundLabel = computed(
  () => `${(pomodoro.completed % pomodoro.settings.rounds) + 1} / ${pomodoro.settings.rounds}`,
)
const goalDone = computed(() => pomodoro.completed > 0 && !pomodoro.running)
const hasGoal = computed(() => pomodoro.goal.trim().length > 0)

const reviewOpen = ref(false)
const reviewLearned = ref('')
const reviewDifficulty = ref('')
const reviewMinutes = ref(pomodoro.settings.focus)
const canSaveReview = computed(
  () => reviewLearned.value.trim().length > 0 || reviewDifficulty.value.trim().length > 0,
)

function openReviewForm() {
  reviewMinutes.value = pomodoro.settings.focus
  reviewLearned.value = ''
  reviewDifficulty.value = ''
  reviewOpen.value = true
}

function skipReview() {
  reviewOpen.value = false
}

function saveReview() {
  if (!canSaveReview.value) return
  addReview({
    learned: reviewLearned.value,
    difficulty: reviewDifficulty.value,
    minutes: reviewMinutes.value,
  })
  reviewOpen.value = false
  toast.success('复盘已记录，可在学习洞察查看')
}

/** 上一轮 completed，用于区分「完成」与「跳过」——skip 不增加计数 */
let lastCompleted = pomodoro.completed
watch(
  () => pomodoro.completed,
  (completed) => {
    const finished = completed > lastCompleted
    lastCompleted = completed
    // finish() 会先累加 completed 再把 phase 切到 short/long，回调执行时 phase 已是休息阶段
    if (finished && (pomodoro.phase === 'short' || pomodoro.phase === 'long')) openReviewForm()
  },
)

/** 今日统计只读展示 history 当日值，缺失时回退到当日计数器（不写回，避免重复累加） */
const todayRecord = computed(() => pomodoro.history[todayStr()])
const todayCompleted = computed(() => todayRecord.value?.completed ?? pomodoro.completed)
const todayMinutes = computed(() => todayRecord.value?.minutes ?? pomodoro.minutes)

const linkedEvent = computed(() =>
  pomodoro.focusEventId ? calendar.events.find((e) => e.id === pomodoro.focusEventId) : undefined,
)
const hasLinkedEvent = computed(() => pomodoro.focusEventId !== '')

function cancelFocusEvent() {
  pomodoro.clearFocusEvent()
  toast.show('已取消日程关联')
}

function minutesToTime(total: number): string {
  const clamped = Math.min(total, 24 * 60 - 1)
  return `${pad2(Math.floor(clamped / 60))}:${pad2(clamped % 60)}`
}

function addGoalToCalendar() {
  const goal = pomodoro.goal.trim()
  if (!goal) return
  const now = new Date()
  const start = now.getHours() * 60 + now.getMinutes()
  calendar.addEvent({
    title: goal,
    date: todayStr(),
    startTime: minutesToTime(start),
    endTime: minutesToTime(start + 25),
    description: '番茄钟目标',
    color: 'green',
  })
  toast.success(`已把「${goal}」加入今天日程`)
}

const phaseTabs: { key: PomodoroPhase; label: string }[] = [
  { key: 'focus', label: '专注' },
  { key: 'short', label: '短休' },
  { key: 'long', label: '长休' },
]

function toggle() {
  if (pomodoro.running) {
    pomodoro.pause()
    return
  }
  pomodoro.start()
}

function setPhase(phase: PomodoroPhase) {
  pomodoro.setPhase(phase)
}

function saveGoal() {
  pomodoro.setGoal(goalDraft.value)
}

function setNumber(key: 'focus' | 'short' | 'long' | 'rounds', event: Event) {
  const value = Number((event.target as HTMLInputElement).value)
  pomodoro.updateSettings({ [key]: value })
}

function toggleBoolean(key: 'autoStart' | 'sound', event: Event) {
  pomodoro.updateSettings({ [key]: (event.target as HTMLInputElement).checked })
}

function requestNotify() {
  if ('Notification' in window && Notification.permission === 'default') {
    void Notification.requestPermission()
  }
}

function onKey(event: KeyboardEvent) {
  if (event.code !== 'Space') return
  if (reviewOpen.value) return
  const target = event.target as HTMLElement | null
  if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
  event.preventDefault()
  toggle()
}

function updateTitle() {
  document.title = pomodoro.running
    ? `${pomodoro.formatted} · ${pomodoro.phaseLabel} - 番茄钟`
    : '番茄钟 · 智伴 CampusMate'
}

onMounted(() => {
  pomodoro.init()
  updateTitle()
  window.addEventListener('keydown', onKey)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  document.title = '智伴 CampusMate · 校园智能助手'
})

watch(() => pomodoro.remaining, updateTitle)
watch(() => pomodoro.phase, updateTitle)

// 进入专注自动暂停背景音乐，避免干扰
watch(
  () => pomodoro.running,
  (running) => {
    if (running && pomodoro.phase === 'focus') music.pause()
  },
)
</script>

<template>
  <div class="pomodoro-panel">
    <header class="pomo-head">
      <div>
        <h2 class="pomo-title">番茄钟</h2>
        <p class="pomo-sub">专注 {{ pomodoro.settings.focus }} 分钟 · 短休 {{ pomodoro.settings.short }} 分钟 · 每 {{ pomodoro.settings.rounds }} 轮长休</p>
      </div>
      <div class="pomo-head-actions">
        <span class="chip">{{ todayCompleted }} 个番茄 · {{ todayMinutes }} 分钟</span>
        <button class="btn btn-ghost btn-sm" @click="emit('back')">返回对话</button>
      </div>
    </header>

    <section class="panel-card pomo-hero">
      <div class="pomo-tabs">
        <button
          v-for="tab in phaseTabs"
          :key="tab.key"
          class="pomo-tab"
          :class="{ 'is-active': pomodoro.phase === tab.key }"
          @click="setPhase(tab.key)"
        >
          {{ tab.label }}
        </button>
      </div>

      <div v-if="hasLinkedEvent" class="focus-link">
        <span class="focus-link-icon" aria-hidden="true">◎</span>
        <div class="focus-link-body">
          <span class="focus-link-label">关联日程</span>
          <strong class="focus-link-title">
            {{ linkedEvent ? linkedEvent.title : '该日程已被删除' }}
          </strong>
        </div>
        <button class="btn btn-ghost btn-sm" @click="cancelFocusEvent">取消关联</button>
      </div>

      <div class="ring-wrap" :class="`is-${pomodoro.phase}`">
        <svg class="ring" viewBox="0 0 300 300" aria-hidden="true">
          <circle class="ring-bg" cx="150" cy="150" :r="radius" />
          <circle
            class="ring-fg"
            cx="150"
            cy="150"
            :r="radius"
            :stroke-dasharray="circumference"
            :stroke-dashoffset="dashOffset"
          />
        </svg>
        <div class="ring-center">
          <span class="phase-label">{{ pomodoro.phaseLabel }}</span>
          <strong class="pomo-time">{{ pomodoro.formatted }}</strong>
          <span class="round-label">第 {{ roundLabel }} 轮</span>
        </div>
      </div>

      <div class="pomo-actions">
        <button class="btn btn-primary pomo-main" @click="toggle">
          {{ pomodoro.running ? '暂停' : pomodoro.phase === 'focus' ? '开始专注' : '开始休息' }}
        </button>
        <button class="btn btn-ghost btn-sm" @click="pomodoro.reset()">重置</button>
        <button class="btn btn-ghost btn-sm" @click="pomodoro.skip()">跳过</button>
      </div>
      <p class="pomo-tip">空格键开始 / 暂停 · 完成自动进入下一阶段</p>
    </section>

    <div class="pomo-grid">
      <section class="panel-card">
        <div class="card-head">
          <span class="card-title">本轮目标</span>
          <div class="goal-head-actions">
            <button v-if="hasGoal" class="btn btn-ghost btn-sm" @click="addGoalToCalendar">转日程</button>
            <span class="chip" :class="{ 'is-accent': goalDone }">{{ goalDone ? '已完成' : '进行中' }}</span>
          </div>
        </div>
        <textarea
          v-model="goalDraft"
          class="goal-input"
          maxlength="60"
          rows="3"
          placeholder="这 25 分钟要完成什么？例如：写完课程设计第 3 章"
          @change="saveGoal"
        ></textarea>
        <p class="goal-hint">保存后会在番茄钟里一直保留，完成一个番茄后自动记为“已完成”。</p>
      </section>

      <section class="panel-card">
        <div class="card-head">
          <span class="card-title">今日统计</span>
          <span class="chip">本地保存</span>
        </div>
        <div class="stats">
          <div class="stat">
            <strong>{{ todayCompleted }}</strong>
            <span>完成番茄</span>
          </div>
          <div class="stat">
            <strong>{{ todayMinutes }}</strong>
            <span>专注分钟</span>
          </div>
          <div class="stat">
            <strong>{{ Math.round((todayMinutes / 60) * 10) / 10 }}</strong>
            <span>小时</span>
          </div>
        </div>
        <div class="round-dots">
          <i
            v-for="index in pomodoro.settings.rounds"
            :key="index"
            :class="{ 'is-done': index <= pomodoro.completed % pomodoro.settings.rounds || (pomodoro.completed > 0 && pomodoro.completed % pomodoro.settings.rounds === 0) }"
          />
        </div>
      </section>
    </div>

    <section class="panel-card pomo-settings">
      <div class="card-head">
        <span class="card-title">设置</span>
        <button class="btn btn-ghost btn-sm" @click="settingsOpen = !settingsOpen">
          {{ settingsOpen ? '收起' : '展开' }}
        </button>
      </div>

      <div v-if="settingsOpen" class="settings-grid">
        <label class="setting">
          <span>专注时长</span>
          <div class="setting-input">
            <input type="number" min="1" max="90" :value="pomodoro.settings.focus" @change="setNumber('focus', $event)" />
            <em>分钟</em>
          </div>
        </label>
        <label class="setting">
          <span>短休息</span>
          <div class="setting-input">
            <input type="number" min="1" max="90" :value="pomodoro.settings.short" @change="setNumber('short', $event)" />
            <em>分钟</em>
          </div>
        </label>
        <label class="setting">
          <span>长休息</span>
          <div class="setting-input">
            <input type="number" min="1" max="90" :value="pomodoro.settings.long" @change="setNumber('long', $event)" />
            <em>分钟</em>
          </div>
        </label>
        <label class="setting">
          <span>长休间隔</span>
          <div class="setting-input">
            <input type="number" min="1" max="8" :value="pomodoro.settings.rounds" @change="setNumber('rounds', $event)" />
            <em>轮</em>
          </div>
        </label>
        <label class="switch">
          <input type="checkbox" :checked="pomodoro.settings.autoStart" @change="toggleBoolean('autoStart', $event)" />
          <span>阶段结束后自动开始下一阶段</span>
        </label>
        <label class="switch">
          <input type="checkbox" :checked="pomodoro.settings.sound" @change="toggleBoolean('sound', $event)" />
          <span>完成提示音</span>
        </label>
        <button class="btn btn-soft btn-sm" @click="requestNotify">开启桌面通知</button>
      </div>
    </section>

    <div v-if="reviewOpen" class="review-mask" @click.self="skipReview">
      <section class="review-dialog" role="dialog" aria-modal="true" aria-labelledby="review-dialog-title">
        <header class="review-head">
          <div>
            <h3 id="review-dialog-title" class="review-title">专注复盘</h3>
            <p class="review-sub">刚完成 {{ reviewMinutes }} 分钟专注，记两笔再休息</p>
          </div>
          <button class="review-close" type="button" aria-label="跳过复盘" @click="skipReview">✕</button>
        </header>

        <div class="review-field">
          <span class="review-label">今天学了什么</span>
          <textarea
            v-model="reviewLearned"
            class="review-input"
            rows="3"
            maxlength="200"
            placeholder="例如：搞懂了动态规划的状态转移方程"
          ></textarea>
          <span class="review-count">{{ reviewLearned.length }} / 200</span>
        </div>

        <div class="review-field">
          <span class="review-label">遇到什么困难</span>
          <textarea
            v-model="reviewDifficulty"
            class="review-input"
            rows="3"
            maxlength="200"
            placeholder="例如：边界条件总是漏，明天再看一遍"
          ></textarea>
          <span class="review-count">{{ reviewDifficulty.length }} / 200</span>
        </div>

        <footer class="review-actions">
          <button class="btn btn-ghost btn-sm" type="button" @click="skipReview">跳过</button>
          <button
            class="btn btn-primary btn-sm"
            type="button"
            :disabled="!canSaveReview"
            @click="saveReview"
          >
            保存
          </button>
        </footer>
      </section>
    </div>
  </div>
</template>

<style scoped>
.pomodoro-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
  padding: 2px;
  overflow-y: auto;
}

.pomo-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.pomo-title {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  color: var(--text);
}

.pomo-sub {
  margin: 4px 0 0;
  font-size: 11.5px;
  color: var(--text-3);
}

.pomo-head-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.pomo-hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  padding: 20px 18px 18px;
  background:
    radial-gradient(circle at 50% 18%, var(--primary-soft), transparent 62%),
    var(--panel);
}

.pomo-tabs {
  display: inline-flex;
  gap: 4px;
  padding: 3px;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: var(--panel-2);
}

.pomo-tab {
  padding: 5px 14px;
  border-radius: 999px;
  font-size: 11.5px;
  color: var(--text-3);
}

.pomo-tab.is-active {
  background: var(--panel);
  color: var(--text);
  box-shadow: var(--shadow-sm);
}

.focus-link {
  display: flex;
  align-items: center;
  gap: 10px;
  width: min(100%, 420px);
  padding: 8px 12px;
  border-radius: 11px;
  border: 1px solid var(--primary-line);
  background: var(--primary-soft);
}

.focus-link-icon {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: var(--panel);
  color: var(--primary);
  font-size: 13px;
  flex: none;
}

.focus-link-body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}

.focus-link-label {
  font-size: 10px;
  letter-spacing: 0.12em;
  color: var(--text-3);
}

.focus-link-title {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ring-wrap {
  position: relative;
  width: min(300px, 62vh);
  aspect-ratio: 1;
  color: var(--primary);
}

.ring-wrap.is-short {
  color: var(--outline);
}

.ring-wrap.is-long {
  color: var(--competition);
}

.ring {
  width: 100%;
  height: 100%;
  transform: rotate(-90deg);
}

.ring-bg {
  fill: none;
  stroke: var(--border);
  stroke-width: 10;
}

.ring-fg {
  fill: none;
  stroke: currentColor;
  stroke-width: 10;
  stroke-linecap: round;
  transition: stroke-dashoffset 0.35s linear, stroke 0.3s ease;
  filter: drop-shadow(0 0 8px color-mix(in srgb, currentColor 45%, transparent));
}

.ring-center {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
}

.phase-label {
  font-size: 11px;
  letter-spacing: 0.18em;
  color: var(--text-3);
}

.pomo-time {
  font-size: clamp(38px, 7vh, 52px);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--text);
  line-height: 1;
}

.round-label {
  font-size: 11px;
  color: var(--text-3);
}

.pomo-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  justify-content: center;
}

.pomo-main {
  min-width: 136px;
}

.pomo-tip {
  margin: 0;
  font-size: 10px;
  color: var(--text-3);
}

.pomo-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
  gap: 12px;
}

.goal-head-actions {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.goal-input {
  width: 100%;
  padding: 8px 10px;
  border-radius: 9px;
  border: 1px solid var(--border);
  background: var(--panel-2);
  color: var(--text);
  font-size: 12px;
  font-family: inherit;
  line-height: 1.6;
  resize: vertical;
}

.goal-input:focus {
  outline: none;
  border-color: var(--primary-line);
  box-shadow: 0 0 0 3px var(--primary-soft);
}

.goal-hint {
  margin: 6px 0 0;
  font-size: 10px;
  line-height: 1.5;
  color: var(--text-3);
}

.stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  padding: 10px 4px;
  border-radius: 9px;
  background: var(--panel-2);
}

.stat strong {
  font-size: 20px;
  color: var(--text);
  font-variant-numeric: tabular-nums;
}

.stat span {
  font-size: 10px;
  color: var(--text-3);
}

.round-dots {
  display: flex;
  gap: 5px;
  margin-top: 10px;
}

.round-dots i {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--border);
}

.round-dots i.is-done {
  background: var(--primary);
  box-shadow: 0 0 0 3px var(--primary-soft);
}

.pomo-settings .settings-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 14px;
  margin-top: 4px;
}

.setting {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11.5px;
  color: var(--text-2);
}

.setting-input {
  display: flex;
  align-items: center;
  gap: 4px;
}

.setting-input input {
  width: 58px;
  height: 28px;
  padding: 0 8px;
  border-radius: 7px;
  border: 1px solid var(--border);
  background: var(--panel-2);
  color: var(--text);
  font-size: 12px;
}

.setting-input em {
  font-style: normal;
  font-size: 10px;
  color: var(--text-3);
}

.switch {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 11.5px;
  color: var(--text-2);
}

.switch input {
  accent-color: var(--primary);
}

@media (max-width: 1100px) {
  .pomo-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

.review-mask {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgba(10, 12, 22, 0.58);
  backdrop-filter: blur(6px);
}

.review-dialog {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: min(460px, 100%);
  max-height: calc(100vh - 48px);
  overflow-y: auto;
  padding: 18px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--border);
  background: var(--panel);
  box-shadow: var(--shadow-lg);
}

.review-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.review-title {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  color: var(--text);
}

.review-sub {
  margin: 3px 0 0;
  font-size: 11px;
  color: var(--text-3);
}

.review-close {
  flex: none;
  width: 26px;
  height: 26px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border);
  background: var(--panel-2);
  color: var(--text-3);
  font-size: 11px;
  line-height: 1;
}

.review-close:hover {
  border-color: var(--border-strong);
  color: var(--text);
}

.review-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.review-label {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--text-2);
}

.review-input {
  width: 100%;
  padding: 8px 10px;
  border-radius: 9px;
  border: 1px solid var(--border);
  background: var(--panel-2);
  color: var(--text);
  font-size: 12px;
  font-family: inherit;
  line-height: 1.6;
  resize: vertical;
}

.review-input:focus {
  outline: none;
  border-color: var(--primary-line);
  box-shadow: 0 0 0 3px var(--primary-soft);
}

.review-count {
  align-self: flex-end;
  font-size: 10px;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}

.review-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

@media (max-width: 900px) {
  .ring-wrap {
    width: min(240px, 46vh);
  }

  .pomo-settings .settings-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .pomo-head {
    flex-wrap: wrap;
  }
}
</style>