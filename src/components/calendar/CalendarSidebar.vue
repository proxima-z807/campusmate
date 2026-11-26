<script setup lang="ts">
import { computed } from 'vue'
import SidebarNav from '@/components/sidebar/SidebarNav.vue'
import type { NavItem } from '@/components/sidebar/SidebarNav.vue'
import MiniCalendar from './MiniCalendar.vue'
import { useCalendarStore } from '@/stores/calendar'
import type { StageKey } from '@/types'
import { todayStr } from '@/utils/dateParser'

const props = withDefaults(
  defineProps<{
    /** 当前舞台页，用于导航高亮 */
    activeStage?: StageKey | null
    /** 番茄钟是否正在中间区展示 */
    pomodoroActive?: boolean
  }>(),
  { activeStage: null, pomodoroActive: false },
)

const emit = defineEmits<{
  'open-pomodoro': []
  'open-stage': [key: StageKey]
}>()

const calendar = useCalendarStore()

const monthLabel = computed(() => {
  const now = new Date()
  return `${now.getFullYear()} 年 ${now.getMonth() + 1} 月`
})

const todayEventCount = computed(
  () => calendar.events.filter((e) => e.date === todayStr()).length,
)


const focusNav: NavItem[] = [
  { key: 'pomodoro', title: '番茄钟', desc: '25 分钟专注 + 休息', icon: 'timer' },
  { key: 'insights', title: '学习洞察', desc: '专注热力图与完成率', icon: 'chart' },
  { key: 'music', title: '轻音乐', desc: '本地曲库，可切歌', icon: 'music' },
]

const activeKey = computed(() =>
  props.pomodoroActive ? 'pomodoro' : (props.activeStage ?? ''),
)

function onSelect(key: string) {
  if (key === 'pomodoro') {
    emit('open-pomodoro')
    return
  }
  emit('open-stage', key as StageKey)
}

function onSelectDate(date: string) {
  calendar.selectDate(date)
}

function goToday() {
  calendar.selectDate(todayStr())
}
</script>

<template>
  <div class="calendar-sidebar">
    <section class="panel-card">
      <div class="card-head">
        <span class="card-title">{{ monthLabel }}</span>
        <button class="btn btn-soft btn-sm" title="回到今天" @click="goToday">今天</button>
      </div>
      <MiniCalendar
        :selected-date="calendar.selectedDate"
        :marked-dates="calendar.eventDates"
        @change="onSelectDate"
      />
      <div class="stat-row">
        <div class="stat">
          <span class="stat-num">{{ todayEventCount }}</span>
          <span class="stat-label">今日日程</span>
        </div>
        <div class="stat">
          <span class="stat-num">{{ calendar.todayTodos.length }}</span>
          <span class="stat-label">今日待办</span>
        </div>
      </div>
    </section>

    <section class="panel-card sched-card">
      <div class="card-head">
        <span class="card-title">日程管理</span>
        <span class="sched-meta">{{ todayEventCount }} 项日程 · {{ calendar.todayTodos.length }} 项待办</span>
      </div>
      <button
        type="button"
        class="sched-entry"
        :class="{ 'is-active': activeKey === 'schedule' }"
        @click="onSelect('schedule')"
      >
        <span class="entry-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" width="16" height="16">
            <path d="M4.5 7.5h15M8 4.5v3M16 4.5v3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
            <path
              d="M5.5 5.5h13A1.5 1.5 0 0 1 20 7v11a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18V7a1.5 1.5 0 0 1 1.5-1.5Z"
              stroke="currentColor"
              stroke-width="1.6"
            />
          </svg>
        </span>
        <span class="entry-text">
          <span class="entry-title">日历 · 待办 · 清理</span>
          <span class="entry-sub">月历与当日安排、待办勾选、批量清理</span>
        </span>
        <span class="entry-arrow" aria-hidden="true">›</span>
      </button>
    </section>

    <SidebarNav title="专注" :items="focusNav" :active-key="activeKey" @select="onSelect" />
  </div>
</template>

<style scoped>
.calendar-sidebar {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
  padding-right: 2px;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.panel-card {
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

.stat-row {
  display: flex;
  gap: 8px;
  margin-top: 10px;
}

.stat {
  display: flex;
  align-items: baseline;
  gap: 5px;
  flex: 1 1 0;
  min-width: 0;
  padding: 7px 9px;
  border-radius: var(--radius-sm);
  background: var(--panel-2);
  border: 1px solid var(--border);
}

.stat-num {
  font-size: 14px;
  font-weight: 700;
  color: var(--primary);
  font-variant-numeric: tabular-nums;
}

.stat-label {
  font-size: 10.5px;
  color: var(--text-3);
  white-space: nowrap;
}

.sched-card {
  padding-bottom: 12px;
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-md);
  transition: border-color 0.18s ease;
}

.sched-card:hover {
  border-color: var(--border-strong);
}

.sched-meta {
  font-size: 10.5px;
  color: var(--text-3);
  white-space: nowrap;
}

.sched-entry {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  padding: 9px 10px;
  border-radius: var(--radius-sm);
  text-align: left;
  background: var(--panel-2);
  border: 1px solid var(--border);
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.sched-entry:hover {
  border-color: var(--border-strong);
}

.sched-entry.is-active {
  background: var(--primary-soft);
  border-color: var(--primary-line);
}

.entry-icon {
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  width: 28px;
  height: 28px;
  border-radius: var(--radius-sm);
  color: var(--primary);
  background: var(--panel);
  border: 1px solid var(--border);
}

.sched-entry.is-active .entry-icon {
  background: var(--primary);
  border-color: var(--primary);
  color: #fff;
}

.entry-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1 1 auto;
}

.entry-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.entry-sub {
  font-size: 10.5px;
  line-height: 1.4;
  color: var(--text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sched-entry.is-active .entry-sub {
  color: var(--primary);
}

.entry-arrow {
  flex: 0 0 auto;
  font-size: 16px;
  line-height: 1;
  color: var(--text-3);
}
</style>