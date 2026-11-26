<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { CalendarEvent } from '@/types'
import type { CalendarCell } from '@/utils/dateParser'
import { addDays, buildMonthGrid, formatDate, pad2, parseDateStr, todayStr } from '@/utils/dateParser'

const props = defineProps<{
  selectedDate: string
  events: CalendarEvent[]
}>()

const emit = defineEmits<{
  (e: 'select', date: string): void
  (e: 'create', date: string): void
  (e: 'move', payload: { id: string; date: string }): void
  (e: 'range', payload: { start: string; end: string } | null): void
}>()

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const COLOR_MAP: Record<string, string> = {
  blue: 'var(--primary)',
  green: 'var(--outline)',
  orange: 'var(--competition)',
  purple: 'var(--primary-2)',
  red: 'var(--danger)',
}
const EVENT_LIMIT = 3
const weekHeads = ['一', '二', '三', '四', '五', '六', '日']

function normalizeDate(value: string): string {
  return DATE_PATTERN.test(value ?? '') ? value : todayStr()
}

const activeDate = computed(() => normalizeDate(props.selectedDate))
const initial = parseDateStr(activeDate.value)
const viewYear = ref(initial.getFullYear())
const viewMonth = ref(initial.getMonth())

const weeks = computed(() => buildMonthGrid(viewYear.value, viewMonth.value))
const monthLabel = computed(() => `${viewYear.value} 年 ${viewMonth.value + 1} 月`)
const monthKey = computed(() => `${viewYear.value}-${pad2(viewMonth.value + 1)}`)

function compareEvents(a: CalendarEvent, b: CalendarEvent): number {
  if (!a.startTime && b.startTime) return -1
  if (a.startTime && !b.startTime) return 1
  const at = a.startTime ?? ''
  const bt = b.startTime ?? ''
  if (at !== bt) return at < bt ? -1 : 1
  return a.title.localeCompare(b.title, 'zh-Hans-CN')
}

const eventsByDate = computed(() => {
  const map = new Map<string, CalendarEvent[]>()
  for (const event of props.events ?? []) {
    if (!event?.date) continue
    const list = map.get(event.date)
    if (list) list.push(event)
    else map.set(event.date, [event])
  }
  for (const list of map.values()) list.sort(compareEvents)
  return map
})

const monthStatsLabel = computed(() => {
  const total = (props.events ?? []).filter((event) => event.date?.startsWith(`${monthKey.value}-`)).length
  if (total === 0) return '本月 0 项'
  const done = (props.events ?? []).filter(
    (event) => event.date?.startsWith(`${monthKey.value}-`) && event.done,
  ).length
  return `本月 ${total} 项 · 完成 ${Math.round((done / total) * 100)}%`
})

function eventsOf(date: string): CalendarEvent[] {
  return eventsByDate.value.get(date) ?? []
}

function visibleEvents(date: string): CalendarEvent[] {
  return eventsOf(date).slice(0, EVENT_LIMIT)
}

function overflowCount(date: string): number {
  return Math.max(0, eventsOf(date).length - EVENT_LIMIT)
}

function colorBar(color?: string): string {
  return (color && COLOR_MAP[color]) || 'var(--primary)'
}

function shiftMonth(step: number) {
  const next = new Date(viewYear.value, viewMonth.value + step, 1)
  viewYear.value = next.getFullYear()
  viewMonth.value = next.getMonth()
}

function syncViewTo(date: string) {
  const d = parseDateStr(date)
  if (d.getFullYear() !== viewYear.value || d.getMonth() !== viewMonth.value) {
    viewYear.value = d.getFullYear()
    viewMonth.value = d.getMonth()
  }
}

function goToday() {
  const today = todayStr()
  syncViewTo(today)
  emit('select', today)
}

/* ------------------------- 拖拽改期 ------------------------- */

const draggingId = ref('')
const dropTargetDate = ref('')

function startDrag(e: DragEvent, event: CalendarEvent) {
  draggingId.value = event.id
  if (e.dataTransfer) {
    e.dataTransfer.setData('text/plain', event.id)
    e.dataTransfer.effectAllowed = 'move'
  }
}

function endDrag() {
  draggingId.value = ''
  dropTargetDate.value = ''
}

