<script setup lang="ts">
import { computed, ref } from 'vue'
import { useToast } from '@/composables/useToast'
import { useCalendarStore } from '@/stores/calendar'
import { useCompetitionsStore } from '@/stores/competitions'
import { useFavoritesStore } from '@/stores/favorites'
import type { CompetitionItem } from '@/types'
import { buildPrepPlan } from '@/utils/prepPlan'

type Grade = '全部' | '大一' | '大二' | '大三' | '大四'

const GRADES: Grade[] = ['全部', '大一', '大二', '大三', '大四']

const competitions = useCompetitionsStore()
const favorites = useFavoritesStore()
const calendar = useCalendarStore()
const toast = useToast()

const grade = ref<Grade>('全部')
const keyword = ref('')

const filtered = computed(() => {
  const q = keyword.value.replace(/\s/g, '').toLowerCase()
  return competitions.items.filter((item) => {
    if (grade.value !== '全部' && !item.suitable.includes(grade.value)) return false
    if (!q) return true
    return item.name.toLowerCase().includes(q) || item.tags.some((tag) => tag.toLowerCase().includes(q))
  })
})

function addPrepPlan(item: CompetitionItem) {
  const count = calendar.addMany(buildPrepPlan(item))
  if (count === 0) {
    toast.show('这条赛事的备赛计划已经在日历里了')
    return
  }
  toast.success(`「${item.name}」已生成 ${count} 条备赛日程`)
}
</script>

<template>
  <div class="all-competitions">
    <div class="grade-row">
      <button
        v-for="item in GRADES"
        :key="item"
        class="grade-btn"
        :class="{ 'is-active': grade === item }"
        @click="grade = item"
      >
        {{ item }}
      </button>
    </div>

    <input v-model="keyword" class="keyword-input" type="search" placeholder="搜名称或方向，如「前端」" />

    <div class="competition-list">
      <div v-for="item in filtered" :key="item.id" class="competition-item">
        <div class="item-main">
          <span class="item-name">{{ item.name }}</span>
          <span class="item-time">{{ item.time }}</span>
          <div class="tag-row">
            <span v-for="tag in item.tags.slice(0, 4)" :key="tag" class="tag">{{ tag }}</span>
          </div>
        </div>
        <div class="item-actions">
          <button class="prep-btn" @click="addPrepPlan(item)">备赛</button>
          <button
            class="fav-btn"
            :class="{ 'is-on': favorites.has(item.id) }"
            @click="favorites.toggle(item.id)"
          >
            <svg viewBox="0 0 24 24" :fill="favorites.has(item.id) ? 'currentColor' : 'none'" width="11" height="11">
              <path d="M12 4.5 14.4 9l5 .7-3.6 3.5.9 5-4.7-2.4-4.7 2.4.9-5L4.6 9.7l5-.7L12 4.5Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" />
            </svg>
            {{ favorites.has(item.id) ? '已收藏' : '收藏' }}
          </button>
        </div>
      </div>

      <div v-if="!filtered.length" class="empty-hint">没有匹配的赛事，换个关键词试试</div>
    </div>
  </div>
</template>

<style scoped>
.all-competitions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.grade-row {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.grade-btn {
  padding: 3px 9px;
  border-radius: var(--radius-full);
  font-size: 11px;
  color: var(--text-3);
  background: var(--panel-2);
  border: 1px solid var(--border);
  transition: color 0.15s ease, background-color 0.15s ease, border-color 0.15s ease;
}

.grade-btn:hover {
  color: var(--competition);
  border-color: var(--competition);
}

.grade-btn.is-active {
  color: var(--competition);
  background: var(--competition-soft);
  border-color: transparent;
  font-weight: 600;
}

.keyword-input {
  width: 100%;
  height: 28px;
  padding: 0 9px;
  border-radius: 8px;
  font-size: 11.5px;
  color: var(--text);
  background: var(--panel-2);
  border: 1px solid var(--border);
}

.keyword-input::placeholder {
  color: var(--text-3);
}

.keyword-input:focus {
  outline: none;
  border-color: var(--competition);
}

.competition-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
  gap: 8px;
}

.competition-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 11px 12px;
  border-radius: var(--radius-sm);
  background: var(--panel-2);
  border: 1px solid var(--border);
  transition: border-color 0.16s ease, box-shadow 0.16s ease;
}

.competition-item:hover {
  border-color: var(--competition);
  box-shadow: var(--shadow-sm);
}

@media (max-width: 720px) {
  .competition-list {
    grid-template-columns: minmax(0, 1fr);
  }
}

.item-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.item-name {
  font-size: 12px;
  font-weight: 500;
  line-height: 1.45;
  color: var(--text);
}

.item-time {
  font-size: 10.5px;
  line-height: 1.5;
  color: var(--text-3);
}

.item-actions {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
  flex: 0 0 auto;
}

.prep-btn,
.fav-btn {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  flex: 0 0 auto;
  padding: 3px 8px;
  border-radius: var(--radius-full);
  font-size: 10.5px;
  color: var(--text-3);
  background: var(--panel);
  border: 1px solid var(--border);
  transition: color 0.15s ease, background-color 0.15s ease, border-color 0.15s ease;
}

.prep-btn:hover {
  color: var(--outline);
  border-color: var(--outline);
}

.fav-btn:hover {
  color: var(--competition);
  border-color: var(--competition);
}

.fav-btn.is-on {
  color: var(--competition);
  background: var(--competition-soft);
  border-color: transparent;
}

.empty-hint {
  padding: 14px 8px;
  text-align: center;
  font-size: 11.5px;
  color: var(--text-3);
}
</style>