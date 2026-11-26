import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildOutlineMessages } from './outlinePrompt.mjs'

const ROOT_DIR = resolve(fileURLToPath(new URL('.', import.meta.url)), '..')
const DIST_DIR = resolve(ROOT_DIR, 'dist')

try {
  process.loadEnvFile(resolve(ROOT_DIR, '.env'))
} catch {
  // .env 可选：直接用系统环境变量也能启动
}

function normalizeApiKey(value) {
  return (value || '')
    .normalize('NFKC')
    .replace(/[\uFEFF\u200B\u00A0\u3000\s]/g, '')
    .replace(/^["'`]+|["'`]+$/g, '')
}

const RAW_API_KEY = process.env.LLM_API_KEY || ''
const API_KEY = normalizeApiKey(RAW_API_KEY)
// 智谱 Key 形如 id.secret，允许 . - _ 等可见字符；只拒绝空白、中文与控制字符
const API_KEY_FORMAT_OK =
  API_KEY.length >= 10 && !/[\s\u4e00-\u9fff\u3000-\u303f\uff00-\uffef\u0000-\u001f]/.test(API_KEY)

const CONFIG = {
  port: Number(process.env.PORT) || 8787,
  // 云服务器默认只监听本机，由 Nginx 对外；PaaS 可设 HOST=0.0.0.0
  host: (process.env.HOST || '127.0.0.1').trim() || '127.0.0.1',
  baseUrl: (process.env.LLM_BASE_URL || 'https://open.bigmodel.cn/api/paas/v4').replace(/\/+$/, ''),
  apiKey: API_KEY,
  apiKeyFormatOk: API_KEY_FORMAT_OK,
  model: process.env.LLM_MODEL || 'glm-4-flash',
  mock: process.env.LLM_MOCK === '1',
  searchDefault: process.env.LLM_SEARCH === '1',
  searchCount: clamp(Number(process.env.LLM_SEARCH_COUNT) || 6, 1, 10),
  searchEngine: (process.env.LLM_SEARCH_ENGINE || 'search_std').trim() || 'search_std',
  searchSuffix: (process.env.LLM_SEARCH_SUFFIX || '现状 数据 报告').replace(/\s+/g, ' ').trim() || '现状 数据 报告',
}

const MAX_BODY_BYTES = 32 * 1024
const UPSTREAM_TIMEOUT_MS = 75_000
const SEARCH_TIMEOUT_MS = 30_000
const EVIDENCE_CONTENT_MAX_BYTES = 1600
const MAX_VALIDATION_ISSUES = 12
const SEARCH_FAILED_MESSAGE = '检索失败或未返回结果'
const RATE_LIMIT = 20
const RATE_WINDOW_MS = 60_000

const TEMPLATE_KIND = {
  project: 'ppt',
  course: 'ppt',
  reading: 'ppt',
  review: 'ppt',
  promo: 'ppt',
  defense: 'defense',
  paper: 'paper',
  proposal: 'proposal',
  plan: 'plan',
  general: 'general',
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
}

const MOCK_SECTIONS = [
  '项目背景与要解决的具体问题',
  '现有做法与真实痛点',
  '整体思路与功能结构',
  '核心流程演示',
  '关键实现与取舍',
  '数据表现与验证结果',
  '风险与应对预案',
  '后续迭代计划',
]

const MOCK_SOURCES = [
  {
    title: 'CNNIC：第 55 次中国互联网络发展状况统计报告',
    url: 'https://www.cnnic.net.cn/n4/2025/0117/c88-11229.html',
    content: '截至 2024 年 12 月，我国网民规模达 11.08 亿，互联网普及率 78.6%，在线教育用户规模 3.5 亿。',
  },
  {
    title: '教育部：2024 年全国教育事业发展统计公报',
    url: 'http://www.moe.gov.cn/jyb_sjzl/sjzl_fztjgb/202407/t20240704_1138527.html',
    content: '全国高等教育在学总规模 4763 万人，高等学校 3074 所，数字化学习资源覆盖率持续提升。',
  },
]

const MOCK_EVIDENCE_SECTIONS = [
  {
    heading: '项目背景与要解决的痛点',
    claim: '学习工具分散，切换成本高',
    bullets: ['课表、作业、复习资料分散在 4 个平台', '每天 20 次以上跨应用切换', '缺少统一的日程与提醒'],
    evidence: ['在线教育用户规模 3.5 亿，需求真实存在[S1]', '高等教育在学总规模 4763 万人[S2]'],
    sources: [MOCK_SOURCES[0].url, MOCK_SOURCES[1].url],
    visual: '用户任务链路图，标出三处断点',
  },
  {
    heading: '现有方案与真实痛点',
    claim: '现有工具只覆盖单点环节',
    bullets: ['通用日程工具不理解课程周次', '竞赛信息靠群聊转发，时效性差', '大纲写作从空白页开始'],
    evidence: ['数字化资源覆盖率提升但整合不足[S2]', '网民规模 11.08 亿，移动端使用为主[S1]'],
    sources: [MOCK_SOURCES[1].url],
    visual: '竞品功能对比矩阵',
  },
  {
    heading: '整体思路与功能结构',
    claim: '用对话统一入口串起三件事',
    bullets: ['一句话落日程，自动进日历', '按年级与方向筛竞赛', '按主题生成可讲的大纲'],
    evidence: ['在线教育用户规模 3.5 亿，入口统一价值高[S1]'],
    sources: [MOCK_SOURCES[0].url],
    visual: '功能结构图：对话中枢 + 三个能力模块',
  },
  {
    heading: '核心流程演示',
    claim: '从一句话到可执行结果不超 3 步',
    bullets: ['说“周三 14:00 复习高数”生成日程', '确认后写入本地日历并提醒', '调整指令沿用上文模板与主题'],
    evidence: ['高等教育在学总规模 4763 万人，流程需极简[S2]'],
    sources: [MOCK_SOURCES[1].url],
    visual: '三步流程图，含一次真实输入示例',
  },
  {
    heading: '关键实现与取舍',
    claim: '本地优先，联网能力按需打开',
    bullets: ['localStorage 存日程与对话', '规则引擎兜底，断网也能用', 'AI 与联网检索开关可控'],
    evidence: ['移动端使用占比高，离线可用是刚需[S1]'],
    sources: [MOCK_SOURCES[0].url],
    visual: '架构图：本地规则层 / AI 代理层',
  },
  {
    heading: '数据表现与验证结果',
    claim: '核心路径可以量化验证',
    bullets: ['日程识别准确率与响应耗时', '大纲 12 页约 8 分钟讲完', '检索模式论据可回溯来源'],
    evidence: ['第三方评测暂无公开数据，采用自建样例集[S2]', '在线教育用户 3.5 亿可作规模参照[S1]'],
    sources: [MOCK_SOURCES[0].url, MOCK_SOURCES[1].url],
    visual: '指标看板：准确率、耗时、覆盖率',
  },
  {
    heading: '风险与应对预案',
    claim: '三类风险都有对应手段',
    bullets: ['模型输出不稳：本地模板兜底', '检索失败：照常生成并提示', '数据安全：日程不上传'],
    evidence: ['数字化资源快速扩张伴生质量参差[S2]'],
    sources: [MOCK_SOURCES[1].url],
    visual: '风险矩阵：概率 × 影响',
  },
  {
    heading: '后续迭代计划',
    claim: '先把三件事做深，再扩场景',
    bullets: ['接入真实校历与教务数据', '竞赛库按学校维度维护', '大纲支持多人协作编辑'],
    evidence: ['高等学校 3074 所，校历差异大[S2]'],
    sources: [MOCK_SOURCES[1].url],
    visual: '路线图：三个季度的里程碑',
  },
]

const MOCK_DETAIL_PATTERN = /基于|使用|技术栈|数据|用户|同学|调研|%|\d+\s*(名|位|人|万)/

const rateBuckets = new Map()

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  })
  res.end(body)
}

