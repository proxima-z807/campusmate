<script setup lang="ts">
import { nextTick, ref } from 'vue'
import type { FeaturePayload } from '@/types'
import FeatureCarousel from './FeatureCarousel.vue'

const emit = defineEmits<{
  (e: 'enter', prompt?: string): void
  (e: 'feature', payload: FeaturePayload): void
}>()

const draft = ref('')
const pageRef = ref<HTMLElement | null>(null)
const textareaRef = ref<HTMLTextAreaElement | null>(null)

const quickPrompts = [
  '帮我安排这周复习计划',
  '最近有什么适合大二的前端比赛',
  '生成一个项目汇报 PPT 大纲',
]

let lastMove = 0

function onMove(event: MouseEvent) {
  const el = pageRef.value
  if (!el) return
  const now = performance.now()
  if (now - lastMove < 16) return
  lastMove = now
  const rect = el.getBoundingClientRect()
  el.style.setProperty('--mx', `${event.clientX - rect.left}px`)
  el.style.setProperty('--my', `${event.clientY - rect.top}px`)
}

function send() {
  const text = draft.value.trim()
  if (!text) return
  emit('enter', text)
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault()
    send()
  }
}

function pick(prompt: string) {
  draft.value = prompt
  nextTick(() => textareaRef.value?.focus())
}
</script>

<template>
  <section ref="pageRef" class="landing" @mousemove="onMove">
    <div class="aurora aurora-a" />
    <div class="aurora aurora-b" />
    <div class="aurora aurora-c" />
    <div class="grid-mask" />
    <div class="spotlight" />

    <div class="landing-inner">
      <header class="hero">
        <span class="hero-badge">
          <i class="badge-pulse" />
          2026 · 全新学习工作台
        </span>

        <h1 class="hero-title">
          你好，我是
          <span class="hero-brand">智伴 <em>CampusMate</em></span>
        </h1>

        <p class="hero-sub">说一句话，我把日程、比赛、大纲一次安排好</p>

        <div class="ask-box">
          <textarea
            ref="textareaRef"
            v-model="draft"
            rows="1"
            class="ask-input"
            placeholder="试试：周三下午两点到四点复习高数，或者问“最近有什么前端比赛”"
            @keydown="onKeydown"
          />

          <div class="ask-bar">
            <div class="ask-hints">
              <span class="hint-pill">
                <svg viewBox="0 0 24 24" fill="none" width="11" height="11">
                  <path d="M12 3.5 13.9 9l5.6 1.9-5.6 1.9L12 18.4l-1.9-5.6L4.5 10.9 10.1 9 12 3.5Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" />
                </svg>
                自然语言解析
              </span>
              <span class="hint-pill">一键入日历</span>
              <span class="hint-pill">零后端 · 本地运行</span>
            </div>

            <button class="ask-send" :disabled="!draft.trim()" @click="send">
              <span>开始</span>
              <svg viewBox="0 0 24 24" fill="none" width="14" height="14">
                <path d="M5 12h13M13 6.5 18.5 12 13 17.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </button>
          </div>
        </div>

        <div class="quick-row">
          <span class="quick-label">试试这些</span>
          <button v-for="prompt in quickPrompts" :key="prompt" class="quick-chip" @click="pick(prompt)">
            {{ prompt }}
          </button>
        </div>
      </header>

      <section class="features">
        <div class="features-head">
          <div class="features-title">
            <span class="eyebrow">CAPABILITIES</span>
            <h2>你可以用我做什么</h2>
            <p>七大功能模块，全部无需后端，点开任意卡片直接体验。</p>
          </div>

          <div class="features-aside">
            <span class="live-hint"><i /> 自动轮播 · 悬停暂停 · 点击体验</span>
            <button class="enter-ws" @click="emit('enter')">
              直接进入工作台
              <svg viewBox="0 0 24 24" fill="none" width="13" height="13">
                <path d="M5 12h13M13 6.5 18.5 12 13 17.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </button>
          </div>
        </div>

        <FeatureCarousel @feature="emit('feature', $event)" />
      </section>

      <footer class="landing-foot">
        <div class="stats">
          <div class="stat">
            <b>3</b>
            <span>核心能力</span>
          </div>
          <div class="stat">
            <b>7</b>
            <span>功能模块</span>
          </div>
          <div class="stat">
            <b>100%</b>
            <span>浏览器本地运行</span>
          </div>
        </div>

        <div class="stack">
          <span>Vue 3</span>
          <span>TypeScript</span>
          <span>Pinia</span>
          <span>Canvas</span>
          <span>CSS 动画</span>
        </div>
      </footer>
    </div>
  </section>
