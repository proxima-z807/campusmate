<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import type { CalendarEvent } from '@/types'
import { addDays, formatDate, pad2, parseDateStr, startOfWeek, todayStr } from '@/utils/dateParser'

const props = defineProps<{
  selectedDate: string
  events: CalendarEvent[]
}>()

const emit = defineEmits<{
  (e: 'select', date: string): void
  (e: 'create', date: string): void
  (e: 'move', payload: { id: string; date: string }): void
}>()

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const COLOR_MAP: Record<string, string> = {
  blue: 'var(--primary)',
  green: 'var(--outline)',
  orange: 'var(--competition)',
  purple: 'var(--primary-2)',
  red: 'var(--danger)',
}
const WEEKDAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
const DAY_START = 8
const DAY_END = 22
const DEFAULT_DURATION = 60
const MIN_EVENT_HEIGHT = 22
const NOW_FOCUS_GAP = 120

type Density = 'hour' | 'half'

const density = ref<Density>('hour')
const hourHeight = computed(() => (density.value === 'hour' ? 48 : 96))
const gridHeight = computed(() => (DAY_END - DAY_START) * hourHeight.value)

function normalizeDate(value: string): string {
  return DATE_PATTERN.test(value ?? '') ? value : todayStr()
}

function weekStartOf(date: string): string {
  return formatDate(startOfWeek(parseDateStr(date)))
}

const today = todayStr()
const activeDate = computed(() => normalizeDate(props.selectedDate))
const weekStart = ref(weekStartOf(activeDate.value))

watch(
  () => props.selectedDate,
  (value) => {
    const next = weekStartOf(normalizeDate(value))
    if (next !== weekStart.value) weekStart.value = next
  },
)


const weekLabel = computed(() => {
  const start = parseDateStr(weekStart.value)
  const end = addDays(start, 6)
  return `${start.getMonth() + 1} 月 ${start.getDate()} 日 – ${end.getMonth() + 1} 月 ${end.getDate()} 日`
})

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

function parseHm(raw?: string): number | null {
  const value = raw?.trim()
  if (!value) return null
  const matched = /^(\d{1,2}):(\d{2})$/.exec(value)
  if (!matched) return null
  const minutes = Number(matched[1]) * 60 + Number(matched[2])
  return minutes >= 0 && minutes < 24 * 60 ? minutes : null
}

interface TimedEntry {
  event: CalendarEvent
  start: number
  end: number
}

interface PlacedEvent {
  event: CalendarEvent
  top: number
  height: number
  left: string
  width: string
}

interface DayColumn {
  label: string
  date: string
  day: number
  isToday: boolean
  allDay: CalendarEvent[]
  placed: PlacedEvent[]
  count: number
}

function layoutDay(list: CalendarEvent[]): { allDay: CalendarEvent[]; placed: PlacedEvent[] } {
  const allDay: CalendarEvent[] = []
  const timed: TimedEntry[] = []
  for (const event of list) {
    const start = parseHm(event.startTime)
    if (start === null) {
      allDay.push(event)
      continue
    }
    const endMin = parseHm(event.endTime)
    const end = endMin !== null && endMin > start ? endMin : start + DEFAULT_DURATION
    timed.push({ event, start, end })
  }
  timed.sort((a, b) => a.start - b.start || b.end - a.end)

  const placed: PlacedEvent[] = []
  let group: TimedEntry[] = []
  let groupEnd = 0

  const flush = () => {
    if (group.length === 0) return
    const n = group.length
    group.forEach((item, index) => {
      placed.push({
        event: item.event,
        top: Math.max(0, ((item.start - DAY_START * 60) / 60) * hourHeight.value),
        height: Math.max(MIN_EVENT_HEIGHT, ((item.end - item.start) / 60) * hourHeight.value),
        left: `calc(${(index / n) * 100}% + 1px)`,
        width: `calc(${100 / n}% - 2px)`,
      })
    })
    group = []
    groupEnd = 0
  }

  for (const item of timed) {
    if (group.length > 0 && item.start >= groupEnd) flush()
    groupEnd = group.length === 0 ? item.end : Math.max(groupEnd, item.end)
    group.push(item)
  }
  flush()

  return { allDay, placed }
}

