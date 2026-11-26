<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { ChatMessage } from '@/types'
import AiMessage from './AiMessage.vue'
import UserMessage from './UserMessage.vue'

const props = defineProps<{
  messages: ChatMessage[]
  isThinking: boolean
}>()

/** 距底部超过该距离视为用户正在看历史，不再自动跟随 */
const FOLLOW_THRESHOLD = 160
const FOLLOW_THROTTLE = 80

const scroller = ref<HTMLElement | null>(null)

let rafId = 0
let pendingSmooth = true
let lastFollowAt = Number.NEGATIVE_INFINITY
let trailingTimer = 0

function scrollToBottom(smooth = true) {
  pendingSmooth = smooth
  if (rafId) return
  rafId = requestAnimationFrame(() => {
    rafId = 0
    const el = scroller.value
    if (!el) return
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight
    if (smooth && distance > FOLLOW_THRESHOLD) return
    el.scrollTo({ top: el.scrollHeight, behavior: pendingSmooth ? 'smooth' : 'auto' })
  })
}

function followBottom() {
  const now = performance.now()
  const wait = FOLLOW_THROTTLE - (now - lastFollowAt)
  if (wait <= 0) {
    lastFollowAt = now
    nextTick(() => scrollToBottom())
    return
  }
  if (trailingTimer) return
  trailingTimer = window.setTimeout(() => {
    trailingTimer = 0
    lastFollowAt = performance.now()
    nextTick(() => scrollToBottom())
  }, wait)
}

watch(
  () => [
    props.messages.length,
    props.messages.reduce((total, m) => total + m.content.length + (m.cards?.length ?? 0), 0),
    props.isThinking,
  ],
  () => followBottom(),
)

onMounted(() => nextTick(() => scrollToBottom(false)))

onBeforeUnmount(() => {
  if (rafId) cancelAnimationFrame(rafId)
  if (trailingTimer) window.clearTimeout(trailingTimer)
})

defineExpose({ scrollToBottom })
</script>

<template>
  <div ref="scroller" class="message-scroller scroll-y">
    <div class="message-inner">
      <template v-for="message in props.messages" :key="message.id">
        <UserMessage v-if="message.role === 'user'" :message="message" />
        <AiMessage v-else :message="message" />
      </template>

      <div v-if="props.isThinking" class="thinking-row">
        <div class="avatar">CM</div>
        <div class="thinking-bubble">
          <span class="dots"><i /><i /><i /></span>
          <span class="thinking-text">正在思考…</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.message-scroller {
  height: 100%;
  padding: 6px 18px 4px;
}

.message-inner {
  max-width: 820px;
  margin: 0 auto;
  padding-bottom: 6px;
}

.thinking-row {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 9px 0;
  animation: fadeUp 0.2s ease both;
}

.avatar {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 9px;
  font-size: 10.5px;
  font-weight: 700;
  color: #fff;
  background: linear-gradient(135deg, var(--primary), var(--primary-2));
}

.thinking-bubble {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  padding: 8px 13px;
  border-radius: 13px 13px 13px 4px;
  color: var(--text-3);
  background: var(--panel-2);
  border: 1px solid var(--border);
}

.dots {
  display: inline-flex;
  align-items: center;
  gap: 3px;
}

.dots i {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--primary);
  animation: dotJump 1.1s infinite ease-in-out;
}

.dots i:nth-child(2) {
  animation-delay: 0.16s;
}

.dots i:nth-child(3) {
  animation-delay: 0.32s;
}

.thinking-text {
  font-size: 12px;
}

@media (max-width: 560px) {
  .message-scroller {
    padding: 4px 10px;
  }
}
</style>