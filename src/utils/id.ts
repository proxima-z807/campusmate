let counter = 0

/** 生成短唯一 ID */
export function uid(prefix = 'id'): string {
  counter = (counter + 1) % 1000
  return `${prefix}_${Date.now().toString(36)}${counter.toString().padStart(3, '0')}${Math.random()
    .toString(36)
    .slice(2, 6)}`
}