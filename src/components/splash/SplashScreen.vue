<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

const emit = defineEmits<{
  (e: 'skip'): void
}>()

const canvasRef = ref<HTMLCanvasElement | null>(null)
const reduceMotion = ref(false)

const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')

let raf = 0
let startedAt = 0

function shouldPause(): boolean {
  return reduceMotion.value || document.hidden
}

function paint(now: number) {
  raf = 0
  const canvas = canvasRef.value
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const w = canvas.clientWidth
  const h = canvas.clientHeight
  const targetW = Math.round(w * dpr)
  const targetH = Math.round(h * dpr)
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW
    canvas.height = targetH
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, w, h)

  const t = (now - startedAt) / 1000

  for (let layer = 0; layer < 4; layer++) {
    const baseY = h * (0.54 + layer * 0.1)
    const amp = 5 + layer * 3
    ctx.beginPath()
    for (let x = 0; x <= w; x += 6) {
      const y =
        baseY +
        Math.sin(x * 0.009 + t * (0.8 + layer * 0.22)) * amp +
        Math.sin(x * 0.024 - t * (1.3 + layer * 0.4)) * amp * 0.32
      if (x === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    const grad = ctx.createLinearGradient(0, 0, w, 0)
    grad.addColorStop(0, 'rgba(110, 170, 255, 0.04)')
    grad.addColorStop(0.5, `rgba(170, 210, 255, ${0.34 - layer * 0.06})`)
    grad.addColorStop(1, 'rgba(110, 170, 255, 0.04)')
    ctx.strokeStyle = grad
    ctx.lineWidth = 1.1
    ctx.stroke()
  }

  const originX = w * 0.5
  const originY = h * 0.71
  for (let i = 0; i < 6; i++) {
    const phase = (t * 0.7 + i * 0.33) % 1
    const rx = 24 + phase * (w * 0.24)
    ctx.beginPath()
    ctx.ellipse(originX, originY, rx, rx * 0.16, 0, 0, Math.PI * 2)
    ctx.strokeStyle = `rgba(168, 210, 255, ${(1 - phase) * 0.24})`
    ctx.lineWidth = 1.3
    ctx.stroke()
  }

  if (shouldPause()) return
  raf = requestAnimationFrame(paint)
}

function resume() {
  if (raf || shouldPause()) return
  raf = requestAnimationFrame(paint)
}

function onVisibilityChange() {
  if (document.hidden) {
    cancelAnimationFrame(raf)
    raf = 0
    return
  }
  resume()
}

function onMotionChange(event: MediaQueryListEvent) {
  reduceMotion.value = event.matches
  resume()
}

onMounted(() => {
  reduceMotion.value = motionQuery.matches
  startedAt = performance.now()
  document.addEventListener('visibilitychange', onVisibilityChange)
  motionQuery.addEventListener('change', onMotionChange)
  if (shouldPause()) paint(performance.now())
  else resume()
})

onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  document.removeEventListener('visibilitychange', onVisibilityChange)
  motionQuery.removeEventListener('change', onMotionChange)
})
</script>