</template>

<style scoped>
.landing {
  position: relative;
  height: calc(100vh - var(--header-h));
  overflow-y: auto;
  overflow-x: hidden;
  scroll-behavior: smooth;
  background: transparent;
  isolation: isolate;
  animation: landingIn 0.5s ease both;
}

@keyframes landingIn {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

.aurora {
  position: absolute;
  border-radius: 50%;
  filter: blur(92px);
  opacity: 0.6;
  pointer-events: none;
  animation: drift 20s ease-in-out infinite alternate;
}

/* 深色：输入框与标签实色化，去掉毛玻璃叠加，提升对比 */
:global(html[data-theme='dark'] .hero-badge),
:global(html[data-theme='dark'] .ask-box),
:global(html[data-theme='dark'] .quick-chip) {
  background: var(--panel);
  backdrop-filter: none;
}

:global(html[data-theme='dark'] .ask-box) {
  box-shadow: 0 22px 46px -34px rgba(0, 0, 0, 0.9);
}

.aurora-a {
  width: min(640px, 60vw);
  height: min(640px, 60vw);
  left: -10%;
  top: -24%;
  background: radial-gradient(circle, rgba(91, 108, 255, 0.55), transparent 66%);
}

.aurora-b {
  width: min(560px, 54vw);
  height: min(560px, 54vw);
  right: -8%;
  top: -14%;
  background: radial-gradient(circle, rgba(79, 170, 255, 0.45), transparent 66%);
  animation-delay: -7s;
}

.aurora-c {
  width: min(480px, 48vw);
  height: min(480px, 48vw);
  left: 34%;
  bottom: -30%;
  background: radial-gradient(circle, rgba(165, 131, 255, 0.38), transparent 68%);
  animation-delay: -13s;
}

:global([data-theme='dark'] .aurora) {
  opacity: 0.3;
}

@keyframes drift {
  from {
    transform: translate3d(0, 0, 0) scale(1);
  }
  to {
    transform: translate3d(38px, -26px, 0) scale(1.12);
  }
}

.grid-mask {
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  background-image:
    linear-gradient(rgba(118, 138, 188, 0.1) 1px, transparent 1px),
    linear-gradient(90deg, rgba(118, 138, 188, 0.1) 1px, transparent 1px);
  background-size: 56px 56px;
  -webkit-mask-image: radial-gradient(circle at 50% 22%, #000 0%, transparent 64%);
  mask-image: radial-gradient(circle at 50% 22%, #000 0%, transparent 64%);
}

:global([data-theme='dark'] .grid-mask) {
  background-image:
    linear-gradient(rgba(255, 255, 255, 0.055) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 255, 255, 0.055) 1px, transparent 1px);
}

.spotlight {
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  background: radial-gradient(
    560px circle at var(--mx, 50%) var(--my, 24%),
    rgba(91, 108, 255, 0.15),
    transparent 62%
  );
  transition: background 0.12s linear;
}

:global([data-theme='dark'] .spotlight) {
  background: radial-gradient(
    560px circle at var(--mx, 50%) var(--my, 24%),
    rgba(120, 140, 255, 0.2),
    transparent 62%
  );
}

.landing-inner {
  position: relative;
  z-index: 1;
  width: min(1180px, 94vw);
  margin: 0 auto;
  padding: clamp(24px, 6vh, 62px) 0 40px;
}

.hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.hero-badge {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 5px 13px;
  border-radius: 999px;
  font-size: 11px;
  letter-spacing: 0.04em;
  color: var(--text-2);
  background: color-mix(in srgb, var(--panel) 72%, transparent);
  border: 1px solid var(--border);
  backdrop-filter: blur(10px);
  animation: riseIn 0.6s 0.05s ease both;
}

.badge-pulse {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--outline);
  box-shadow: 0 0 0 3px var(--outline-soft);
  animation: pulse 2.2s ease-in-out infinite;
}

@keyframes pulse {
  0%,
  100% {
    box-shadow: 0 0 0 3px var(--outline-soft);
  }
  50% {
    box-shadow: 0 0 0 6px transparent;
  }
}

.hero-title {
  margin: 18px 0 0;
  font-size: clamp(28px, 4.4vw, 52px);
  font-weight: 700;
  line-height: 1.22;
  letter-spacing: -0.01em;
  color: var(--text);
  animation: riseIn 0.65s 0.12s ease both;
}

.hero-brand {
  display: inline-block;
  margin-left: 10px;
  background: linear-gradient(102deg, #4f6bff 0%, #6f8dff 34%, #2fa8ff 68%, #8b6bff 100%);
  background-size: 220% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  animation: shimmer 6s linear infinite;
}

.hero-brand em {
  font-style: normal;
}

@keyframes shimmer {
  to {
    background-position: 220% 0;
  }
}

.hero-sub {
  margin: 12px 0 0;
  font-size: clamp(12.5px, 1.4vw, 15px);
  color: var(--text-2);
  animation: riseIn 0.65s 0.18s ease both;
}

@keyframes riseIn {
  from {
    opacity: 0;
    transform: translateY(12px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.ask-box {
  position: relative;
  width: min(720px, 92vw);
  margin-top: clamp(20px, 3.4vh, 34px);
  padding: 15px 16px 13px;
  border-radius: 20px;
  background: color-mix(in srgb, var(--panel) 84%, transparent);
  border: 1px solid color-mix(in srgb, var(--primary) 20%, var(--border));
  box-shadow:
    0 30px 64px -38px rgba(60, 80, 170, 0.55),
    inset 0 1px 0 rgba(255, 255, 255, 0.6);
  backdrop-filter: blur(20px) saturate(140%);
  transition: transform 0.26s ease, box-shadow 0.26s ease, border-color 0.26s ease;
  animation: riseIn 0.7s 0.24s ease both;
}

.ask-box::after {
  content: '';
  position: absolute;
  inset: -1px;
  z-index: -1;
  border-radius: 21px;
  background: linear-gradient(120deg, transparent 18%, rgba(91, 108, 255, 0.4), rgba(47, 168, 255, 0.3), transparent 82%);
  opacity: 0;
  filter: blur(8px);
  transition: opacity 0.3s ease;
}

.ask-box:focus-within {
  transform: translateY(-2px);
  border-color: var(--primary-line);
  box-shadow:
    0 0 0 4px var(--primary-soft),
    0 34px 72px -34px rgba(70, 90, 180, 0.6);
}

.ask-box:focus-within::after {
  opacity: 1;
}

.ask-input {
  display: block;
  width: 100%;
  min-height: 46px;
  max-height: 132px;
  padding: 2px 3px 10px;
  border: none;
  outline: none;
  resize: none;
  background: transparent;
  font-size: 14.5px;
  line-height: 1.7;
  color: var(--text);
}

.ask-input::placeholder {
  color: var(--text-3);
}

.ask-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.ask-hints {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.hint-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 6px;
  font-size: 10.5px;
  color: var(--text-3);
  background: var(--panel-2);
  border: 1px solid var(--border);
  white-space: nowrap;
}

.hint-pill svg {
  color: var(--primary);
}

.ask-send {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 18px;
  flex: 0 0 auto;
  border-radius: 12px;
  font-size: 13px;
  font-weight: 600;
  color: #fff;
  background: linear-gradient(135deg, var(--primary), var(--primary-2));
  box-shadow: 0 14px 30px -14px rgba(91, 108, 255, 0.95);
  transition: transform 0.16s ease, box-shadow 0.2s ease, opacity 0.2s ease;
}

.ask-send:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 18px 34px -14px rgba(91, 108, 255, 1);
}

.ask-send:disabled {
  opacity: 0.42;
  cursor: not-allowed;
  box-shadow: none;
}

.quick-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 7px;
  margin-top: 14px;
  animation: riseIn 0.7s 0.3s ease both;
}

.quick-label {
  font-size: 10.5px;
  letter-spacing: 0.1em;
  color: var(--text-3);
}

.quick-chip {
  padding: 5px 12px;
  border-radius: 999px;
  font-size: 11.5px;
  color: var(--text-2);
  background: color-mix(in srgb, var(--panel) 70%, transparent);
  border: 1px solid var(--border);
  backdrop-filter: blur(8px);
  transition: color 0.16s ease, border-color 0.16s ease, transform 0.16s ease, background-color 0.16s ease;
}

.quick-chip:hover {
  color: var(--primary);
  border-color: var(--primary-line);
  background: var(--primary-soft);
  transform: translateY(-1px);
}

.features {
  margin-top: clamp(34px, 6vh, 58px);
}

.features-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 18px;
  flex-wrap: wrap;
  margin-bottom: 4px;
}

.eyebrow {
  display: block;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.24em;
  color: var(--primary);
}

.features-title h2 {
  margin: 6px 0 4px;
  font-size: clamp(19px, 2.2vw, 26px);
  font-weight: 700;
  letter-spacing: -0.01em;
  color: var(--text);
}

.features-title p {
  margin: 0;
  font-size: 12px;
  color: var(--text-3);
}

.features-aside {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
}

.live-hint {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: var(--text-3);
}

.live-hint i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--competition);
  animation: blinkDot 1.4s ease-in-out infinite;
}