const columns = computed<DayColumn[]>(() => {
  const start = parseDateStr(weekStart.value)
  return WEEKDAYS.map((label, index) => {
    const date = formatDate(addDays(start, index))
    const list = eventsByDate.value.get(date) ?? []
    const { allDay, placed } = layoutDay(list)
    return {
      label,
      date,
      day: parseDateStr(date).getDate(),
      isToday: date === today,
      allDay,
      placed,
      count: list.length,
    }
  })
})

const statsLabel = computed(() => {
  const total = columns.value.reduce((sum, column) => sum + column.count, 0)
  if (total === 0) return '本周 0 项'
  const done = columns.value.reduce(
    (sum, column) => sum + column.allDay.filter((e) => e.done).length + column.placed.filter((p) => p.event.done).length,
    0,
  )
  return `本周 ${total} 项 · 完成 ${Math.round((done / total) * 100)}%`
})

interface AxisTick {
  minutes: number
  label: string
}

const axisTicks = computed<AxisTick[]>(() => {
  const step = density.value === 'half' ? 30 : 60
  const ticks: AxisTick[] = []
  for (let minutes = DAY_START * 60; minutes < DAY_END * 60; minutes += step) {
    const hour = Math.floor(minutes / 60)
    const isHour = minutes % 60 === 0
    ticks.push({ minutes, label: isHour ? `${pad2(hour)}:00` : '' })
  }
  return ticks
})

function tickTop(minutes: number): number {
  return ((minutes - DAY_START * 60) / 60) * hourHeight.value
}

function mmdd(date: string): string {
  const d = parseDateStr(date)
  return `${pad2(d.getMonth() + 1)}/${pad2(d.getDate())}`
}

function colorBar(color?: string): string {
  return (color && COLOR_MAP[color]) || 'var(--primary)'
}

function formatRange(event: CalendarEvent): string {
  return event.endTime ? `${event.startTime} - ${event.endTime}` : event.startTime ?? '全天'
}

function weekdayIndex(date: string): number {
  const diff = parseDateStr(date).getTime() - parseDateStr(weekStart.value).getTime()
  return Math.min(6, Math.max(0, Math.round(diff / 86400000)))
}

function shiftWeek(step: number) {
  const index = weekdayIndex(activeDate.value)
  const nextStart = addDays(parseDateStr(weekStart.value), step * 7)
  weekStart.value = formatDate(nextStart)
  emit('select', formatDate(addDays(nextStart, index)))
}

function goThisWeek() {
  weekStart.value = formatDate(startOfWeek(new Date()))
  emit('select', today)
}

/* ------------------------- 时间轴密度与今日定位 ------------------------- */

const scrollerRef = ref<HTMLElement | null>(null)
const autoScrollEnabled = ref(true)
let programmaticScroll = false

function weekIncludesToday(): boolean {
  const start = weekStart.value
  const end = formatDate(addDays(parseDateStr(start), 6))
  return today >= start && today <= end
}

function setScrollTop(top: number) {
  const el = scrollerRef.value
  if (!el) return
  const max = Math.max(0, el.scrollHeight - el.clientHeight)
  const next = Math.min(max, Math.max(0, top))
  if (Math.abs(el.scrollTop - next) < 1) return
  programmaticScroll = true
  el.scrollTop = next
  // scroll 事件在渲染帧附近派发，跨两帧解除标记，避免被当成手动滚动
  requestAnimationFrame(() => requestAnimationFrame(() => { programmaticScroll = false }))
}

