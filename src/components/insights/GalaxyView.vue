<script lang="ts">
export interface GalaxyCourse {
  name: string
  hours: number
  streak: number
}
</script>

<script setup lang="ts">
import { computed, ref } from 'vue'

const props = defineProps<{ courses?: GalaxyCourse[] }>()

const DEMO_COURSES: GalaxyCourse[] = [
  { name: '高等数学', hours: 24, streak: 6 },
  { name: '数据结构', hours: 18, streak: 9 },
  { name: '大学物理', hours: 12, streak: 3 },
  { name: '英语', hours: 8, streak: 5 },
  { name: '竞赛备赛', hours: 6, streak: 2 },
]

/** 主星预设位置（百分比），按小时降序依次取用，连成星座主轨迹 */
const STAR_LAYOUT = [
  { x: 16, y: 36 },
  { x: 38, y: 64 },
  { x: 61, y: 27 },
  { x: 82, y: 55 },
  { x: 51, y: 82 },
  { x: 30, y: 16 },
  { x: 72, y: 78 },
  { x: 91, y: 30 },
]

const MIN_STAR_SIZE = 10
const MAX_STAR_SIZE = 28
const MAX_TILT_DEG = 6
const STAR_DUST_COUNT = 40

const sourceCourses = computed<GalaxyCourse[]>(() =>
  props.courses && props.courses.length > 0 ? props.courses : DEMO_COURSES,
)

const rankedCourses = computed<GalaxyCourse[]>(() =>
  [...sourceCourses.value].sort((a, b) => b.hours - a.hours).slice(0, STAR_LAYOUT.length),
)

const stars = computed(() => {
  const list = rankedCourses.value
  if (list.length === 0) return []
  const hoursList = list.map((course) => course.hours)
  const minHours = Math.min(...hoursList)
  const maxHours = Math.max(...hoursList)
  const maxStreak = Math.max(1, ...list.map((course) => course.streak))
  const span = maxHours - minHours

  return list.map((course, index) => {
    const layout = STAR_LAYOUT[index]
    const ratio = span === 0 ? 0.6 : (course.hours - minHours) / span
    const size = Math.round(MIN_STAR_SIZE + ratio * (MAX_STAR_SIZE - MIN_STAR_SIZE))
    const glow = 0.45 + (Math.min(course.streak, maxStreak) / maxStreak) * 0.55
    return {
      name: course.name,
      hours: course.hours,
      streak: course.streak,
      x: layout.x,
      y: layout.y,
      size,
      glow,
      delay: `${(index * 0.35).toFixed(2)}s`,
    }
  })
})

const trailPoints = computed(() => stars.value.map((star) => `${star.x},${star.y}`).join(' '))

function pseudoRandom(seed: number): number {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453
  return value - Math.floor(value)
}

const starDust = Array.from({ length: STAR_DUST_COUNT }, (_, index) => ({
  key: index,
  style: {
    left: `${(pseudoRandom(index + 1) * 100).toFixed(2)}%`,
    top: `${(pseudoRandom(index + 51) * 100).toFixed(2)}%`,
    width: `${(1 + pseudoRandom(index + 101) * 2).toFixed(2)}px`,
    height: `${(1 + pseudoRandom(index + 101) * 2).toFixed(2)}px`,
    opacity: (0.3 + pseudoRandom(index + 251) * 0.6).toFixed(2),
    animationDelay: `${(pseudoRandom(index + 151) * 3).toFixed(2)}s`,
    animationDuration: `${(2.5 + pseudoRandom(index + 201) * 3).toFixed(2)}s`,
  },
}))

const tiltX = ref(0)
const tiltY = ref(0)
const activeIndex = ref<number | null>(null)

function handlePointerMove(event: MouseEvent) {
  const target = event.currentTarget as HTMLElement
  const rect = target.getBoundingClientRect()
  if (rect.width === 0 || rect.height === 0) return
  const offsetX = (event.clientX - rect.left) / rect.width - 0.5
  const offsetY = (event.clientY - rect.top) / rect.height - 0.5
  tiltY.value = offsetX * MAX_TILT_DEG * 2
  tiltX.value = -offsetY * MAX_TILT_DEG * 2
}

function resetPointer() {
  tiltX.value = 0
  tiltY.value = 0
}

const parallaxStyle = computed(() => ({
  transform: `rotateX(${tiltX.value.toFixed(2)}deg) rotateY(${tiltY.value.toFixed(2)}deg)`,
}))
</script>

