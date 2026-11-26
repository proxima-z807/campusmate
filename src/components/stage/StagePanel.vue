<script setup lang="ts">
import { computed, ref } from 'vue'
import CalendarBoard from '@/components/calendar/CalendarBoard.vue'
import ClearScheduleModal from '@/components/calendar/ClearScheduleModal.vue'
import DayEventList from '@/components/calendar/DayEventList.vue'
import EventFormModal from '@/components/calendar/EventFormModal.vue'
import TodoList from '@/components/calendar/TodoList.vue'
import InsightsPanel from '@/components/insights/InsightsPanel.vue'
import AllCompetitions from '@/components/tools/AllCompetitions.vue'
import AmbientMusicCard from '@/components/tools/AmbientMusicCard.vue'
import DataImport from '@/components/tools/DataImport.vue'
import FavoritesPanel from '@/components/tools/FavoritesPanel.vue'
import ImportSchedule from '@/components/tools/ImportSchedule.vue'

import TemplateList from '@/components/tools/TemplateList.vue'
import { useToast } from '@/composables/useToast'
import { useCalendarStore } from '@/stores/calendar'
import { useFavoritesStore } from '@/stores/favorites'
import { usePomodoroStore } from '@/stores/pomodoro'
import type { CalendarEvent, StageKey } from '@/types'
import { WEEKDAY_LABELS, addDays, formatDate, parseDateStr, todayStr } from '@/utils/dateParser'
import { ICON_PATHS, STAGE_ICON, STAGE_META } from './stageMeta'

const props = defineProps<{ stage: StageKey }>()

const emit = defineEmits<{
  back: []
  command: [prompt: string]
  'export-all': []
  'import-all': []
  'open-pomodoro': []
}>()

const calendar = useCalendarStore()
const favorites = useFavoritesStore()
const pomodoro = usePomodoroStore()
const toast = useToast()

const formOpen = ref(false)
const clearOpen = ref(false)
const range = ref<{ start: string; end: string } | null>(null)
/** 数据管理合并页内部的分段 */
const dataTab = ref<'import' | 'timetable' | 'backup'>('import')

const meta = computed(() => STAGE_META[props.stage])
const iconPaths = computed(() => ICON_PATHS[STAGE_ICON[props.stage]])

const selectedCount = computed(() => calendar.eventsOfSelectedDate.length)
const selectedDoneCount = computed(() => calendar.eventsOfSelectedDate.filter((e) => e.done).length)
const todayEventCount = computed(() => calendar.events.filter((e) => e.date === todayStr()).length)

const selectedDate = computed(() => parseDateStr(calendar.selectedDate))
const selectedDay = computed(() => selectedDate.value.getDate())
const selectedWeekday = computed(() => WEEKDAY_LABELS[selectedDate.value.getDay()])
const selectedMonthLabel = computed(
  () => `${selectedDate.value.getFullYear()} 年 ${selectedDate.value.getMonth() + 1} 月`,
)

const monthEvents = computed(() => {
  const prefix = calendar.selectedDate.slice(0, 7)
  return calendar.events.filter((e) => e.date.startsWith(prefix))
})
const monthTotal = computed(() => monthEvents.value.length)
const monthPercent = computed(() => {
  if (monthTotal.value === 0) return 0
  return Math.round((monthEvents.value.filter((e) => e.done).length / monthTotal.value) * 100)
})
const monthStatText = computed(() =>
  monthTotal.value === 0 ? '本月 0 项' : `本月 ${monthTotal.value} 项 · 完成 ${monthPercent.value}%`,
)

function selectDate(date: string) {
  calendar.selectDate(date)
}

function onCreateAt(date: string) {
  calendar.selectDate(date)
  formOpen.value = true
}

const rangeEvents = computed(() => {
  if (!range.value) return []
  const [from, to] =
    range.value.start <= range.value.end
      ? [range.value.start, range.value.end]
      : [range.value.end, range.value.start]
  return calendar.events.filter((e) => e.date >= from && e.date <= to)
})
const rangeLabel = computed(() =>
  range.value ? `${range.value.start} 至 ${range.value.end} · ${rangeEvents.value.length} 项` : '',
)

function onFocusEvent(event: CalendarEvent) {
  pomodoro.setFocusEvent(event.id, event.title)
  emit('open-pomodoro')
}

