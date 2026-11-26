<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import type { CalendarEvent } from '@/types'
import { formatTimeRange, pad2, timeToMinutes } from '@/utils/dateParser'
import { findConflictIds, shiftOverlaps, suggestStagger } from '@/utils/dayLayout'
import { useToast } from '@/composables/useToast'

const props = defineProps<{ events: CalendarEvent[] }>()

const emit = defineEmits<{
  (e: 'delete', id: string): void
  (e: 'toggle', id: string): void
  (e: 'update', id: string, patch: Partial<CalendarEvent>): void
  (e: 'focus', event: CalendarEvent): void
}>()

const toast = useToast()
const editingId = ref<string | null>(null)
const form = reactive({ title: '', startTime: '', endTime: '' })

const conflictIds = computed(() => findConflictIds(props.events))

const suggestions = computed(() => suggestStagger(props.events))

const conflictGroups = computed(() => {
  const spans = props.events
    .filter((event) => conflictIds.value.has(event.id) && event.startTime)
    .map((event) => {
      const start = timeToMinutes(event.startTime)
      const end = event.endTime ? Math.max(start + 1, timeToMinutes(event.endTime)) : start + 30
      return { start, end }
    })
    .sort((a, b) => a.start - b.start)

  let groups = 0
  let reach = -1
  for (const span of spans) {
    if (span.start >= reach) {
      groups += 1
      reach = span.end
    } else {
      reach = Math.max(reach, span.end)
    }
  }
  return groups
})

function autoStagger() {
  for (const { id, patch } of shiftOverlaps(props.events)) {
    emit('update', id, patch)
  }
}

