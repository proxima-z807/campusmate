import { defineStore } from 'pinia'

export const FAVORITES_KEY = 'campusmate.favorites.v1'

function loadIds(): string[] {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter((id): id is string => typeof id === 'string')
  } catch {
    return []
  }
}

function saveIds(ids: string[]): void {
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(ids))
  } catch {
    /* 忽略写入失败 */
  }
}

export const useFavoritesStore = defineStore('favorites', {
  state: () => ({
    ids: loadIds(),
  }),

  getters: {
    has: (state) => (id: string) => state.ids.includes(id),
    count: (state) => state.ids.length,
  },

  actions: {
    /** 返回切换后的状态：true = 已收藏 */
    toggle(id: string): boolean {
      const index = this.ids.indexOf(id)
      if (index >= 0) {
        this.ids.splice(index, 1)
        saveIds(this.ids)
        return false
      }
      this.ids.push(id)
      saveIds(this.ids)
      return true
    },

    remove(id: string): void {
      const index = this.ids.indexOf(id)
      if (index < 0) return
      this.ids.splice(index, 1)
      saveIds(this.ids)
    },

    clear(): void {
      this.ids = []
      saveIds(this.ids)
    },

    /** 全量恢复时替换收藏列表 */
    restore(ids: string[]): void {
      this.ids = Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : []
      saveIds(this.ids)
    },
  },
})