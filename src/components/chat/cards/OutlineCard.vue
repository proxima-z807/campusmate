<script setup lang="ts">
import { computed, ref } from 'vue'
import { useToast } from '@/composables/useToast'
import type { OutlineCardData, OutlinePage } from '@/types'
import { downloadText } from '@/utils/backup'

const props = defineProps<{ data: OutlineCardData }>()

const toast = useToast()
const copied = ref(false)

const pages = computed<OutlinePage[]>(() => props.data.pages ?? [])

const sourceLabel = computed(() => {
  const meta = props.data.meta
  if (!meta) return ''
  return meta.source === 'ai' ? 'AI 生成' : '本地模板'
})

const chipText = computed(() => {
  if (!pages.value.length) return `${props.data.content.length} 个条目`
  const parts = [`${pages.value.length} 页`]
  const totalSeconds = props.data.meta?.total_seconds ?? 0
  if (totalSeconds > 0) parts.push(`约 ${Math.max(1, Math.round(totalSeconds / 60))} 分钟`)
  const audience = props.data.meta?.audience
  if (audience) parts.push(`面向 ${audience}`)
  return parts.join(' · ')
})

function lineClass(line: string): string {
  const trimmed = line.trim()
  if (!trimmed) return 'is-plain'
  if (/^ {4}/.test(line)) return 'is-sub'
  if (/^[一二三四五六七八九十]+、/.test(trimmed)) return 'is-main'
  if (/^\d{1,2}\s|^\d{1,2}\./.test(trimmed)) return 'is-main'
  if (/^(摘要|参考文献|致谢|题目)/.test(trimmed)) return 'is-main'
  return 'is-plain'
}

function fallbackCopy(text: string): boolean {
  const area = document.createElement('textarea')
  area.value = text
  area.style.position = 'fixed'
  area.style.top = '-1000px'
  area.style.opacity = '0'
  document.body.appendChild(area)
  area.select()
  let ok = false
  try {
    ok = document.execCommand('copy')
  } catch {
    ok = false
  }
  document.body.removeChild(area)
  return ok
}

async function writeClipboard(text: string): Promise<boolean> {
  let ok = false

  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      ok = true
    }
  } catch {
    ok = false
  }

  if (!ok) ok = fallbackCopy(text)
  return ok
}

function sourceHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url.slice(0, 40)
  }
}

function pageText(page: OutlinePage): string {
  const lines = [`P${page.index} ${page.heading}`, ...page.bullets.map((b) => `- ${b}`)]
  if (page.note) lines.push(`备注：${page.note}`)
  return lines.join('\n')
}

function buildMarkdown(): string {
  const blocks = pages.value.map((page) => {
    const lines = [`## P${page.index} ${page.heading}`, ...page.bullets.map((b) => `- ${b}`)]
    if (page.note) lines.push(`> ${page.note}`)
    return `${lines.join('\n')}\n`
  })
  return `# ${props.data.title}\n\n${blocks.join('\n')}`
}

async function copyAll() {
  const ok = await writeClipboard(props.data.rawText)

  if (ok) {
    copied.value = true
    toast.success('大纲已复制，可直接粘贴进文档')
    window.setTimeout(() => {
      copied.value = false
    }, 2200)
  } else {
    toast.warn('浏览器拦截了剪贴板，请手动选中复制')
  }
}

async function copyPage(page: OutlinePage) {
  const ok = await writeClipboard(pageText(page))
  if (ok) toast.success(`第 ${page.index} 页已复制`)
  else toast.warn('浏览器拦截了剪贴板，请手动选中复制')
}

async function copyMarkdown() {
  const ok = await writeClipboard(buildMarkdown())
  if (ok) toast.success('大纲已复制为 Markdown')
  else toast.warn('浏览器拦截了剪贴板，请手动选中复制')
}