function clientIp(req) {
  const forwarded = req.headers['x-forwarded-for']
  if (typeof forwarded === 'string' && forwarded.trim()) return forwarded.split(',')[0].trim()
  return req.socket.remoteAddress || 'unknown'
}

function isRateLimited(ip) {
  const now = Date.now()
  if (rateBuckets.size > 2000) {
    for (const [key, bucket] of rateBuckets) {
      if (now >= bucket.resetAt) rateBuckets.delete(key)
    }
  }
  const bucket = rateBuckets.get(ip)
  if (!bucket || now >= bucket.resetAt) {
    rateBuckets.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS })
    return false
  }
  bucket.count += 1
  return bucket.count > RATE_LIMIT
}

function readBody(req) {
  return new Promise((resolvePromise, rejectPromise) => {
    const chunks = []
    let size = 0
    let tooLarge = false
    req.on('data', (chunk) => {
      if (tooLarge) return
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        tooLarge = true
        chunks.length = 0
        rejectPromise(new Error('BODY_TOO_LARGE'))
        req.resume()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (!tooLarge) resolvePromise(Buffer.concat(chunks).toString('utf8'))
    })
    req.on('error', (error) => {
      if (!tooLarge) rejectPromise(error)
    })
  })
}

function text(value, maxLength) {
  if (typeof value !== 'string') return ''
  const trimmed = value.trim()
  return trimmed.length > maxLength ? trimmed.slice(0, maxLength) : trimmed
}

