<script setup lang="ts">
import { computed } from 'vue'
import type { ChatMessage } from '@/types'
import { pad2 } from '@/utils/dateParser'

const props = defineProps<{ message: ChatMessage }>()

const clock = computed(() => {
  const d = new Date(props.message.timestamp)
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
})
</script>

<template>
  <div class="msg-row is-user">
    <div class="bubble">
      <p class="content">{{ props.message.content }}</p>
      <span class="clock">{{ clock }}</span>
    </div>
    <div class="avatar">我</div>
  </div>
</template>

<style scoped>
.msg-row {
  display: flex;
  align-items: flex-start;
  justify-content: flex-end;
  gap: 9px;
  padding: 7px 0;
  animation: fadeUp 0.24s ease both;
}

.bubble {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
  max-width: min(78%, 560px);
}

.content {
  margin: 0;
  padding: 9px 13px;
  border-radius: 13px 13px 4px 13px;
  font-size: 13.5px;
  line-height: 1.7;
  white-space: pre-wrap;
  word-break: break-word;
  color: #fff;
  background: linear-gradient(135deg, var(--primary), var(--primary-2));
  box-shadow: 0 10px 22px -16px rgba(91, 108, 255, 0.9);
}

.clock {
  padding-right: 3px;
  font-size: 10.5px;
  color: var(--text-3);
}

.avatar {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  flex: 0 0 auto;
  margin-top: 2px;
  border-radius: 9px;
  font-size: 11px;
  font-weight: 600;
  color: var(--text-2);
  background: var(--panel-3);
  border: 1px solid var(--border);
}
</style>