function onDragOver(date: string, e: DragEvent) {
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'move'
  dropTargetDate.value = date
}

function onDragLeave(date: string, e: DragEvent) {
  const next = e.relatedTarget as Node | null
  const host = e.currentTarget as HTMLElement | null
  if (next && host?.contains(next)) return
  if (dropTargetDate.value === date) dropTargetDate.value = ''
}

function onDrop(e: DragEvent, date: string) {
  const id = e.dataTransfer?.getData('text/plain') || draggingId.value
  endDrag()
  if (!id) return
  emit('move', { id, date })
}

/* ------------------------- Shift 区间选择 ------------------------- */

const rangeStart = ref('')
const rangeEnd = ref('')

const hasRange = computed(() => Boolean(rangeStart.value && rangeEnd.value))

function isInRange(date: string): boolean {
  if (!rangeStart.value || !rangeEnd.value) return false
  return date >= rangeStart.value && date <= rangeEnd.value
}

function applyRange(a: string, b: string) {
  rangeStart.value = a <= b ? a : b
  rangeEnd.value = a <= b ? b : a
  emit('range', { start: rangeStart.value, end: rangeEnd.value })
}

function clearRange() {
  if (!rangeStart.value && !rangeEnd.value) return
  rangeStart.value = ''
  rangeEnd.value = ''
  emit('range', null)
}

function onCellClick(cell: CalendarCell, e: MouseEvent) {
  // 框选结束时浏览器仍会派发同格 click，这里吞掉以免重复 select
  if (suppressClick.value) {
    suppressClick.value = false
    return
  }
  if (e.shiftKey) {
    if (hasRange.value) applyRange(cell.date, cell.date)
    else applyRange(activeDate.value, cell.date)
    syncViewTo(cell.date)
    return
  }
  clearRange()
  syncViewTo(cell.date)
  emit('select', cell.date)
}

/* ------------------------- 鼠标框选区间 ------------------------- */

const sweepStart = ref('')
const sweepEnd = ref('')
const sweeping = ref(false)
const suppressClick = ref(false)

const sweepSpan = computed(() => {
  if (!sweeping.value || !sweepStart.value || !sweepEnd.value) return null
  return sweepStart.value <= sweepEnd.value
    ? { start: sweepStart.value, end: sweepEnd.value }
    : { start: sweepEnd.value, end: sweepStart.value }
})

function isInSweep(date: string): boolean {
  const span = sweepSpan.value
  return Boolean(span && date >= span.start && date <= span.end)
}

function blockPointer(e: PointerEvent) {
  e.stopPropagation()
}

function onCellPointerDown(cell: CalendarCell, e: PointerEvent) {
  suppressClick.value = false
  // Shift+点击走既有区间逻辑，不进入框选
  if (e.button !== 0 || e.shiftKey) return
  sweepStart.value = cell.date
  sweepEnd.value = cell.date
  sweeping.value = true
}

function onCellPointerEnter(cell: CalendarCell) {
  if (!sweeping.value) return
  if (sweepEnd.value !== cell.date) sweepEnd.value = cell.date
}

function onCellPointerMove(cell: CalendarCell, e: PointerEvent) {
  if (!sweeping.value || (e.buttons & 1) === 0) return
  if (sweepEnd.value !== cell.date) sweepEnd.value = cell.date
}

function resetSweep() {
  sweeping.value = false
  sweepStart.value = ''
  sweepEnd.value = ''
}

function cancelSweep() {
  if (!sweeping.value) return
  resetSweep()
  suppressClick.value = true
}

function finishSweep() {
  if (!sweeping.value) return
  const start = sweepStart.value
  const end = sweepEnd.value || start
  resetSweep()
  if (!start) return
  suppressClick.value = true
  syncViewTo(start)
  if (end !== start) {
    applyRange(start, end)
    return
  }
  rangeStart.value = ''
  rangeEnd.value = ''
  emit('range', null)
  emit('select', start)
}

function onWindowKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') cancelSweep()
}

onMounted(() => {
  window.addEventListener('pointerup', finishSweep)
  window.addEventListener('pointercancel', cancelSweep)
  window.addEventListener('keydown', onWindowKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('pointerup', finishSweep)
  window.removeEventListener('pointercancel', cancelSweep)
  window.removeEventListener('keydown', onWindowKeydown)
})

const KEY_STEPS: Record<string, number> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -7,
  ArrowDown: 7,
}

