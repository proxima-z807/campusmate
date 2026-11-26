<script setup lang="ts">
import { OUTLINE_QUICK_TEMPLATES } from '@/utils/outlineTemplates'

const emit = defineEmits<{
  (e: 'command', prompt: string): void
}>()
</script>

<template>
  <div class="template-list">
    <button
      v-for="tpl in OUTLINE_QUICK_TEMPLATES"
      :key="tpl.label"
      class="template-item"
      @click="emit('command', tpl.prompt)"
    >
      <span class="template-dot" />
      <span class="template-label">{{ tpl.label }}</span>
      <svg viewBox="0 0 24 24" fill="none" width="12" height="12">
        <path d="M9 6.5 15.5 12 9 17.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    </button>
  </div>
</template>

<style scoped>
.template-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 5px;
  max-height: 140px;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.template-item {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 7px 8px;
  border-radius: 8px;
  font-size: 11.5px;
  color: var(--text-2);
  background: var(--panel-2);
  border: 1px solid var(--border);
  transition: color 0.15s ease, border-color 0.15s ease, background-color 0.15s ease;
}

.template-item:hover {
  color: var(--outline);
  border-color: var(--outline);
  background: var(--outline-soft);
}

.template-dot {
  width: 5px;
  height: 5px;
  flex: 0 0 auto;
  border-radius: 50%;
  background: var(--outline);
}

.template-label {
  flex: 1;
  min-width: 0;
  text-align: left;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.template-item svg {
  flex: 0 0 auto;
  opacity: 0;
  transition: opacity 0.15s ease;
}

.template-item:hover svg {
  opacity: 1;
}
</style>