/** 按 UTF-8 字节数截断，保证不切断汉字与代理对 */
function utf8SafeSlice(value, maxBytes) {
  const source = String(value ?? '')
  if (Buffer.byteLength(source, 'utf8') <= maxBytes) return source
  let result = ''
  let bytes = 0
  for (const char of source) {
    const size = Buffer.byteLength(char, 'utf8')
    if (bytes + size > maxBytes) break
    result += char
    bytes += size
  }
  return result
}

function validatePayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null

  const topic = text(body.topic, 200)
  if (!topic) return null

  if (body.page_count !== undefined && !Number.isFinite(Number(body.page_count))) return null
  if (body.minutes !== undefined && !Number.isFinite(Number(body.minutes))) return null

  const template = text(body.template, 40) || 'general'
  const templateLabel = text(body.template_label, 40) || '通用内容大纲'
  const pageCount = clamp(Math.round(Number(body.page_count) || 8), 5, 30)
  const minutes = Number.isFinite(Number(body.minutes)) && Number(body.minutes) > 0
    ? clamp(Math.round(Number(body.minutes)), 1, 180)
    : undefined

  return {
    topic,
    template,
    template_label: templateLabel,
    page_count: pageCount,
    minutes,
    audience: text(body.audience, 40) || undefined,
    details: text(body.details, 2000) || undefined,
    raw: text(body.raw, 500) || undefined,
    // 联网检索已移除：无论请求带什么，都按非检索模式生成（不产生检索费用）
    search: false,
  }
}

function stripCodeFence(raw) {
  const trimmed = raw.trim()
  const fenced = /^```[a-zA-Z]*\s*([\s\S]*?)\s*```$/.exec(trimmed)
  return fenced ? fenced[1].trim() : trimmed
}

/** 宽松解析模型输出：去围栏、截取首尾大括号、容忍尾逗号 */
function parseLooseJson(raw) {
  if (typeof raw !== 'string') return null
  let text = stripCodeFence(raw)
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start >= 0 && end > start) text = text.slice(start, end + 1)
  try {
    return JSON.parse(text)
  } catch {
    try {
      return JSON.parse(text.replace(/,\s*([}\]])/g, '$1'))
    } catch {
      return null
    }
  }
}

function extractContent(upstreamText) {
  let payload
  try {
    payload = JSON.parse(upstreamText)
  } catch {
    return null
  }
  const content = payload?.choices?.[0]?.message?.content
  if (typeof content === 'string') return content
  if (content && typeof content === 'object') return JSON.stringify(content)
  return null
}

function pickSearchList(payload) {
  if (Array.isArray(payload)) return payload
  for (const key of ['results', 'items', 'documents', 'data']) {
    const value = payload?.[key]
    if (Array.isArray(value)) return value
    if (value && Array.isArray(value.results)) return value.results
  }
  return []
}

function isZhipuBase() {
  return /bigmodel\.cn|z\.ai/i.test(CONFIG.baseUrl)
}

/** 智谱 Web Search API：POST /paas/v4/web_search */
async function searchWithZhipu(query, signal) {
  const response = await fetch(`${CONFIG.baseUrl}/web_search`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${CONFIG.apiKey}`,
    },
    body: JSON.stringify({
      search_query: text(query, 70),
      search_engine: CONFIG.searchEngine,
      search_intent: false,
      count: CONFIG.searchCount,
      search_recency_filter: 'noLimit',
      content_size: 'medium',
    }),
    signal,
  })

  if (!response.ok) {
    const body = await response.text()
    console.error('[search] zhipu status', response.status, body.slice(0, 220))
    return { ok: false }
  }

  const payload = await response.json()
  const results = Array.isArray(payload?.search_result) ? payload.search_result : []
  const picked = results
    .filter(
      (item) => item && typeof item === 'object' && typeof item.link === 'string' && item.link.trim(),
    )
    .slice(0, CONFIG.searchCount)
  if (!picked.length) {
    console.error('[search] zhipu empty results', JSON.stringify(payload).slice(0, 220))
    return { ok: false }
  }

  return {
    ok: true,
    items: picked.map((item, index) => ({
      index: index + 1,
      title: text(item.title, 120) || `资料 ${index + 1}`,
      url: text(item.link, 500),
      content: utf8SafeSlice(item.content || '', EVIDENCE_CONTENT_MAX_BYTES),
    })),
  }
}

/** DeepSeek 等兼容接口：POST /v1/tools/search */
async function searchWithToolsEndpoint(query, input, signal) {
  const response = await fetch(`${CONFIG.baseUrl}/v1/tools/search`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${CONFIG.apiKey}`,
    },
    body: JSON.stringify({
      query,
      count: CONFIG.searchCount,
      ori_question: input.topic,
      need_content: true,
    }),
    signal,
  })

  if (!response.ok) return { ok: false }

  const payload = await response.json()
  const usable = pickSearchList(payload).filter(
    (item) => item && typeof item === 'object' && typeof item.url === 'string' && item.url.trim(),
  )
  const qualified = usable.filter((item) => Number(item.rerank_score) >= 1.5 || Number(item.authority) >= 3)
  const picked = (qualified.length ? qualified : usable).slice(0, CONFIG.searchCount)
  if (!picked.length) return { ok: false }

  return {
    ok: true,
    items: picked.map((item, index) => ({
      index: index + 1,
      title: text(item.title ?? item.name ?? item.url, 120) || `资料 ${index + 1}`,
      url: text(item.url, 500),
      content: utf8SafeSlice(item.content || item.summary || item.snippet || '', EVIDENCE_CONTENT_MAX_BYTES),
    })),
  }
}

