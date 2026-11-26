<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import type { FeaturePayload, StageKey } from '@/types'

interface FeatureCard {
  key: string
  index: string
  icon: 'calendar' | 'trophy' | 'doc' | 'upload' | 'spark' | 'shield' | 'insight'
  title: string
  desc: string
  tags: string[]
  accent: 'blue' | 'orange' | 'green' | 'violet' | 'cyan' | 'pink' | 'indigo'
  action: 'prompt' | 'import' | 'stage'
  fn: string
  prompt?: string
  stage?: StageKey
}

const emit = defineEmits<{
  (e: 'feature', payload: FeaturePayload): void
}>()

const features: FeatureCard[] = [
  {
    key: 'schedule',
    index: '01',
    icon: 'calendar',
    title: '智能日程管家',
    desc: '说一句「周三下午两点到四点复习高数」，自动识别日期与时段，生成日程卡并落进左侧日历。',
    tags: ['正则解析', '一键入日历', 'Pinia'],
    accent: 'blue',
    action: 'prompt',
    fn: 'schedule',
    prompt: '周三下午两点到四点复习高数',
  },
  {
    key: 'competition',
    index: '02',
    icon: 'trophy',
    title: '竞赛速查',
    desc: '14 项真实赛事做成本地数据源，按年级与方向加权匹配，卡片可收藏、可跳官网。',
    tags: ['14 项赛事', '大二适配', '关键词匹配'],
    accent: 'orange',
    action: 'prompt',
    fn: 'competition',
    prompt: '最近有什么适合大二的前端比赛',
  },
  {
    key: 'outline',
    index: '03',
    icon: 'doc',
    title: '一键大纲',
    desc: 'PPT、论文、开题、答辩、复习计划五套模板，打字机输出，支持一键复制全文。',
    tags: ['5 套模板', '打字机', '剪贴板'],
    accent: 'green',
    action: 'prompt',
    fn: 'outline',
    prompt: '生成一个项目汇报PPT大纲',
  },
  {
    key: 'import',
    index: '04',
    icon: 'upload',
    title: '课表导入',
    desc: '把 txt / csv 课表拖进右侧面板，自动解析周几与节次，批量写入本周日历并去重。',
    tags: ['拖拽上传', '批量写入', '自动去重'],
    accent: 'violet',
    action: 'import',
    fn: 'import',
  },
  {
    key: 'plan',
    index: '05',
    icon: 'spark',
    title: '周计划生成',
    desc: '一句「帮我安排这周复习计划」，按期末、考研、四六级、前端等主题排出 6 天任务卡。',
    tags: ['规则排期', '批量卡片', '主题识别'],
    accent: 'cyan',
    action: 'prompt',
    fn: 'schedule',
    prompt: '帮我安排这周复习计划',
  },
  {
    key: 'local',
    index: '06',
    icon: 'shield',
    title: '本地数据持久化',
    desc: '日程、对话、收藏全部存在浏览器 localStorage，刷新不丢，不需要后端与账号。',
    tags: ['localStorage', '零后端', '可导出 JSON'],
    accent: 'pink',
    action: 'prompt',
    fn: '',
    prompt: '你的数据是怎么保存的',
  },
  {
    key: 'insights',
    index: '07',
    icon: 'insight',
    title: '学习洞察',
    desc: '按周统计专注时长与标签分布，趋势曲线与复盘建议一屏看完，还能导出周报卡片。',
    tags: ['周学习时长', '专注趋势', '导出 PNG'],
    accent: 'indigo',
    action: 'stage',
    fn: 'insights',
    stage: 'insights',
  },
]

const loop = computed(() => [...features, ...features])

const carouselRef = ref<HTMLElement | null>(null)
const trackRef = ref<HTMLElement | null>(null)

let pos = 0
let hovering = false
let tweening = false
let pauseUntil = 0
let rafId = 0
let tweenId = 0
let lastTs = 0
let reduceMotion = false

function stepWidth(): number {
  const card = trackRef.value?.querySelector('.fc-card') as HTMLElement | null
  return card ? card.offsetWidth + 14 : 302
}

