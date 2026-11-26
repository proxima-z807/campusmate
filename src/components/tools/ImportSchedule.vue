<script setup lang="ts">
import { ref } from 'vue'
import { useToast } from '@/composables/useToast'
import { useCalendarStore } from '@/stores/calendar'
import { parseCourseLine } from '@/utils/dateParser'

interface CoursePayload {
  title: string
  date: string
  startTime?: string
  endTime?: string
  description?: string
  color?: string
}

const calendar = useCalendarStore()
const toast = useToast()

const dragging = ref(false)
const busy = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)

const SAMPLE = `周一 08:00-09:40 高等数学 A101
周一 10:00-11:40 大学英语 B203
周二 14:00-15:40 数据结构 实验楼A305
周三 08:00-09:40 线性代数 C102
周四 19:00-20:40 大学物理 理综楼
周五 10:00-11:40 程序设计基础 机房2`

function importText(text: string) {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
  const payloads: CoursePayload[] = []

  for (const line of lines) {
    const normalized = line.replace(/[,，|;；\t]+/g, ' ')
    const parsed = parseCourseLine(normalized)
    if (!parsed) continue
    payloads.push({
      title: parsed.title,
      date: parsed.date,
      startTime: parsed.startTime,
      endTime: parsed.endTime,
      description: '从课表导入',
      color: 'violet',
    })
  }

  if (payloads.length === 0) {
    toast.warn('没有解析到课程，请按「周一 08:00-09:40 高等数学」的格式书写')
    return
  }

  const count = calendar.addMany(payloads)
  if (count === 0) {
    toast.show('这些课程已经在日历里了')
    return
  }

  calendar.selectDate(payloads[0].date)
  toast.success(`已导入 ${count} 门课程到本周日历`)
}

async function onFiles(files: FileList | null) {
  const file = files?.[0]
  if (!file) return
  if (file.size > 512 * 1024) {
    toast.warn('文件太大，请控制在 512KB 内')
    return
  }

  busy.value = true
  try {
    const text = await file.text()
    importText(text)
  } catch {
    toast.warn('文件读取失败，请换一个 txt / csv 文件')
  } finally {
    busy.value = false
    if (fileInput.value) fileInput.value.value = ''
  }
}

function onInputChange(event: Event) {
  const target = event.target as HTMLInputElement
  void onFiles(target.files)
}

function onDrop(event: DragEvent) {
  dragging.value = false
  void onFiles(event.dataTransfer?.files ?? null)
}
</script>

<template>
  <div class="import-schedule">
    <div
      class="drop-zone"
      :class="{ 'is-dragging': dragging, 'is-busy': busy }"
      role="button"
      tabindex="0"
      @click="fileInput?.click()"
      @keydown.enter="fileInput?.click()"
      @dragover.prevent="dragging = true"
      @dragleave.prevent="dragging = false"
      @drop.prevent="onDrop"
    >
      <input ref="fileInput" type="file" accept=".txt,.csv,text/plain" class="sr-only" @change="onInputChange" />
      <svg viewBox="0 0 24 24" fill="none" width="20" height="20">
        <path d="M12 16V4.5M8 8.5 12 4.5l4 4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
        <path d="M5 15v3.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V15" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
      </svg>
      <strong>{{ busy ? '正在解析…' : '拖入课表文件' }}</strong>
      <small>支持 .txt / .csv，或点击选择文件</small>
    </div>

    <div class="import-foot">
      <button class="btn btn-ghost btn-sm" @click="importText(SAMPLE)">填入示例课表</button>
      <span class="format-hint">格式：周几 + 时间 + 课程</span>
    </div>
  </div>
</template>

<style scoped>
.import-schedule {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.drop-zone {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 14px 10px;
  border-radius: 10px;
  text-align: center;
  color: var(--text-2);
  background: var(--panel-2);
  border: 1.5px dashed var(--border-strong);
  cursor: pointer;
  transition: border-color 0.16s ease, background-color 0.16s ease, color 0.16s ease;
}

.drop-zone:hover {
  color: var(--primary);
  border-color: var(--primary-line);
  background: var(--primary-soft);
}

.drop-zone.is-dragging {
  color: var(--primary);
  border-color: var(--primary);
  background: var(--primary-soft);
}

.drop-zone.is-busy {
  opacity: 0.7;
  pointer-events: none;
}

.drop-zone strong {
  font-size: 12.5px;
  font-weight: 600;
}

.drop-zone small {
  font-size: 10.5px;
  color: var(--text-3);
}

.import-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.format-hint {
  font-size: 10px;
  color: var(--text-3);
}
</style>