function autoScroll() {
  const now = new Date()
  const nowMinutes = now.getHours() * 60 + now.getMinutes()
  const focus = weekIncludesToday()
    ? Math.min(DAY_END * 60, Math.max(DAY_START * 60, nowMinutes))
    : DAY_START * 60
  setScrollTop(((focus - DAY_START * 60) / 60) * hourHeight.value - NOW_FOCUS_GAP)
}

function onScrollerScroll() {
  if (programmaticScroll) return
  autoScrollEnabled.value = false
}

function viewportCenterMinutes(): number {
  const el = scrollerRef.value
  if (!el) return DAY_START * 60
  return DAY_START * 60 + ((el.scrollTop + el.clientHeight / 2) / hourHeight.value) * 60
}

async function setDensity(next: Density) {
  if (next === density.value) return
  const center = viewportCenterMinutes()
  density.value = next
  autoScrollEnabled.value = true
  await nextTick()
  setScrollTop(((center - DAY_START * 60) / 60) * hourHeight.value - (scrollerRef.value?.clientHeight ?? 0) / 2)
}

onMounted(() => autoScroll())

watch(weekStart, async () => {
  autoScrollEnabled.value = true
  await nextTick()
  autoScroll()
})

/* ------------------------- 拖拽改期 ------------------------- */

const draggingId = ref('')
const dropDate = ref('')

function startDrag(e: DragEvent, event: CalendarEvent) {
  draggingId.value = event.id
  if (e.dataTransfer) {
    e.dataTransfer.setData('text/plain', event.id)
    e.dataTransfer.effectAllowed = 'move'
  }
}

function endDrag() {
  draggingId.value = ''
  dropDate.value = ''
}

function onDragOver(date: string, e: DragEvent) {
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'move'
  dropDate.value = date
}

function onDragLeave(date: string, e: DragEvent) {
  const next = e.relatedTarget as Node | null
  const host = e.currentTarget as HTMLElement | null
  if (next && host?.contains(next)) return
  if (dropDate.value === date) dropDate.value = ''
}

function onDrop(e: DragEvent, date: string) {
  const id = e.dataTransfer?.getData('text/plain') || draggingId.value
  endDrag()
  if (!id) return
  emit('move', { id, date })
}
</script>