function onMoveEvent(payload: { id: string; date: string }) {
  const target = calendar.events.find((e) => e.id === payload.id)
  if (!target || target.date === payload.date) return
  calendar.updateEvent(payload.id, { date: payload.date })
  toast.success(`已将「${target.title}」改到 ${payload.date}`)
}

function onRange(payload: { start: string; end: string } | null) {
  range.value = payload
}

function clearRange() {
  range.value = null
}

function markRangeDone() {
  const list = rangeEvents.value
  if (list.length === 0) return toast.show('所选区间内没有日程')
  let count = 0
  for (const event of list) {
    if (event.done) continue
    calendar.markDone(event.id)
    count += 1
  }
  toast.success(count > 0 ? `已标记完成 ${count} 项日程` : '区间内日程都已完成')
}

function deleteRangeEvents() {
  const list = rangeEvents.value
  if (list.length === 0) return toast.show('所选区间内没有日程')
  for (const event of list) calendar.removeEvent(event.id)
  range.value = null
  toast.success(`已删除 ${list.length} 项日程`)
}

function shiftRangeDay() {
  const current = range.value
  const list = rangeEvents.value
  if (!current || list.length === 0) return toast.show('所选区间内没有日程')
  for (const event of list) {
    calendar.updateEvent(event.id, { date: formatDate(addDays(parseDateStr(event.date), 1)) })
  }
  range.value = {
    start: formatDate(addDays(parseDateStr(current.start), 1)),
    end: formatDate(addDays(parseDateStr(current.end), 1)),
  }
  toast.success(`已顺延 ${list.length} 项日程`)
}


function onCreated(event: CalendarEvent) {
  calendar.selectDate(event.date)
  toast.success(`已新建日程「${event.title}」`)
}

function onDelete(id: string) {
  calendar.removeEvent(id)
}

function onToggle(id: string) {
  calendar.toggleDone(id)
}

function onUpdate(id: string, patch: Partial<CalendarEvent>) {
  calendar.updateEvent(id, patch)
}

function clearCompleted() {
  const count = calendar.clearCompleted()
  if (count > 0) toast.success(`已清理 ${count} 项已完成日程`)
  else toast.show('还没有已完成的日程')
}

function onCleared(count: number) {
  if (count > 0) toast.success(`已清除 ${count} 项日程`)
  else toast.show('所选时间段内没有日程')
}
</script>