function downloadMarkdown() {
  const content = pages.value.length ? buildMarkdown() : props.data.rawText
  const stem = props.data.title.replace(/[\\/:*?"<>|]/g, '').trim().slice(0, 40) || 'outline'
  downloadText(`${stem}.md`, content, 'text/markdown;charset=utf-8')
  toast.success('大纲已下载为 Markdown')
}
</script>

<template>
  <div class="feature-card is-outline">
    <div class="card-top">
      <span class="type-tag">
        <svg viewBox="0 0 24 24" fill="none" width="11" height="11">
          <path d="M6 3.5h8l4 4V20a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 5 20V5A1.5 1.5 0 0 1 6.5 3.5Z" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" />
          <path d="M13.5 3.5V8H18M8.5 12h7M8.5 15.5h7M8.5 19h4" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" />
        </svg>
        大纲已生成
      </span>
      <span class="chip">{{ chipText }}</span>
      <span v-if="sourceLabel" class="chip">{{ sourceLabel }}</span>
      <span v-if="props.data.meta?.search" class="chip">含检索</span>
    </div>

    <h4 class="card-title">{{ props.data.title }}</h4>

    <div v-if="pages.length" class="outline-body">
      <article
        v-for="page in pages"
        :key="page.index"
        class="outline-page"
        :style="{ animationDelay: `${Math.min((page.index - 1) * 24, 520)}ms` }"
      >
        <div class="page-head">
          <span class="page-badge">P{{ page.index }}</span>
          <span class="page-title">{{ page.heading }}</span>
          <span v-if="page.seconds" class="chip page-chip">{{ page.seconds }}s</span>
        </div>
        <div v-if="page.claim" class="page-claim">
          <span class="claim-label">结论</span>{{ page.claim }}
        </div>
        <ul class="page-bullets">
          <li v-for="(bullet, i) in page.bullets" :key="i">{{ bullet }}</li>
        </ul>
        <div v-if="page.evidence?.length" class="page-evidence">
          <span class="field-label">论据</span>
          <ul class="evidence-list">
            <li v-for="(item, i) in page.evidence" :key="i">{{ item }}</li>
          </ul>
        </div>
        <div v-if="page.sources?.length" class="page-sources">
          <span class="field-label">来源</span>
          <a
            v-for="(url, i) in page.sources.slice(0, 3)"
            :key="`${url}-${i}`"
            :href="url"
            target="_blank"
            rel="noopener noreferrer"
          >{{ sourceHost(url) }}</a>
        </div>
        <div v-if="page.visual" class="page-visual">配图建议 · {{ page.visual }}</div>
        <div v-if="page.note" class="page-note">备注 · {{ page.note }}</div>
        <div class="page-actions">
          <button class="btn btn-soft" @click="copyPage(page)">复制本页</button>
        </div>
      </article>
    </div>

    <div v-else class="outline-body">
      <div
        v-for="(line, index) in props.data.content"
        :key="index"
        class="outline-line"
        :class="lineClass(line)"
        :style="{ animationDelay: `${Math.min(index * 24, 520)}ms` }"
      >
        {{ line }}
      </div>
    </div>

    <div class="card-actions">
      <button v-if="pages.length" class="btn btn-soft" @click="copyMarkdown">
        <svg viewBox="0 0 24 24" fill="none" width="11" height="11">
          <rect x="9" y="9" width="11" height="11" rx="2.4" stroke="currentColor" stroke-width="1.7" />
          <path d="M15 6.5V5.4A1.4 1.4 0 0 0 13.6 4H5.4A1.4 1.4 0 0 0 4 5.4v8.2A1.4 1.4 0 0 0 5.4 15H6.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
        </svg>
        复制 Markdown
      </button>
      <button v-else class="btn btn-soft" @click="copyAll">
        <svg v-if="!copied" viewBox="0 0 24 24" fill="none" width="11" height="11">
          <rect x="9" y="9" width="11" height="11" rx="2.4" stroke="currentColor" stroke-width="1.7" />
          <path d="M15 6.5V5.4A1.4 1.4 0 0 0 13.6 4H5.4A1.4 1.4 0 0 0 4 5.4v8.2A1.4 1.4 0 0 0 5.4 15H6.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
        </svg>
        <svg v-else viewBox="0 0 16 16" fill="none" width="11" height="11">
          <path d="M3.5 8.2 6.6 11.3 12.5 5.4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        {{ copied ? '已复制全部' : '复制全部' }}
      </button>
      <button class="btn btn-soft" @click="downloadMarkdown">
        <svg viewBox="0 0 24 24" fill="none" width="11" height="11">
          <path d="M12 4v10m0 0 3.5-3.5M12 14l-3.5-3.5M5.5 16.5V19A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5v-2.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        下载 .md
      </button>
    </div>

    <div v-if="pages.length" class="outline-hint">
      想调整：说「换成课程展示模板」「改成 12 页」「面向评委」
    </div>

    <div v-if="props.data.validation_issues?.length" class="outline-issues">
      <strong>校验提示</strong>
      <ul>
        <li v-for="(issue, i) in props.data.validation_issues" :key="i">{{ issue }}</li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.outline-body {
  max-height: 360px;
  margin-top: 8px;
  padding: 12px;
  border-radius: 9px;
  background: var(--panel-2);
  border: 1px solid var(--border);
  overflow-y: auto;
  overscroll-behavior: contain;
}

.outline-page {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 12px;
  padding-bottom: 10px;
  border-bottom: 1px dashed var(--border);
  animation: lineIn 0.28s ease both;
}

.outline-page:first-child {
  margin-top: 0;
}

.outline-page:last-child {
  padding-bottom: 0;
  border-bottom: none;
}

.page-head {
  display: flex;
  align-items: center;
  gap: 6px;
}

.page-badge {
  flex: 0 0 auto;
  padding: 1px 6px;
  border-radius: 5px;
  font-size: 10.5px;
  font-weight: 600;
  color: var(--outline);
  background: var(--outline-soft);
}

.page-title {
  flex: 1;
  min-width: 0;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text);
  word-break: break-word;
}

.page-chip {
  flex: 0 0 auto;
}

.page-bullets {
  margin: 0;
  padding: 0;
  list-style: none;
}

.page-bullets li {
  position: relative;
  padding-left: 14px;
  font-size: 11.5px;
  line-height: 1.7;
  color: var(--text-2);
  word-break: break-word;
}

.page-bullets li + li {
  margin-top: 4px;
}

.page-bullets li::before {
  content: '';
  position: absolute;
  left: 3px;
  top: 0.75em;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--primary-line);
}

