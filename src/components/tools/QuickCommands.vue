<script setup lang="ts">
const emit = defineEmits<{
  (e: 'command', prompt: string): void
}>()

const commands = [
  {
    key: 'plan',
    icon: 'calendar',
    label: '帮我安排这周复习计划',
    hint: '生成 6 天任务并逐条加入日历',
  },
  {
    key: 'competition',
    icon: 'trophy',
    label: '最近有什么前端比赛？',
    hint: '按你说的方向筛选',
  },
  {
    key: 'outline',
    icon: 'doc',
    label: '生成一个项目 PPT 大纲',
    hint: '结构化大纲 + 一键复制',
  },
  {
    key: 'quick-add',
    icon: 'clock',
    label: '明天下午 3 点去图书馆',
    hint: '识别时间并生成日程卡片',
  },
]
</script>

<template>
  <div class="quick-commands">
    <button v-for="item in commands" :key="item.key" class="command-item" @click="emit('command', item.label)">
      <span class="command-icon" :class="`i-${item.icon}`">
        <svg v-if="item.icon === 'calendar'" viewBox="0 0 24 24" fill="none" width="14" height="14">
          <rect x="3.5" y="5" width="17" height="15" rx="3" stroke="currentColor" stroke-width="1.8" />
          <path d="M3.5 10h17M8 14h3M14 14h2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
        </svg>
        <svg v-else-if="item.icon === 'trophy'" viewBox="0 0 24 24" fill="none" width="14" height="14">
          <path d="M8 4h8v4.5a4 4 0 0 1-8 0V4Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
          <path d="M12 12.5V16M9 20h6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
        </svg>
        <svg v-else-if="item.icon === 'doc'" viewBox="0 0 24 24" fill="none" width="14" height="14">
          <path d="M6 3.5h8l4 4V20a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 5 20V5A1.5 1.5 0 0 1 6.5 3.5Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
          <path d="M13.5 3.5V8H18M8.5 12h7M8.5 15.5h5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
        </svg>
        <svg v-else viewBox="0 0 24 24" fill="none" width="14" height="14">
          <circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="1.8" />
          <path d="M12 7.5V12l3 1.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
        </svg>
      </span>
      <span class="command-text">
        <strong>{{ item.label }}</strong>
        <small>{{ item.hint }}</small>
      </span>
      <svg class="command-arrow" viewBox="0 0 24 24" fill="none" width="13" height="13">
        <path d="M9 6.5 15.5 12 9 17.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    </button>
  </div>
</template>

<style scoped>
.quick-commands {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.command-item {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  padding: 8px 9px;
  border-radius: 9px;
  text-align: left;
  border: 1px solid transparent;
  transition: background-color 0.15s ease, border-color 0.15s ease, transform 0.15s ease;
}

.command-item:hover {
  background: var(--panel-2);
  border-color: var(--border);
  transform: translateX(2px);
}

.command-icon {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  flex: 0 0 auto;
  border-radius: 8px;
  color: var(--primary);
  background: var(--primary-soft);
}

.command-icon.i-trophy {
  color: var(--competition);
  background: var(--competition-soft);
}

.command-icon.i-doc {
  color: var(--outline);
  background: var(--outline-soft);
}

.command-icon.i-clock {
  color: #8b5cf6;
  background: rgba(139, 92, 246, 0.12);
}

.command-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.command-text strong {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.command-text small {
  font-size: 10.5px;
  color: var(--text-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.command-arrow {
  flex: 0 0 auto;
  color: var(--text-3);
  opacity: 0;
  transition: opacity 0.15s ease;
}

.command-item:hover .command-arrow {
  opacity: 1;
}
</style>