<template>
  <div class="stage-panel">
    <header class="stage-top">
      <button class="back-btn" title="返回对话" aria-label="返回对话" @click="emit('back')">
        <svg viewBox="0 0 24 24" fill="none" width="15" height="15" aria-hidden="true">
          <path
            d="M14.5 6 8.5 12l6 6"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
        <span class="back-text">返回对话</span>
      </button>

      <div class="stage-heading">
        <span class="stage-icon">
          <svg viewBox="0 0 24 24" fill="none" width="16" height="16" aria-hidden="true">
            <path
              v-for="(d, i) in iconPaths"
              :key="i"
              :d="d"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </span>
        <div class="stage-titles">
          <h2 class="stage-title">{{ meta.title }}</h2>
          <p class="stage-desc">{{ meta.desc }}</p>
        </div>
      </div>

      <div class="stage-actions">
        <div v-if="stage === 'schedule'" class="head-stats">
          <span class="chip">{{ monthStatText }}</span>
          <span class="chip is-accent">{{ todayEventCount }} 项今日日程</span>
        </div>
        <button v-if="stage === 'schedule'" class="btn btn-primary btn-sm" @click="formOpen = true">
          新建日程
        </button>
        <button v-else-if="stage === 'todos'" class="btn btn-soft btn-sm" @click="clearCompleted">
          清理已完成
        </button>
        <button
          v-else-if="stage === 'cleanup'"
          class="btn btn-ghost btn-sm danger-text"
          @click="clearOpen = true"
        >
          清除日程…
        </button>
        <button v-else-if="stage === 'data'" class="btn btn-soft btn-sm" @click="emit('export-all')">
          导出备份
        </button>
      </div>
    </header>

    <div class="stage-body">
      <div class="stage-wrap" :class="{ 'is-wide': stage === 'schedule' || stage === 'competitions' || stage === 'favorites' }">
        <div v-if="stage === 'schedule'" class="stage-grid is-board-grid">
          <div class="board-row">
            <section class="panel-card is-board">
              <CalendarBoard
                :selected-date="calendar.selectedDate"
                :events="calendar.events"
                @select="selectDate"
                @create="onCreateAt"
                @move="onMoveEvent"
                @range="onRange"
              />
              <div v-if="range" class="batch-bar">
                <span class="batch-label">{{ rangeLabel }}</span>
                <div class="batch-actions">
                  <button class="btn btn-soft btn-sm" @click="markRangeDone">标记完成</button>
                  <button class="btn btn-ghost btn-sm" @click="shiftRangeDay">顺延一天</button>
                  <button class="btn btn-ghost btn-sm danger-text" @click="deleteRangeEvents">删除</button>
                  <button class="batch-close" title="取消区间选择" aria-label="取消区间选择" @click="clearRange">
                    ✕
                  </button>
                </div>
              </div>
            </section>

            <section class="panel-card is-day">
              <div class="day-head">
                <div class="day-date">
                  <span class="day-number">{{ selectedDay }}</span>
                  <div class="day-meta">
                    <span class="day-weekday">{{ selectedWeekday }}</span>
                    <span class="day-month">{{ selectedMonthLabel }}</span>
                  </div>
                </div>
                <span class="chip">{{ selectedCount }} 项日程</span>
              </div>

              <div class="day-stats">
                <span class="stat-text">当日完成 {{ selectedDoneCount }} / {{ selectedCount }}</span>
                <span class="stat-text">{{ monthStatText }}</span>
              </div>

              <DayEventList
                :events="calendar.eventsOfSelectedDate"
                @delete="onDelete"
                @toggle="onToggle"
                @update="onUpdate"
                @focus="onFocusEvent"
              />
            </section>
          </div>

          <div class="todos-row">
            <section class="panel-card is-todos">
              <div class="card-head">
                <span class="card-title">今日待办</span>
                <div class="head-actions">
                  <span class="chip">{{ calendar.todayTodos.length }} 项未完成</span>
                  <button class="btn btn-ghost btn-sm" @click="clearCompleted">清理已完成</button>
                </div>
              </div>
              <TodoList :todos="calendar.todayTodos" @toggle="onToggle" @jump="selectDate" />
              <p class="stage-note">点条目按日期跳到当天安排。</p>
            </section>

            <section class="panel-card is-cleanup">
              <div class="card-head">
                <span class="card-title">批量清理</span>
                <span class="chip">删除前再次确认</span>
              </div>
              <p class="stage-note">
                支持按今天 / 未来 7 天 / 本月 / 自定义区间批量删除日程。
              </p>
              <p class="stage-note">也可以一次清理所有已完成的日程。</p>
              <div class="action-row">
                <button class="btn btn-ghost btn-sm danger-text" @click="clearOpen = true">清除日程…</button>
                <button class="btn btn-soft btn-sm" @click="clearCompleted">清理已完成</button>
              </div>
            </section>
          </div>
        </div>

        <section v-else-if="stage === 'todos'" class="panel-card">
          <div class="card-head">
            <span class="card-title">今日待办</span>
            <div class="head-actions">
              <span class="chip">{{ calendar.todayTodos.length }} 项未完成</span>
              <button class="btn btn-ghost btn-sm" @click="clearCompleted">清理已完成</button>
            </div>
          </div>
          <TodoList :todos="calendar.todayTodos" @toggle="onToggle" @jump="selectDate" />
          <p class="stage-note">点条目按日期跳到日程详情；完成的任务可以随时清理。</p>
        </section>

        <section v-else-if="stage === 'cleanup'" class="panel-card">
          <div class="card-head">
            <span class="card-title">按时间段删除</span>
            <span class="chip">删除前再次确认</span>
          </div>
          <p class="stage-note">
            支持按今天 / 未来 7 天 / 本月 / 自定义区间批量删除日程；也可以一次清理所有已完成的日程。
          </p>
          <div class="action-row">
            <button class="btn btn-ghost btn-sm danger-text" @click="clearOpen = true">清除日程…</button>
            <button class="btn btn-soft btn-sm" @click="clearCompleted">清理已完成</button>
          </div>
        </section>

        <section v-else-if="stage === 'competitions'" class="panel-card">
          <div class="card-head">
            <span class="card-title">全部赛事</span>
            <span class="chip">按年级筛选</span>
          </div>
          <AllCompetitions />
        </section>

        <section v-else-if="stage === 'favorites'" class="panel-card">
          <div class="card-head">
            <span class="card-title">我的收藏</span>
            <span class="chip">已收藏 {{ favorites.count }} 项</span>
          </div>
          <FavoritesPanel />
        </section>

        <div v-else-if="stage === 'outline'" class="stage-stack">
          <section class="panel-card">
            <div class="card-head">
              <span class="card-title">大纲模板</span>
              <span class="chip">点击生成</span>
            </div>
            <TemplateList @command="emit('command', $event)" />
          </section>
        </div>

        <div v-else-if="stage === 'data'" class="stage-stack">
          <section class="panel-card">
            <div class="card-head">
              <span class="card-title">数据管理</span>
              <span class="chip">{{ calendar.events.length }} 条日程 · {{ favorites.count }} 个收藏</span>
            </div>

            <div class="data-tabs">
              <button
                type="button"
                class="data-tab"
                :class="{ 'is-active': dataTab === 'import' }"
                @click="dataTab = 'import'"
              >
                <span class="data-tab-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="16" height="16">
                    <path v-for="(path, index) in ICON_PATHS.upload" :key="index" :d="path" />
                  </svg>
                </span>
                <span class="data-tab-text">
                  <span class="data-tab-title">导入竞赛</span>
                  <span class="data-tab-sub">CSV / JSON</span>
                </span>
              </button>

              <button
                type="button"
                class="data-tab"
                :class="{ 'is-active': dataTab === 'timetable' }"
                @click="dataTab = 'timetable'"
              >
                <span class="data-tab-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="16" height="16">
                    <path v-for="(path, index) in ICON_PATHS.table" :key="index" :d="path" />
                  </svg>
                </span>
                <span class="data-tab-text">
                  <span class="data-tab-title">导入课表</span>
                  <span class="data-tab-sub">txt / csv</span>
                </span>
              </button>

              <button
                type="button"
                class="data-tab"
                :class="{ 'is-active': dataTab === 'backup' }"
                @click="dataTab = 'backup'"
              >
                <span class="data-tab-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="16" height="16">
                    <path v-for="(path, index) in ICON_PATHS.shield" :key="index" :d="path" />
                  </svg>
                </span>
                <span class="data-tab-text">
                  <span class="data-tab-title">备份与恢复</span>
                  <span class="data-tab-sub">完整 JSON</span>
                </span>
              </button>
            </div>

            <div class="data-panel">

              <DataImport v-if="dataTab === 'import'" />
              <ImportSchedule v-else-if="dataTab === 'timetable'" />
              <template v-else>
                <p class="stage-note">
                  导出包含日程、对话、收藏、身份、番茄钟与自定义竞赛的完整 JSON；恢复会覆盖当前全部本地数据。
                </p>
                <div class="action-row">
                  <button class="btn btn-soft btn-sm" @click="emit('export-all')">导出全部备份</button>
                  <button class="btn btn-ghost btn-sm" @click="emit('import-all')">恢复全部备份</button>
                </div>
              </template>
            </div>
          </section>
        </div>

        <div v-else-if="stage === 'insights'">
          <InsightsPanel />
        </div>

        <div v-else class="stage-single">
          <AmbientMusicCard />
          <p class="stage-note">本地曲库，切到其他标签页自动暂停。</p>
        </div>
      </div>
    </div>

    <EventFormModal
      v-if="stage === 'schedule'"
      :open="formOpen"
      :date="calendar.selectedDate"
      @close="formOpen = false"
      @created="onCreated"
    />

    <ClearScheduleModal
      v-if="stage === 'schedule' || stage === 'cleanup'"
      :open="clearOpen"
      @close="clearOpen = false"
      @cleared="onCleared"
    />
  </div>