async function searchSources(input) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), SEARCH_TIMEOUT_MS)

  const query = `${input.topic} ${CONFIG.searchSuffix}`.trim()

  try {
    if (isZhipuBase()) {
      return await searchWithZhipu(query, controller.signal)
    }
    return await searchWithToolsEndpoint(query, input, controller.signal)
  } catch {
    return { ok: false }
  } finally {
    clearTimeout(timer)
  }
}

function clampSeconds(value) {
  const seconds = Math.round(Number(value))
  if (!Number.isFinite(seconds)) return 60
  return clamp(seconds, 30, 180)
}

function fillPage(topic, seq) {
  return {
    heading: `深入 ${topic}（${seq}）`,
    bullets: [`围绕${topic}的关键细节 ${seq * 2 - 1}`, `对应的数据、案例或结论 ${seq * 2}`],
    note: '这是补充页，控制在 30 秒内讲完。',
    seconds: 60,
  }
}

/**
 * 规整上游结果：保留 heading 非空的页、补齐/截断到 page_count。
 * 检索模式下即使 bullets 不足也保留，交给校验报告；非检索模式沿用 C-015 的丢弃规则。
 */
function normalizeOutline(data, input, context) {
  if (!data || typeof data !== 'object') return null

  const searchMode = Boolean(context.searchUsed)
  const title = text(data.title, 60) || `${input.topic} · ${input.template_label}`
  const rawPages = Array.isArray(data.pages) ? data.pages : []

  const pages = []
  for (const page of rawPages) {
    if (!page || typeof page !== 'object') continue
    const heading = text(page.heading, 60)
    if (!heading) continue

    const bullets = (Array.isArray(page.bullets) ? page.bullets : [])
      .map((bullet) => text(bullet, 60))
      .filter(Boolean)
      .slice(0, 4)
    if (bullets.length < 2 && !searchMode) continue

    const claim = text(page.claim, 60) || bullets[0] || ''
    const evidence = (Array.isArray(page.evidence) ? page.evidence : [])
      .map((line) => text(line, 200))
      .filter(Boolean)
      .slice(0, 4)
    const pageSources = (Array.isArray(page.sources) ? page.sources : [])
      .map((url) => text(url, 500))
      .filter((url) => /^https?:\/\//i.test(url))
      .slice(0, 3)

    // 检索模式：模型常把 sources 写成 ref_1 或漏填，按 evidence 里的 [S编号] 映射回真实 URL
    let resolvedSources = pageSources
    if (searchMode) {
      const sourceMap = new Map(
        (context.sources || []).map((source, index) => [index + 1, source.url]),
      )
      const referenced = [
        ...new Set(
          evidence.flatMap((line) =>
            [...line.matchAll(/\[S(\d+)\]/gi)].map((match) => Number(match[1])),
          ),
        ),
      ]
      const mapped = referenced.map((index) => sourceMap.get(index)).filter(Boolean)
      if (mapped.length) resolvedSources = [...new Set(mapped)].slice(0, 3)
    }

    const visual = text(page.visual, 60)
    const note = text(page.note, 200)

    pages.push({
      heading,
      bullets,
      ...(claim ? { claim } : {}),
      ...(evidence.length ? { evidence } : {}),
      ...(resolvedSources.length ? { sources: resolvedSources } : {}),
      ...(visual ? { visual } : {}),
      ...(note ? { note } : {}),
      seconds: clampSeconds(page.seconds),
    })
  }

  if (pages.length === 0) return null

  const rawCount = pages.length
  const target = input.page_count
  const finalPages = pages.slice(0, target)
  while (finalPages.length < target) finalPages.push(fillPage(input.topic, finalPages.length + 1))

  const indexedPages = finalPages.map((page, index) => ({ index: index + 1, ...page }))
  const totalSeconds = indexedPages.reduce((sum, page) => sum + page.seconds, 0)

  return {
    title,
    pages: indexedPages,
    rawCount,
    meta: {
      kind: TEMPLATE_KIND[input.template] || 'general',
      template: input.template,
      template_label: input.template_label,
      page_count: indexedPages.length,
      total_seconds: totalSeconds,
      source: 'ai',
      ...(input.audience ? { audience: input.audience } : {}),
    },
  }
}

/** 检索模式下的论据质量校验；最多 12 条，不阻断返回 */
function collectValidationIssues(input, outline, context) {
  if (!context.searchUsed) return []

  const issues = []
  if (outline.rawCount !== input.page_count) {
    issues.push(`页数不符：期望 ${input.page_count} 页，实际 ${outline.rawCount} 页`)
  }

  const knownUrls = new Set(context.sources.map((source) => source.url))
  const seenClaims = new Map()

  outline.pages.forEach((page, index) => {
    const no = index + 1
    if (!page.claim) issues.push(`第 ${no} 页缺少结论 claim`)
    if (!page.bullets.length) issues.push(`第 ${no} 页缺少要点 bullets`)
    if (!page.evidence || page.evidence.length === 0) issues.push(`第 ${no} 页缺少论据 evidence`)
    else if (page.evidence.some((line) => !line.includes('[S'))) issues.push(`第 ${no} 页论据未引用 [S编号]`)
    if ((page.sources || []).some((url) => !knownUrls.has(url))) issues.push(`第 ${no} 页来源未在检索结果中`)
    if (page.claim) {
      if (seenClaims.has(page.claim)) issues.push(`第 ${no} 页结论与第 ${seenClaims.get(page.claim)} 页重复`)
      else seenClaims.set(page.claim, no)
    }
  })

  return issues.slice(0, MAX_VALIDATION_ISSUES)
}

/** 从 details 或 raw 里挑一段带具体信息的片段；找不到就不加，避免样例全是空话 */
function mockDetailHint(input) {
  const source = input.details || input.raw
  if (!source) return ''
  const segments = source
    .split(/[，,；;。\n]/)
    .map((segment) => segment.trim())
    .filter(Boolean)
  const picked = segments.find((segment) => MOCK_DETAIL_PATTERN.test(segment))
  return picked ? `已确认：${picked.slice(0, 16)}` : ''
}

function mockDeepDiveSection(topic, seq) {
  return {
    heading: `深入 ${topic}（${seq}）`,
    claim: `${topic}的第 ${seq} 个延伸点值得展开`,
    bullets: [`围绕${topic}的关键细节 ${seq}`, '对应的数据与结论仍需补充公开来源'],
    evidence: ['延伸数据仍需补充公开来源[S1]'],
    sources: [MOCK_SOURCES[0].url],
    visual: '一页延伸说明图',
  }
}

function mockPlainPages(input, perPage, shortTopic) {
  const detailBullet = mockDetailHint(input)
  return Array.from({ length: input.page_count }, (_value, index) => {
    const heading = index < MOCK_SECTIONS.length ? MOCK_SECTIONS[index] : `深入 ${shortTopic}（${index + 1}）`
    const bullets = [
      `${shortTopic}的核心问题与目标`,
      `${heading}的具体做法与关键数据`,
      '可验证的结果与下一步动作',
    ]
    return {
      heading,
      bullets: detailBullet && index === 0 ? [bullets[0], detailBullet, bullets[1]] : bullets,
      note: `讲清「${heading}」，重点给出一到两个具体例子。`,
      seconds: perPage,
    }
  })
}

function mockEvidencePages(input, perPage, shortTopic) {
  // 联调钩子：details 里出现 bad_source / no_evidence 时构造异常样例，便于验证校验提示
  const forceBadSource = /bad_source/.test(input.details || '')
  const dropEvidence = /no_evidence/.test(input.details || '')

  return Array.from({ length: input.page_count }, (_value, index) => {
    const section = index < MOCK_EVIDENCE_SECTIONS.length
      ? MOCK_EVIDENCE_SECTIONS[index]
      : mockDeepDiveSection(shortTopic, index - MOCK_EVIDENCE_SECTIONS.length + 1)
    const page = {
      heading: section.heading,
      claim: section.claim,
      bullets: [...section.bullets],
      evidence: [...section.evidence],
      sources: [...section.sources],
      visual: section.visual,
      note: `讲清「${section.claim}」，用论据支撑结论。`,
      seconds: perPage,
    }
    if (index === 0 && dropEvidence) delete page.evidence
    if (index === 0 && forceBadSource) page.sources = [...page.sources, 'https://example.com/bad-source']
    return page
  })
}

function mockOutline(input) {
  const shortTopic = input.topic.slice(0, 12)
  const perPage = input.minutes ? clamp(Math.round((input.minutes * 60) / input.page_count), 30, 180) : 60
  const title = `${input.topic} · ${input.template_label}`

  if (!input.search) {
    return { data: { title, pages: mockPlainPages(input, perPage, shortTopic) }, searchUsed: false, sources: [] }
  }

  return {
    data: { title, pages: mockEvidencePages(input, perPage, shortTopic) },
    searchUsed: true,
    sources: MOCK_SOURCES.map(({ title: sourceTitle, url }) => ({ title: sourceTitle, url })),
  }
}

const UPSTREAM_HINTS = {
  400: '请求被上游拒绝（检查模型名与参数）',
  401: 'API Key 无效或不属于该接口（检查 LLM_API_KEY 与 LLM_BASE_URL）',
  402: '账户余额不足',
  403: 'API Key 无权限或模型未开通',
  404: '接口或模型不存在（检查 LLM_BASE_URL 与 LLM_MODEL）',
  429: '触发上游限流，请稍后再试',
  500: '上游服务异常',
  502: '上游网关异常',
  503: '上游服务暂不可用',
}

function describeUpstreamError(status, body) {
  let message = ''
  try {
    const parsed = JSON.parse(body)
    if (parsed && typeof parsed === 'object' && parsed.error && typeof parsed.error.message === 'string') {
      message = parsed.error.message.slice(0, 120)
    }
  } catch {
    // 非 JSON 响应时忽略
  }
  const hint = UPSTREAM_HINTS[status] || '上游请求失败'
  return `${hint}（HTTP ${status}${message ? `：${message}` : ''}）`
}

async function callUpstream(input, sources) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS)
  const messages = buildOutlineMessages(input, sources)

  const request = async (msgs, temperature) => {
    const response = await fetch(`${CONFIG.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${CONFIG.apiKey}`,
      },
      body: JSON.stringify({
        model: CONFIG.model,
        messages: msgs,
        temperature,
        stream: false,
        max_tokens: 4096,
        response_format: { type: 'json_object' },
      }),
      signal: controller.signal,
    })

    const upstreamText = await response.text()
    if (!response.ok) {
      return { ok: false, detail: describeUpstreamError(response.status, upstreamText) }
    }

    const content = extractContent(upstreamText)
    if (!content) return { ok: false, detail: 'upstream body not json' }

    const parsed = parseLooseJson(content)
    if (parsed) return { ok: true, data: parsed }
    return { ok: false, detail: '模型返回内容不是合法 JSON（可能被截断），已尝试重新请求' }
  }

  try {
    const first = await request(messages, 0.7)
    if (first.ok) return first
    // 只有“内容不是 JSON”才重试；鉴权/余额/模型错误直接返回
    if (!/不是合法 JSON|body not json/.test(first.detail)) return first

    const retryMessages = [
      ...messages,
      { role: 'user', content: '请只输出一个 JSON 对象，不要解释，不要 Markdown 代码块。' },
    ]
    return await request(retryMessages, 0.2)
  } catch (error) {
    const detail = error?.name === 'AbortError' ? 'upstream timeout' : 'upstream request failed'
    return { ok: false, detail }
  } finally {
    clearTimeout(timer)
  }
}

