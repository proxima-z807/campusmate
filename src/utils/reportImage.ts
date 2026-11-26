export interface ReportCardInput {
  headline: string
  weekMinutes: number
  todayMinutes: number
  streakDays: number
  focusScore: number
  rate: number
  tags: Array<{ tag: string; count: number }>
  tips: string[]
  dateLabel: string
}

const WIDTH = 800
const HEIGHT = 1000
const PAD = 48
const FONT_FAMILY = "system-ui, 'Microsoft YaHei', sans-serif"
const TEXT = '#111827'
const MUTED = '#6b7280'
const BG = '#f7f8fc'
const CARD = '#ffffff'
const CARD_BORDER = '#e7e9f2'
const MAX_TIPS = 2

function font(size: number, weight: number = 400): string {
  return `${weight} ${size}px ${FONT_FAMILY}`
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
): void {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2))
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function fillCard(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
): void {
  ctx.save()
  ctx.shadowColor = 'rgba(17, 24, 39, 0.07)'
  ctx.shadowBlur = 16
  ctx.shadowOffsetY = 6
  ctx.fillStyle = CARD
  roundRect(ctx, x, y, w, h, radius)
  ctx.fill()
  ctx.restore()
  ctx.strokeStyle = CARD_BORDER
  ctx.lineWidth = 1
  roundRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, radius)
  ctx.stroke()
}

function ellipsis(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text
  const chars = [...text]
  while (chars.length > 0) {
    chars.pop()
    const candidate = `${chars.join('')}…`
    if (ctx.measureText(candidate).width <= maxWidth) return candidate
  }
  return '…'
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const chars = [...text]
  const lines: string[] = []
  let line = ''
  for (let i = 0; i < chars.length; i++) {
    const candidate = line + chars[i]
    if (!line || ctx.measureText(candidate).width <= maxWidth) {
      line = candidate
      continue
    }
    lines.push(line)
    if (lines.length >= maxLines - 1) {
      lines.push(ellipsis(ctx, chars.slice(i).join(''), maxWidth))
      return lines
    }
    line = chars[i]
  }
  if (line) lines.push(ellipsis(ctx, line, maxWidth))
  return lines
}

function toInt(value: number): number {
  const n = Math.round(Number(value))
  return Number.isFinite(n) ? Math.max(0, n) : 0
}