function onCellKeydown(e: KeyboardEvent, cell: CalendarCell) {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    clearRange()
    syncViewTo(cell.date)
    emit('select', cell.date)
    return
  }
  const step = KEY_STEPS[e.key]
  if (step === undefined) return
  e.preventDefault()
  const target = formatDate(addDays(parseDateStr(cell.date), step))
  syncViewTo(target)
  emit('select', target)
}

watch(
  () => props.selectedDate,
  (value) => syncViewTo(normalizeDate(value)),
)
</script>

<template>
  <div class="month-board">
    <div class="board-toolbar">
      <button class="nav-btn" title="上个月" @click="shiftMonth(-1)">
        <svg viewBox="0 0 24 24" fill="none" width="16" height="16">
          <path d="M14.5 5.5 8 12l6.5 6.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
        </svg>
      </button>
      <button class="month-title" title="回到今天" @click="goToday">{{ monthLabel }}</button>
      <button class="nav-btn" title="下个月" @click="shiftMonth(1)">
        <svg viewBox="0 0 24 24" fill="none" width="16" height="16">
          <path d="M9.5 5.5 16 12l-6.5 6.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
        </svg>
      </button>
      <button class="today-btn" @click="goToday">今天</button>
      <span v-if="hasRange" class="range-badge">
        {{ rangeStart.slice(5).replace('-', '/') }} – {{ rangeEnd.slice(5).replace('-', '/') }} 已选
      </span>
      <span class="board-stats">{{ monthStatsLabel }}</span>
    </div>

    <div class="board-week board-week-head">
      <span v-for="head in weekHeads" :key="head">{{ head }}</span>
    </div>

    <div v-for="(week, wi) in weeks" :key="wi" class="board-week">
      <div
        v-for="cell in week"
        :key="cell.date"
        class="day-cell"
        :class="{
          'is-muted': !cell.inMonth,
          'is-today': cell.isToday,
          'is-selected': cell.date === activeDate,
          'is-in-range': isInRange(cell.date),
          'is-sweep': isInSweep(cell.date),
          'is-drop-target': dropTargetDate === cell.date,
          'is-drag-source': Boolean(draggingId),
        }"
        role="button"
        tabindex="0"
        :aria-label="cell.date"
        :data-date="cell.date"
        @click="onCellClick(cell, $event)"
        @keydown="onCellKeydown($event, cell)"
        @pointerdown="onCellPointerDown(cell, $event)"
        @pointerenter="onCellPointerEnter(cell)"
        @pointermove="onCellPointerMove(cell, $event)"
        @dragover.prevent="onDragOver(cell.date, $event)"
        @dragenter.prevent="onDragOver(cell.date, $event)"
        @dragleave="onDragLeave(cell.date, $event)"
        @drop.prevent="onDrop($event, cell.date)"
      >
        <span class="day-num">{{ cell.day }}</span>
        <span class="cell-events">
          <span
            v-for="event in visibleEvents(cell.date)"
            :key="event.id"
            class="event-chip"
            :class="{ 'is-dragging': draggingId === event.id }"
            :title="`${event.startTime || '全天'} ${event.title} · 拖动可改期`"
            draggable="true"
            @pointerdown="blockPointer"
            @dragstart="startDrag($event, event)"
            @dragend="endDrag"
          >
            <i class="color-bar" :style="{ background: colorBar(event.color), opacity: event.done ? 0.55 : 1 }" />
            <span class="event-time">{{ event.startTime || '全天' }}</span>
            <span class="event-title" :class="{ 'is-done': event.done }">{{ event.title }}</span>
          </span>
          <span v-if="overflowCount(cell.date) > 0" class="more" @pointerdown="blockPointer" @click.stop="emit('select', cell.date)">
            +{{ overflowCount(cell.date) }}
          </span>
        </span>
        <span class="create-hint" title="在这一天新建日程" @pointerdown="blockPointer" @click.stop="emit('create', cell.date)">+</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.month-board {
  container-type: inline-size;
  user-select: none;
}

