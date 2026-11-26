<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import { useToast } from '@/composables/useToast'
import { useMusicStore } from '@/stores/music'
import { aiEnabled, setAiEnabled } from '@/utils/aiOutline'
import { clearDemoData, seedDemoData } from '@/utils/demoData'
import type { AppView, Theme } from '@/types'

const props = defineProps<{
  theme: Theme
  view: AppView
  pendingCount: number
  leftCollapsed: boolean
  rightCollapsed: boolean
}>()

const emit = defineEmits<{
  (e: 'toggle-theme'): void
  (e: 'toggle-left'): void
  (e: 'toggle-right'): void
  (e: 'clear-chat'): void
  (e: 'export-schedule'): void
  (e: 'export-ics'): void
  (e: 'import-schedule'): void
  (e: 'export-all'): void
  (e: 'import-all'): void
  (e: 'go-home'): void
  (e: 'go-workspace'): void
}>()

const menuOpen = ref(false)
const menuRef = ref<HTMLElement | null>(null)

const toast = useToast()
const music = useMusicStore()

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

const deferredInstallPrompt = ref<BeforeInstallPromptEvent | null>(null)
const installAvailable = computed(() => deferredInstallPrompt.value !== null)

function onBeforeInstallPrompt(event: Event) {
  event.preventDefault()
  deferredInstallPrompt.value = event as BeforeInstallPromptEvent
}

function onAppInstalled() {
  deferredInstallPrompt.value = null
  toast.success('已安装到桌面')
}

async function installApp() {
  const installPrompt = deferredInstallPrompt.value
  if (!installPrompt) return
  menuOpen.value = false
  try {
    await installPrompt.prompt()
    const choice = await installPrompt.userChoice
    if (choice.outcome === 'accepted') toast.success('正在安装，请在桌面查看图标')
    else toast.show('已取消安装')
  } catch (error) {
    console.warn('[campusmate] 安装引导失败', error)
    toast.warn('安装未完成，请稍后重试')
  } finally {
    deferredInstallPrompt.value = null
  }
}


const volumeOpen = ref(false)
const volumeRef = ref<HTMLElement | null>(null)

async function toggleMusic() {
  if (music.playing) {
    music.pause()
    return
  }
  const ok = await music.play()
  if (!ok) toast.warn('无法播放：请确认「音乐」文件夹与 preview.html 在同目录')
}

async function nextMusic() {
  const ok = await music.next()
  if (music.playing && !ok) toast.warn('切换失败：请确认「音乐」文件夹与 preview.html 在同目录')
}

function onMusicVolume(event: Event) {
  music.setVolume(Number((event.target as HTMLInputElement).value) / 100)
}

const aiOn = ref(aiEnabled())

function toggleAi() {
  const on = !aiOn.value
  setAiEnabled(on)
  aiOn.value = on
  toast.success(on ? '已开启 AI 生成（按量计费）' : '已切换为本地模板（零费用）')
}


function onDocumentClick(event: MouseEvent) {
  const target = event.target as Node
  if (volumeRef.value && !volumeRef.value.contains(target)) volumeOpen.value = false
  if (menuRef.value && !menuRef.value.contains(target)) menuOpen.value = false
}

function run(action: () => void) {
  menuOpen.value = false
  action()
}

function reloadSoon() {
  window.setTimeout(() => location.reload(), 600)
}

async function loadDemoData() {
  if (!window.confirm('会追加示例数据，不影响你已有的日程。确定载入吗？')) return
  const result = await seedDemoData()
  toast.success(
    result.events > 0 || result.favorites > 0
      ? `已载入 ${result.events} 条示例日程、${result.favorites} 个收藏`
      : '演示数据已存在，无需重复载入',
  )
  reloadSoon()
}

function removeDemoData() {
  if (!window.confirm('将清除演示写入的示例日程、收藏、专注历史与复盘记录，你自己添加的数据会保留。确定清除吗？')) return
  clearDemoData()
  toast.success('已清除演示数据')
  reloadSoon()
}

onMounted(() => {
  music.init()
  document.addEventListener('click', onDocumentClick)
  window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt)
  window.addEventListener('appinstalled', onAppInstalled)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', onDocumentClick)
  window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt)
  window.removeEventListener('appinstalled', onAppInstalled)
})
</script>

