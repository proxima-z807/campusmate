<script setup lang="ts">
import { computed } from 'vue'
import SidebarNav from '@/components/sidebar/SidebarNav.vue'
import type { NavItem } from '@/components/sidebar/SidebarNav.vue'
import QuickCommands from './QuickCommands.vue'
import { useCompetitionsStore } from '@/stores/competitions'
import { useFavoritesStore } from '@/stores/favorites'
import type { StageKey } from '@/types'

const props = withDefaults(
  defineProps<{
    /** 当前舞台页，用于导航高亮 */
    activeStage?: StageKey | null
  }>(),
  { activeStage: null },
)

const emit = defineEmits<{
  command: [prompt: string]
  'open-stage': [key: StageKey]
  'export-all': []
  'import-all': []
}>()

const favorites = useFavoritesStore()
const competitions = useCompetitionsStore()

const studyNav = computed<NavItem[]>(() => [
  { key: 'competitions', title: '竞赛库', desc: '27 项赛事速查', badge: String(competitions.items.length), icon: 'trophy' },
  { key: 'favorites', title: '我的收藏', desc: '已收藏的赛事', badge: String(favorites.count), icon: 'star' },
  { key: 'outline', title: '大纲模板', desc: '10 类汇报结构', icon: 'outline' },
])

const dataNav: NavItem[] = [
  { key: 'data', title: '数据管理', desc: '导入课表 / 竞赛清单 / 备份恢复', icon: 'shield' },
]

const STAGE_BY_KEY: Record<string, StageKey> = {
  competitions: 'competitions',
  favorites: 'favorites',
  outline: 'outline',
  data: 'data',
}

const activeKey = computed(() => props.activeStage ?? '')

function onSelect(key: string) {
  const stage = STAGE_BY_KEY[key]
  if (!stage) return
  emit('open-stage', stage)
}
</script>

<template>
  <div class="tool-panel">
    <SidebarNav title="学习资源" :items="studyNav" :active-key="activeKey" @select="onSelect" />
    <SidebarNav title="数据管理" :items="dataNav" :active-key="activeKey" @select="onSelect" />

    <section class="panel-card">
      <div class="card-head">
        <span class="card-title">快速指令</span>
        <span class="chip">点击即发送</span>
      </div>
      <QuickCommands @command="emit('command', $event)" />
    </section>

    <div class="tip-card">
      <svg viewBox="0 0 24 24" fill="none" width="14" height="14">
        <circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="1.7" />
        <path d="M12 11v5M12 8.2v.2" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" />
      </svg>
      <span>日程与对话保存在浏览器本地，刷新不会丢失；换设备不会同步。</span>
    </div>
  </div>
</template>

<style scoped>
.tool-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
  padding-right: 2px;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.panel-card {
  padding: 13px 14px 14px;
  border-radius: var(--radius-lg);
  background: var(--panel);
  border: 1px solid var(--border);
  box-shadow: var(--shadow-sm);
  transition: transform 180ms ease, box-shadow 180ms ease, border-color 180ms ease;
}

.panel-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-md);
  border-color: var(--border-strong);
}

@media (prefers-reduced-motion: reduce) {
  .panel-card:hover {
    transform: none;
  }
}

.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 9px;
}

.card-title {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-2);
  letter-spacing: 0.02em;
}

.tip-card {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  padding: 10px 12px;
  border-radius: var(--radius-sm);
  font-size: 10.5px;
  line-height: 1.7;
  color: var(--text-3);
  background: var(--primary-soft);
  border: 1px solid var(--primary-line);
}

.tip-card svg {
  flex: 0 0 auto;
  margin-top: 2px;
  color: var(--primary);
}
</style>