/* 页面栈 gap 为 8px，结论与页头间距额外收窄到 6px */
.page-claim {
  margin-top: -2px;
  padding: 10px;
  font-size: 11.5px;
  line-height: 1.7;
  color: var(--text);
  word-break: break-word;
  border-left: 3px solid var(--primary);
  border-radius: 8px;
  background: var(--primary-soft);
}

.claim-label {
  display: inline-block;
  margin-right: 6px;
  font-size: 10.5px;
  font-weight: 600;
  color: var(--primary);
}

.page-evidence {
  padding: 9px;
  border-left: 3px solid var(--blue);
  border-radius: 8px;
  background: var(--blue-soft);
}

.field-label {
  font-size: 10.5px;
  font-weight: 600;
  color: var(--text-3);
}

.evidence-list {
  margin: 3px 0 0;
  padding-left: 15px;
  list-style: disc;
}

.evidence-list li {
  font-size: 11px;
  line-height: 1.7;
  color: var(--text-2);
  word-break: break-word;
}

.page-sources {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  margin-top: 0;
}

.page-sources a {
  font-size: 11px;
  color: var(--primary);
  text-decoration: underline;
  word-break: break-all;
}

.page-visual {
  padding: 9px;
  font-size: 11px;
  line-height: 1.7;
  color: var(--text-3);
  word-break: break-word;
  border-left: 3px solid var(--primary-2);
  border-radius: 8px;
  background: var(--panel);
}

.outline-issues {
  margin-top: 8px;
  padding: 7px 10px;
  border-radius: 9px;
  background: var(--panel-2);
  border: 1px solid var(--border);
}

.outline-issues strong {
  display: block;
  margin-bottom: 3px;
  font-size: 11px;
  color: var(--text);
}

.outline-issues ul {
  margin: 0;
  padding-left: 16px;
  list-style: disc;
}

.outline-issues li {
  font-size: 11px;
  line-height: 1.7;
  color: var(--text-2);
  word-break: break-word;
}

.page-note {
  padding: 9px;
  font-size: 11px;
  line-height: 1.7;
  color: var(--text-3);
  word-break: break-word;
  border-left: 3px solid var(--border-strong);
  border-radius: 8px;
  background: var(--panel);
}

.page-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 0;
}

.page-actions .btn {
  height: 24px;
  padding: 0 10px;
  font-size: 11px;
  border-radius: 7px;
}

.outline-hint {
  margin-top: 8px;
  font-size: 11px;
  color: var(--text-3);
}

.outline-line {
  white-space: pre-wrap;
  word-break: break-word;
  line-height: 1.8;
  animation: lineIn 0.28s ease both;
}

.outline-line.is-main {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text);
}

.outline-line.is-sub {
  font-size: 11.5px;
  color: var(--text-2);
}

.outline-line.is-plain {
  font-size: 12px;
  color: var(--text-2);
}

@keyframes lineIn {
  from {
    opacity: 0;
    transform: translateY(3px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}
</style>