<template>
  <header class="header-bar">
    <div class="header-side">
      <button
        v-if="props.view === 'workspace'"
        class="icon-btn"
        :class="{ 'is-active': !props.leftCollapsed }"
        title="展开 / 收起日程侧栏"
        @click="emit('toggle-left')"
      >
        <svg viewBox="0 0 24 24" fill="none" width="18" height="18">
          <rect x="3" y="4.5" width="18" height="16" rx="3" stroke="currentColor" stroke-width="1.7" />
          <path d="M9 4.5v16M3 9.5h18" stroke="currentColor" stroke-width="1.7" />
        </svg>
      </button>

      <button class="brand" title="回到功能首页" @click="emit('go-home')">
        <span class="brand-logo">
          <svg viewBox="0 0 24 24" fill="none" width="20" height="20">
            <path
              d="M6 16.5V7.5l6 4.6 6-4.6v9"
              stroke="currentColor"
              stroke-width="2.1"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </span>
        <div class="brand-text">
          <strong>智伴 <em>CampusMate</em></strong>
          <small>懂你课表的智能学习助手</small>
        </div>
      </button>
    </div>

    <div class="header-side header-right">
      <div class="todo-badge" :title="`今日还有 ${props.pendingCount} 项待办`">
        <span class="todo-dot" />
        今日待办
        <b>{{ props.pendingCount }}</b>
      </div>

      <button
        v-if="props.view === 'home'"
        class="btn btn-primary btn-sm nav-enter"
        @click="emit('go-workspace')"
      >
        进入工作台
        <svg viewBox="0 0 24 24" fill="none" width="12" height="12">
          <path d="M5 12h13M13 6.5 18.5 12 13 17.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </button>

      <div ref="volumeRef" class="music-pill" :class="{ 'is-playing': music.playing }" title="轻音乐">
        <button class="pill-btn" title="换一首" @click="nextMusic">
          <svg viewBox="0 0 24 24" fill="none" width="14" height="14">
            <path d="M6 6.5v11l8-5.5Z" fill="currentColor" />
            <rect x="15.5" y="6" width="2.4" height="12" rx="1.2" fill="currentColor" />
          </svg>
        </button>
        <button class="pill-btn pill-play" :title="music.playing ? '暂停' : '播放'" @click="toggleMusic">
          <svg v-if="!music.playing" viewBox="0 0 24 24" fill="none" width="14" height="14">
            <path d="M8 5.5v13l10-6.5Z" fill="currentColor" />
          </svg>
          <svg v-else viewBox="0 0 24 24" fill="none" width="14" height="14">
            <rect x="7.5" y="5.5" width="3.2" height="13" rx="1.2" fill="currentColor" />
            <rect x="13.3" y="5.5" width="3.2" height="13" rx="1.2" fill="currentColor" />
          </svg>
        </button>
        <div class="pill-volume">
          <button class="pill-btn" title="音量" @click.stop="volumeOpen = !volumeOpen">
            <svg viewBox="0 0 24 24" fill="none" width="14" height="14">
              <path d="M5 9.5h3l4-3.5v12l-4-3.5H5Z" fill="currentColor" />
              <path
                d="M15.5 9a4 4 0 0 1 0 6"
                stroke="currentColor"
                stroke-width="1.6"
                stroke-linecap="round"
              />
              <path
                d="M18 7a7 7 0 0 1 0 10"
                stroke="currentColor"
                stroke-width="1.6"
                stroke-linecap="round"
              />
            </svg>
          </button>
          <transition name="fade-up">
            <div v-if="volumeOpen" class="volume-pop" @click.stop>
              <input
                class="volume-slider"
                type="range"
                min="0"
                max="100"
                step="1"
                :value="music.volumePct"
                @input="onMusicVolume"
              />
              <span>{{ music.volumePct }}%</span>
            </div>
          </transition>
        </div>
      </div>

      <button class="icon-btn" title="切换深色 / 浅色模式" @click="emit('toggle-theme')">
        <svg v-if="props.theme === 'light'" viewBox="0 0 24 24" fill="none" width="18" height="18">
          <circle cx="12" cy="12" r="4" stroke="currentColor" stroke-width="1.7" />
          <path
            d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.2 5.2l1.4 1.4M17.4 17.4l1.4 1.4M18.8 5.2l-1.4 1.4M6.6 17.4l-1.4 1.4"
            stroke="currentColor"
            stroke-width="1.7"
            stroke-linecap="round"
          />
        </svg>
        <svg v-else viewBox="0 0 24 24" fill="none" width="18" height="18">
          <path
            d="M20 14.2A8.2 8.2 0 1 1 9.8 4a6.6 6.6 0 0 0 10.2 10.2Z"
            stroke="currentColor"
            stroke-width="1.7"
            stroke-linejoin="round"
          />
        </svg>
      </button>

      <div ref="menuRef" class="menu-wrap">
        <button class="icon-btn" title="设置" @click="menuOpen = !menuOpen">
          <svg viewBox="0 0 24 24" fill="none" width="18" height="18">
            <circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="1.7" />
            <path
              d="M19.4 14.6a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5v.2a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1h-.2a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.6-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3h.1a1.7 1.7 0 0 0 1-1.5v-.2a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9v.1a1.7 1.7 0 0 0 1.5 1h.2a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"
              stroke="currentColor"
              stroke-width="1.4"
              stroke-linejoin="round"
            />
          </svg>
        </button>

        <transition name="fade-up">
          <div v-if="menuOpen" class="menu">
            <div class="menu-divide" />
            <button class="menu-item" @click="run(loadDemoData)">
              <span>载入演示数据</span>
              <small>示例日程 / 专注 / 复盘</small>
            </button>
            <button class="menu-item" @click="run(removeDemoData)">
              <span>清除演示数据</span>
              <small>只删示例</small>
            </button>
            <div class="menu-divide" />
            <button class="menu-item" @click="run(() => emit('export-schedule'))">
              <span>导出日程</span>
              <small>JSON 文件</small>
            </button>
            <button class="menu-item" @click="run(() => emit('export-ics'))">
              <span>导出 ICS</span>
              <small>系统日历文件</small>
            </button>
            <button class="menu-item" @click="run(() => emit('import-schedule'))">
              <span>导入日程备份</span>
              <small>JSON 文件</small>
            </button>
            <button class="menu-item" @click="run(() => emit('export-all'))">
              <span>导出全部数据</span>
              <small>JSON 备份</small>
            </button>
            <button class="menu-item" @click="run(() => emit('import-all'))">
              <span>导入全部数据</span>
              <small>JSON 备份</small>
            </button>
            <button class="menu-item" @click="run(() => emit('toggle-theme'))">
              <span>切换主题</span>
              <small>{{ props.theme === 'light' ? '深色模式' : '浅色模式' }}</small>
            </button>
            <button
              class="menu-item"
              :class="{ 'is-disabled': !installAvailable }"
              :disabled="!installAvailable"
              :title="installAvailable ? '安装为独立窗口应用' : '当前浏览器/协议不支持'"
              @click="run(installApp)"
            >
              <span class="menu-item-main">
                安装到桌面
                <small>{{ installAvailable ? '独立窗口打开，离线可用' : '当前浏览器/协议不支持' }}</small>
              </span>
            </button>
            <div class="menu-divide" />
            <button class="menu-item" @click="run(toggleAi)">
              <span class="menu-item-main">
                AI 生成
                <small>调用免费模型生成正文（默认关闭，不联网）</small>
              </span>
              <small class="menu-switch">{{ aiOn ? '开' : '关' }}</small>
            </button>
            <div class="menu-divide" />
            <button class="menu-item is-danger" @click="run(() => emit('clear-chat'))">
              <span>清空对话记录</span>
              <small>不可恢复</small>
            </button>
          </div>
        </transition>
      </div>

      <button
        v-if="props.view === 'workspace'"
        class="icon-btn mobile-only"
        title="打开快捷工具"
        @click="emit('toggle-right')"
      >
        <svg viewBox="0 0 24 24" fill="none" width="18" height="18">
          <path d="M4 6h16M4 12h16M4 18h10" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
        </svg>
      </button>
    </div>
  </header>