</template>

<style scoped>
.stage-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  border-radius: var(--radius);
  background: var(--panel);
  border: 1px solid var(--border);
  box-shadow: var(--shadow-sm);
  overflow: hidden;
}

.stage-top {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 0 0 auto;
  padding: 10px 14px;
  border-bottom: 1px solid var(--border);
}

.back-btn {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  flex: 0 0 auto;
  height: 26px;
  padding: 0 9px;
  border-radius: 999px;
  font-size: 11.5px;
  color: var(--text-2);
  background: var(--panel-2);
  border: 1px solid transparent;
  cursor: pointer;
  transition: color 0.15s ease, background-color 0.15s ease;
}

.back-btn:hover {
  color: var(--primary);
  background: var(--primary-soft);
}

.stage-heading {
  display: flex;
  align-items: center;
  gap: 9px;
  flex: 1 1 auto;
  min-width: 0;
}

.stage-icon {
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  width: 28px;
  height: 28px;
  border-radius: 9px;
  color: var(--primary);
  background: var(--primary-soft);
}

.stage-titles {
  min-width: 0;
}

.stage-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.35;
  color: var(--text);
}

.stage-desc {
  margin: 1px 0 0;
  font-size: 10.5px;
  color: var(--text-3);
}

.stage-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 0 0 auto;
}

