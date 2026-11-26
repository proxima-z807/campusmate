import { reactive } from 'vue'

export type ToastType = 'info' | 'success' | 'warn'

export interface ToastItem {
  id: number
  message: string
  type: ToastType
}

const state = reactive<{ items: ToastItem[] }>({ items: [] })
let seq = 0

export function useToast() {
  function dismiss(id: number) {
    const index = state.items.findIndex((t) => t.id === id)
    if (index >= 0) state.items.splice(index, 1)
  }

  function show(message: string, type: ToastType = 'info', duration = 2400) {
    const id = ++seq
    state.items.push({ id, message, type })
    window.setTimeout(() => dismiss(id), duration)
  }

  return {
    items: state.items,
    show,
    dismiss,
    success: (message: string) => show(message, 'success'),
    warn: (message: string) => show(message, 'warn'),
  }
}