<script setup lang="ts">
import { ref } from 'vue'
import type { CalendarEvent } from '@/types'
import MonthBoard from './MonthBoard.vue'
import WeekBoard from './WeekBoard.vue'

defineProps<{
  selectedDate: string
  events: CalendarEvent[]
}>()

const emit = defineEmits<{
  (e: 'select', date: string): void
  (e: 'create', date: string): void
  (e: 'move', payload: { id: string; date: string }): void
  (e: 'range', payload: { start: string; end: string } | null): void
}>()

const view = ref<'month' | 'week'>('month')
</script>

<template>
  <div class="cal-board">
    <div class="cal-head">
      <span class="cal-hint">
        拖动日程可改期<span v-if="view === 'month'"> · Shift 点击选择区间</span>
      </span>
      <div class="seg" role="tablist" aria-label="日历视图">
        <button
          class="seg-btn"
          :class="{ 'is-active': view === 'month' }"
          role="tab"
          :aria-selected="view === 'month'"
          @click="view = 'month'"
        >月</button>
        <button
          class="seg-btn"
          :class="{ 'is-active': view === 'week' }"
          role="tab"
          :aria-selected="view === 'week'"
          @click="view = 'week'"
        >周</button>
      </div>
    </div>

    <MonthBoard
      v-if="view === 'month'"
      :selected-date="selectedDate"
      :events="events"
      @select="emit('select', $event)"
      @create="emit('create', $event)"
      @move="emit('move', $event)"
      @range="emit('range', $event)"
    />
    <WeekBoard
      v-else
      :selected-date="selectedDate"
      :events="events"
      @select="emit('select', $event)"
      @create="emit('create', $event)"
      @move="emit('move', $event)"
    />
  </div>
</template>

<style scoped>
.cal-board {
  container-type: inline-size;
}

.cal-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
}

.cal-hint {
  font-size: 11.5px;
  color: var(--text-3);
}

.seg {
  display: inline-flex;
  gap: 2px;
  margin-left: auto;
  padding: 3px;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--panel-2);
}

.seg-btn {
  min-width: 44px;
  padding: 4px 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-2);
  transition: background-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
}

.seg-btn:hover {
  color: var(--text);
}

.seg-btn.is-active {
  background: var(--primary-soft);
  color: var(--primary);
  box-shadow: inset 0 0 0 1px var(--primary-line);
}

@container (max-width: 560px) {
  .cal-hint {
    display: none;
  }
}
</style>