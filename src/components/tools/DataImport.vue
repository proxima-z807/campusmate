<script setup lang="ts">
import { computed, ref } from 'vue'
import { useToast } from '@/composables/useToast'
import { useCalendarStore } from '@/stores/calendar'
import { useCompetitionsStore } from '@/stores/competitions'
import type { CompetitionItem } from '@/types'
import { parseCompetitionText, parseScheduleText, type ImportKind } from '@/utils/uploadImport'

type CourseRow = ReturnType<typeof parseScheduleText>[number]

const MAX_FILE_SIZE = 1024 * 1024

const SAMPLE_COMPETITION = `名称,时间,方向,链接,简介
全国大学生数学建模竞赛,校赛 5月 · 省赛 6月 · 国赛 9月,数学建模,https://www.mcm.edu.cn,三人一队三天完成建模与论文
中国大学生计算机设计大赛,校赛 3-4月 · 省赛 5月 · 国赛 7-8月,IT,https://jsjds.blcu.edu.cn,分软件应用与开发、人工智能等赛道
全国大学生电子设计竞赛,校赛 4月 · 省赛 8月 · 国赛 9-10月,电子信息,https://nuedc.xjtu.edu.cn,四天三夜完成硬件系统设计与制作`

const SAMPLE_SCHEDULE = `周一 08:00-09:40 高等数学 A101
周一 10:00-11:40 大学英语 B203
周二 14:00-15:40 数据结构 实验楼A305
周三 08:00-09:40 线性代数 C102
周四 19:00-20:40 大学物理 理综楼
周五 10:00-11:40 程序设计基础 机房2`

const competitions = useCompetitionsStore()
const calendar = useCalendarStore()
const toast = useToast()

const kind = ref<ImportKind>('competition')
const dragging = ref(false)
const busy = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)
const fileName = ref('')
const competitionRows = ref<CompetitionItem[]>([])
const courseRows = ref<CourseRow[]>([])

const accept = computed(() => (kind.value === 'competition' ? '.json,.csv,.txt' : '.txt,.csv'))
const readyCount = computed(() =>
  kind.value === 'competition' ? competitionRows.value.length : courseRows.value.length,
)
const preview = computed(() => competitionRows.value.slice(0, 3))

function reset() {
  fileName.value = ''
  competitionRows.value = []
  courseRows.value = []
}

function setKind(next: ImportKind) {
  if (kind.value === next) return
  kind.value = next
  reset()
}

function parseText(text: string, name: string) {
  if (kind.value === 'competition') {
    const rows = parseCompetitionText(text, name)
    competitionRows.value = rows
    courseRows.value = []
    if (rows.length === 0) {
      fileName.value = ''
      toast.warn('没有解析到竞赛，请检查字段格式（名称 / 时间 / 方向 / 链接 / 简介）')
      return
    }
  } else {
    const rows = parseScheduleText(text)
    courseRows.value = rows
    competitionRows.value = []
    if (rows.length === 0) {
      fileName.value = ''
      toast.warn('没有解析到课程，请按「周一 08:00-09:40 高等数学」的格式书写')
      return
    }
  }
  fileName.value = name
}

async function onFiles(files: FileList | null) {
  const file = files?.[0]
  if (!file) return
  if (file.size > MAX_FILE_SIZE) {
    toast.warn('文件太大，请控制在 1MB 内')
    return
  }

  busy.value = true
  try {
    const text = await file.text()
    parseText(text, file.name)
  } catch {
    toast.warn('文件读取失败，请换一个 json / csv / txt 文件')
  } finally {
    busy.value = false
    if (fileInput.value) fileInput.value.value = ''
  }
}

function onInputChange(event: Event) {
  void onFiles((event.target as HTMLInputElement).files)
}

function onDrop(event: DragEvent) {
  dragging.value = false
  void onFiles(event.dataTransfer?.files ?? null)
}

function loadSample() {
  parseText(
    kind.value === 'competition' ? SAMPLE_COMPETITION : SAMPLE_SCHEDULE,
    kind.value === 'competition' ? '示例竞赛.csv' : '示例课表.txt',
  )
}

