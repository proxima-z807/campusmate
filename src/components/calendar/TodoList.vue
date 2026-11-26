<script setup lang="ts">
import type { CalendarEvent } from '@/types'
import { formatTimeRange } from '@/utils/dateParser'

const props = defineProps<{ todos: CalendarEvent[] }>()

const emit = defineEmits<{
  (e: 'toggle', id: string): void
  (e: 'jump', date: string): void
}>()
</script>

<template>
  <div class="todo-list">
    <div v-if="props.todos.length === 0" class="empty-hint">
      今日待办已清空
      <br />
      <small>给自己留一点休息时间吧</small>
    </div>

    <ul v-else class="list">
      <li v-for="todo in props.todos" :key="todo.id" class="todo-item">
        <button class="check" title="标记完成" @click="emit('toggle', todo.id)" />
        <button class="todo-main" @click="emit('jump', todo.date)">
          <span class="todo-title">{{ todo.title }}</span>
          <span class="todo-time">{{ formatTimeRange(todo.startTime, todo.endTime) }}</span>
        </button>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.todo-item {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 7px 8px;
  border-radius: 8px;
  transition: background-color 0.15s ease;
}

.todo-item:hover {
  background: var(--panel-2);
}

.check {
  width: 16px;
  height: 16px;
  flex: 0 0 auto;
  border-radius: 50%;
  border: 1.5px solid var(--border-strong);
  background: var(--panel);
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.check:hover {
  border-color: var(--primary);
  background: var(--primary-soft);
}

.todo-main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex: 1;
  min-width: 0;
  text-align: left;
}

.todo-title {
  flex: 1;
  min-width: 0;
  font-size: 12.5px;
  color: var(--text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.todo-time {
  flex: 0 0 auto;
  font-size: 11px;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}
</style>