</template>

<style scoped>
.header-bar {
  position: relative;
  z-index: 50;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  height: var(--header-h);
  padding: 0 18px;
  border-bottom: 1px solid var(--border);
  background: color-mix(in srgb, var(--panel) 82%, transparent);
  backdrop-filter: blur(14px);
}

/* 深色：顶栏改为实色，避免半透明模糊叠加导致的灰雾感 */
:global(html[data-theme='dark'] .header-bar) {
  background: var(--panel);
  backdrop-filter: none;
}

.header-side {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.header-right {
  gap: 8px;
}

.icon-btn.is-active {
  color: var(--primary);
  background: var(--primary-soft);
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  padding: 3px 8px 3px 3px;
  margin-left: -3px;
  border-radius: 11px;
  text-align: left;
  transition: background-color 0.16s ease;
}

.brand:hover {
  background: var(--panel-2);
}

.nav-enter {
  height: 30px;
  padding: 0 12px;
  font-size: 12px;
}

.brand-logo {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  color: #fff;
  background: linear-gradient(135deg, var(--primary), var(--primary-2));
  box-shadow: 0 8px 18px -9px rgba(91, 108, 255, 0.9);
  flex: 0 0 auto;
}

.brand-text {
  display: flex;
  flex-direction: column;
  line-height: 1.25;
  min-width: 0;
}

.brand-text strong {
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.02em;
}

.brand-text em {
  font-style: normal;
  color: var(--primary);
}

.brand-text small {
  font-size: 11px;
  color: var(--text-3);
  white-space: nowrap;
}

.todo-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 11px;
  border-radius: 999px;
  font-size: 12px;
  color: var(--text-2);
  background: var(--panel-2);
  border: 1px solid var(--border);
}