async function handleOutline(req, res) {
  if (isRateLimited(clientIp(req))) {
    sendJson(res, 429, { error: 'RATE_LIMITED' })
    return
  }

  const contentType = String(req.headers['content-type'] || '')
  if (!contentType.toLowerCase().includes('application/json')) {
    sendJson(res, 400, { error: 'BAD_REQUEST' })
    return
  }

  let bodyText
  try {
    bodyText = await readBody(req)
  } catch {
    sendJson(res, 400, { error: 'BAD_REQUEST' })
    return
  }

  let parsed
  try {
    parsed = JSON.parse(bodyText)
  } catch {
    sendJson(res, 400, { error: 'BAD_REQUEST' })
    return
  }

  const input = validatePayload(parsed)
  if (!input) {
    sendJson(res, 400, { error: 'BAD_REQUEST' })
    return
  }

  if (!CONFIG.mock && !CONFIG.apiKey) {
    sendJson(res, 503, { error: 'NO_API_KEY' })
    return
  }

  if (!CONFIG.mock && !CONFIG.apiKeyFormatOk) {
    sendJson(res, 400, {
      error: 'INVALID_API_KEY_FORMAT',
      detail:
        'API Key 含非法字符（如英文句点 .、中文或全角符号），请重新复制；只应包含字母、数字、- 和 _',
    })
    return
  }

  let data
  const searchUsed = false
  const sources = []
  const searchFailed = false

  if (CONFIG.mock) {
    const mock = mockOutline(input)
    data = mock.data
  } else {
    const result = await callUpstream(input, [])
    if (!result.ok) {
      sendJson(res, 502, { error: 'LLM_FAILED', detail: result.detail })
      return
    }
    data = result.data
  }

  const outline = normalizeOutline(data, input, { searchUsed, sources })
  if (!outline) {
    sendJson(res, 502, { error: 'LLM_FAILED', detail: 'outline invalid after normalize' })
    return
  }

  const validationIssues = searchFailed
    ? [SEARCH_FAILED_MESSAGE]
    : collectValidationIssues(input, outline, { searchUsed, sources })

  sendJson(res, 200, {
    source: 'ai',
    title: outline.title,
    pages: outline.pages,
    meta: outline.meta,
    search_used: searchUsed,
    validation_issues: validationIssues,
    sources: sources.map(({ title: sourceTitle, url }) => ({ title: sourceTitle, url })),
  })
}

