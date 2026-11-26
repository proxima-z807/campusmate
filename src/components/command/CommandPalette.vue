<script lang="ts">
import type { StageKey } from '@/types'

/** 命令面板向 App.vue 分发的动作 */
export type PaletteAction =
  | { type: 'stage'; key: StageKey }
  | { type: 'pomodoro' }
  | { type: 'chat' }
  | { type: 'home' }
  | { type: 'prompt'; prompt: string }
  | { type: 'theme' }
  | { type: 'export' }
</script>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { STAGE_META } from '@/components/stage/stageMeta'

interface PaletteCommand {
  id: string
  label: string
  hint: string
  group: string
  keywords: string
  action: PaletteAction
}

const emit = defineEmits<{ action: [action: PaletteAction] }>()

const QUICK_PROMPTS = [
  {
    prompt: '明天下午三点去图书馆复习',
    label: '发送「明天下午三点去图书馆复习」',
    hint: '生成并保存日程',
    keywords: 'schedule 日程 安排 提醒 图书馆',
  },
  {
    prompt: '最近有什么适合大二的前端比赛',
    label: '发送「最近有什么适合大二的前端比赛」',
    hint: '查看匹配的竞赛',
    keywords: 'competition 竞赛 比赛 前端',
  },
  {
    prompt: '生成一个项目汇报PPT大纲',
    label: '发送「生成一个项目汇报PPT大纲」',
    hint: '生成汇报大纲',
    keywords: 'outline 大纲 ppt 汇报',
  },
]

const STAGE_KEYS = Object.keys(STAGE_META) as Array<keyof typeof STAGE_META>

const commands: PaletteCommand[] = [
  ...STAGE_KEYS.map<PaletteCommand>((key) => {
    const meta = STAGE_META[key]
    return {
      id: `stage:${key}`,
      label: meta.title,
      hint: meta.desc,
      group: '跳转',
      keywords: `${key} stage 页面`,
      action: { type: 'stage', key },
    }
  }),
  {
    id: 'nav:pomodoro',
    label: '番茄钟',
    hint: '开始 25 分钟专注',
    group: '跳转',
    keywords: 'pomodoro timer focus 专注 计时',
    action: { type: 'pomodoro' },
  },
  {
    id: 'nav:chat',
    label: '返回对话',
    hint: '回到 AI 对话界面',
    group: '跳转',
    keywords: 'chat 对话 聊天',
    action: { type: 'chat' },
  },
  {
    id: 'nav:home',
    label: '回到首页',
    hint: '查看首页功能导览',
    group: '跳转',
    keywords: 'home landing 首页',
    action: { type: 'home' },
  },
  ...QUICK_PROMPTS.map<PaletteCommand>((item) => ({
    id: `prompt:${item.prompt}`,
    label: item.label,
    hint: item.hint,
    group: '快捷指令',
    keywords: item.keywords,
    action: { type: 'prompt', prompt: item.prompt },
  })),
  {
    id: 'act:theme',
    label: '切换主题',
    hint: '在浅色与深色之间切换',
    group: '操作',
    keywords: 'theme dark light 深色 浅色 主题',
    action: { type: 'theme' },
  },
  {
    id: 'act:export',
    label: '导出全部数据',
    hint: '把日程、对话与番茄记录存为 JSON',
    group: '操作',
    keywords: 'export backup 导出 备份 数据',
    action: { type: 'export' },
  },
]

const open = ref(false)
const query = ref('')
const activeIndex = ref(0)
const inputRef = ref<HTMLInputElement | null>(null)
const itemRefs = ref<HTMLElement[]>([])

const filtered = computed(() => {
  const tokens = query.value.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (tokens.length === 0) return commands
  return commands.filter((cmd) => {
    const haystack = `${cmd.label} ${cmd.hint} ${cmd.keywords}`.toLowerCase()
    return tokens.every((token) => haystack.includes(token))
  })
})

watch(query, () => {
  activeIndex.value = 0
})

watch(activeIndex, (index) => {
  itemRefs.value[index]?.scrollIntoView({ block: 'nearest' })
})

function openPalette() {
  query.value = ''
  activeIndex.value = 0
  open.value = true
  void nextTick(() => inputRef.value?.focus())
}

function closePalette() {
  open.value = false
  itemRefs.value = []
}

function togglePalette() {
  if (open.value) closePalette()
  else openPalette()
}

function move(step: number) {
  const total = filtered.value.length
  if (total === 0) return
  activeIndex.value = (activeIndex.value + step + total) % total
}

function run(cmd: PaletteCommand | undefined) {
  if (!cmd) return
  closePalette()
  emit('action', cmd.action)
}

function setItemRef(el: unknown, index: number) {
  if (el instanceof HTMLElement) itemRefs.value[index] = el
}