.todo-badge b {
  display: inline-grid;
  place-items: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 999px;
  font-size: 11px;
  color: #fff;
  background: linear-gradient(135deg, var(--primary), var(--primary-2));
}

.todo-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--competition);
  box-shadow: 0 0 0 3px var(--competition-soft);
}

.menu-wrap {
  position: relative;
}

.menu {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  width: 236px;
  padding: 6px;
  border-radius: 12px;
  background: var(--panel);
  border: 1px solid var(--border);
  box-shadow: var(--shadow-lg);
}

.menu-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  padding: 9px 10px;
  border-radius: 8px;
  font-size: 13px;
  color: var(--text);
  text-align: left;
  transition: background-color 0.15s ease;
}

.menu-item small {
  font-size: 11px;
  color: var(--text-3);
}

.menu-item-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.menu-item-main small {
  text-align: left;
  white-space: normal;
  line-height: 1.45;
}

.menu-switch {
  flex: 0 0 auto;
  font-weight: 600;
  color: var(--text-2);
}

.menu-item:hover {
  background: var(--panel-2);
}

.menu-item:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}

.menu-item:disabled:hover {
  background: transparent;
}

.menu-item.is-danger,
.menu-item.is-danger small {
  color: #e5484d;
}

.menu-divide {
  height: 1px;
  margin: 4px 6px;
  background: var(--border);
}

.mobile-only {
  display: none;
}

.music-pill {
  display: flex;
  align-items: center;
  gap: 1px;
  height: 32px;
  padding: 2px;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: var(--panel-2);
  transition:
    border-color 0.18s ease,
    box-shadow 0.18s ease;
}

.music-pill.is-playing {
  border-color: var(--primary-line);
  box-shadow: 0 0 0 3px var(--primary-soft);
}

.pill-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  color: var(--text-2);
}

.pill-btn:hover {
  background: var(--panel);
  color: var(--text);
}

.pill-play {
  background: var(--primary);
  color: #fff;
}

.pill-play:hover {
  background: var(--primary);
  color: #fff;
  filter: brightness(1.08);
}

.pill-volume {
  position: relative;
  display: flex;
}

.volume-pop {
  position: absolute;
  top: 34px;
  right: -8px;
  z-index: 60;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 10px;
  background: var(--panel);
  border: 1px solid var(--border);
  box-shadow: var(--shadow-lg);
}

.volume-slider {
  width: 108px;
  accent-color: var(--primary);
}

.volume-pop span {
  width: 30px;
  font-size: 10px;
  text-align: right;
  color: var(--text-3);
}

@media (max-width: 900px) {
  .header-bar {
    padding: 0 12px;
  }

  .brand-text small {
    display: none;
  }

  .todo-badge {
    display: none;
  }

  .mobile-only {
    display: inline-flex;
  }

  .music-pill {
    height: 28px;
  }

  .pill-btn {
    width: 24px;
    height: 24px;
  }
}
</style>