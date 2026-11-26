import { defineStore } from 'pinia'
import type { CardItem, ChatMessage } from '@/types'
import { uid } from '@/utils/id'

const STORAGE_KEY = 'campusmate.chat.v1'

/** 桌宠情绪信号，仅会话内有效，不写入 localStorage */
export type PetMood = 'neutral' | 'tired' | 'anxious' | 'happy'

function loadMessages(): ChatMessage[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as ChatMessage[]
    if (!Array.isArray(parsed)) return []
    return parsed.map((m) => ({ ...m, isTyping: false }))
  } catch {
    return []
  }
}

export const useChatStore = defineStore('chat', {
  state: () => ({
    messages: loadMessages(),
    isThinking: false,
    lastMood: 'neutral' as PetMood,
  }),

  actions: {
    addUserMessage(content: string): ChatMessage {
      const message: ChatMessage = {
        id: uid('msg'),
        role: 'user',
        content,
        timestamp: Date.now(),
      }
      this.messages.push(message)
      this.persist()
      return message
    },

    addAiMessage(content: string, cards?: CardItem[]): ChatMessage {
      const message: ChatMessage = {
        id: uid('msg'),
        role: 'assistant',
        content,
        timestamp: Date.now(),
        cards,
      }
      this.messages.push(message)
      return message
    },

    updateMessage(id: string, patch: Partial<ChatMessage>) {
      const target = this.messages.find((m) => m.id === id)
      if (target) Object.assign(target, patch)
    },

    setThinking(value: boolean) {
      this.isThinking = value
    },

    setMood(mood: PetMood) {
      this.lastMood = mood
    },

    clearMessages() {
      this.messages = []
      this.isThinking = false
      this.persist()
    },

    /** 全量恢复时替换整个对话 */
    restore(messages: ChatMessage[]) {
      this.messages = Array.isArray(messages) ? messages.map((m) => ({ ...m, isTyping: false })) : []
      this.isThinking = false
      this.persist()
    },

    persist() {
      try {
        const payload = this.messages.map((m) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          timestamp: m.timestamp,
          cards: m.cards,
        }))
        localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
      } catch {
        /* 隐私模式下写入失败时静默降级 */
      }
    },
  },
})