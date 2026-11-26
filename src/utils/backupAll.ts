import type { FullBackupFile } from '@/types'
import { downloadText } from '@/utils/backup'

export const FULL_BACKUP_KEYS = {
  events: 'campusmate.events.v1',
  chat: 'campusmate.chat.v1',
  favorites: 'campusmate.favorites.v1',
  identity: 'campusmate.identity.v1',
  pomodoro: 'campusmate.pomodoro.v1',
  competitions: 'campusmate.competitions.v1',
} as const

type BackupName = keyof typeof FULL_BACKUP_KEYS

const EMPTY_VALUE: Record<BackupName, unknown> = {
  events: [],
  chat: [],
  favorites: [],
  identity: {},
  pomodoro: {},
  competitions: [],
}

const BACKUP_NAMES = Object.keys(FULL_BACKUP_KEYS) as BackupName[]

export const FULL_BACKUP_MIME = 'application/json;charset=utf-8'

/** 导出文件名：campusmate-backup-YYYYMMDD.json */
export function backupFileName(date: Date = new Date()): string {
  const stamp = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(
    date.getDate(),
  ).padStart(2, '0')}`
  return `campusmate-backup-${stamp}.json`
}

function readRawValue(key: string, fallback: unknown): unknown {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as unknown
  } catch {
    return fallback
  }
}

/** 六个键的原始内容打包成可下载的 JSON 文本 */
export function buildFullBackup(): string {
  const data: Record<string, unknown> = {}
  for (const name of BACKUP_NAMES) {
    data[name] = readRawValue(FULL_BACKUP_KEYS[name], EMPTY_VALUE[name])
  }
  const file: FullBackupFile = {
    app: 'campusmate',
    version: 1,
    exported_at: Date.now(),
    data: data as unknown as FullBackupFile['data'],
  }
  return JSON.stringify(file, null, 2)
}

/** 校验备份文本：兼容 { data: {...} } 与扁平 { events, chat, ... } 两种结构 */
export function parseFullBackup(
  text: string,
): { ok: true; data: FullBackupFile['data'] } | { ok: false; error: string } {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return { ok: false, error: '不是有效的备份 JSON' }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: '不是有效的备份 JSON' }
  }

  const record = parsed as Record<string, unknown>
  const nested = record.data
  const source =
    nested && typeof nested === 'object' && !Array.isArray(nested)
      ? (nested as Record<string, unknown>)
      : record

  const data: Record<string, unknown> = {}
  let recognized = 0
  for (const name of BACKUP_NAMES) {
    if (!(name in source)) continue
    data[name] = source[name]
    recognized += 1
  }
  if (recognized === 0) return { ok: false, error: '文件里没有可恢复的数据' }
  return { ok: true, data: data as unknown as FullBackupFile['data'] }
}

/** 写回六个键（文件中缺失的键保持原值），随后刷新页面让各 store 重新装载 */
export function applyFullBackup(data: FullBackupFile['data']): void {
  if (!data || typeof data !== 'object') return
  const record = data as unknown as Record<string, unknown>
  for (const name of BACKUP_NAMES) {
    if (!(name in record)) continue
    try {
      localStorage.setItem(FULL_BACKUP_KEYS[name], JSON.stringify(record[name]))
    } catch {
      /* 忽略写入失败 */
    }
  }
  window.location.reload()
}

export { downloadText }