function loopWidth(): number {
  return stepWidth() * features.length
}

function applyTrack() {
  const el = trackRef.value
  if (el) el.style.transform = `translate3d(${pos}px, 0, 0)`
}

function normalize() {
  const width = loopWidth()
  if (width <= 0) return
  while (pos <= -width) pos += width
  while (pos > 0) pos -= width
}

function autoLoop(ts: number) {
  if (!lastTs) lastTs = ts
  const dt = Math.min(48, ts - lastTs)
  lastTs = ts
  if (!hovering && !tweening && performance.now() > pauseUntil && !reduceMotion) {
    pos -= dt * 0.045
    normalize()
    applyTrack()
  }
  rafId = requestAnimationFrame(autoLoop)
}

function slide(dir: number) {
  if (tweening || !trackRef.value) return
  tweening = true
  pauseUntil = performance.now() + 1200

  const from = pos
  const to = pos + dir * stepWidth()
  const start = performance.now()
  const duration = reduceMotion ? 1 : 340
  cancelAnimationFrame(tweenId)

  const frame = (now: number) => {
    const progress = Math.min(1, (now - start) / duration)
    const eased = 1 - Math.pow(1 - progress, 3)
    pos = from + (to - from) * eased
    applyTrack()
    if (progress < 1) {
      tweenId = requestAnimationFrame(frame)
    } else {
      tweening = false
      normalize()
      applyTrack()
    }
  }
  tweenId = requestAnimationFrame(frame)
}

function onEnter() {
  hovering = true
}

function onLeave() {
  hovering = false
}

function onResize() {
  normalize()
  applyTrack()
}

onMounted(() => {
  reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  rafId = requestAnimationFrame(autoLoop)
  const el = carouselRef.value
  if (el) {
    el.addEventListener('mouseenter', onEnter)
    el.addEventListener('mouseleave', onLeave)
  }
  window.addEventListener('resize', onResize)
})

onBeforeUnmount(() => {
  cancelAnimationFrame(rafId)
  cancelAnimationFrame(tweenId)
  const el = carouselRef.value
  if (el) {
    el.removeEventListener('mouseenter', onEnter)
    el.removeEventListener('mouseleave', onLeave)
  }
  window.removeEventListener('resize', onResize)
})

function pick(item: FeatureCard) {
  const payload: FeaturePayload = {
    action: item.action,
    prompt: item.action === 'prompt' ? item.prompt ?? item.title : undefined,
    feature: item.fn,
  }
  if (item.action === 'stage' && item.stage) payload.stage = item.stage
  emit('feature', payload)
}
</script>

