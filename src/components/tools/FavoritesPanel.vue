<script setup lang="ts">
import { computed } from 'vue'
import { useToast } from '@/composables/useToast'
import { useCalendarStore } from '@/stores/calendar'
import { useCompetitionsStore } from '@/stores/competitions'
import { useFavoritesStore } from '@/stores/favorites'
import type { CompetitionItem } from '@/types'
import { buildPrepPlan, buildSeasonReminders } from '@/utils/prepPlan'

const favorites = useFavoritesStore()
const competitions = useCompetitionsStore()
const calendar = useCalendarStore()
const toast = useToast()

const items = computed(() =>
  favorites.ids
    .map((id) => competitions.items.find((item) => item.id === id))
    .filter((item): item is CompetitionItem => Boolean(item)),
)

/** 收藏覆盖的赛事方向数，用来给页头一个可讲的数字 */
const tradeCount = computed(() => {
  const set = new Set<string>()
  for (const item of items.value) {
    for (const tag of item.tags ?? []) set.add(tag)
  }
  return set.size
})

function topTags(item: CompetitionItem): string[] {
  return (item.tags ?? []).slice(0, 3)
}

function extraTags(item: CompetitionItem): number {
  return Math.max(0, (item.tags ?? []).length - 3)
}

function sequence(index: number): string {
  return String(index + 1).padStart(2, '0')
}

function addPrepPlan(item: CompetitionItem) {
  const count = calendar.addMany(buildPrepPlan(item))
  if (count === 0) {
    toast.show('备赛计划已经在日历里了')
    return
  }
  toast.success(`已为「${item.name}」生成 ${count} 条备赛日程`)
}

function addSeasonReminders(item: CompetitionItem) {
  const count = calendar.addMany(buildSeasonReminders(item, new Date()))
  if (count === 0) {
    toast.show('该赛事暂无可解析的赛程窗口')
    return
  }
  toast.success(`已加入 ${count} 条报名提醒`)
}
</script>

<template>
  <div class="favorites-panel">
    <div v-if="!items.length" class="empty-state">
      <span class="empty-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" width="26" height="26">
          <path
            d="M12 4.6l2.3 4.7 5.2.8-3.8 3.7.9 5.1-4.6-2.4-4.6 2.4.9-5.1L4.5 10l5.2-.8z"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linejoin="round"
          />
        </svg>
      </span>
      <p class="empty-title">还没有收藏赛事</p>
      <p class="empty-sub">在竞赛卡片或「竞赛库」点收藏，收藏会集中在这里管理</p>
    </div>

    <template v-else>
      <div class="fav-summary">
        <span class="chip">已收藏 {{ items.length }} 项</span>
        <span class="chip">覆盖 {{ tradeCount }} 个方向</span>
      </div>

      <div class="favorite-grid">
        <article v-for="(item, index) in items" :key="item.id" class="favorite-card">
          <div class="fav-head">
            <span class="fav-index">{{ sequence(index) }}</span>
            <span v-for="tag in topTags(item)" :key="tag" class="fav-tag">{{ tag }}</span>
            <span v-if="extraTags(item) > 0" class="fav-tag is-more">+{{ extraTags(item) }}</span>
          </div>

          <h3 class="fav-name" :title="item.name">{{ item.name }}</h3>

          <p v-if="item.time" class="fav-time" :title="item.time">
            <svg viewBox="0 0 24 24" fill="none" width="13" height="13" aria-hidden="true">
              <circle cx="12" cy="12" r="8.2" stroke="currentColor" stroke-width="1.6" />
              <path d="M12 7.6V12l3.1 1.9" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
            </svg>
            <span>{{ item.time }}</span>
          </p>

          <p v-if="item.description" class="fav-desc" :title="item.description">
            {{ item.description }}
          </p>

          <div class="fav-actions">
            <button class="btn-prep" @click="addPrepPlan(item)">
              <svg viewBox="0 0 24 24" fill="none" width="13" height="13" aria-hidden="true">
                <path
                  d="M12 3.6l1.7 4.1 4.1 1.7-4.1 1.7L12 15.2l-1.7-4.1L6.2 9.4l4.1-1.7z"
                  stroke="currentColor"
                  stroke-width="1.6"
                  stroke-linejoin="round"
                />
                <path d="M18 15.4l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" />
              </svg>
              备赛计划
            </button>
            <button class="btn-remind" @click="addSeasonReminders(item)">
              <svg viewBox="0 0 24 24" fill="none" width="13" height="13" aria-hidden="true">
                <path
                  d="M12 4.2a5.2 5.2 0 0 0-5.2 5.2c0 3.6-1.3 4.9-1.3 4.9h13s-1.3-1.3-1.3-4.9A5.2 5.2 0 0 0 12 4.2z"
                  stroke="currentColor"
                  stroke-width="1.6"
                  stroke-linejoin="round"
                />
                <path d="M10.3 17.6a1.8 1.8 0 0 0 3.4 0" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
              </svg>
              报名提醒
            </button>
            <a
              v-if="item.link"
              class="btn-link"
              :href="item.link"
              target="_blank"
              rel="noopener noreferrer"
            >
              <svg viewBox="0 0 24 24" fill="none" width="13" height="13" aria-hidden="true">
                <path d="M13.5 5.5h5v5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
                <path d="M18.5 5.5 11 13" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
                <path d="M18 14.4v3.1a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 17.5v-9A1.5 1.5 0 0 1 7.5 7h3.1" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
              </svg>
              官网
            </a>
            <button class="btn-remove" title="取消收藏" @click="favorites.remove(item.id)">
              <svg viewBox="0 0 24 24" fill="none" width="14" height="14" aria-hidden="true">
                <path d="M6 7.2h12M9.6 7.2V5.6h4.8v1.6M8.2 7.2l.8 10.4h6l.8-10.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </button>
          </div>
        </article>
      </div>
    </template>
  </div>