export function renderReportCard(input: ReportCardInput): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas 2d context unavailable')

  const contentW = WIDTH - PAD * 2

  ctx.fillStyle = BG
  ctx.fillRect(0, 0, WIDTH, HEIGHT)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'

  // 标题区渐变
  const banner = ctx.createLinearGradient(0, 0, WIDTH, 308)
  banner.addColorStop(0, '#6366f1')
  banner.addColorStop(1, '#8b5cf6')
  ctx.fillStyle = banner
  ctx.fillRect(0, 0, WIDTH, 308)

  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)'
  ctx.beginPath()
  ctx.arc(672, 52, 130, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)'
  ctx.beginPath()
  ctx.arc(760, 250, 96, 0, Math.PI * 2)
  ctx.fill()

  // 品牌行
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)'
  roundRect(ctx, PAD, 50, 22, 22, 7)
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.font = font(15, 600)
  ctx.fillText('CampusMate', PAD + 32, 67)

  ctx.font = font(15, 500)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)'
  ctx.textAlign = 'right'
  ctx.fillText(input.dateLabel, WIDTH - PAD, 67)
  ctx.textAlign = 'left'

  ctx.fillStyle = '#ffffff'
  ctx.font = font(36, 700)
  ctx.fillText('学习周报', PAD, 134)

  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)'
  ctx.font = font(19, 400)
  const headlineLines = wrapLines(ctx, input.headline, contentW, 2)
  headlineLines.forEach((line, index) => {
    ctx.fillText(line, PAD, 184 + index * 30)
  })

  // 指标块 2×2
  const gapX = 20
  const gapY = 20
  const cardW = (contentW - gapX) / 2
  const cardH = 146
  const metrics = [
    { label: '本周专注', value: toInt(input.weekMinutes), unit: '分钟', accent: '#6366f1' },
    { label: '今日专注', value: toInt(input.todayMinutes), unit: '分钟', accent: '#8b5cf6' },
    { label: '连续打卡', value: toInt(input.streakDays), unit: '天', accent: '#f59e0b' },
    { label: '专注评分', value: toInt(input.focusScore), unit: '分', accent: '#10b981' },
  ]

  metrics.forEach((metric, index) => {
    const col = index % 2
    const row = Math.floor(index / 2)
    const x = PAD + col * (cardW + gapX)
    const y = 344 + row * (cardH + gapY)
    fillCard(ctx, x, y, cardW, cardH, 18)

    ctx.fillStyle = metric.accent
    ctx.beginPath()
    ctx.arc(x + 28, y + 38, 4.5, 0, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = MUTED
    ctx.font = font(14, 500)
    ctx.fillText(metric.label, x + 42, y + 43)

    ctx.fillStyle = TEXT
    ctx.font = font(42, 700)
    const valueText = String(metric.value)
    ctx.fillText(valueText, x + 26, y + 100)
    const valueWidth = ctx.measureText(valueText).width

    ctx.fillStyle = MUTED
    ctx.font = font(15, 500)
    ctx.fillText(metric.unit, x + 26 + valueWidth + 6, y + 100)
  })

  // 日程完成率
  const rateY = 668
  const rateH = 104
  fillCard(ctx, PAD, rateY, contentW, rateH, 18)

  ctx.fillStyle = MUTED
  ctx.font = font(14, 500)
  ctx.fillText('日程完成率', PAD + 24, rateY + 38)

  const rateValue = Math.min(100, toInt(input.rate))
  ctx.fillStyle = TEXT
  ctx.font = font(36, 700)
  ctx.fillText(`${rateValue}%`, PAD + 24, rateY + 78)

  const barX = PAD + 196
  const barW = contentW - 196 - 24
  const barY = rateY + 44
  const barH = 12
  ctx.fillStyle = '#eef0f7'
  roundRect(ctx, barX, barY, barW, barH, barH / 2)
  ctx.fill()
  if (rateValue > 0) {
    const fill = ctx.createLinearGradient(barX, 0, barX + barW, 0)
    fill.addColorStop(0, '#6366f1')
    fill.addColorStop(1, '#8b5cf6')
    ctx.fillStyle = fill
    roundRect(ctx, barX, barY, Math.max(barH, (barW * rateValue) / 100), barH, barH / 2)
    ctx.fill()
  }
  ctx.fillStyle = MUTED
  ctx.font = font(13, 400)
  ctx.fillText(`已完成 ${rateValue}% 的日程，坚持下去`, barX, barY + 42)

  // 竞赛方向
  const tagsY = 816
  ctx.fillStyle = MUTED
  ctx.font = font(13, 600)
  ctx.fillText('竞赛方向', PAD, tagsY)

  ctx.font = font(13, 500)
  const chipY = tagsY + 14
  if (input.tags.length === 0) {
    ctx.fillStyle = MUTED
    ctx.fillText('暂无收藏方向', PAD, chipY + 20)
  } else {
    let cursor = PAD
    for (const tag of input.tags) {
      const label = `${tag.tag} ×${toInt(tag.count)}`
      const chipW = ctx.measureText(label).width + 26
      if (cursor + chipW > WIDTH - PAD) {
        ctx.fillStyle = MUTED
        ctx.fillText('…', cursor + 2, chipY + 20)
        break
      }
      ctx.fillStyle = '#eef0fb'
      roundRect(ctx, cursor, chipY, chipW, 30, 15)
      ctx.fill()
      ctx.fillStyle = '#4f46e5'
      ctx.fillText(label, cursor + 13, chipY + 20)
      cursor += chipW + 10
    }
  }

  // 下一步建议
  const tipsLabelY = 900
  ctx.fillStyle = MUTED
  ctx.font = font(13, 600)
  ctx.fillText('下一步建议', PAD, tipsLabelY)

  ctx.font = font(14, 400)
  const visibleTips = input.tips.slice(0, MAX_TIPS)
  if (visibleTips.length === 0) {
    ctx.fillStyle = MUTED
    ctx.fillText('继续保持当前节奏。', PAD, tipsLabelY + 28)
  } else {
    visibleTips.forEach((tip, index) => {
      ctx.fillStyle = '#6366f1'
      ctx.beginPath()
      ctx.arc(PAD + 4, tipsLabelY + 24 + index * 28 - 5, 3, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = MUTED
      ctx.fillText(ellipsis(ctx, tip, contentW - 18), PAD + 18, tipsLabelY + 24 + index * 28)
    })
  }

  return canvas
}

export async function downloadReportCard(
  canvas: HTMLCanvasElement,
  fileName: string,
): Promise<void> {
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, 'image/png')
  })
  if (!blob) throw new Error('report image blob is empty')

  const url = URL.createObjectURL(blob)
  try {
    const link = document.createElement('a')
    link.href = url
    link.download = fileName
    link.style.display = 'none'
    document.body.appendChild(link)
    link.click()
    link.remove()
  } finally {
    // 立即 revoke 会让部分浏览器取消下载，推迟到触发之后
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
}