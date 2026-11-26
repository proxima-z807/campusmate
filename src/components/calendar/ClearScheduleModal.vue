<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useCalendarStore } from '@/stores/calendar'
import { todayStr } from '@/utils/dateParser'
import {
  CLEAR_RANGE_OPTIONS,
  countInRange,
  monthRange,
  resolveClearRange,
  type ClearRangeMode,
} from '@/utils/scheduleRange'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: []; cleared: [count: number] }>()

const calendar = useCalendarStore()

const mode = ref<ClearRangeMode>('before')
const monthDefault = monthRange(todayStr())
const customStart = ref(monthDefault.start)
const customEnd = ref(todayStr())

const range = computed(() =>
  resolveClearRange(mode.value, todayStr(), customStart.value, customEnd.value),
)
const count = computed(() => countInRange(calendar.events, range.value))
const canConfirm = computed(() => count.value > 0)

function close() {
  emit('close')
}

function confirm() {
  if (!canConfirm.value) return
  emit('cleared', calendar.clearRange(range.value.start, range.value.end))
  emit('close')
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && props.open) close()
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <div v-if="props.open" class="modal-layer" @click.self="close">
    <div class="modal-card" role="dialog" aria-modal="true" aria-label="清除日程">
      <div class="modal-head">
        <span class="modal-title">清除日程</span>
        <button class="modal-close" title="关闭" @click="close">×</button>
      </div>

      <p class="modal-hint">选择要清除的时间段，删除后不可恢复；需要留底可先在设置里导出日程。</p>

      <div class="range-grid">
        <button
          v-for="option in CLEAR_RANGE_OPTIONS"
          :key="option.key"
          class="range-item"
          :class="{ 'is-active': mode === option.key }"
          @click="mode = option.key"
        >
          <span class="range-label">{{ option.label }}</span>
          <small>{{ option.hint }}</small>
        </button>
      </div>

      <div v-if="mode === 'custom'" class="custom-row">
        <label>
          <span>开始</span>
          <input v-model="customStart" class="date-input" type="date" />
        </label>
        <label>
          <span>结束</span>
          <input v-model="customEnd" class="date-input" type="date" />
        </label>
      </div>

      <div class="range-summary">
        <span>{{ range.start }} ~ {{ range.end }}</span>
        <strong :class="{ 'is-empty': !canConfirm }">将删除 {{ count }} 项日程</strong>
      </div>

      <div class="modal-actions">
        <button class="btn btn-ghost btn-sm" @click="close">取消</button>
        <button class="btn btn-sm confirm-btn" :disabled="!canConfirm" @click="confirm">
          确认清除
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.modal-layer {
  position: fixed;
  inset: 0;
  z-index: 80;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgba(10, 12, 18, 0.42);
  backdrop-filter: blur(3px);
}

.modal-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: min(430px, 100%);
  padding: 18px;
  border-radius: var(--radius);
  background: var(--panel);
  border: 1px solid var(--border);
  box-shadow: var(--shadow-lg);
}

.modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.modal-title {
  font-size: 15px;
  font-weight: 650;
  color: var(--text);
}

.modal-close {
  width: 26px;
  height: 26px;
  border-radius: 8px;
  color: var(--text-3);
  font-size: 18px;
  line-height: 1;
}

.modal-close:hover {
  background: var(--panel-2);
  color: var(--text);
}

.modal-hint {
  margin: 0;
  font-size: 11.5px;
  line-height: 1.6;
  color: var(--text-3);
}

.range-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}

.range-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px;
  border-radius: 9px;
  border: 1px solid var(--border);
  background: var(--panel-2);
  text-align: left;
}

.range-item small {
  font-size: 10px;
  line-height: 1.4;
  color: var(--text-3);
}

.range-item.is-active {
  border-color: var(--competition);
  box-shadow: 0 0 0 2px var(--competition-soft);
}

.range-label {
  font-size: 12px;
  color: var(--text);
}

.custom-row {
  display: flex;
  gap: 8px;
}

.custom-row label {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 3px;
}

.custom-row span {
  font-size: 10.5px;
  color: var(--text-3);
}

.date-input {
  height: 30px;
  padding: 0 8px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--panel-2);
  color: var(--text);
  font-size: 12px;
}

.range-summary {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  padding-top: 2px;
  font-size: 11px;
  color: var(--text-3);
}

.range-summary strong {
  color: var(--competition);
  font-weight: 600;
}

.range-summary strong.is-empty {
  color: var(--text-3);
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.confirm-btn {
  border-color: transparent;
  background: #e5484d;
  color: #fff;
}

.confirm-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
</style>