const CHAT_MAX_MESSAGES = 8
const CHAT_MESSAGE_MAX_CHARS = 2000
const CHAT_TIMEOUT_MS = 40_000
const CHAT_MAX_TOKENS = 1024
const CHAT_SYSTEM_PROMPT = [
  '你是「智伴 CampusMate」，一个中文校园学习助手。',
  '回复控制在 150 字以内，语气亲切、直接、不浮夸；需要步骤时用 1-3 条短要点。',
  '只谈论学习、日程、竞赛与效率相关的话题；不知道就直说不知道，不要编造数据或来源。',
].join('')

/** 客户端只允许 user/assistant；system 一律由服务端注入 */
function validateChatMessages(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null

  const raw = body.messages
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > CHAT_MAX_MESSAGES) return null

  const messages = []
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null
    if (item.role !== 'user' && item.role !== 'assistant') return null
    if (typeof item.content !== 'string') return null
    const content = item.content.trim()
    if (!content || content.length > CHAT_MESSAGE_MAX_CHARS) return null
    messages.push({ role: item.role, content })
  }
  return messages
}

/** 错误信息可能来自上游原文，返回前抹掉 Key，避免泄漏 */
function redactSecret(value) {
  const source = String(value ?? '')
  if (!CONFIG.apiKey) return source
  return source.split(CONFIG.apiKey).join('[redacted]')
}