</template>

<style scoped>
.favorites-panel {
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.fav-summary {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.favorite-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 12px;
}

.favorite-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  padding: 14px 16px 12px;
  border-radius: var(--radius);
  background: var(--panel-2);
  border: 1px solid var(--border);
  transition: border-color 0.16s ease, box-shadow 0.16s ease, transform 0.16s ease;
}

.favorite-card:hover {
  border-color: var(--competition);
  box-shadow: var(--shadow-sm);
  transform: translateY(-1px);
}

.fav-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.fav-index {
  padding: 1px 7px;
  border-radius: var(--radius-full);
  font-size: 11px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.04em;
  color: var(--competition);
  background: var(--panel);
  border: 1px solid var(--border);
}

.fav-tag {
  padding: 2px 8px;
  border-radius: var(--radius-full);
  font-size: 10.5px;
  color: var(--text-3);
  background: var(--panel);
  border: 1px solid var(--border);
}

.fav-tag.is-more {
  color: var(--competition);
}

.fav-name {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.5;
  color: var(--text);
}

.fav-time {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 0;
  font-size: 11.5px;
  line-height: 1.6;
  color: var(--text-2);
}

.fav-time svg {
  flex: 0 0 auto;
  margin-top: 2px;
}

.fav-time span {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.fav-desc {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  font-size: 11.5px;
  line-height: 1.6;
  color: var(--text-3);
}

.fav-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: auto;
  padding-top: 6px;
}

.btn-prep {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 11px;
  border-radius: var(--radius-full);
  font-size: 11.5px;
  font-weight: 500;
  color: #fff;
  background: var(--primary);
  transition: filter 0.15s ease;
}

.btn-prep:hover {
  filter: brightness(1.06);
}

.btn-remind {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 10px;
  border-radius: var(--radius-full);
  font-size: 11.5px;
  font-weight: 500;
  color: var(--competition);
  background: var(--panel);
  border: 1px solid var(--border);
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.btn-remind:hover {
  border-color: var(--competition);
  background: var(--panel-2);
}

.btn-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding: 0 10px;
  border-radius: var(--radius-full);
  font-size: 11.5px;
  color: var(--competition);
  background: var(--panel);
  border: 1px solid var(--border);
  transition: border-color 0.15s ease;
}

.btn-link:hover {
  border-color: var(--competition);
}

.btn-remove {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  margin-left: auto;
  border-radius: 50%;
  color: var(--text-3);
  background: transparent;
  border: 1px solid transparent;
  transition: color 0.15s ease, border-color 0.15s ease, background-color 0.15s ease;
}

.btn-remove:hover {
  color: #dc2626;
  background: var(--panel);
  border-color: #dc2626;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 34px 16px;
  text-align: center;
}

.empty-icon {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  margin-bottom: 2px;
  border-radius: 50%;
  color: var(--competition);
  background: var(--panel-2);
  border: 1px solid var(--border);
}

.empty-title {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
}

.empty-sub {
  margin: 0;
  max-width: 260px;
  font-size: 11.5px;
  line-height: 1.7;
  color: var(--text-3);
}

@container (max-width: 640px) {
  .favorite-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .fav-name {
    font-size: 13.5px;
  }
}
</style>