.stage-body {
  flex: 1 1 auto;
  min-height: 0;
  padding: 12px 14px 16px;
  overflow-y: auto;
  overscroll-behavior: contain;
  container-type: inline-size;
}

.stage-wrap {
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-width: 1040px;
  margin: 0 auto;
}

/* 日程总览是日历工作台，给月历留出更大的画布 */
.stage-wrap.is-wide {
  max-width: 1320px;
}

.stage-grid {
  display: grid;
  grid-template-columns: 300px minmax(0, 1fr);
  gap: 12px;
  align-items: start;
}

.stage-grid.is-even {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.stage-grid.is-board-grid {
  /* 合并页：月历 + 当日安排一行，今日待办 + 批量清理一行 */
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
}

.board-row {
  display: grid;
  /* 右栏固定 340px，剩余宽度全部给月历，保证格子里的时间与标题可读 */
  grid-template-columns: minmax(0, 1fr) 340px;
  gap: 12px;
  align-items: start;
  min-width: 0;
}

.todos-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  align-items: start;
  min-width: 0;
}

.head-stats {
  display: flex;
  align-items: center;
  gap: 4px;
}

.panel-card.is-board {
  padding: 10px 10px 12px;
}

.batch-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
  padding: 8px 10px;
  border-radius: calc(var(--radius) - 4px);
  background: var(--primary-soft);
  border: 1px solid var(--border);
}

.batch-label {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--primary);
  font-variant-numeric: tabular-nums;
}

.batch-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.batch-close {
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: 999px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-3);
  font-size: 11px;
  cursor: pointer;
  transition: color 0.15s ease, background-color 0.15s ease;
}

.batch-close:hover {
  color: var(--text);
  background: var(--panel);
}

.day-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
}

.day-date {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.day-number {
  font-size: 28px;
  font-weight: 600;
  line-height: 1;
  color: var(--text);
  font-variant-numeric: tabular-nums;
}

.day-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.day-weekday {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-2);
}

.day-month {
  font-size: 10.5px;
  color: var(--text-3);
  white-space: nowrap;
}

.day-stats {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
}


.stage-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.stage-single {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-width: 480px;
  margin: 0 auto;
}

.panel-card {
  min-width: 0;
  padding: 13px 14px 14px;
  border-radius: var(--radius);
  background: var(--panel);
  border: 1px solid var(--border);
  box-shadow: var(--shadow-sm);
}

.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
}

.card-title {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-2);
  letter-spacing: 0.02em;
}

.head-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 0 0 auto;
}


.stat-text {
  font-size: 10.5px;
  color: var(--text-3);
}

.action-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
}

.stage-note {
  margin: 0;
  font-size: 11.5px;
  line-height: 1.7;
  color: var(--text-3);
}

.stage-single .stage-note {
  text-align: center;
}

.danger-text {
  color: #e5484d;
}

@container (max-width: 900px) {
  .board-row,
  .todos-row {
    grid-template-columns: minmax(0, 1fr);
  }
}

@container (max-width: 820px) {
  .stage-grid,
  .stage-grid.is-even,
  .stage-grid.is-board-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 900px) {
  .back-text {
    display: none;
  }

  .head-stats {
    display: none;
  }

  .stage-grid,
  .stage-grid.is-even,
  .stage-grid.is-board-grid,
  .board-row,
  .todos-row {
    grid-template-columns: minmax(0, 1fr);
  }
}