.board-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.month-title {
  padding: 4px 10px;
  border-radius: 8px;
  font-size: 15px;
  font-weight: 600;
  color: var(--text);
  transition: background-color 0.15s ease;
}

.month-title:hover {
  background: var(--panel-2);
}

.nav-btn {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  color: var(--text-2);
  transition: background-color 0.15s ease, color 0.15s ease;
}

.nav-btn:hover {
  color: var(--text);
  background: var(--panel-2);
}

.today-btn {
  padding: 4px 10px;
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 12px;
  color: var(--text-2);
  transition: border-color 0.15s ease, color 0.15s ease;
}

.today-btn:hover {
  border-color: var(--primary-line);
  color: var(--primary);
}

.range-badge {
  padding: 3px 8px;
  border-radius: 999px;
  background: var(--primary-soft);
  font-size: 11px;
  color: var(--primary);
  font-variant-numeric: tabular-nums;
}

.board-stats {
  margin-left: auto;
  font-size: 12px;
  color: var(--text-3);
}

.board-week {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 6px;
  margin-bottom: 6px;
}

.board-week-head {
  margin-bottom: 8px;
}

.board-week-head span {
  padding: 2px 0;
  text-align: center;
  font-size: 11px;
  color: var(--text-3);
}

.day-cell {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 4px;
  min-height: 104px;
  padding: 6px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--panel);
  text-align: left;
  color: var(--text);
  overflow: hidden;
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease, box-shadow 0.15s ease;
}

.day-cell:hover {
  background: var(--panel-2);
}

.day-cell:focus-visible {
  outline: 2px solid var(--primary-line);
  outline-offset: 1px;
}

.day-cell.is-muted {
  opacity: 0.45;
}

.day-cell.is-today {
  box-shadow: inset 0 0 0 1px var(--primary-line);
}

.day-cell.is-today .day-num {
  color: var(--primary);
  font-weight: 700;
}

.day-cell.is-selected {
  box-shadow: inset 0 0 0 1.5px var(--primary);
}

.day-cell.is-selected::before {
  content: '';
  position: absolute;
  top: 0;
  left: 8px;
  right: 8px;
  height: 3px;
  border-radius: 0 0 3px 3px;
  background: var(--primary);
}

.day-cell.is-in-range {
  background: var(--primary-soft);
  border-color: var(--primary-line);
}

.day-cell.is-sweep {
  background: var(--primary-soft);
  border-color: var(--primary-line);
}

.day-cell.is-drop-target {
  border-color: var(--primary);
  box-shadow: inset 0 0 0 1.5px var(--primary);
}

.day-cell.is-drag-source:not(.is-selected):not(.is-in-range) {
  border-color: var(--primary-line);
  border-style: dashed;
}

.day-num {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-2);
}

.cell-events {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.event-chip {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  font-size: 11.5px;
  color: var(--text-2);
  cursor: grab;
}

.event-chip.is-dragging {
  opacity: 0.4;
}

.color-bar {
  flex: none;
  width: 3px;
  height: 12px;
  border-radius: 2px;
}

.event-time {
  flex: none;
  font-variant-numeric: tabular-nums;
  color: var(--text-3);
}

.event-title {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.event-title.is-done {
  text-decoration: line-through;
  color: var(--text-3);
}

.more {
  padding-left: 7px;
  font-size: 11px;
  color: var(--text-3);
  cursor: pointer;
}

.more:hover {
  color: var(--primary);
}

.create-hint {
  position: absolute;
  top: 4px;
  right: 4px;
  display: grid;
  place-items: center;
  width: 18px;
  height: 18px;
  border-radius: 6px;
  font-size: 14px;
  line-height: 1;
  color: var(--primary);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.12s ease, background-color 0.12s ease;
}

.day-cell:hover .create-hint,
.day-cell:focus-visible .create-hint {
  opacity: 1;
  pointer-events: auto;
  background: var(--panel-2);
}

@container (max-width: 720px) {
  .day-cell {
    min-height: 76px;
    gap: 3px;
    padding: 5px;
  }

  .day-num {
    font-size: 11.5px;
  }

  .event-chip {
    font-size: 10.5px;
  }

  .event-chip:nth-child(n + 2) {
    display: none;
  }
}
</style>