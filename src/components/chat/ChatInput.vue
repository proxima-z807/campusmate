<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'

const props = withDefaults(
  defineProps<{
    modelValue: string
    disabled?: boolean
  }>(),
  { disabled: false },
)

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
  (e: 'send'): void
}>()

const textareaRef = ref<HTMLTextAreaElement | null>(null)

const inner = computed({
  get: () => props.modelValue,
  set: (value: string) => emit('update:modelValue', value),
})

function resize() {
  const el = textareaRef.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = `${Math.min(el.scrollHeight, 148)}px`
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault()
    submit()
  }
}

function submit() {
  if (props.disabled) return
  if (!props.modelValue.trim()) return
  emit('send')
}

function focus() {
  textareaRef.value?.focus()
}

watch(
  () => props.modelValue,
  () => nextTick(resize),
)

onMounted(resize)

defineExpose({ focus })
</script>

<template>
  <div class="chat-input">
    <div class="input-shell">
      <textarea
        ref="textareaRef"
        v-model="inner"
        rows="1"
        class="input-area"
        placeholder="说说你的安排，比如「周三下午 2 点到 4 点复习高数」"
        @keydown="onKeydown"
      />

      <div class="input-foot">
        <span class="hint">
          <kbd>Enter</kbd> 发送 · <kbd>Shift</kbd> + <kbd>Enter</kbd> 换行
        </span>
        <button class="btn btn-primary send-btn" :disabled="props.disabled || !props.modelValue.trim()" @click="submit">
          <svg v-if="!props.disabled" viewBox="0 0 24 24" fill="none" width="15" height="15">
            <path d="M4.5 12 20 4.5l-4 15-4.4-5.7L4.5 12Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" />
          </svg>
          <span v-else class="spinner" />
          <span>{{ props.disabled ? '思考中' : '发送' }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.chat-input {
  padding: 0 16px 14px;
}

.input-shell {
  padding: 10px 12px 9px;
  border-radius: var(--radius);
  background: var(--panel-2);
  border: 1px solid var(--border-strong);
  transition: border-color 0.18s ease, box-shadow 0.18s ease, background-color 0.18s ease;
}

.input-shell:focus-within {
  background: var(--panel);
  border-color: var(--primary-line);
  box-shadow: 0 0 0 4px var(--primary-soft);
}

.input-area {
  display: block;
  width: 100%;
  max-height: 148px;
  min-height: 26px;
  padding: 2px 2px 6px;
  border: none;
  outline: none;
  resize: none;
  background: transparent;
  font-size: 13.5px;
  line-height: 1.65;
  color: var(--text);
}

.input-area::placeholder {
  color: var(--text-3);
}

.input-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.hint {
  font-size: 11px;
  color: var(--text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

kbd {
  padding: 0 4px;
  border-radius: 4px;
  font-family: inherit;
  font-size: 10px;
  color: var(--text-2);
  background: var(--panel-3);
  border: 1px solid var(--border);
}

.send-btn {
  height: 32px;
  padding: 0 16px;
  flex: 0 0 auto;
}

.spinner {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  border: 1.8px solid rgba(255, 255, 255, 0.45);
  border-top-color: #fff;
  animation: spin 0.8s linear infinite;
}

@media (max-width: 560px) {
  .chat-input {
    padding: 0 10px 10px;
  }

  .hint {
    display: none;
  }

  .input-foot {
    justify-content: flex-end;
  }
}
</style>