import type { OutlineCardData, OutlineKind, OutlineMeta, OutlinePage } from '@/types'

import { uid } from '@/utils/id'

/** localStorage 中 AI 大纲开关的键，值为 'off' 时禁用 */
export const AI_ENABLED_KEY = 'campusmate.ai.v1'

const DEFAULT_TIMEOUT_MS = 90000
const MIN_PAGES = 5
const MAX_PAGES = 30
const MIN_SECONDS = 30
const MAX_SECONDS = 180
const OUTLINE_KINDS: OutlineKind[] = ['ppt', 'paper', 'proposal', 'defense', 'plan', 'general']
const MAX_ISSUES = 12

/** 最近一次 AI 请求失败原因（不含敏感信息），供对话提示使用 */
let lastAiError = ''

export function getLastAiError(): string {
  return lastAiError
}

async function readErrorDetail(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { detail?: unknown; error?: unknown }
    if (typeof body.detail === 'string' && body.detail.trim()) return body.detail.trim()
    if (typeof body.error === 'string' && body.error.trim()) return body.error.trim()
  } catch {
    // 非 JSON 响应
  }
  return `HTTP ${response.status}`
}

/** AI 生成开关：默认关闭（零费用），仅在设置里手动开启后为 'on' */
export function aiEnabled(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(AI_ENABLED_KEY) === 'on'
  } catch {
    return false
  }
}

export function setAiEnabled(on: boolean): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(AI_ENABLED_KEY, on ? 'on' : 'off')
  } catch {
    // 存储不可用时交由调用方保持内存状态
  }
}

/** file:// 打开、或未手动开启 AI 时不发任何请求 */
export function aiAvailable(): boolean {
  if (typeof window === 'undefined') return false
  if (window.location.protocol === 'file:') return false
  return aiEnabled()
}

/**
 * 用本地大纲的元信息请求 AI 版本。
 * 任何异常、超时或结构校验失败都返回 null，由调用方回退本地模板。
 */
export async function requestAiOutline(
  local: OutlineCardData,
  input: string,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<OutlineCardData | null> {
  const meta = local.meta
  const payload = {
    topic: local.title.split(' · ')[0],
    template: meta?.template ?? 'general',
    template_label: meta?.template_label ?? '通用内容大纲',
    page_count: local.pages?.length ?? meta?.page_count ?? MIN_PAGES,
    minutes: Math.max(1, Math.round((meta?.total_seconds ?? 0) / 60)),
    ...(meta?.audience ? { audience: meta.audience } : {}),

    raw: input,
    // 用户原句里往往含技术栈/用户规模/数据/创新点：作为 details 传入，
    // 触发服务端 prompt「至少 3 条要点必须直接引用用户细节」的强约束。
    details: input.slice(0, 2000),
  }

  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), timeoutMs)

  lastAiError = ''
  try {
    const response = await fetch('/api/outline', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    })
    if (!response.ok) {
      lastAiError = await readErrorDetail(response)
      return null
    }
    const data: unknown = await response.json()
    return normalizeAiOutline(data, local)
  } catch (error) {
    lastAiError =
      error instanceof DOMException && error.name === 'AbortError'
        ? '请求超时'
        : '网络错误或服务未启动'
    return null
  } finally {
    window.clearTimeout(timer)
  }
}

/** 探测后端是否已配置 AI，失败视为不可用 */
export async function fetchAiHealth(): Promise<boolean> {
  if (!aiAvailable()) return false
  try {
    const response = await fetch('/api/health', { headers: { Accept: 'application/json' } })
    if (!response.ok) return false
    const data: unknown = await response.json()
    return !!data && typeof data === 'object' && (data as { ai?: unknown }).ai === true
  } catch {
    return false
  }
}

function flattenPages(pages: OutlinePage[]): string[] {
  const lines: string[] = []
  for (const page of pages) {
    lines.push(`P${page.index} ${page.heading}`)
    for (const bullet of page.bullets) lines.push(`    ${bullet}`)
    if (page.note) lines.push(`    ${page.note}`)
  }
  return lines
}

