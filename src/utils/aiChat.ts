import { aiEnabled } from '@/utils/aiOutline'

export interface AiChatMessage {
  role: 'user' | 'assistant'
  content: string
}

export interface AiChatResult {
  ok: boolean
  reply?: string
}

const DEFAULT_TIMEOUT_MS = 8000
const MAX_MESSAGES = 8
const MAX_MESSAGE_CHARS = 2000

/** file:// 打开或未开启 AI 开关时不发请求，交由本地规则应答 */
export function aiChatAvailable(): boolean {
  if (typeof window === 'undefined') return false
  if (window.location.protocol === 'file:') return false
  return aiEnabled()
}

/**
 * 请求服务端 /api/chat 生成回复。
 * 服务端只接受 user/assistant，人设 system 由服务端注入；任何失败都返回 ok:false 由调用方回退。
 */
export async function aiChatReply(messages: AiChatMessage[]): Promise<AiChatResult> {
  if (!aiChatAvailable()) return { ok: false }

  const payload = messages
    .filter(
      (message) =>
        (message.role === 'user' || message.role === 'assistant') &&
        typeof message.content === 'string' &&
        message.content.trim().length > 0,
    )
    .slice(-MAX_MESSAGES)
    .map((message) => ({
      role: message.role,
      content: message.content.trim().slice(0, MAX_MESSAGE_CHARS),
    }))
  if (!payload.length) return { ok: false }

  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS)

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: payload }),
      signal: controller.signal,
    })
    if (!response.ok) return { ok: false }

    const data: unknown = await response.json()
    if (!data || typeof data !== 'object') return { ok: false }

    const body = data as { ok?: unknown; reply?: unknown }
    if (body.ok !== true || typeof body.reply !== 'string' || !body.reply.trim()) {
      return { ok: false }
    }
    return { ok: true, reply: body.reply.trim() }
  } catch {
    return { ok: false }
  } finally {
    window.clearTimeout(timer)
  }
}