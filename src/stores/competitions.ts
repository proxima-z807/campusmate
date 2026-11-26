import { defineStore } from 'pinia'
import type { CompetitionItem } from '@/types'
import { COMPETITIONS } from '@/utils/mockCompetitions'

export const CUSTOM_COMPETITIONS_KEY = 'campusmate.competitions.v1'

const DEFAULT_SUITABLE = ['大一', '大二', '大三', '大四']
const DEFAULT_TAGS = ['综合']

function toStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === 'string').map((item) => item.trim()).filter(Boolean)
}

function normalizeItem(raw: unknown, index: number): CompetitionItem | null {
  if (!raw || typeof raw !== 'object') return null
  const record = raw as Record<string, unknown>
  const name = typeof record.name === 'string' ? record.name.trim() : ''
  if (!name) return null

  const suitable = toStringList(record.suitable)
  const tags = toStringList(record.tags)
  const item: CompetitionItem = {
    id:
      typeof record.id === 'string' && record.id.trim()
        ? record.id.trim()
        : `custom-${Date.now()}-${index}`,
    name,
    time: typeof record.time === 'string' ? record.time : '',
    suitable: suitable.length ? suitable : [...DEFAULT_SUITABLE],
    tags: tags.length ? tags : [...DEFAULT_TAGS],
    link: typeof record.link === 'string' ? record.link : '',
    custom: true,
  }
  if (typeof record.description === 'string' && record.description) item.description = record.description
  return item
}

function loadCustom(): CompetitionItem[] {
  try {
    const raw = localStorage.getItem(CUSTOM_COMPETITIONS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    const items: CompetitionItem[] = []
    parsed.forEach((entry, index) => {
      const item = normalizeItem(entry, index)
      if (item) items.push(item)
    })
    return items
  } catch {
    return []
  }
}

function persistCustom(list: CompetitionItem[]): void {
  try {
    localStorage.setItem(CUSTOM_COMPETITIONS_KEY, JSON.stringify(list))
  } catch {
    /* 忽略写入失败 */
  }
}

export const useCompetitionsStore = defineStore('competitions', {
  state: () => ({ custom: loadCustom() }),

  getters: {
    /** 内置 27 条 + 用户自定义 */
    items: (state): CompetitionItem[] => [...COMPETITIONS, ...state.custom],
    customCount: (state): number => state.custom.length,
  },

  actions: {
    /** 批量导入自定义竞赛，同名或同 id 跳过，返回实际新增数 */
    addMany(list: CompetitionItem[]): number {
      const takenIds = new Set(this.items.map((item) => item.id))
      const takenNames = new Set(this.items.map((item) => item.name))
      let count = 0
      const source = Array.isArray(list) ? list : []
      for (const raw of source) {
        const item = normalizeItem(raw, this.custom.length)
        if (!item) continue
        if (takenIds.has(item.id) || takenNames.has(item.name)) continue
        takenIds.add(item.id)
        takenNames.add(item.name)
        this.custom.push(item)
        count += 1
      }
      if (count > 0) persistCustom(this.custom)
      return count
    },

    /** 整表替换自定义竞赛（备份恢复用） */
    replaceAll(list: CompetitionItem[]): number {
      const next: CompetitionItem[] = []
      const ids = new Set<string>()
      const names = new Set<string>()
      const source = Array.isArray(list) ? list : []
      source.forEach((raw, index) => {
        const item = normalizeItem(raw, index)
        if (!item || ids.has(item.id) || names.has(item.name)) return
        ids.add(item.id)
        names.add(item.name)
        next.push(item)
      })
      this.custom = next
      persistCustom(this.custom)
      return next.length
    },

    clear(): void {
      this.custom = []
      persistCustom(this.custom)
    },
  },
})