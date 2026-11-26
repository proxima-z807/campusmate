<script setup lang="ts">
import { computed } from 'vue'
import { useToast } from '@/composables/useToast'
import { useCalendarStore } from '@/stores/calendar'
import { useChatStore } from '@/stores/chat'
import type { ChatMessage, ScheduleCardData } from '@/types'
import { formatHumanDate, pad2 } from '@/utils/dateParser'
import CompetitionCard from './cards/CompetitionCard.vue'
import OutlineCard from './cards/OutlineCard.vue'
import ScheduleCard from './cards/ScheduleCard.vue'

const props = defineProps<{ message: ChatMessage }>()

const calendar = useCalendarStore()
const chat = useChatStore()
const toast = useToast()

const clock = computed(() => {
  const d = new Date(props.message.timestamp)
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`
})

const isCompetitionOnly = computed(() => {
  const cards = props.message.cards
  if (!cards?.length) return false
  return cards.every((c) => c.type === 'competition')
})

function handleAddSchedule(data: ScheduleCardData) {
  if (data.status === 'added') return
  calendar.addEvent({
    title: data.title,
    date: data.date,
    startTime: data.startTime,
    endTime: data.endTime,
    description: data.description,
    color: 'blue',
  })
  data.status = 'added'
  calendar.selectDate(data.date)
  chat.persist()
  toast.success(`已加入日历 · ${formatHumanDate(data.date)}`)
}

function handleUpdateSchedule(data: ScheduleCardData, patch: Partial<ScheduleCardData>) {
  const wasAdded = data.status === 'added'
  Object.assign(data, patch, { status: 'pending' })
  chat.persist()
  toast.show(wasAdded ? '日程已更新，请重新加入日历' : '日程已更新')
}
</script>

<template>
  <div class="msg-row is-ai">
    <div class="avatar">CM</div>

    <div class="ai-body">
      <div class="bubble">
        <p class="content">
          <span v-if="props.message.content">{{ props.message.content }}</span>
          <span v-else-if="props.message.isTyping" class="thinking">
            <span class="dots" aria-hidden="true">
              <span class="dot">●</span>
              <span class="dot">●</span>
              <span class="dot">●</span>
            </span>
            <span class="dots-static" aria-hidden="true">…</span>
          </span>
          <span
            v-if="props.message.isTyping && props.message.content"
            class="caret"
            aria-hidden="true"
            >▍</span
          >
        </p>
        <span class="clock">{{ clock }}</span>
      </div>

      <div v-if="props.message.cards?.length" class="cards" :class="{ 'is-grid': isCompetitionOnly }">
        <template v-for="card in props.message.cards" :key="card.id">
          <ScheduleCard
            v-if="card.type === 'schedule'"
            :data="card"
            class="card-anim"
            @add="handleAddSchedule(card)"
            @update="handleUpdateSchedule(card, $event)"
          />
          <CompetitionCard v-else-if="card.type === 'competition'" :data="card" class="card-anim" />
          <OutlineCard v-else :data="card" class="card-anim card-anim-slow" />
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.msg-row {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 7px 0;
  animation: fadeUp 0.24s ease both;
}

.avatar {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  flex: 0 0 auto;
  margin-top: 2px;
  border-radius: 9px;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: #fff;
  background: linear-gradient(135deg, var(--primary), var(--primary-2));
  box-shadow: 0 8px 18px -10px rgba(91, 108, 255, 0.9);
}

.ai-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  max-width: min(86%, 620px);
}

.bubble {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
}

.content {
  margin: 0;
  padding: 9px 13px;
  border-radius: 13px 13px 13px 4px;
  font-size: 13.5px;
  line-height: 1.75;
  white-space: pre-wrap;
  word-break: break-word;
  color: var(--text);
  background: var(--panel-2);
  border: 1px solid var(--border);
}

.clock {
  padding-left: 3px;
  font-size: 10.5px;
  color: var(--text-3);
}

.caret {
  margin-left: 1px;
  font-size: 13px;
  line-height: 1;
  color: var(--primary);
  animation: blink 1s steps(2, start) infinite;
}

@keyframes blink {
  50% {
    opacity: 0;
  }
}

.thinking {
  display: inline-flex;
  align-items: center;
  min-height: 1.75em;
}

.dots {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.dot {
  font-size: 8px;
  line-height: 1;
  color: var(--primary);
  animation: dotJump 1.1s ease-in-out infinite;
}

.dot:nth-child(2) {
  animation-delay: 0.16s;
}

.dot:nth-child(3) {
  animation-delay: 0.32s;
}

.dots-static {
  display: none;
  color: var(--text-3);
  letter-spacing: 2px;
}

@keyframes dotJump {
  0%,
  60%,
  100% {
    opacity: 0.28;
    transform: translateY(0);
  }

  30% {
    opacity: 1;
    transform: translateY(-2px);
  }
}

.cards {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
}

.cards.is-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.card-anim {
  animation: popIn 0.34s cubic-bezier(0.2, 0.8, 0.3, 1) both;
}

/* 大纲卡片逐页淡入更明显：容器动画稍放慢，页内节奏交给 OutlineCard 的 animationDelay */
.card-anim-slow {
  animation-duration: 0.55s;
}

@media (prefers-reduced-motion: reduce) {
  .caret {
    animation: none;
  }

  .dots {
    display: none;
  }

  .dots-static {
    display: inline;
  }
}

@media (max-width: 560px) {
  .ai-body {
    max-width: calc(100% - 39px);
  }

  .cards.is-grid {
    grid-template-columns: 1fr;
  }
}
</style>