@keyframes blinkDot {
  50% {
    opacity: 0.25;
  }
}

.enter-ws {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 32px;
  padding: 0 13px;
  border-radius: 9px;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-2);
  background: var(--panel);
  border: 1px solid var(--border);
  transition: color 0.16s ease, border-color 0.16s ease, transform 0.16s ease;
}

.enter-ws:hover {
  color: var(--primary);
  border-color: var(--primary-line);
  transform: translateX(2px);
}

.landing-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  flex-wrap: wrap;
  margin-top: 34px;
  padding-top: 20px;
  border-top: 1px solid var(--border);
}

.stats {
  display: flex;
  gap: clamp(18px, 4vw, 44px);
}

.stat {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.stat b {
  font-size: clamp(20px, 2.6vw, 27px);
  font-weight: 700;
  line-height: 1.1;
  letter-spacing: -0.02em;
  background: linear-gradient(120deg, var(--primary), var(--primary-2));
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  font-variant-numeric: tabular-nums;
}

.stat span {
  font-size: 10.5px;
  color: var(--text-3);
}

.stack {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.stack span {
  padding: 3px 9px;
  border-radius: 6px;
  font-size: 10.5px;
  color: var(--text-3);
  background: var(--panel-2);
  border: 1px solid var(--border);
}

@media (max-width: 860px) {
  .landing-inner {
    padding-top: 26px;
  }

  .features-head {
    align-items: flex-start;
    flex-direction: column;
    gap: 12px;
  }

  .features-aside {
    width: 100%;
    justify-content: space-between;
  }

  .hero-title {
    margin-top: 14px;
  }

  .ask-hints .hint-pill:nth-child(2),
  .ask-hints .hint-pill:nth-child(3) {
    display: none;
  }
}

@media (max-width: 560px) {
  .landing-inner {
    width: 92vw;
  }

  .hero-badge {
    font-size: 10px;
  }

  .ask-box {
    padding: 12px 12px 11px;
    border-radius: 17px;
  }

  .ask-input {
    font-size: 13.5px;
  }

  .quick-label {
    width: 100%;
    text-align: center;
  }

  .landing-foot {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>