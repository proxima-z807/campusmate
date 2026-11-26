<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, watch } from 'vue'
import { EVENT_COLORS, useCalendarStore, type EventColor } from '@/stores/calendar'
import type { CalendarEvent, EventRepeat } from '@/types'

const props = defineProps<{ open: boolean; date: string }>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'created', event: CalendarEvent): void
}>()

const calendar = useCalendarStore()

const REPEAT_OPTIONS: { value: EventRepeat; label: string }[] = [
  { value: 'none', label: '不重复' },
  { value: 'daily', label: '每天' },
  { value: 'weekly', label: '每周' },
]

const form = reactive({
  title: '',
  date: props.date,
  startTime: '',
  endTime: '',
  location: '',
  commuteMinutes: '',
  description: '',
  color: 'blue' as EventColor,
  repeat: 'none' as EventRepeat,
})

function resetForm() {
  form.title = ''
  form.date = props.date
  form.startTime = ''
  form.endTime = ''
  form.location = ''
  form.commuteMinutes = ''
  form.description = ''
  form.color = 'blue'
  form.repeat = 'none'
}

const draft = computed(() => ({
  title: form.title.trim(),
  date: form.date,
  startTime: form.startTime || undefined,
  endTime: form.endTime || undefined,
  description: form.description.trim() || undefined,
  color: form.color,
}))

/** 把输入的通勤分钟收敛为 0~180 的整数；非法或留空则返回 undefined */
function parseCommute(input: string): number | undefined {
  if (input.trim() === '') return undefined
  const value = Math.round(Number(input))
  if (!Number.isFinite(value)) return undefined
  return Math.min(180, Math.max(0, value))
}

const conflicts = computed(() => (form.date ? calendar.findConflicts(draft.value) : []))

const conflictText = computed(() => {
  const list = conflicts.value
  if (list.length === 0) return ''
  if (list.length === 1) return `与「${list[0].title}」时间重叠`
  if (list.length === 2) return `与「${list[0].title}」「${list[1].title}」时间重叠`
  return `与「${list[0].title}」等 ${list.length} 项日程时间重叠`
})

const repeatHint = computed(() => {
  if (form.repeat === 'daily') return '将生成 30 天实例'
  if (form.repeat === 'weekly') return '将生成 16 周实例'
  return ''
})

watch(
  () => props.open,
  (open) => {
    if (open) resetForm()
  },
)

watch(
  () => props.date,
  (date) => {
    form.date = date
  },
)

function close() {
  emit('close')
}

function submit() {
  const title = form.title.trim()
  if (!title) return

  const event = calendar.addEvent({
    title,
    date: form.date,
    startTime: form.startTime || undefined,
    endTime: form.endTime || undefined,
    location: form.location.trim().slice(0, 40) || undefined,
    commuteMinutes: parseCommute(form.commuteMinutes),
    description: form.description.trim() || undefined,
    color: form.color,
    repeat: form.repeat,
  })

  emit('created', event)
  emit('close')
}