function onKeydown(event: KeyboardEvent) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    togglePalette()
    return
  }
  if (!open.value) return
  if (event.key === 'Escape') {
    event.preventDefault()
    closePalette()
    return
  }
  if (event.isComposing) return
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    move(1)
    return
  }
  if (event.key === 'ArrowUp') {
    event.preventDefault()
    move(-1)
    return
  }
  if (event.key === 'Enter') {
    event.preventDefault()
    run(filtered.value[activeIndex.value])
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<template>
  <transition name="palette-fade">
    <div v-if="open" class="palette-layer" @click.self="closePalette">
      <div class="palette-card" role="dialog" aria-modal="true" aria-label="命令面板">
        <div class="palette-search">
          <svg class="search-icon" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="6.5" />
            <path d="M16 16l4 4" />
          </svg>
          <input
            ref="inputRef"
            v-model="query"
            class="search-input"
            type="text"
            placeholder="搜索命令、页面或快捷指令"
            autocomplete="off"
            spellcheck="false"
          />
          <kbd class="search-esc">Esc</kbd>
        </div>

        <ul v-if="filtered.length > 0" class="palette-list" role="listbox" aria-label="命令列表">
          <li
            v-for="(cmd, index) in filtered"
            :key="cmd.id"
            :ref="(el) => setItemRef(el, index)"
            class="palette-item"
            :class="{ 'is-active': index === activeIndex }"
            role="option"
            :aria-selected="index === activeIndex"
            @click="run(cmd)"
            @mousemove="activeIndex = index"
          >
            <span class="item-main">
              <span class="item-label">{{ cmd.label }}</span>
              <span class="item-hint">{{ cmd.hint }}</span>
            </span>
            <span class="item-group">{{ cmd.group }}</span>
          </li>
        </ul>

        <p v-else class="palette-empty">没有匹配的命令</p>

        <div class="palette-foot">
          <span><kbd>↑</kbd><kbd>↓</kbd> 选择</span>
          <span><kbd>Enter</kbd> 执行</span>
          <span><kbd>Esc</kbd> 关闭</span>
        </div>
      </div>
    </div>
  </transition>
</template>

<style scoped>
.palette-layer {
  position: fixed;
  inset: 0;
  z-index: 90;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 12vh 24px 24px;
  background: rgba(10, 12, 18, 0.42);
  backdrop-filter: blur(3px);
}

.palette-card {
  display: flex;
  flex-direction: column;
  width: min(580px, 100%);
  max-height: 70vh;
  border-radius: var(--radius-lg);
  border: 1px solid var(--border);
  background: var(--panel);
  box-shadow: var(--shadow-lg);
  overflow: hidden;
}

.palette-search {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 14px;
  border-bottom: 1px solid var(--border);
}

.search-icon {
  flex: none;
  width: 17px;
  height: 17px;
  fill: none;
  stroke: var(--text-3);
  stroke-width: 1.7;
  stroke-linecap: round;
}

.search-input {
  flex: 1;
  min-width: 0;
  height: 26px;
  border: 0;
  background: transparent;
  color: var(--text);
  font-size: 14px;
}

.search-input::placeholder {
  color: var(--text-3);
}

.search-esc {
  flex: none;
}

.palette-list {
  flex: 1;
  margin: 0;
  padding: 6px;
  list-style: none;
  overflow-y: auto;
}

.palette-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 10px;
  border-radius: var(--radius-sm);
  cursor: pointer;
}

.palette-item.is-active {
  background: var(--panel-3);
}

.item-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.item-label {
  font-size: 13px;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.palette-item.is-active .item-label {
  color: var(--primary);
  font-weight: 600;
}

.item-hint {
  font-size: 11px;
  color: var(--text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.item-group {
  flex: none;
  padding: 1px 7px;
  border-radius: var(--radius-full);
  background: var(--panel-2);
  border: 1px solid var(--border);
  font-size: 10px;
  color: var(--text-3);
}

.palette-empty {
  margin: 0;
  padding: 28px 14px;
  text-align: center;
  font-size: 12.5px;
  color: var(--text-3);
}

.palette-foot {
  display: flex;
  gap: 14px;
  padding: 8px 14px;
  border-top: 1px solid var(--border);
  background: var(--panel-2);
  font-size: 10.5px;
  color: var(--text-3);
}

.palette-foot kbd {
  margin-right: 2px;
}

kbd {
  display: inline-block;
  padding: 0 4px;
  border-radius: 4px;
  border: 1px solid var(--border-strong);
  background: var(--panel);
  color: var(--text-2);
  font-family: inherit;
  font-size: 10px;
  line-height: 16px;
}

.palette-fade-enter-active,
.palette-fade-leave-active {
  transition: opacity 0.16s ease;
}

.palette-fade-enter-from,
.palette-fade-leave-to {
  opacity: 0;
}

@media (max-width: 900px) {
  .palette-layer {
    padding: 8vh 12px 12px;
  }
}
</style>