<template>
  <div ref="carouselRef" class="carousel">
    <div class="mask">
      <div ref="trackRef" class="track">
        <button
          v-for="(item, i) in loop"
          :key="`${item.key}-${i}`"
          class="fc-card"
          :class="`accent-${item.accent}`"
          @click="pick(item)"
        >
          <span class="fc-glow" />

          <div class="fc-top">
            <span class="fc-icon">
              <svg v-if="item.icon === 'calendar'" viewBox="0 0 24 24" fill="none" width="18" height="18">
                <rect x="3.5" y="5" width="17" height="15" rx="3" stroke="currentColor" stroke-width="1.7" />
                <path d="M8 3v3.6M16 3v3.6M3.5 10h17M8 14h3M14 14h2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
              </svg>
              <svg v-else-if="item.icon === 'trophy'" viewBox="0 0 24 24" fill="none" width="18" height="18">
                <path d="M8 4h8v4.5a4 4 0 0 1-8 0V4Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" />
                <path d="M8 5.5H5.5v1A3.5 3.5 0 0 0 9 10M16 5.5h2.5v1A3.5 3.5 0 0 1 15 10M12 12.5V16M9 20h6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
              </svg>
              <svg v-else-if="item.icon === 'doc'" viewBox="0 0 24 24" fill="none" width="18" height="18">
                <path d="M6 3.5h8l4 4V20a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 5 20V5A1.5 1.5 0 0 1 6.5 3.5Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" />
                <path d="M13.5 3.5V8H18M8.5 12h7M8.5 15.5h5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
              </svg>
              <svg v-else-if="item.icon === 'upload'" viewBox="0 0 24 24" fill="none" width="18" height="18">
                <path d="M12 16V4.8M8 8.8 12 4.8l4 4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
                <path d="M5 15v3.4A1.6 1.6 0 0 0 6.6 20h10.8a1.6 1.6 0 0 0 1.6-1.6V15" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
              </svg>
              <svg v-else-if="item.icon === 'spark'" viewBox="0 0 24 24" fill="none" width="18" height="18">
                <path d="M12 3.5 13.9 9l5.6 1.9-5.6 1.9L12 18.4l-1.9-5.6L4.5 10.9 10.1 9 12 3.5Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" />
                <path d="M18.5 16.2 19.2 18l1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7.7-1.8Z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" />
              </svg>
              <svg v-else-if="item.icon === 'insight'" viewBox="0 0 24 24" fill="none" width="18" height="18">
                <path d="M4.5 20V4M4.5 20h15" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
                <path d="M8 16.5V12M12.5 16.5V8.5M17 16.5v-3" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
              </svg>
              <svg v-else viewBox="0 0 24 24" fill="none" width="18" height="18">
                <path d="M12 3.2 19 6v5.4c0 4.3-2.9 7.7-7 9-4.1-1.3-7-4.7-7-9V6l7-2.8Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" />
                <path d="M8.8 12.1 11 14.3l4.3-4.4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </span>
            <span class="fc-index">{{ item.index }}</span>
          </div>

          <h3>{{ item.title }}</h3>
          <p>{{ item.desc }}</p>

          <div class="fc-tags">
            <span v-for="tag in item.tags" :key="tag">{{ tag }}</span>
          </div>

          <div class="fc-foot">
            <span>{{ item.action === 'import' ? '去导入课表' : item.action === 'stage' ? '直达工作台' : '点击体验' }}</span>
            <svg viewBox="0 0 24 24" fill="none" width="13" height="13">
              <path d="M5 12h13M13 6.5 18.5 12 13 17.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </div>
        </button>
      </div>
    </div>

    <button class="nav-btn prev" aria-label="上一组功能" @click.stop="slide(1)">
      <svg viewBox="0 0 24 24" fill="none" width="16" height="16">
        <path d="M14.5 5.5 8 12l6.5 6.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    </button>
    <button class="nav-btn next" aria-label="下一组功能" @click.stop="slide(-1)">
      <svg viewBox="0 0 24 24" fill="none" width="16" height="16">
        <path d="M9.5 5.5 16 12l-6.5 6.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    </button>
  </div>
</template>

<style scoped>
.carousel {
  position: relative;
  width: 100%;
  padding: 10px 0 6px;
}

