<script setup lang="ts">
import { computed, ref } from 'vue'
import { buildMonthGrid, todayStr } from '@/utils/dateParser'

const props = defineProps<{
  selectedDate: string
  markedDates: Set<string>
}>()

const emit = defineEmits<{
  (e: 'change', date: string): void
}>()

const now = new Date()
const viewYear = ref(now.getFullYear())
const viewMonth = ref(now.getMonth())

const weeks = computed(() => buildMonthGrid(viewYear.value, viewMonth.value))
const monthLabel = computed(() => `${viewYear.value} 年 ${viewMonth.value + 1} 月`)
const weekHeads = ['一', '二', '三', '四', '五', '六', '日']

function shiftMonth(step: number) {
  const next = new Date(viewYear.value, viewMonth.value + step, 1)
  viewYear.value = next.getFullYear()
  viewMonth.value = next.getMonth()
}

function goToday() {
  const today = new Date()
  viewYear.value = today.getFullYear()
  viewMonth.value = today.getMonth()
  emit('change', todayStr())
}
</script>

<template>
  <div class="mini-calendar">
    <div class="cal-head">
      <button class="nav-btn" title="上个月" @click="shiftMonth(-1)">
        <svg viewBox="0 0 24 24" fill="none" width="15" height="15">
          <path d="M14.5 5.5 8 12l6.5 6.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
        </svg>
      </button>
      <button class="cal-title" title="回到今天" @click="goToday">{{ monthLabel }}</button>
      <button class="nav-btn" title="下个月" @click="shiftMonth(1)">
        <svg viewBox="0 0 24 24" fill="none" width="15" height="15">
          <path d="M9.5 5.5 16 12l-6.5 6.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
        </svg>
      </button>
    </div>

    <div class="cal-grid cal-week-head">
      <span v-for="head in weekHeads" :key="head">{{ head }}</span>
    </div>

    <div v-for="(week, wi) in weeks" :key="wi" class="cal-grid">
      <button
        v-for="cell in week"
        :key="cell.date"
        class="cell"
        :class="{
          'is-muted': !cell.inMonth,
          'is-today': cell.isToday,
          'is-selected': cell.date === selectedDate,
          'has-event': markedDates.has(cell.date),
        }"
        @click="emit('change', cell.date)"
      >
        <span>{{ cell.day }}</span>
        <i v-if="markedDates.has(cell.date)" class="dot" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.mini-calendar {
  user-select: none;
}

.cal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin-bottom: 8px;
}

.cal-title {
  flex: 1;
  height: 28px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
  transition: background-color 0.15s ease;
}

.cal-title:hover {
  background: var(--panel-2);
}

.nav-btn {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 7px;
  color: var(--text-3);
  transition: background-color 0.15s ease, color 0.15s ease;
}

.nav-btn:hover {
  color: var(--text);
  background: var(--panel-2);
}

.cal-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 2px;
}

.cal-week-head {
  margin-bottom: 4px;
}

.cal-week-head span {
  padding: 2px 0 6px;
  text-align: center;
  font-size: 11px;
  color: var(--text-3);
}

.cell {
  position: relative;
  display: grid;
  place-items: center;
  height: 34px;
  border-radius: 9px;
  font-size: 12.5px;
  color: var(--text);
  transition: background-color 0.15s ease, color 0.15s ease, transform 0.12s ease;
}

.cell:hover {
  background: var(--panel-2);
}

.cell.is-muted {
  color: var(--text-3);
  opacity: 0.55;
}

.cell.is-today {
  box-shadow: inset 0 0 0 1px var(--primary-line);
  color: var(--primary);
  font-weight: 600;
}

.cell.is-selected {
  color: #fff;
  background: linear-gradient(135deg, var(--primary), var(--primary-2));
  box-shadow: 0 8px 16px -10px rgba(91, 108, 255, 0.9);
  font-weight: 600;
}

.cell.is-selected .dot {
  background: rgba(255, 255, 255, 0.9);
}

.dot {
  position: absolute;
  bottom: 3px;
  left: 50%;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--competition);
  transform: translateX(-50%);
}
</style>