<template>
  <div class="week-board">
    <div class="week-toolbar">
      <button class="nav-btn" title="上一周" @click="shiftWeek(-1)">
        <svg viewBox="0 0 24 24" fill="none" width="16" height="16">
          <path d="M14.5 5.5 8 12l6.5 6.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
        </svg>
        <span>上一周</span>
      </button>
      <button class="week-title" title="回到本周" @click="goThisWeek">{{ weekLabel }}</button>
      <button class="nav-btn" title="下一周" @click="shiftWeek(1)">
        <span>下一周</span>
        <svg viewBox="0 0 24 24" fill="none" width="16" height="16">
          <path d="M9.5 5.5 16 12l-6.5 6.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
        </svg>
      </button>
      <button class="today-btn" @click="goThisWeek">本周</button>
      <div class="seg" role="group" aria-label="时间轴密度">
        <button
          class="seg-btn"
          :class="{ 'is-active': density === 'hour' }"
          title="每小时 48px"
          @click="setDensity('hour')"
        >1 小时</button>
        <button
          class="seg-btn"
          :class="{ 'is-active': density === 'half' }"
          title="每小时 96px，每 30 分钟一格"
          @click="setDensity('half')"
        >30 分钟</button>
      </div>
      <span class="board-stats">{{ statsLabel }}</span>
    </div>

    <div ref="scrollerRef" class="week-scroll" @scroll="onScrollerScroll">
      <div
        class="week-grid"
        :class="{ 'is-half': density === 'half' }"
        :style="{ '--hour-h': hourHeight + 'px', '--half-h': hourHeight / 2 + 'px' }"
      >
        <div class="corner" />

        <div
          v-for="col in columns"
          :key="`head-${col.date}`"
          class="day-head"
          :class="{ 'is-today': col.isToday }"
        >
          <span class="head-label">{{ col.label }}</span>
          <span class="head-date">{{ mmdd(col.date) }}</span>
        </div>

        <div class="axis-corner">全天</div>

        <div
          v-for="col in columns"
          :key="`allday-${col.date}`"
          class="allday-cell"
          :class="{ 'is-today': col.isToday }"
          @click="emit('select', col.date)"
          @dblclick="emit('create', col.date)"
        >
          <span
            v-for="event in col.allDay"
            :key="event.id"
            class="allday-chip"
            :class="{ 'is-dragging': draggingId === event.id }"
            draggable="true"
            :title="`${event.title} · 拖动可改期`"
            @dragstart="startDrag($event, event)"
            @dragend="endDrag"
            @click.stop
          >
            <i class="color-bar" :style="{ background: colorBar(event.color) }" />
            <span class="allday-title" :class="{ 'is-done': event.done }">{{ event.title }}</span>
          </span>
        </div>

        <div class="time-axis" :style="{ height: gridHeight + 'px' }">
          <span
            v-for="tick in axisTicks"
            :key="tick.minutes"
            class="axis-label"
            :class="{ 'is-half': !tick.label }"
            :style="{ top: tickTop(tick.minutes) + 'px' }"
          >
            <template v-if="tick.label">{{ tick.label }}</template>
            <i v-else class="axis-tick" />
          </span>
        </div>

        <div
          v-for="col in columns"
          :key="`col-${col.date}`"
          class="day-col"
          :class="{ 'is-today': col.isToday, 'is-drop-target': dropDate === col.date }"
          :style="{ height: gridHeight + 'px' }"
          @click="emit('select', col.date)"
          @dblclick="emit('create', col.date)"
          @dragover.prevent="onDragOver(col.date, $event)"
          @dragenter.prevent="onDragOver(col.date, $event)"
          @dragleave="onDragLeave(col.date, $event)"
          @drop.prevent="onDrop($event, col.date)"
        >
          <span
            v-for="item in col.placed"
            :key="item.event.id"
            class="week-event"
            :class="{ 'is-dragging': draggingId === item.event.id, 'is-done': item.event.done }"
            :style="{
              top: item.top + 'px',
              height: item.height + 'px',
              left: item.left,
              width: item.width,
              '--event-color': colorBar(item.event.color),
            }"
            draggable="true"
            :title="`${item.event.title} · ${formatRange(item.event)} · 拖动可改期`"
            @dragstart="startDrag($event, item.event)"
            @dragend="endDrag"
            @click.stop
          >
            <span class="week-event-time">{{ formatRange(item.event) }}</span>
            <span class="week-event-title">{{ item.event.title }}</span>
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.week-board {
  container-type: inline-size;
  user-select: none;
}

.week-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}

.nav-btn {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  height: 28px;
  padding: 0 8px;
  border-radius: 8px;
  font-size: 12px;
  color: var(--text-2);
  transition: background-color 0.15s ease, color 0.15s ease;
}

.nav-btn:hover {
  color: var(--text);
  background: var(--panel-2);
}

.week-title {
  padding: 4px 10px;
  border-radius: 8px;
  font-size: 15px;
  font-weight: 600;
  color: var(--text);
  font-variant-numeric: tabular-nums;
  transition: background-color 0.15s ease;
}

