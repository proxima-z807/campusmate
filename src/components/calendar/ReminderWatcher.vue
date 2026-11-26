<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import { useToast } from '@/composables/useToast'
import { useCalendarStore } from '@/stores/calendar'
import { timeToMinutes, todayStr } from '@/utils/dateParser'

const REMINDERS_KEY = 'campusmate.reminders.v1'
const CHECK_INTERVAL = 30 * 1000
const MAX_MARKS = 200
const DEFAULT_REMINDER_MINUTES = 10

const calendar = useCalendarStore()
const toast = useToast()

let timer: ReturnType<typeof setInterval> | null = null

function loadMarks(): string[] {
  try {
    const raw = window.localStorage.getItem(REMINDERS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter((mark): mark is string => typeof mark === 'string')
  } catch {
    return []
  }
}

function saveMarks(marks: string[]): void {
  try {
    window.localStorage.setItem(REMINDERS_KEY, JSON.stringify(marks.slice(-MAX_MARKS)))
  } catch {
    /* 忽略写入失败 */
  }
}

function check(): void {
  const today = todayStr()
  const now = new Date()
  const nowSeconds = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds()

  // 只保留当天的标记，顺带完成跨天清理
  const marks = loadMarks().filter((mark) => mark.startsWith(`${today}:`))

  for (const event of calendar.todayTodos) {
    if (!event.startTime) continue
    const advance = event.reminderMinutes ?? DEFAULT_REMINDER_MINUTES
    if (advance <= 0) continue

    const remaining = timeToMinutes(event.startTime) * 60 - nowSeconds
    if (remaining < 0 || remaining > advance * 60) continue

    const mark = `${today}:${event.id}`
    if (marks.includes(mark)) continue

    marks.push(mark)
    toast.show(`「${event.title}」将在 ${Math.ceil(remaining / 60)} 分钟后开始`)
  }

  saveMarks(marks)
}

onMounted(() => {
  check()
  timer = setInterval(check, CHECK_INTERVAL)
})

onUnmounted(() => {
  if (timer !== null) {
    clearInterval(timer)
    timer = null
  }
})
</script>

<template></template>