<template>
  <div
    class="galaxy"
    role="group"
    aria-label="学习星系可视化"
    @mousemove="handlePointerMove"
    @mouseleave="resetPointer"
  >
    <div class="sky" aria-hidden="true">
      <span
        v-for="dot in starDust"
        :key="dot.key"
        class="star-dust"
        :style="dot.style"
      />
    </div>

    <div class="parallax" :style="parallaxStyle">
      <div class="breathe">
        <svg class="trail" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polyline :points="trailPoints" vector-effect="non-scaling-stroke" />
        </svg>

        <div class="nodes">
          <button
            v-for="(star, index) in stars"
            :key="star.name"
            type="button"
            class="node"
            :class="{ 'is-active': activeIndex === index }"
            :style="{
              left: `${star.x}%`,
              top: `${star.y}%`,
              width: `${star.size}px`,
              height: `${star.size}px`,
              '--glow': star.glow,
              animationDelay: star.delay,
            }"
            :aria-label="`${star.name}，${star.hours} 小时，连续 ${star.streak} 天`"
            @focus="activeIndex = index"
            @blur="activeIndex = null"
            @mouseenter="activeIndex = index"
            @mouseleave="activeIndex = null"
          >
            <span class="bubble">
              <span class="bubble-name">{{ star.name }}</span>
              <span class="bubble-meta">{{ star.hours }} 小时 · 连续 {{ star.streak }} 天</span>
            </span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.galaxy {
  position: relative;
  width: 100%;
  height: 280px;
  perspective: 800px;
  isolation: isolate;
}

.sky {
  position: absolute;
  inset: 0;
  overflow: hidden;
  border-radius: var(--radius-lg);
  background:
    radial-gradient(ellipse at 28% 18%, #2c1f5e 0%, #150f36 46%, #08061a 100%);
  box-shadow: inset 0 0 60px rgba(88, 60, 180, 0.35);
}

.star-dust {
  position: absolute;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: 0 0 4px rgba(200, 190, 255, 0.9);
  animation-name: dust-twinkle;
  animation-iteration-count: infinite;
  animation-timing-function: ease-in-out;
}

@keyframes dust-twinkle {
  0%,
  100% {
    opacity: 0.15;
    transform: scale(0.8);
  }

  50% {
    opacity: 0.9;
    transform: scale(1.15);
  }
}

.parallax {
  position: absolute;
  inset: 0;
  transform-style: preserve-3d;
  transition: transform 0.35s ease-out;
  will-change: transform;
}

.breathe {
  position: absolute;
  inset: 0;
  transform-origin: 50% 50%;
  animation: galaxy-breathe 14s ease-in-out infinite;
}

@keyframes galaxy-breathe {
  0%,
  100% {
    transform: rotate(-1.5deg) scale(1);
  }

  50% {
    transform: rotate(1.5deg) scale(1.04);
  }
}

.trail {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
}

.trail polyline {
  fill: none;
  stroke: rgba(190, 176, 255, 0.55);
  stroke-width: 1.2;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-dasharray: 3 3;
  filter: drop-shadow(0 0 3px rgba(160, 140, 255, 0.8));
}

.nodes {
  position: absolute;
  inset: 0;
}

.node {
  position: absolute;
  padding: 0;
  border: none;
  border-radius: 50%;
  transform: translate(-50%, -50%);
  background: radial-gradient(circle at 35% 30%, #ffffff, #cbb8ff 45%, #7c5cff 100%);
  box-shadow: 0 0 calc(var(--glow) * 16px) rgb(168 138 255 / calc(var(--glow) * 0.9));
  opacity: calc(0.62 + var(--glow) * 0.38);
  cursor: pointer;
  animation: star-pulse 4s ease-in-out infinite;
  transition: box-shadow 0.25s ease, opacity 0.25s ease, transform 0.25s ease;
}

.node.is-active,
.node:hover,
.node:focus-visible {
  z-index: 6;
  opacity: 1;
  outline: none;
  transform: translate(-50%, -50%) scale(1.12);
  box-shadow: 0 0 24px rgba(184, 164, 255, 0.95);
}

.node:focus-visible {
  outline: 2px solid rgba(210, 198, 255, 0.9);
  outline-offset: 3px;
}

@keyframes star-pulse {
  0%,
  100% {
    filter: brightness(1);
  }

  50% {
    filter: brightness(1.25);
  }
}

.bubble {
  position: absolute;
  bottom: calc(100% + 10px);
  left: 50%;
  z-index: 20;
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 96px;
  max-width: 160px;
  padding: 7px 10px;
  border-radius: var(--radius-sm);
  background: rgba(18, 14, 40, 0.94);
  border: 1px solid rgba(140, 120, 255, 0.5);
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.45);
  color: #f5f2ff;
  font-size: 11px;
  line-height: 1.45;
  text-align: left;
  white-space: nowrap;
  opacity: 0;
  pointer-events: none;
  transform: translateX(-50%) translateY(4px);
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.node.is-active .bubble,
.node:hover .bubble,
.node:focus-visible .bubble {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}

.bubble-name {
  font-size: 12px;
  font-weight: 600;
}

.bubble-meta {
  font-size: 10.5px;
  color: #c9bfff;
  font-variant-numeric: tabular-nums;
}

@media (max-width: 720px) {
  .galaxy {
    height: 240px;
  }

  .bubble {
    min-width: 84px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .star-dust,
  .breathe,
  .node {
    animation: none;
  }

  .parallax,
  .bubble,
  .node {
    transition: none;
  }
}
</style>