function applyImport() {
  if (kind.value === 'competition') {
    if (competitionRows.value.length === 0) {
      toast.warn('请先选择竞赛文件')
      return
    }
    const count = competitions.addMany(competitionRows.value)
    if (count === 0) {
      toast.show('这些竞赛已经在清单里了')
      return
    }
    toast.success(`已导入 ${count} 项竞赛`)
    reset()
    return
  }

  if (courseRows.value.length === 0) {
    toast.warn('请先选择课表文件')
    return
  }
  const count = calendar.addMany(courseRows.value)
  if (count === 0) {
    toast.show('这些课程已经在日历里了')
    return
  }
  calendar.selectDate(courseRows.value[0].date)
  toast.success(`已导入 ${count} 门课程到本周日历`)
  reset()
}
</script>

<template>
  <div class="data-import">
    <div class="kind-switch">
      <button
        class="kind-btn"
        :class="{ 'is-active': kind === 'competition' }"
        @click="setKind('competition')"
      >
        竞赛清单
      </button>
      <button class="kind-btn" :class="{ 'is-active': kind === 'schedule' }" @click="setKind('schedule')">
        课表
      </button>
    </div>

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
      <input
        ref="fileInput"
        type="file"
        :accept="accept"
        class="sr-only"
        @change="onInputChange"
      />
      <svg viewBox="0 0 24 24" fill="none" width="20" height="20">
        <path d="M12 16V4.5M8 8.5 12 4.5l4 4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
        <path d="M5 15v3.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V15" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
      </svg>
      <strong>{{ busy ? '正在解析…' : kind === 'competition' ? '拖入竞赛清单' : '拖入课表文件' }}</strong>
      <small>{{ kind === 'competition' ? '支持 .json / .csv / .txt' : '支持 .txt / .csv' }}，或点击选择文件</small>
    </div>

    <div v-if="fileName" class="file-info">
      <span class="file-name" :title="fileName">{{ fileName }}</span>
      <span class="file-count">识别 {{ readyCount }} 条</span>
    </div>

    <div v-if="kind === 'competition' && preview.length" class="preview">
      <div class="preview-head">
        <span>名称</span>
        <span>时间</span>
      </div>
      <div v-for="item in preview" :key="item.id" class="preview-row">
        <span class="preview-name" :title="item.name">{{ item.name }}</span>
        <span class="preview-time" :title="item.time">{{ item.time }}</span>
      </div>
      <small v-if="competitionRows.length > preview.length" class="preview-more">
        仅预览前 3 条，其余 {{ competitionRows.length - preview.length }} 条一并导入
      </small>
    </div>

    <div v-else-if="kind === 'schedule' && courseRows.length" class="preview">
      <div class="preview-row">
        <span class="preview-name">{{ courseRows[0].title }}</span>
        <span class="preview-time">{{ courseRows[0].date }} {{ courseRows[0].startTime }}</span>
      </div>
      <small v-if="courseRows.length > 1" class="preview-more">
        共 {{ courseRows.length }} 门课程，已按周次落到本周日历
      </small>
    </div>

    <div class="import-actions">
      <button class="btn btn-primary btn-sm" :disabled="!readyCount || busy" @click="applyImport">
        导入
      </button>
      <button class="btn btn-ghost btn-sm" @click="loadSample">填入示例</button>
    </div>
  </div>
</template>

<style scoped>
.data-import {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.kind-switch {
  display: flex;
  gap: 2px;
  padding: 2px;
  border-radius: 9px;
  background: var(--panel-2);
  border: 1px solid var(--border);
}

.kind-btn {
  flex: 1;
  height: 26px;
  border-radius: 7px;
  font-size: 11.5px;
  color: var(--text-3);
  transition: background-color 0.15s ease, color 0.15s ease;
}

.kind-btn:hover {
  color: var(--text);
}

.kind-btn.is-active {
  color: var(--text);
  font-weight: 600;
  background: var(--panel);
  box-shadow: var(--shadow-sm);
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

.file-info {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 10.5px;
  color: var(--text-3);
}

.file-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file-count {
  flex: 0 0 auto;
  color: var(--primary);
}

.preview {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 7px 9px;
  border-radius: 9px;
  background: var(--panel-2);
  border: 1px solid var(--border);
}

.preview-head,
.preview-row {
  display: grid;
  grid-template-columns: 1.4fr 1fr;
  gap: 8px;
  font-size: 10.5px;
}

.preview-head {
  color: var(--text-3);
}

.preview-row + .preview-row {
  padding-top: 3px;
  border-top: 1px dashed var(--border);
}

.preview-name,
.preview-time {
  min-width: 0;
  color: var(--text-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.preview-name {
  color: var(--text);
}

.preview-more {
  font-size: 10px;
  color: var(--text-3);
}

.import-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}
</style>