function onKeydown(event: KeyboardEvent) {
  if (props.open && event.key === 'Escape') close()
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onUnmounted(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <div v-if="props.open" class="modal-layer" @click.self="close">
    <div class="modal-panel" role="dialog" aria-modal="true" aria-label="新建日程">
      <div class="modal-head">
        <span class="modal-title">新建日程</span>
        <button class="close-btn" title="关闭" @click="close">
          <svg viewBox="0 0 24 24" fill="none" width="14" height="14">
            <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
          </svg>
        </button>
      </div>

      <div class="form-body">
        <label class="field">
          <span class="field-label">标题</span>
          <input v-model="form.title" class="edit-input" placeholder="例如：复习高数" @keyup.enter="submit" />
        </label>

        <div class="field-row">
          <label class="field">
            <span class="field-label">日期</span>
            <input v-model="form.date" class="edit-input" type="date" />
          </label>
          <label class="field is-time">
            <span class="field-label">开始</span>
            <input v-model="form.startTime" class="edit-input" type="time" />
          </label>
          <label class="field is-time">
            <span class="field-label">结束</span>
            <input v-model="form.endTime" class="edit-input" type="time" />
          </label>
        </div>

        <div class="field-row">
          <label class="field">
            <span class="field-label">地点</span>
            <input v-model="form.location" class="edit-input" maxlength="40" placeholder="例如：图书馆 3 楼" />
          </label>
          <label class="field is-commute">
            <span class="field-label">通勤分钟</span>
            <input
              v-model="form.commuteMinutes"
              class="edit-input"
              type="number"
              min="0"
              max="180"
              step="1"
              placeholder="如 20"
            />
          </label>
        </div>

        <label class="field">
          <span class="field-label">描述</span>
          <textarea
            v-model="form.description"
            class="edit-input is-textarea"
            rows="3"
            placeholder="备注（可留空）"
          ></textarea>
        </label>

        <div class="field">
          <span class="field-label">重复</span>
          <div class="repeat-row">
            <button
              v-for="option in REPEAT_OPTIONS"
              :key="option.value"
              type="button"
              class="repeat-btn"
              :class="{ 'is-active': form.repeat === option.value }"
              @click="form.repeat = option.value"
            >
              {{ option.label }}
            </button>
          </div>
          <small v-if="repeatHint" class="repeat-hint">{{ repeatHint }}</small>
        </div>

        <div class="field">
          <span class="field-label">颜色</span>
          <div class="color-row">
            <button
              v-for="color in EVENT_COLORS"
              :key="color"
              type="button"
              class="color-dot"
              :class="[`c-${color}`, { 'is-active': form.color === color }]"
              :title="color"
              @click="form.color = color"
            ></button>
          </div>
        </div>
      </div>

      <p v-if="conflictText" class="conflict-tip">{{ conflictText }}，仍可保存</p>

      <div class="modal-actions">
        <button class="btn btn-ghost btn-sm" @click="close">取消</button>
        <button class="btn btn-primary btn-sm" :disabled="!form.title.trim()" @click="submit">保存</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.modal-layer {
  position: fixed;
  inset: 0;
  z-index: 120;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgba(15, 18, 28, 0.42);
  backdrop-filter: blur(3px);
}

.modal-panel {
  width: 100%;
  max-width: 400px;
  padding: 16px 18px 14px;
  border-radius: var(--radius);
  background: var(--panel);
  border: 1px solid var(--border);
  box-shadow: var(--shadow-lg);
}

.modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 12px;
}

.modal-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
}

.close-btn {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 6px;
  color: var(--text-3);
  transition: background-color 0.15s ease, color 0.15s ease;
}

.close-btn:hover {
  background: var(--panel-3);
  color: var(--text);
}

.form-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.field-row {
  display: flex;
  gap: 8px;
}

.field-row > .field {
  flex: 1;
}

.field-row > .field.is-time {
  flex: 0 0 88px;
}

.field-row > .field.is-commute {
  flex: 0 0 96px;
}

.field-label {
  font-size: 11px;
  font-weight: 600;
  color: var(--text-2);
}

.edit-input {
  width: 100%;
  height: 30px;
  padding: 0 8px;
  border-radius: 7px;
  font-size: 12.5px;
  color: var(--text);
  background: var(--panel-2);
  border: 1px solid var(--border-strong);
  outline: none;
}

.edit-input:focus {
  border-color: var(--primary);
  box-shadow: 0 0 0 3px var(--primary-soft);
}

.edit-input.is-textarea {
  height: auto;
  min-height: 58px;
  padding: 6px 8px;
  line-height: 1.5;
  resize: vertical;
  font-family: inherit;
}

.color-row {
  display: flex;
  gap: 8px;
}

.repeat-row {
  display: flex;
  gap: 6px;
}

.repeat-btn {
  padding: 3px 10px;
  border-radius: var(--radius-full);
  font-size: 11px;
  color: var(--text-3);
  background: var(--panel-2);
  border: 1px solid var(--border);
  transition: color 0.15s ease, background-color 0.15s ease, border-color 0.15s ease;
}

.repeat-btn:hover {
  color: var(--primary);
  border-color: var(--primary-line);
}

.repeat-btn.is-active {
  color: var(--primary);
  background: var(--primary-soft);
  border-color: transparent;
  font-weight: 600;
}

.repeat-hint {
  font-size: 10px;
  color: var(--text-3);
}

.conflict-tip {
  margin-top: 10px;
  padding: 6px 9px;
  border-radius: 8px;
  font-size: 10.5px;
  line-height: 1.6;
  color: #e5484d;
  background: rgba(229, 72, 77, 0.08);
  border: 1px solid rgba(229, 72, 77, 0.26);
}

.color-dot {
  --dot: var(--schedule);
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--dot);
  border: 2px solid transparent;
  box-shadow: 0 0 0 1px var(--border);
  transition: box-shadow 0.15s ease, transform 0.15s ease;
}

.color-dot:hover {
  transform: scale(1.08);
}

.color-dot.is-active {
  box-shadow: 0 0 0 2px var(--panel), 0 0 0 3.5px var(--dot);
}

.color-dot.c-violet {
  --dot: #8b5cf6;
}

.color-dot.c-green {
  --dot: var(--outline);
}

.color-dot.c-orange {
  --dot: var(--competition);
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 14px;
}

.btn-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>