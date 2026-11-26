<script setup lang="ts">
import { computed } from 'vue'
import { useToast } from '@/composables/useToast'
import { useFavoritesStore } from '@/stores/favorites'
import type { CompetitionCardData } from '@/types'

const props = defineProps<{ data: CompetitionCardData }>()

const toast = useToast()
const favorites = useFavoritesStore()

const favorite = computed(() => favorites.has(props.data.id))

function toggleFavorite() {
  const next = favorites.toggle(props.data.id)
  toast.show(next ? '已收藏，方便之后回看' : '已取消收藏', 'success')
}
</script>

<template>
  <div class="feature-card is-competition">
    <div class="card-top">
      <span class="type-tag">
        <svg viewBox="0 0 24 24" fill="none" width="11" height="11">
          <path d="M8 4h8v4.5a4 4 0 0 1-8 0V4Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
          <path d="M12 12.5V16M9 20h6" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
        </svg>
        竞赛推荐
      </span>
      <span class="chip">{{ props.data.suitable }}</span>
    </div>

    <h4 class="card-title">{{ props.data.name }}</h4>

    <div class="meta-row">
      <span class="meta-item">
        <svg viewBox="0 0 24 24" fill="none" width="12" height="12">
          <circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="1.8" />
          <path d="M12 7.5V12l3 1.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
        </svg>
        {{ props.data.time }}
      </span>
    </div>

    <p v-if="props.data.description" class="card-desc">{{ props.data.description }}</p>

    <div v-if="props.data.tags?.length" class="tag-row">
      <span v-for="tag in props.data.tags" :key="tag" class="tag">{{ tag }}</span>
    </div>

    <div class="card-actions is-between">
      <a
        v-if="props.data.link"
        class="btn btn-ghost"
        :href="props.data.link"
        target="_blank"
        rel="noopener noreferrer"
      >
        查看官网
        <svg viewBox="0 0 24 24" fill="none" width="11" height="11">
          <path d="M7 17 17 7M9 7h8v8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </a>
      <span v-else />
      <button class="btn btn-soft" @click="toggleFavorite">
        <svg viewBox="0 0 24 24" :fill="favorite ? 'currentColor' : 'none'" width="11" height="11">
          <path d="M12 4.5 14.4 9l5 .7-3.6 3.5.9 5-4.7-2.4-4.7 2.4.9-5L4.6 9.7l5-.7L12 4.5Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" />
        </svg>
        {{ favorite ? '已收藏' : '收藏' }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.feature-card {
  display: flex;
  flex-direction: column;
}

.card-actions {
  margin-top: auto;
  padding-top: 10px;
}
</style>