<template>
  <div class="splash" @click="emit('skip')">
    <div class="sky" />
    <div class="stars" />
    <div class="moon" />
    <div class="surface" />
    <canvas ref="canvasRef" class="water" />

    <div class="copy">
      <div class="copy-logo">CM</div>
      <h1>智伴 <em>CampusMate</em></h1>
      <p>轻舟已过 · 日程自明</p>
      <div class="load-bar"><i /></div>
      <span class="load-hint">正在起航…</span>
    </div>

    <div class="boat">
      <svg viewBox="0 0 160 132" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="sailA" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#e8f2ff" stop-opacity="0.95" />
            <stop offset="1" stop-color="#7ea8e0" stop-opacity="0.25" />
          </linearGradient>
          <linearGradient id="sailB" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#cfe2ff" stop-opacity="0.7" />
            <stop offset="1" stop-color="#5f89c4" stop-opacity="0.18" />
          </linearGradient>
          <linearGradient id="hull" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stop-color="#15345c" />
            <stop offset="1" stop-color="#040b14" />
          </linearGradient>
        </defs>
        <path d="M78 14V96H32L78 14Z" fill="url(#sailA)" />
        <path d="M86 28V96H121L86 28Z" fill="url(#sailB)" />
        <rect x="80.5" y="8" width="3.4" height="92" rx="1.7" fill="#0a1a2d" />
        <path d="M18 100H140L122 118H36L18 100Z" fill="url(#hull)" />
        <path d="M18 100H140" stroke="#9cc4ff" stroke-opacity="0.55" stroke-width="1.4" />
        <circle cx="128" cy="104" r="2.1" fill="#ffd79a" />
        <circle cx="128" cy="104" r="6" fill="#ffd79a" fill-opacity="0.16" />
      </svg>
      <span class="wake" />
      <span class="wake is-2" />
      <span class="wake is-3" />
    </div>

    <div class="horizon-line" />
  </div>
</template>

<style scoped>
.splash {
  position: fixed;
  inset: 0;
  z-index: 500;
  overflow: hidden;
  background: #050b14;
  cursor: pointer;
}

