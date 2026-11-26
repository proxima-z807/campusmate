<script setup lang="ts">
import { reactive, ref } from 'vue'
import type { ScheduleCardData } from '@/types'
import { formatHumanDate, formatTimeRange } from '@/utils/dateParser'

const props = defineProps<{ data: ScheduleCardData }>()

const emit = defineEmits<{
  (e: 'add'): void
  (e: 'update', patch: Partial<ScheduleCardData>): void
}>()

const editing = ref(false)
const form = reactive({ title: '', date: '', startTime: '', endTime: '' })

function startEdit() {
  editing.value = true
  form.title = props.data.title
  form.date = props.data.date
  form.startTime = props.data.startTime ?? ''
  form.endTime = props.data.endTime ?? ''
}

function save() {
  emit('update', {
    title: form.title.trim() || '未命名任务',
    date: form.date || props.data.date,
    startTime: form.startTime || undefined,
    endTime: form.endTime || undefined,
  })
  editing.value = false
}
</script>

<template>
  <div class="feature-card is-schedule" :class="{ 'is-added': props.data.status === 'added' }">
    <div class="card-top">
      <span class="type-tag">
        <svg viewBox="0 0 24 24" fill="none" width="11" height="11">
          <rect x="3.5" y="5" width="17" height="15" rx="3" stroke="currentColor" stroke-width="2" />
          <path d="M8 3v4M16 3v4M3.5 10h17" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
        </svg>
        智能日程
      </span>
      <span v-if="props.data.status === 'added'" class="status-pill">
        <svg viewBox="0 0 16 16" fill="none" width="10" height="10">
          <path d="M3.5 8.2 6.6 11.3 12.5 5.4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        已加入日历
      </span>
    </div>

    <template v-if="!editing">
      <h4 class="card-title">{{ props.data.title }}</h4>
      <div class="meta-row">
        <span class="meta-item">
          <svg viewBox="0 0 24 24" fill="none" width="12" height="12">
            <rect x="3.5" y="5" width="17" height="15" rx="3" stroke="currentColor" stroke-width="1.8" />
            <path d="M3.5 10h17M8 14h3M14 14h2M8 17.5h5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
          </svg>
          {{ formatHumanDate(props.data.date) }}
        </span>
        <span class="meta-item">
          <svg viewBox="0 0 24 24" fill="none" width="12" height="12">
            <circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="1.8" />
            <path d="M12 7.5V12l3 1.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
          </svg>
          {{ formatTimeRange(props.data.startTime, props.data.endTime) }}
        </span>
      </div>
      <p v-if="props.data.description" class="card-desc">{{ props.data.description }}</p>
    </template>

    <div v-else class="edit-form">
      <input v-model="form.title" class="edit-input" placeholder="任务名称" />
      <div class="edit-row">
        <input v-model="form.date" class="edit-input" type="date" />
        <input v-model="form.startTime" class="edit-input is-time" type="time" />
        <input v-model="form.endTime" class="edit-input is-time" type="time" />
      </div>
    </div>

    <div class="card-actions">
      <template v-if="!editing">
        <button
          class="btn btn-primary"
          :disabled="props.data.status === 'added'"
          @click="emit('add')"
        >
          {{ props.data.status === 'added' ? '已加入日历' : '加入日历' }}
        </button>
        <button v-if="props.data.status !== 'added'" class="btn btn-ghost" @click="startEdit">修改</button>
      </template>
      <template v-else>
        <button class="btn btn-primary" @click="save">保存</button>
        <button class="btn btn-ghost" @click="editing = false">取消</button>
      </template>
    </div>
  </div>
</template>

<style scoped>
.edit-form {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 2px;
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
  border-color: var(--schedule);
  box-shadow: 0 0 0 3px var(--schedule-soft);
}

.edit-row {
  display: flex;
  gap: 6px;
}

.edit-row .is-time {
  width: 88px;
  padding: 0 6px;
}
</style>