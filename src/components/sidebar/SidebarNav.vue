<script lang="ts">
export interface NavItem {
  key: string
  title: string
  desc?: string
  badge?: string
  icon: string
}
</script>

<script setup lang="ts">
import { ICON_PATHS, type StageIconKey } from '@/components/stage/stageMeta'

const props = withDefaults(
  defineProps<{
    title: string
    items: NavItem[]
    /** 当前页面对应的条目 key，仅用于高亮 */
    activeKey?: string
  }>(),
  { activeKey: '' },
)

const emit = defineEmits<{ select: [key: string] }>()

function paths(icon: string): string[] | null {
  return ICON_PATHS[icon as StageIconKey] ?? null
}
</script>

<template>
  <section class="nav-group">
    <p class="nav-group-title">{{ props.title }}</p>
    <div class="nav-list">
      <button
        v-for="item in props.items"
        :key="item.key"
        type="button"
        class="nav-item"
        :class="{ 'is-active': item.key === props.activeKey }"
        :title="item.desc ? `${item.title} · ${item.desc}` : item.title"
        @click="emit('select', item.key)"
      >
        <span class="nav-icon">
          <svg v-if="paths(item.icon)" viewBox="0 0 24 24" fill="none" width="14" height="14" aria-hidden="true">
            <path
              v-for="(d, i) in paths(item.icon) ?? []"
              :key="i"
              :d="d"
              stroke="currentColor"
              stroke-width="1.7"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
          <span v-else class="icon-dot" />
        </span>

        <span class="nav-text">
          <span class="nav-item-title">{{ item.title }}</span>
          <span v-if="item.desc" class="nav-item-desc">{{ item.desc }}</span>
        </span>

        <span v-if="item.badge" class="chip nav-badge">{{ item.badge }}</span>
        <span v-else class="nav-arrow" aria-hidden="true">›</span>
      </button>
    </div>
  </section>
</template>

<style scoped>
.nav-group {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.nav-group-title {
  margin: 4px 0 2px;
  padding: 0 4px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: var(--text-3);
}

.nav-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 6px 8px;
  border-radius: var(--radius-sm);
  border: none;
  background: transparent;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.nav-item:hover {
  background: var(--panel-2);
}

.nav-item.is-active {
  background: var(--primary-soft);
}

.nav-item.is-active .nav-item-title {
  color: var(--primary);
}

.nav-icon {
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  width: 26px;
  height: 26px;
  border-radius: 8px;
  color: var(--primary);
  background: var(--primary-soft);
}

.icon-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: currentColor;
}

.nav-text {
  display: flex;
  flex-direction: column;
  gap: 1px;
  flex: 1 1 auto;
  min-width: 0;
}

.nav-item-title {
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.35;
  color: var(--text-2);
  transition: color 0.15s ease;
}

.nav-item-desc {
  font-size: 10.5px;
  line-height: 1.4;
  color: var(--text-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.nav-badge {
  flex: 0 0 auto;
  font-size: 10px;
  padding: 1px 6px;
}

.nav-arrow {
  flex: 0 0 auto;
  font-size: 13px;
  line-height: 1;
  color: var(--text-3);
}
</style>