function readPages(raw: unknown): OutlinePage[] | null {
  if (!Array.isArray(raw) || raw.length < MIN_PAGES || raw.length > MAX_PAGES) return null
  const pages: OutlinePage[] = []

  for (let i = 0; i < raw.length; i++) {
    const item = raw[i] as Record<string, unknown> | null
    if (!item || typeof item !== 'object') return null

    const heading = typeof item.heading === 'string' ? item.heading.trim() : ''
    if (!heading) return null
    if (!Array.isArray(item.bullets)) return null

    const bullets = item.bullets
      .filter((bullet): bullet is string => typeof bullet === 'string')
      .map((bullet) => bullet.trim())
      .filter(Boolean)
      .slice(0, 4)
    if (!bullets.length) return null

    const page: OutlinePage = { index: i + 1, heading, bullets }
    if (typeof item.note === 'string' && item.note.trim()) page.note = item.note.trim()
    if (typeof item.seconds === 'number' && Number.isFinite(item.seconds)) {
      page.seconds = Math.min(MAX_SECONDS, Math.max(MIN_SECONDS, Math.round(item.seconds)))
    }

    if (typeof item.claim === 'string' && item.claim.trim()) page.claim = item.claim.trim()

    if (Array.isArray(item.evidence)) {
      const evidence = item.evidence
        .filter((entry): entry is string => typeof entry === 'string')
        .map((entry) => entry.trim())
        .filter(Boolean)
      if (evidence.length) page.evidence = evidence
    }

    if (Array.isArray(item.sources)) {
      const sources = item.sources
        .filter((entry): entry is string => typeof entry === 'string')
        .map((entry) => entry.trim())
        .filter((entry) => /^https?:\/\//i.test(entry))
      if (sources.length) page.sources = sources
    }

    if (typeof item.visual === 'string' && item.visual.trim()) page.visual = item.visual.trim()

    pages.push(page)
  }

  return pages
}

function normalizeAiOutline(raw: unknown, local: OutlineCardData): OutlineCardData | null {
  if (!raw || typeof raw !== 'object') return null

  const body = raw as Record<string, unknown>
  const pages = readPages(body.pages)
  if (!pages) return null

  const aiMeta = (body.meta && typeof body.meta === 'object' ? body.meta : {}) as Record<string, unknown>
  const localMeta = local.meta
  const kind = OUTLINE_KINDS.includes(aiMeta.kind as OutlineKind)
    ? (aiMeta.kind as OutlineKind)
    : localMeta?.kind ?? 'general'
  const template =
    typeof aiMeta.template === 'string' && aiMeta.template ? aiMeta.template : localMeta?.template ?? 'general'
  const templateLabel =
    typeof aiMeta.template_label === 'string' && aiMeta.template_label
      ? aiMeta.template_label
      : localMeta?.template_label ?? '通用内容大纲'
  const audience =
    typeof aiMeta.audience === 'string' && aiMeta.audience ? aiMeta.audience : localMeta?.audience
  const title = typeof body.title === 'string' && body.title.trim() ? body.title.trim() : local.title

  const content = flattenPages(pages)
  const meta: OutlineMeta = {
    kind,
    template,
    template_label: templateLabel,
    page_count: pages.length,
    total_seconds: pages.reduce((sum, page) => sum + (page.seconds ?? 0), 0),
    ...(audience ? { audience } : {}),
    source: 'ai',

  }

  const validationIssues = Array.isArray(body.validation_issues)
    ? body.validation_issues
        .filter((issue): issue is string => typeof issue === 'string')
        .map((issue) => issue.trim())
        .filter(Boolean)
        .slice(0, MAX_ISSUES)
    : []

  return {
    type: 'outline',
    id: uid('outline'),
    title,
    content,
    rawText: `${title}\n\n${content.join('\n')}`,
    pages,
    meta,
    ...(validationIssues.length ? { validation_issues: validationIssues } : {}),
  }
}