function mockChatReply(messages) {
  const lastUser = [...messages].reverse().find((message) => message.role === 'user')
  const topic = lastUser ? lastUser.content.replace(/\s+/g, ' ').slice(0, 40) : ''
  return topic
    ? `我收到你的消息：「${topic}」。当前为演示模式（LLM_MOCK=1），接入真实模型后会给出完整回复。`
    : '当前为演示模式（LLM_MOCK=1），接入真实模型后会给出完整回复。'
}

async function callChatUpstream(messages) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), CHAT_TIMEOUT_MS)

  try {
    const response = await fetch(`${CONFIG.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${CONFIG.apiKey}`,
      },
      body: JSON.stringify({
        model: CONFIG.model,
        messages: [{ role: 'system', content: CHAT_SYSTEM_PROMPT }, ...messages],
        temperature: 0.7,
        stream: false,
        max_tokens: CHAT_MAX_TOKENS,
      }),
      signal: controller.signal,
    })

    const upstreamText = await response.text()
    if (!response.ok) {
      return { ok: false, detail: describeUpstreamError(response.status, upstreamText) }
    }

    const content = extractContent(upstreamText)
    if (typeof content !== 'string' || !content.trim()) {
      return { ok: false, detail: 'upstream body has no text' }
    }
    return { ok: true, reply: content.trim() }
  } catch (error) {
    const detail = error?.name === 'AbortError' ? 'upstream timeout' : 'upstream request failed'
    return { ok: false, detail }
  } finally {
    clearTimeout(timer)
  }
}

async function handleChatRequest(req, res) {
  if (isRateLimited(clientIp(req))) {
    sendJson(res, 429, { error: 'RATE_LIMITED' })
    return
  }

  const contentType = String(req.headers['content-type'] || '')
  if (!contentType.toLowerCase().includes('application/json')) {
    sendJson(res, 400, { error: 'BAD_REQUEST' })
    return
  }

  let bodyText
  try {
    bodyText = await readBody(req)
  } catch {
    sendJson(res, 400, { error: 'BAD_REQUEST' })
    return
  }

  let parsed
  try {
    parsed = JSON.parse(bodyText)
  } catch {
    sendJson(res, 400, { error: 'BAD_REQUEST' })
    return
  }

  const messages = validateChatMessages(parsed)
  if (!messages) {
    sendJson(res, 400, { error: 'BAD_REQUEST' })
    return
  }

  if (!CONFIG.mock && (!CONFIG.apiKey || !CONFIG.apiKeyFormatOk)) {
    sendJson(res, 503, { error: 'NO_API_KEY' })
    return
  }

  if (CONFIG.mock) {
    sendJson(res, 200, { ok: true, reply: mockChatReply(messages), model: `${CONFIG.model}-mock` })
    return
  }

  const result = await callChatUpstream(messages)
  if (!result.ok) {
    sendJson(res, 502, { error: 'LLM_FAILED', detail: redactSecret(result.detail) })
    return
  }

  sendJson(res, 200, { ok: true, reply: result.reply, model: CONFIG.model })
}