.data-body {
  margin-top: 10px;
}

.data-body > .stage-note {
  margin-top: 0;
}

/* ---- 数据管理：卡片式分段 ---- */
.data-tabs {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.data-tab {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 10px;
  border-radius: var(--radius-sm);
  text-align: left;
  background: var(--panel-2);
  border: 1px solid var(--border);
  transition: border-color 0.16s ease, background-color 0.16s ease, box-shadow 0.16s ease;
}

.data-tab:hover {
  border-color: var(--border-strong);
}

.data-tab.is-active {
  background: var(--primary-soft);
  border-color: var(--primary-line);
  box-shadow: inset 0 0 0 1px var(--primary-line);
}

.data-tab-icon {
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  width: 30px;
  height: 30px;
  border-radius: 9px;
  color: var(--primary);
  background: var(--panel);
  border: 1px solid var(--border);
}

.data-tab-icon svg path {
  fill: none;
  stroke: currentColor;
  stroke-width: 1.6;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.data-tab.is-active .data-tab-icon {
  color: #fff;
  background: var(--primary);
  border-color: var(--primary);
}

.data-tab-text {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.data-tab-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.data-tab-sub {
  font-size: 10px;
  color: var(--text-3);
}

.data-tab.is-active .data-tab-sub {
  color: var(--primary);
}

.data-panel {
  margin-top: 10px;
  padding: 12px;
  border-radius: var(--radius-sm);
  background: var(--panel-2);
  border: 1px solid var(--border);
}

.data-summary {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 10px;
}

.data-stat {
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 10.5px;
  color: var(--text-3);
  background: var(--panel);
  border: 1px solid var(--border);
}

.data-stat b {
  font-weight: 600;
  color: var(--primary);
}

@container (max-width: 640px) {
  .data-tabs {
    grid-template-columns: minmax(0, 1fr);
  }

  .data-tab-sub {
    display: none;
  }
}
/* ---- 适当展开：数据管理的选项卡与内容区更宽松 ---- */
.data-tabs {
  gap: 10px;
}

.data-tab {
  flex-direction: column;
  align-items: flex-start;
  gap: 9px;
  padding: 14px 14px 13px;
}

.data-tab-icon {
  width: 34px;
  height: 34px;
  border-radius: 10px;
}

.data-tab-title {
  font-size: 12.5px;
}

.data-tab-sub {
  font-size: 10.5px;
}

.data-panel {
  margin-top: 12px;
  padding: 16px;
}

.data-summary {
  gap: 8px;
  margin-bottom: 12px;
}

.data-stat {
  padding: 5px 11px;
  font-size: 11px;
}

@container (max-width: 720px) {
  .data-tabs {
    grid-template-columns: minmax(0, 1fr);
  }

  .data-tab {
    flex-direction: row;
    align-items: center;
  }
}
/* ---- 数据管理：三个选项卡改为单列列表，避免横向挤压 ---- */
.data-tabs {
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
}

.data-tab {
  flex-direction: row;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
}

.data-tab-text {
  flex: 1 1 auto;
}

.data-tab::after {
  content: '›';
  flex: 0 0 auto;
  font-size: 15px;
  line-height: 1;
  color: var(--text-3);
}

.data-tab.is-active::after {
  color: var(--primary);
}

.data-panel {
  margin-top: 12px;
  padding: 18px;
}

/* ---- 数据概览改为竖排三行，避免挤成横排胶囊 ---- */
.data-summary {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
  margin-bottom: 14px;
}

.data-stat {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  border-radius: 10px;
  font-size: 11.5px;
}

.data-stat b {
  font-size: 15px;
  font-variant-numeric: tabular-nums;
}

/* 上传区给足高度，不再显得扁 */
.data-panel :deep(.drop-zone) {
  min-height: 150px;
  padding: 26px 18px;
}
/* ---- 最终：去掉嵌套卡片感，内容直接在卡片里平铺 ---- */
.data-panel {
  margin-top: 12px;
  padding: 14px 0 0;
  background: transparent;
  border: none;
  border-top: 1px solid var(--border);
  border-radius: 0;
}

.data-panel :deep(.drop-zone) {
  min-height: 150px;
  padding: 26px 18px;
  border-color: var(--border-strong);
}

.data-summary {
  display: none;
}
</style>