.mask {
  overflow: hidden;
  -webkit-mask-image: linear-gradient(90deg, transparent, #000 6%, #000 94%, transparent);
  mask-image: linear-gradient(90deg, transparent, #000 6%, #000 94%, transparent);
}

.track {
  display: flex;
  width: max-content;
  will-change: transform;
}

.nav-btn {
  position: absolute;
  top: 50%;
  z-index: 5;
  display: grid;
  place-items: center;
  width: 34px;
  height: 54px;
  border-radius: 10px;
  color: var(--text);
  background: color-mix(in srgb, var(--panel) 58%, transparent);
  border: 1px solid color-mix(in srgb, var(--border) 70%, transparent);
  backdrop-filter: blur(8px);
  opacity: 0.3;
  transform: translateY(-50%);
  transition: opacity 0.2s ease, background-color 0.2s ease, box-shadow 0.2s ease;
}

.carousel:hover .nav-btn {
  opacity: 0.55;
}

.nav-btn:hover {
  opacity: 0.95;
  background: color-mix(in srgb, var(--panel) 88%, transparent);
  box-shadow: 0 10px 24px -16px rgba(20, 30, 60, 0.6);
}

.nav-btn.prev {
  left: 6px;
}

.nav-btn.next {
  right: 6px;
}

.fc-card {
  --fc: #5b8bff;
  --fc-soft: rgba(91, 139, 255, 0.12);
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  width: 288px;
  min-height: 224px;
  margin-right: 14px;
  padding: 17px 18px 15px;
  border-radius: 16px;
  text-align: left;
  overflow: hidden;
  isolation: isolate;
  background:
    linear-gradient(160deg, var(--fc-soft) 0%, transparent 42%),
    color-mix(in srgb, var(--panel) 88%, transparent);
  border: 1px solid var(--border);
  box-shadow: var(--shadow-sm);
  backdrop-filter: blur(10px);
  transition: transform 0.28s cubic-bezier(0.2, 0.8, 0.3, 1), box-shadow 0.28s ease,
    border-color 0.28s ease;
}

/* 深色：卡片与翻页按钮实色化，去掉模糊叠加 */
:global(html[data-theme='dark'] .nav-btn),
:global(html[data-theme='dark'] .fc-card) {
  backdrop-filter: none;
}

:global(html[data-theme='dark'] .nav-btn) {
  background: var(--panel);
  border-color: var(--border);
}

:global(html[data-theme='dark'] .fc-card) {
  background:
    linear-gradient(160deg, var(--fc-soft) 0%, transparent 42%),
    var(--panel);
}

.fc-card:hover {
  z-index: 3;
  transform: translateY(-8px) scale(1.06);
  border-color: color-mix(in srgb, var(--fc) 55%, var(--border));
  box-shadow:
    0 28px 54px -26px color-mix(in srgb, var(--fc) 70%, transparent),
    0 0 0 1px color-mix(in srgb, var(--fc) 26%, transparent);
}

.accent-blue {
  --fc: #5b8bff;
  --fc-soft: rgba(91, 139, 255, 0.13);
}

.accent-orange {
  --fc: #ff9250;
  --fc-soft: rgba(255, 146, 80, 0.13);
}

.accent-green {
  --fc: #22c07d;
  --fc-soft: rgba(34, 192, 125, 0.13);
}

.accent-violet {
  --fc: #a583ff;
  --fc-soft: rgba(165, 131, 255, 0.13);
}

.accent-cyan {
  --fc: #35c6d8;
  --fc-soft: rgba(53, 198, 216, 0.13);
}

.accent-pink {
  --fc: #ff6fa5;
  --fc-soft: rgba(255, 111, 165, 0.13);
}

.accent-indigo {
  --fc: #6f74ff;
  --fc-soft: rgba(111, 116, 255, 0.14);
}

.fc-glow {
  position: absolute;
  top: -46%;
  right: -30%;
  width: 210px;
  height: 210px;
  border-radius: 50%;
  background: radial-gradient(circle, color-mix(in srgb, var(--fc) 32%, transparent), transparent 68%);
  opacity: 0.5;
  filter: blur(14px);
  z-index: -1;
  transition: opacity 0.3s ease, transform 0.3s ease;
}

.fc-card:hover .fc-glow {
  opacity: 0.95;
  transform: scale(1.15);
}

.fc-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  margin-bottom: 12px;
}

.fc-icon {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 11px;
  color: var(--fc);
  background: var(--fc-soft);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--fc) 28%, transparent);
}

.fc-index {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.14em;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}

.fc-card h3 {
  margin: 0 0 6px;
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.01em;
  color: var(--text);
}

.fc-card p {
  margin: 0;
  font-size: 11.8px;
  line-height: 1.72;
  color: var(--text-2);
}

.fc-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 10px;
}

.fc-tags span {
  padding: 1px 7px;
  border-radius: 5px;
  font-size: 10px;
  color: color-mix(in srgb, var(--fc) 78%, var(--text));
  background: var(--fc-soft);
}

.fc-foot {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-top: auto;
  padding-top: 12px;
  font-size: 11px;
  font-weight: 500;
  color: var(--fc);
  opacity: 0.72;
  transition: opacity 0.2s ease, gap 0.2s ease;
}

.fc-card:hover .fc-foot {
  opacity: 1;
  gap: 9px;
}

@media (max-width: 640px) {
  .fc-card {
    width: 244px;
    min-height: 208px;
  }

  .nav-btn {
    width: 28px;
    height: 44px;
    opacity: 0.45;
  }
}
</style>