function shiftHm(hm: string, delta: number): string {
  const total = ((timeToMinutes(hm) + delta) % 1440 + 1440) % 1440
  return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`
}

function applySuggestions() {
  if (suggestions.value.length === 0) return
  for (const suggestion of suggestions.value) {
    const event = props.events.find((item) => item.id === suggestion.id)
    if (!event) continue
    const patch: Partial<CalendarEvent> = { startTime: suggestion.toTime }
    if (event.endTime) patch.endTime = shiftHm(event.endTime, suggestion.minutes)
    emit('update', suggestion.id, patch)
  }
  toast.success(`已按建议顺延 ${suggestions.value.length} 项`)
}

function placeTitle(event: CalendarEvent): string {
  const commute = event.commuteMinutes != null ? ` · 通勤 ${event.commuteMinutes} 分钟` : ''
  return `${event.location ?? ''}${commute}`
}

function startEdit(event: CalendarEvent) {
  editingId.value = event.id
  form.title = event.title
  form.startTime = event.startTime ?? ''
  form.endTime = event.endTime ?? ''
}

function cancelEdit() {
  editingId.value = null
}

function saveEdit(id: string) {
  emit('update', id, {
    title: form.title.trim() || '未命名任务',
    startTime: form.startTime || undefined,
    endTime: form.endTime || undefined,
  })
  editingId.value = null
}
</script>

<template>
  <div class="day-events">
    <div v-if="props.events.length === 0" class="empty-hint">
      这一天还没有安排
      <br />
      <small>在对话里说「明天下午 3 点去图书馆」，我帮你加进来</small>
    </div>

    <ul v-else class="event-list">
      <li
        v-for="event in props.events"
        :key="event.id"
        class="event-item"
        :class="[`c-${event.color || 'blue'}`, { 'is-done': event.done, 'is-conflict': conflictIds.has(event.id) }]"
      >
        <div v-if="editingId === event.id" class="edit-form">
          <input
            v-model="form.title"
            class="edit-input"
            placeholder="任务名称"
            @keyup.enter="saveEdit(event.id)"
          />
          <div class="edit-row">
            <input v-model="form.startTime" class="edit-input is-time" type="time" />
            <span class="tilde">-</span>
            <input v-model="form.endTime" class="edit-input is-time" type="time" />
          </div>
          <div class="edit-actions">
            <button class="btn btn-ghost btn-sm" @click="cancelEdit">取消</button>
            <button class="btn btn-primary btn-sm" @click="saveEdit(event.id)">保存</button>
          </div>
        </div>

        <template v-else>
          <button
            class="check"
            :class="{ 'is-checked': event.done }"
            :title="event.done ? '标记为未完成' : '标记为已完成'"
            @click="emit('toggle', event.id)"
          >
            <svg v-if="event.done" viewBox="0 0 16 16" fill="none" width="11" height="11">
              <path d="M3.5 8.2 6.6 11.3 12.5 5.4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </button>

          <div class="event-main">
            <div class="event-top">
              <span class="event-time">{{ formatTimeRange(event.startTime, event.endTime) }}</span>
              <span class="event-title" :title="event.title">{{ event.title }}</span>
              <span v-if="conflictIds.has(event.id)" class="conflict-badge">重叠</span>
            </div>
            <p v-if="event.location" class="event-place" :title="placeTitle(event)">
              📍 {{ event.location }}<template v-if="event.commuteMinutes != null"> · 通勤 {{ event.commuteMinutes }} 分钟</template>
            </p>
            <p v-if="event.description" class="event-desc">{{ event.description }}</p>
          </div>

          <div class="event-actions">
            <button class="mini-btn is-focus" title="开始 25 分钟专注" @click="emit('focus', event)">
              <svg viewBox="0 0 24 24" fill="none" width="14" height="14">
                <circle cx="12" cy="13.5" r="7" stroke="currentColor" stroke-width="1.7" />
                <path d="M12 9.8v3.9l2.4 1.6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
                <path d="M9.6 3.4h4.8M12 3.4v2.1" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
              </svg>
            </button>
            <button class="mini-btn" title="编辑" @click="startEdit(event)">
              <svg viewBox="0 0 24 24" fill="none" width="14" height="14">
                <path d="M4 20h4l10-10a2.8 2.8 0 0 0-4-4L4 16v4Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" />
                <path d="M13.5 6.5 17.5 10.5" stroke="currentColor" stroke-width="1.7" />
              </svg>
            </button>
            <button class="mini-btn is-danger" title="删除" @click="emit('delete', event.id)">
              <svg viewBox="0 0 24 24" fill="none" width="14" height="14">
                <path d="M5 7h14M9.5 7V5.5A1.5 1.5 0 0 1 11 4h2a1.5 1.5 0 0 1 1.5 1.5V7M7 7l.8 12.2A1.8 1.8 0 0 0 9.6 21h4.8a1.8 1.8 0 0 0 1.8-1.8L17 7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </button>
          </div>
        </template>
      </li>
    </ul>

    <div v-if="suggestions.length > 0" class="stagger-card">
      <div class="stagger-head">
        <span class="stagger-title">
          <svg viewBox="0 0 24 24" fill="none" width="14" height="14">
            <path d="M12 3v3M12 18v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M3 12h3M18 12h3M4.9 19.1 7 17M17 7l2.1-2.1" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
            <circle cx="12" cy="12" r="3.2" stroke="currentColor" stroke-width="1.6" />
          </svg>
          AI 错开建议
        </span>
        <span class="stagger-count">{{ conflictGroups }} 组重叠</span>
      </div>
      <ul class="stagger-list">
        <li v-for="suggestion in suggestions.slice(0, 3)" :key="suggestion.id" class="stagger-item">
          <div class="stagger-row">
            <span class="stagger-pair">「{{ suggestion.title }}」与「{{ suggestion.conflictWithTitle }}」</span>
            <span class="stagger-time">建议 {{ suggestion.toTime }}</span>
          </div>
          <p class="stagger-reason">{{ suggestion.reason }}</p>
        </li>
      </ul>
      <div class="stagger-actions">
        <button class="btn btn-ghost btn-sm" @click="autoStagger">一键错开</button>
        <button class="btn btn-primary btn-sm" @click="applySuggestions">应用这些建议</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.event-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.event-item {
  --evt: var(--schedule);
  --evt-soft: var(--schedule-soft);
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 9px 10px 9px 13px;
  border-radius: var(--radius-sm);
  background: var(--panel-2);
  border: 1px solid var(--border);
  transition: border-color 0.15s ease, transform 0.15s ease, box-shadow 0.15s ease;
}

.event-item:hover {
  border-color: var(--border-strong);
  box-shadow: var(--shadow-sm);
  transform: translateY(-1px);
}

.event-item::before {
  content: '';
  position: absolute;
  left: 0;
  top: 9px;
  bottom: 9px;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: var(--evt);
}

.event-item.c-violet {
  --evt: #8b5cf6;
  --evt-soft: rgba(139, 92, 246, 0.12);
}

.event-item.c-green {
  --evt: var(--outline);
  --evt-soft: var(--outline-soft);
}

.event-item.c-orange {
  --evt: var(--competition);
  --evt-soft: var(--competition-soft);
}

.event-item.is-done {
  opacity: 0.66;
}

.check {
  display: grid;
  place-items: center;
  width: 17px;
  height: 17px;
  margin-top: 2px;
  border-radius: 6px;
  color: #fff;
  border: 1.5px solid var(--border-strong);
  background: var(--panel);
  flex: 0 0 auto;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.check:hover {
  border-color: var(--outline);
}

.check.is-checked {
  background: var(--outline);
  border-color: var(--outline);
}

.event-main {
  flex: 1;
  min-width: 0;
}

.event-top {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}

.event-time {
  font-size: 11px;
  font-weight: 600;
  color: var(--evt);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.event-title {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  color: var(--text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.is-done .event-title {
  text-decoration: line-through;
  color: var(--text-3);
}

.event-place {
  margin: 2px 0 0;
  font-size: 11px;
  line-height: 1.5;
  color: var(--text-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.event-desc {
  margin: 2px 0 0;
  font-size: 11.5px;
  line-height: 1.5;
  color: var(--text-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.event-actions {
  display: flex;
  gap: 2px;
  opacity: 0;
  transition: opacity 0.15s ease;
}

.event-item:hover .event-actions {
  opacity: 1;
}

.mini-btn {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 6px;
  color: var(--text-3);
  transition: background-color 0.15s ease, color 0.15s ease;
}

.mini-btn:hover {
  background: var(--panel-3);
  color: var(--text);
}

.mini-btn.is-danger:hover {
  color: #e5484d;
  background: rgba(229, 72, 77, 0.12);
}

.mini-btn.is-focus:hover {
  color: var(--primary);
  background: var(--primary-soft);
}

.edit-form {
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
}

.edit-input {
  width: 100%;
  height: 30px;
  padding: 0 8px;
  border-radius: 7px;
  font-size: 12.5px;
  color: var(--text);
  background: var(--panel);
  border: 1px solid var(--border-strong);
  outline: none;
}

.edit-input:focus {
  border-color: var(--primary);
  box-shadow: 0 0 0 3px var(--primary-soft);
}

.edit-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.edit-input.is-time {
  width: 92px;
}

.tilde {
  color: var(--text-3);
  font-size: 12px;
}

.edit-actions {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
}

.event-item.is-conflict {
  border-color: var(--danger);
}

.conflict-badge {
  flex: 0 0 auto;
  padding: 1px 6px;
  border-radius: var(--radius-full);
  font-size: 10px;
  font-weight: 600;
  line-height: 1.5;
  color: var(--danger);
  background: var(--danger-soft);
}

.stagger-card {
  margin-top: 8px;
  padding: 10px 11px;
  border-radius: var(--radius-md);
  border: 1px solid var(--primary-soft);
  background: var(--primary-soft);
}

.stagger-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.stagger-title {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--primary);
}

.stagger-count {
  font-size: 10.5px;
  font-weight: 600;
  color: var(--text-3);
}

.stagger-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 9px 0 0;
  padding: 0;
  list-style: none;
}

.stagger-item {
  padding: 8px 9px;
  border-radius: var(--radius-sm);
  background: var(--panel);
  border: 1px solid var(--border);
}

.stagger-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.stagger-pair {
  flex: 1;
  min-width: 0;
  font-size: 12px;
  font-weight: 600;
  color: var(--text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.stagger-time {
  flex: 0 0 auto;
  font-size: 11px;
  font-weight: 700;
  color: var(--primary);
  font-variant-numeric: tabular-nums;
}

.stagger-reason {
  margin: 4px 0 0;
  font-size: 11px;
  line-height: 1.5;
  color: var(--text-3);
}

.stagger-actions {
  display: flex;
  justify-content: flex-end;
  gap: 6px;
  margin-top: 9px;
}
</style>