.week-title:hover {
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

.seg {
  display: inline-flex;
  gap: 2px;
  padding: 2px;
  border-radius: 9px;
  background: var(--panel-2);
}

.seg-btn {
  height: 24px;
  padding: 0 9px;
  border-radius: 7px;
  font-size: 12px;
  color: var(--text-2);
  font-variant-numeric: tabular-nums;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.seg-btn:hover {
  color: var(--text);
}

.seg-btn.is-active {
  background: var(--primary-soft);
  color: var(--primary);
  font-weight: 600;
}

.board-stats {
  margin-left: auto;
  font-size: 12px;
  color: var(--text-3);
}

.week-scroll {
  position: relative;
  overflow: auto;
  max-height: clamp(340px, 54vh, 640px);
  padding-bottom: 4px;
}

.week-grid {
  display: grid;
  grid-template-columns: 44px repeat(7, minmax(0, 1fr));
  grid-template-rows: auto auto auto;
  column-gap: 4px;
  min-width: 640px;
}

.corner {
  height: 100%;
}

.day-head {
  display: flex;
  align-items: baseline;
  gap: 4px;
  padding: 2px 4px 6px;
  font-size: 12px;
  color: var(--text-2);
}

.day-head .head-date {
  font-size: 11px;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}

.day-head.is-today,
.day-head.is-today .head-date {
  color: var(--primary);
  font-weight: 700;
}

.axis-corner {
  padding: 4px 2px 8px;
  font-size: 10.5px;
  color: var(--text-3);
}

.allday-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-height: 40px;
  margin-bottom: 6px;
  padding: 2px;
  border-radius: 6px;
  background: var(--panel-2);
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.allday-cell:hover {
  background: var(--panel-3);
}

.allday-chip {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  padding: 1px 4px;
  border-radius: 4px;
  background: var(--panel);
  font-size: 11px;
  color: var(--text-2);
  cursor: grab;
}

.allday-chip.is-dragging {
  opacity: 0.4;
}

.allday-title {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.allday-title.is-done {
  text-decoration: line-through;
  color: var(--text-3);
}

.color-bar {
  flex: none;
  width: 3px;
  height: 11px;
  border-radius: 2px;
}

.time-axis {
  position: relative;

}

.axis-label {
  position: absolute;
  right: 6px;
  transform: translateY(-50%);
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  min-height: 1px;
  font-size: 10.5px;
  line-height: 1;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}

.axis-tick {
  display: block;
  width: 6px;
  height: 1px;
  border-radius: 1px;
  background: var(--border);
}

.day-col {
  position: relative;
  overflow: hidden;
  border-radius: 6px;
  background-image: repeating-linear-gradient(
    to bottom,
    var(--border) 0,
    var(--border) 1px,
    transparent 1px,
    transparent var(--hour-h, 48px)
  );
  cursor: pointer;
  transition: background-color 0.15s ease, box-shadow 0.15s ease;
}

.week-grid.is-half .day-col::before {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image: repeating-linear-gradient(
    to bottom,
    transparent 0,
    transparent calc(var(--half-h, 48px) - 1px),
    var(--border) calc(var(--half-h, 48px) - 1px),
    var(--border) var(--half-h, 48px)
  );
  opacity: 0.5;
}

.day-col.is-today {
  background-color: var(--primary-soft);
}

.day-col.is-drop-target {
  background-color: var(--primary-soft);
  box-shadow: inset 0 0 0 1.5px var(--primary);
}

.week-event {
  position: absolute;
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding: 2px 5px;
  border-left: 3px solid var(--event-color, var(--primary));
  border-radius: 5px;
  background: var(--panel);
  box-shadow: 0 1px 2px rgba(17, 24, 39, 0.08);
  font-size: 11px;
  color: var(--text);
  overflow: hidden;
  cursor: grab;
  transition: opacity 0.15s ease, box-shadow 0.15s ease;
}

.week-event:hover {
  box-shadow: 0 2px 8px rgba(17, 24, 39, 0.16);
}

.week-event.is-dragging {
  opacity: 0.4;
}

.week-event-time {
  font-size: 10px;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.week-event-title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 500;
}

.week-event.is-done .week-event-title {
  text-decoration: line-through;
  color: var(--text-3);
}

@container (max-width: 720px) {
  .week-title {
    font-size: 13.5px;
  }

  .nav-btn span {
    display: none;
  }

  .board-stats {
    display: none;
  }
}
</style>