.sky {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(900px 520px at 50% 8%, rgba(52, 96, 178, 0.42), transparent 62%),
    radial-gradient(700px 420px at 80% 30%, rgba(24, 58, 112, 0.35), transparent 70%),
    linear-gradient(180deg, #030812 0%, #061526 46%, #04101d 64%, #01060c 100%);
}

.stars {
  position: absolute;
  inset: 0;
  opacity: 0.75;
  background-image:
    radial-gradient(1.6px 1.6px at 12% 16%, rgba(255, 255, 255, 0.9), transparent 60%),
    radial-gradient(1.2px 1.2px at 28% 9%, rgba(200, 225, 255, 0.8), transparent 60%),
    radial-gradient(1.8px 1.8px at 42% 22%, rgba(255, 255, 255, 0.75), transparent 60%),
    radial-gradient(1.1px 1.1px at 58% 12%, rgba(190, 220, 255, 0.8), transparent 60%),
    radial-gradient(1.5px 1.5px at 71% 26%, rgba(255, 255, 255, 0.7), transparent 60%),
    radial-gradient(1.2px 1.2px at 84% 14%, rgba(210, 230, 255, 0.85), transparent 60%),
    radial-gradient(1.4px 1.4px at 92% 34%, rgba(255, 255, 255, 0.6), transparent 60%),
    radial-gradient(1px 1px at 6% 34%, rgba(200, 225, 255, 0.7), transparent 60%);
  animation: twinkle 3.6s ease-in-out infinite alternate;
}

@keyframes twinkle {
  from {
    opacity: 0.4;
  }
  to {
    opacity: 0.95;
  }
}

.moon {
  position: absolute;
  top: 13%;
  right: 16%;
  width: clamp(54px, 7vw, 86px);
  height: clamp(54px, 7vw, 86px);
  border-radius: 50%;
  background: radial-gradient(circle at 36% 32%, #ffffff 0%, #dce9ff 52%, #93b4e6 100%);
  box-shadow:
    0 0 60px 18px rgba(150, 190, 255, 0.32),
    0 0 160px 60px rgba(90, 140, 230, 0.18);
  animation: moonRise 1.6s cubic-bezier(0.16, 0.84, 0.32, 1) both;
}

@keyframes moonRise {
  from {
    opacity: 0;
    transform: translateY(24px) scale(0.86);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.surface {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 46%;
  background: linear-gradient(180deg, rgba(8, 30, 56, 0.35) 0%, rgba(3, 14, 26, 0.92) 58%, #01060c 100%);
}

.water {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.horizon-line {
  position: absolute;
  left: 0;
  right: 0;
  top: 54%;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(140, 190, 255, 0.5), transparent);
  filter: blur(0.4px);
}

.copy {
  position: absolute;
  top: 21%;
  left: 50%;
  z-index: 4;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  transform: translateX(-50%);
  text-align: center;
  animation: copyIn 0.9s cubic-bezier(0.16, 0.84, 0.32, 1) both;
}

@keyframes copyIn {
  from {
    opacity: 0;
    transform: translate(-50%, 14px);
  }
  to {
    opacity: 1;
    transform: translate(-50%, 0);
  }
}

.copy-logo {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  margin-bottom: 4px;
  border-radius: 12px;
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: #eaf2ff;
  background: linear-gradient(135deg, rgba(122, 155, 255, 0.9), rgba(63, 108, 190, 0.9));
  box-shadow: 0 14px 34px -12px rgba(90, 140, 255, 0.9), inset 0 0 0 1px rgba(255, 255, 255, 0.22);
}

.copy h1 {
  margin: 0;
  font-size: clamp(22px, 3.2vw, 32px);
  font-weight: 700;
  letter-spacing: 0.04em;
  color: #f2f7ff;
  text-shadow: 0 10px 30px rgba(90, 140, 255, 0.5);
}

.copy h1 em {
  font-style: normal;
  background: linear-gradient(100deg, #eaf3ff, #9dc4ff 45%, #6f9dff);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.copy p {
  margin: 0 0 10px;
  font-size: 12px;
  letter-spacing: 0.32em;
  color: rgba(168, 198, 238, 0.72);
}

.load-bar {
  width: 156px;
  height: 2px;
  border-radius: 2px;
  overflow: hidden;
  background: rgba(150, 190, 255, 0.16);
}

.load-bar i {
  display: block;
  height: 100%;
  width: 0;
  border-radius: 2px;
  background: linear-gradient(90deg, #5f8dff, #b8d6ff);
  box-shadow: 0 0 14px rgba(130, 175, 255, 0.9);
  animation: loadBar 1.1s cubic-bezier(0.4, 0, 0.2, 1) forwards;
}

@keyframes loadBar {
  to {
    width: 100%;
  }
}

.load-hint {
  font-size: 10px;
  letter-spacing: 0.28em;
  color: rgba(140, 175, 220, 0.55);
}

.boat {
  position: absolute;
  left: 50%;
  bottom: 26%;
  z-index: 3;
  width: clamp(130px, 19vw, 230px);
  transform: translate(-50%, 0);
  animation: sailIn 1.15s cubic-bezier(0.16, 0.84, 0.32, 1) both, bob 3.4s ease-in-out 1.15s infinite;
  filter: drop-shadow(0 18px 28px rgba(0, 0, 0, 0.6));
}

.boat svg {
  display: block;
  width: 100%;
  height: auto;
}

@keyframes sailIn {
  from {
    opacity: 0;
    transform: translate(-160%, 4%) rotate(-4deg);
  }
  to {
    opacity: 1;
    transform: translate(-50%, 0);
  }
}

@keyframes bob {
  0%,
  100% {
    translate: 0 0;
    rotate: 0deg;
  }
  50% {
    translate: 0 -6px;
    rotate: 0.9deg;
  }
}

.wake {
  position: absolute;
  right: 4%;
  bottom: 2%;
  width: 92px;
  height: 14px;
  border-top: 2px solid rgba(170, 215, 255, 0.5);
  border-radius: 50%;
  transform-origin: left center;
  opacity: 0;
  animation: wake 1.7s ease-out infinite;
}

.wake.is-2 {
  animation-delay: 0.55s;
}

.wake.is-3 {
  animation-delay: 1.1s;
}

@keyframes wake {
  0% {
    transform: scale(0.4) translateX(0);
    opacity: 0;
  }
  22% {
    opacity: 0.65;
  }
  100% {
    transform: scale(1.7) translateX(34px);
    opacity: 0;
  }
}

@media (max-width: 640px) {
  .copy {
    top: 16%;
  }

  .boat {
    bottom: 24%;
  }
}
</style>