function resolveDistPath(pathname) {
  let decoded
  try {
    decoded = decodeURIComponent(pathname)
  } catch {
    return null
  }
  if (decoded.includes('\0')) return null
  const target = resolve(DIST_DIR, `.${decoded}`)
  if (target !== DIST_DIR && !target.startsWith(DIST_DIR + sep)) return null
  return target
}

async function serveFile(res, filePath, cacheControl) {
  let data
  try {
    data = await readFile(filePath)
  } catch {
    return false
  }
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[extname(filePath).toLowerCase()] || 'application/octet-stream',
    'Content-Length': data.length,
    'Cache-Control': cacheControl,
  })
  res.end(data)
  return true
}

async function serveStatic(req, res, pathname) {
  const isIndex = pathname === '/' || pathname === '/index.html' || pathname === '/preview.html'
  const filePath = isIndex ? resolve(DIST_DIR, 'index.html') : resolveDistPath(pathname)

  if (!filePath) {
    sendJson(res, 404, { error: 'NOT_FOUND' })
    return
  }

  const cacheControl = isIndex ? 'no-cache' : 'public, max-age=3600'
  if (await serveFile(res, filePath, cacheControl)) return

  if (isIndex) {
    const hint = '尚未构建前端产物，请先执行 npm run build，再访问本服务。'
    const body = Buffer.from(hint, 'utf8')
    res.writeHead(404, {
      'Content-Type': 'text/plain; charset=utf-8',
      'Content-Length': body.length,
    })
    res.end(body)
    return
  }

  sendJson(res, 404, { error: 'NOT_FOUND' })
}

async function handle(req, res) {
  const startedAt = Date.now()
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`)
  const pathname = url.pathname
  const method = req.method || 'GET'

  res.on('finish', () => {
    console.log(`[api] ${method} ${pathname} ${res.statusCode} ${Date.now() - startedAt}ms`)
  })

  if (pathname === '/api/health') {
    if (method !== 'GET' && method !== 'HEAD') {
      sendJson(res, 405, { error: 'METHOD_NOT_ALLOWED' })
      return
    }
    sendJson(res, 200, {
      ok: true,
      ai: Boolean(CONFIG.apiKey),
      key_ok: CONFIG.apiKeyFormatOk,
      base_url: CONFIG.baseUrl,
      model: CONFIG.model,
    })
    return
  }

  if (pathname === '/api/outline') {
    if (method !== 'POST') {
      sendJson(res, 405, { error: 'METHOD_NOT_ALLOWED' })
      return
    }
    await handleOutline(req, res)
    return
  }

  if (pathname === '/api/chat') {
    if (method !== 'POST') {
      sendJson(res, 405, { error: 'METHOD_NOT_ALLOWED' })
      return
    }
    await handleChatRequest(req, res)
    return
  }

  if (pathname.startsWith('/api/')) {
    sendJson(res, 404, { error: 'NOT_FOUND' })
    return
  }

  if (method !== 'GET' && method !== 'HEAD') {
    sendJson(res, 405, { error: 'METHOD_NOT_ALLOWED' })
    return
  }

  await serveStatic(req, res, pathname)
}

const server = createServer((req, res) => {
  handle(req, res).catch((error) => {
    console.error('[api] 请求处理异常：', error instanceof Error ? error.message : 'unknown')
    if (!res.headersSent) sendJson(res, 500, { error: 'INTERNAL_ERROR' })
    else res.end()
  })
})

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`[server] 端口 ${CONFIG.port} 已被占用，可用 PORT=其他端口 npm run server`)
  } else {
    console.error('[server] 启动失败：', error.message)
  }
  process.exit(1)
})

server.listen(CONFIG.port, CONFIG.host, () => {
  console.log(`[server] CampusMate 大纲服务：http://${CONFIG.host}:${CONFIG.port}`)
  console.log(
    `[server] ai=${CONFIG.apiKey ? 'on' : 'off'} mock=${CONFIG.mock ? 'on' : 'off'} model=${CONFIG.model} search_default=${CONFIG.searchDefault ? 'on' : 'off'} search_count=${CONFIG.searchCount}`,
  )
  console.log('[server] 静态目录：dist/（先 npm run build）')
})