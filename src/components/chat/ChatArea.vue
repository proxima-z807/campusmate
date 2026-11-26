<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { useToast } from '@/composables/useToast'
import { useCalendarStore } from '@/stores/calendar'
import { useChatStore, type PetMood } from '@/stores/chat'
import { useFavoritesStore } from '@/stores/favorites'
import { usePomodoroStore } from '@/stores/pomodoro'
import { useUserProfileStore } from '@/stores/userProfile'
import type { CardItem, CalendarEvent, OutlineCardData, ScheduleCardData } from '@/types'
import { aiChatAvailable, aiChatReply } from '@/utils/aiChat'
import { aiAvailable, getLastAiError, requestAiOutline } from '@/utils/aiOutline'
import {
  buildFallbackReply,
  buildListenReply,
  buildMoodFollowUp,
  buildMoodReply,
  buildProfileReply,
  buildSelfIntroReply,
  buildSmallTalkReply,
  detectForgetMe,
  detectMoodTopic,
  detectSelfInfo,
  detectSmallTalk,
  isEmotionStatement,
  type MoodTopic,
  type PersonaContext,
} from '@/utils/chatPersona'
import { formatHumanDate, formatTimeRange, pad2, parseSchedule, startOfWeek, todayStr } from '@/utils/dateParser'
import { uid } from '@/utils/id'
import { detectCommand, detectIntent, isOutlineAdjust, isWeeklyPlan } from '@/utils/intent'
import type { ChatCommand } from '@/utils/intent'
import { COMPETITIONS, competitionToCard, recommendCompetitions } from '@/utils/mockCompetitions'
import { buildOutline } from '@/utils/outlineTemplates'

import { buildWeeklyPlan, planThemeLabel } from '@/utils/schedulePlanner'
import ChatInput from './ChatInput.vue'
import MessageList from './MessageList.vue'
import WelcomeGuide from './WelcomeGuide.vue'

const props = withDefaults(
  defineProps<{
    activeFeature?: string
  }>(),
  { activeFeature: '' },
)

const emit = defineEmits<{
  (e: 'feature', fn: string): void
  (e: 'go-home'): void
}>()

const featureTabs = [
  { key: 'schedule', label: '日程管家' },
  { key: 'competition', label: '竞赛速查' },
  { key: 'outline', label: '大纲生成' },
  { key: 'import', label: '课表导入' },
]

const chat = useChatStore()
const calendar = useCalendarStore()
const pomodoro = usePomodoroStore()
const favorites = useFavoritesStore()
const userProfile = useUserProfileStore()
const toast = useToast()

const THINK_MIN = 160
const THINK_MAX = 320
const WEEK_LABELS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']

const draft = ref('')
const inputRef = ref<InstanceType<typeof ChatInput> | null>(null)
const listRef = ref<InstanceType<typeof MessageList> | null>(null)
const streamToken = ref(0)
const lastMood = ref<'bad' | 'good' | null>(null)
const lastMoodTopic = ref<MoodTopic | null>(null)

const isBusy = computed(() => chat.isThinking || chat.messages.some((m) => m.isTyping))
const showWelcome = computed(() => chat.messages.length === 0)

function delay(ms: number) {
  return new Promise<void>((resolve) => window.setTimeout(resolve, ms))
}

function scroll() {
  nextTick(() => listRef.value?.scrollToBottom())
}

/** 逐字写入一条 AI 消息；token 失效（用户发了新消息）时中止 */
async function streamText(messageId: string, text: string, token: number, speedMs = 14): Promise<boolean> {
  for (let i = 1; i <= text.length; i += 1) {
    if (token !== streamToken.value) return false
    chat.updateMessage(messageId, { content: text.slice(0, i) })
    if (i % 8 === 0) scroll()
    if (i % 2 === 0) await delay(speedMs)
  }
  return token === streamToken.value
}

/** 新建一条 AI 消息并逐字输出正文，结束后再挂上卡片 */
async function streamReply(text: string, token: number, cards?: CardItem[]): Promise<void> {
  const message = chat.addAiMessage('')
  chat.updateMessage(message.id, { isTyping: true })
  scroll()

  const finished = await streamText(message.id, text, token)
  if (!finished) return

  chat.updateMessage(message.id, { isTyping: false, cards })
  chat.persist()
  scroll()
}

function pickExample(prompt: string) {
  draft.value = prompt
  nextTick(() => inputRef.value?.focus())
}

/** 从用户输入推断桌宠情绪：tired→tired，压力/焦虑/emo/烦→anxious，其余→neutral */
function detectEmotion(text: string): PetMood {
  const t = text.trim()
  if (!t) return 'neutral'
  if (/压力|焦虑|emo|烦/i.test(t)) return 'anxious'
  const kind = detectSmallTalk(t)
  if (kind === 'tired') return 'tired'
  if (kind === 'mood-bad') return 'anxious'
  return 'neutral'
}

async function handleSend() {
  const text = draft.value.trim()
  if (!text || isBusy.value) return

  draft.value = ''
  const token = ++streamToken.value

  chat.addUserMessage(text)
  chat.setMood(detectEmotion(text))
  chat.setThinking(true)
  scroll()

  if (detectForgetMe(text)) {
    userProfile.clear()
    chat.setThinking(false)
    await streamReply('好，我把你的个人信息清掉了。日程、收藏和对话都不受影响。', token)
    return
  }

  const captured = userProfile.capture(text)

  await delay(THINK_MIN + Math.random() * (THINK_MAX - THINK_MIN))
  if (token !== streamToken.value) return

  if (detectSelfInfo(text)) {
    chat.setThinking(false)
    await streamReply(buildProfileReply(personaContext(), userProfile.profile), token)
    return
  }

  if (captured.changed && isSelfIntroOnly(text)) {
    chat.setThinking(false)
    await streamReply(buildSelfIntroReply(userProfile.profile, personaContext()), token)
    return
  }

  const command = detectCommand(text)
  if (command) {
    lastMood.value = null
    lastMoodTopic.value = null
    chat.setThinking(false)
    await handleCommand(command, token)
    return
  }

  const intent = isOutlineAdjust(text) && lastOutlineCard() ? 'outline' : detectIntent(text)

  // 情绪表达优先走对话：避免“我今天好累”被当成全天日程
  if (isEmotionStatement(text)) {
    chat.setThinking(false)
    await handleChat(text, token)
    return
  }

  if (intent !== 'chat') {
    lastMood.value = null
    lastMoodTopic.value = null
  }

  if (intent === 'outline') {
    chat.setThinking(false)
    await streamOutline(text, token)
    return
  }

  chat.setThinking(false)

  if (intent === 'schedule') await handleSchedule(text, token)
  else if (intent === 'competition') await handleCompetition(text, token)
  else await handleChat(text, token)
}

function sortedByTime(list: CalendarEvent[]): CalendarEvent[] {
  return [...list].sort((a, b) => (a.startTime ?? '99:99').localeCompare(b.startTime ?? '99:99'))
}

function eventLine(event: CalendarEvent): string {
  return `${formatTimeRange(event.startTime)} ${event.title}`
}

async function handleCommand(cmd: ChatCommand, token: number) {
  if (cmd === 'data-info') {
    await streamReply(
      '你的数据都保存在这台设备的浏览器本地，一共 11 个 campusmate.* 键，例如：\n· campusmate.events.v1 —— 日历日程\n· campusmate.chat.v1 —— 对话记录\n· campusmate.favorites.v1 —— 收藏的赛事\n· campusmate.pomodoro.v1 —— 专注记录\n· campusmate.identity.v1 —— 你告诉我的称呼/年级/专业/兴趣\n· campusmate.theme —— 主题偏好\n不会上传到任何服务器；只有清理浏览器数据才会丢失。右上角设置里可以「导出日程」「导出 ICS」「导入日程备份」，随时留一份底稿。想让我忘掉个人信息，直接说「忘记我」。',
      token,
    )
    return
  }

  if (cmd === 'today-brief') {
    const today = todayStr()
    const all = sortedByTime(calendar.events.filter((e) => e.date === today))
    const lines = [all.length ? `今天的安排（共 ${all.length} 项）：` : '今天还没有安排']
    for (const event of all.slice(0, 8)) lines.push(`· ${eventLine(event)}`)
    if (all.length > 8) lines.push(`· 还有 ${all.length - 8} 项，去左侧日历查看`)
    lines.push(`今日还有 ${calendar.todayPendingCount} 项未完成`)
    await streamReply(lines.join('\n'), token)
    return
  }

  if (cmd === 'week-brief') {
    const monday = startOfWeek(new Date())
    const lines = ['本周安排：']
    for (let i = 0; i < 7; i++) {
      const day = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i)
      const date = `${day.getFullYear()}-${pad2(day.getMonth() + 1)}-${pad2(day.getDate())}`
      const items = sortedByTime(calendar.events.filter((e) => e.date === date))
      lines.push(`${WEEK_LABELS[i]}：${items.length} 项 · ${items.length ? eventLine(items[0]) : '空'}`)
    }
    await streamReply(lines.join('\n'), token)
    return
  }

  const stats = calendar.stats()
  const rate = stats.total ? Math.round((stats.done / stats.total) * 100) : 0
  await streamReply(
    `你的日程统计：\n· 总日程 ${stats.total} 项\n· 已完成 ${stats.done} 项\n· 未完成 ${stats.pending} 项\n· 今天 ${stats.today} 项\n完成率 ${rate}%`,
    token,
  )
}

async function handleSchedule(text: string, token: number) {
  if (isWeeklyPlan(text)) {
    const cards = buildWeeklyPlan(text)
    const label = planThemeLabel(text)
    await streamReply(
      `我按「${label}」帮你排了 6 天：周一到周五每天一个重点任务，周六上午做复盘。逐条点「加入日历」，左侧日历会立刻更新。`,
      token,
      cards,
    )
    return
  }

  const parsed = parseSchedule(text)
  const card: ScheduleCardData = {
    type: 'schedule',
    id: uid('sch'),
    title: parsed.title,
    date: parsed.date,
    startTime: parsed.startTime,
    endTime: parsed.endTime,
    description: parsed.hasTime ? undefined : '没有识别到具体时间，先按全天安排',
    status: 'pending',
  }

  const when = `${formatHumanDate(parsed.date)} · ${formatTimeRange(parsed.startTime, parsed.endTime)}`
  await streamReply(
    `好的，我识别到一项日程：\n「${parsed.title}」\n${when}\n点「加入日历」，它就会出现在左侧日程里。`,
    token,
    [card],
  )
}

const DIRECTION_NOISE =
  /比赛|竞赛|赛事|大赛|活动|资料|证书|推荐|有什么|哪些|适合|参加|可以|方向|相关|随便|都行|不知道|无所谓|看看|哪个|什么|最近|近期|现在|有没有|还有|我|的|想|能|大一|大二|大三|大四/g

/** 从用户原句里取出方向词，如「经济的比赛推荐」→「经济」 */
function extractDirection(text: string): string {
  return text.replace(DIRECTION_NOISE, '').replace(/\s+/g, ' ').trim()
}

async function handleCompetition(text: string, token: number) {
  const grade = /大三|大四|大一/.exec(text)?.[0] ?? '大二'
  const { items, strict } = recommendCompetitions(text, grade)
  const cards = items.map(competitionToCard)
  const direction = extractDirection(text)

  if (cards.length === 0) {
    if (direction) {
      await streamReply(
        `没找到「${direction}」相关的赛事，我就不拿无关赛事凑数了。\n可以换成这些方向再问：市场调查、电商三创、创新创业、算法、数学建模、设计、电子。`,
        token,
      )
    } else {
      await streamReply(
        '没有找到匹配的赛事。可以说具体方向，比如「经济」「算法」「数学建模」「设计」「电子」。',
        token,
      )
    }
    return
  }

  const lead =
    strict && direction
      ? `按「${direction}」找到 ${cards.length} 个可参加的赛事。`
      : strict
        ? `找到 ${cards.length} 个可参加的赛事。`
        : direction
          ? `没找到完全对口的「${direction}」，先按「${grade}」给你 ${cards.length} 个可参加的赛事。`
          : `没有指定方向，先按「${grade}」给你 ${cards.length} 个可参加的赛事。`

  await streamReply(
    `${lead}卡片可以跳官网，也可以先收藏。想换方向直接说关键词，比如“算法”“数学建模”“设计”。`,
    token,
    cards,
  )
}

function isSelfIntroOnly(text: string): boolean {
  return !/帮我|安排|添加|生成|找|查|日程|比赛|大纲|复习|提醒|计划|导入|番茄|音乐|删除|清除|搜索/.test(
    text,
  )
}

function personaContext(): PersonaContext {
  const today = todayStr()
  const todayEvents = [
    ...new Set(calendar.events.filter((event) => event.date === today).map((event) => event.title)),
  ].slice(0, 3)
  const favoriteTags = [
    ...new Set(
      favorites.ids.flatMap((id) => COMPETITIONS.find((item) => item.id === id)?.tags ?? []),
    ),
  ].slice(0, 4)

  return {
    hour: new Date().getHours(),
    pending: calendar.todayPendingCount,
    completedPomodoros: pomodoro.completed,
    focusMinutes: pomodoro.minutes,
    name: userProfile.profile.name,
    grade: userProfile.profile.grade,
    major: userProfile.profile.major,
    interests: userProfile.profile.interests,
    todayEvents,
    favoriteTags,
  }
}

function freshReply(build: () => string): string {
  const previous = [...chat.messages].reverse().find((message) => message.role === 'assistant')
  const previousText = previous?.content ?? ''
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const reply = build()
    if (reply !== previousText) return reply
  }
  return `${build()}\n这次我们换个说法。`
}

const AI_CHAT_HISTORY_LIMIT = 8

/** 取最近对话发给服务端；当前用户消息已入 store，天然排在末尾 */
function recentDialogue(): Array<{ role: 'user' | 'assistant'; content: string }> {
  const dialogue: Array<{ role: 'user' | 'assistant'; content: string }> = []
  for (const message of chat.messages) {
    const content = message.content.trim()
    if (content) dialogue.push({ role: message.role, content })
  }
  return dialogue.slice(-AI_CHAT_HISTORY_LIMIT)
}

async function handleChat(text: string, token: number) {
  // 已配置模型时优先用真 AI；任何失败都静默回退下面的本地规则，保持现有体验
  if (aiChatAvailable()) {
    chat.setThinking(true)
    scroll()
    const startedAt = Date.now()
    const result = await aiChatReply(recentDialogue())
    chat.setThinking(false)
    if (token !== streamToken.value) return
    if (result.ok && result.reply) {
      lastMood.value = null
      lastMoodTopic.value = null
      await streamReply(result.reply, token)
      return
    }
    console.warn(`[chat] 真模型未返回结果（${Date.now() - startedAt}ms），已回退本地规则`)
  }

  const kind = detectSmallTalk(text)
  const context = personaContext()
  const topic = detectMoodTopic(text)

  if (kind === 'listen') {
    lastMood.value = 'bad'
    lastMoodTopic.value = topic
    await streamReply(freshReply(() => buildListenReply(context)), token)
    return
  }

  if (kind === 'mood-bad') {
    lastMood.value = 'bad'
    lastMoodTopic.value = topic
    await streamReply(
      freshReply(() =>
        topic ? buildMoodReply(topic, context, text) : buildSmallTalkReply(kind, context),
      ),
      token,
    )
    return
  }

  if (kind === 'mood-good') {
    lastMood.value = 'good'
    lastMoodTopic.value = null
    await streamReply(freshReply(() => buildSmallTalkReply(kind, context)), token)
    return
  }

  if (!kind && lastMood.value && text.length <= 60) {
    const nextTopic = topic ?? lastMoodTopic.value
    if (topic) lastMoodTopic.value = topic
    await streamReply(
      freshReply(() =>
        lastMood.value === 'bad'
          ? nextTopic
            ? buildMoodReply(nextTopic, context, text)
            : buildMoodFollowUp('bad', context)
          : buildMoodFollowUp('good', context),
      ),
      token,
    )
    return
  }

  if (kind) {
    lastMood.value = null
    lastMoodTopic.value = null
  }
  await streamReply(
    freshReply(() => (kind ? buildSmallTalkReply(kind, context) : buildFallbackReply(context))),
    token,
  )
}

/** 最近一条含大纲卡片的 AI 消息的卡片 */
function lastOutlineCard(): OutlineCardData | null {
  for (let i = chat.messages.length - 1; i >= 0; i--) {
    const message = chat.messages[i]
    if (message.role !== 'assistant' || !message.cards) continue
    for (const card of message.cards) {
      if (card.type === 'outline') return card
    }
  }
  return null
}

/**
 * 调整指令补充上下文：
 * - 换模板：只补主题（新模板已点名，拼旧模板会干扰匹配）
 * - 改页数 / 加页 / 改受众：沿用上一条大纲的模板与主题
 */
function outlineInput(text: string): string {
  const last = isOutlineAdjust(text) ? lastOutlineCard() : null
  if (!last) return text
  const topic = last.title.split(' · ')[0]
  if (/换成|改用|调整为|改成.*模板/.test(text)) return `${text}，主题是 ${topic}`
  const label = last.meta?.template_label ?? last.meta?.template ?? '通用内容大纲'
  const pages = last.pages?.length ?? last.meta?.page_count ?? 0
  const bump = /加一页|多一页|再加一页/.test(text) ? 1 : 0
  const pageHint = bump && pages ? `，共 ${Math.min(30, pages + bump)} 页` : ''
  return `${text}${pageHint}，沿用${label}，主题是 ${topic}`
}

async function streamOutline(text: string, token: number) {
  const local = buildOutline(outlineInput(text))
  if (local.meta) local.meta.source = 'local'

  const enabled = aiAvailable()
  const message = chat.addAiMessage(enabled ? '正在用 AI 生成大纲…' : '', [])
  chat.updateMessage(message.id, { isTyping: true })
  scroll()

  let outline = local
  if (enabled) {
    const ai = await requestAiOutline(local, text)
    if (token !== streamToken.value) {
      chat.updateMessage(message.id, { isTyping: false })
      return
    }
    if (ai) outline = ai
  }

  const pageCount = outline.pages?.length ?? 0
  const minutes = Math.max(1, Math.round((outline.meta?.total_seconds ?? 0) / 60))
  const intro =
    outline.meta?.source === 'ai'
      ? `已用 AI 生成「${outline.title}」，共 ${pageCount} 页（约 ${minutes} 分钟），可直接复制或下载：`
      : pageCount
        ? `好的，我按「${outline.title}」排了 ${pageCount} 页（约 ${minutes} 分钟），可直接复制或下载：`
        : `好的，我按「${outline.title}」整理了结构，下面是可直接复制的纯文本大纲：`

  chat.updateMessage(message.id, { content: '' })

  const finished = await streamText(message.id, intro, token, 12)
  if (!finished) return

  // 让正文与卡片出现之间留一口气，卡片逐页淡入更容易被看到
  await delay(120)
  chat.updateMessage(message.id, { isTyping: false, cards: [outline] })
  await delay(120)

  if (outline.meta?.kind === 'general') {
    chat.addAiMessage(
      '没匹配到专用模板，先给你通用结构。也可以说：换成课程展示模板 / 读书报告 / 答辩稿。',
    )
  }

  if (enabled && outline.meta?.source !== 'ai') {
    const reason = getLastAiError()
    chat.addAiMessage(
      `AI 调用失败${reason ? `（${reason}）` : ''}，已回退本地模板。可在右上角设置里检查「AI 生成」开关与 LLM_API_KEY 配置。`,
    )
  }

  chat.persist()
  scroll()
  toast.success(outline.meta?.source === 'ai' ? 'AI 大纲已生成，可一键复制全文' : '大纲已生成，可一键复制全文')
}

function sendQuick(prompt: string) {
  if (isBusy.value) {
    toast.warn('我还在处理上一条，稍等一下')
    return
  }
  draft.value = prompt
  void handleSend()
}

defineExpose({ sendQuick })
</script>

<template>
  <section class="chat-area">
    <div class="chat-head">
      <div class="chat-head-left">
        <span class="live-dot" />
        <span class="chat-title">对话工作台</span>
        <span class="chat-sub">本地规则引擎 · 无需联网</span>
      </div>
      <span class="model-tag">CampusMate v1</span>
    </div>

    <div class="fn-bar">
      <button
        v-for="tab in featureTabs"
        :key="tab.key"
        class="fn-tab"
        :class="{ 'is-on': activeFeature === tab.key }"
        @click="emit('feature', tab.key)"
      >
        {{ tab.label }}
      </button>
      <button class="fn-home" @click="emit('go-home')">
        <svg viewBox="0 0 24 24" fill="none" width="12" height="12">
          <path d="M15 6.5 8.5 12 15 17.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        返回首页
      </button>
    </div>

    <div class="chat-body">
      <div v-if="showWelcome" class="welcome-scroll scroll-y">
        <WelcomeGuide @pick="pickExample" />
      </div>
      <MessageList
        v-else
        ref="listRef"
        :messages="chat.messages"
        :is-thinking="chat.isThinking"
      />
    </div>

    <ChatInput ref="inputRef" v-model="draft" :disabled="isBusy" @send="handleSend" />
  </section>
</template>

<style scoped>
.chat-area {
  display: flex;
  flex-direction: column;
  height: 100%;
  border-radius: var(--radius);
  background: var(--panel);
  border: 1px solid var(--border);
  box-shadow: var(--shadow-sm);
  overflow: hidden;
}

.fn-bar {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 4px;
  padding: 8px 12px;
  overflow-x: auto;
  border-bottom: 1px solid var(--border);
  scrollbar-width: none;
}

.fn-bar::-webkit-scrollbar {
  display: none;
}

.fn-tab {
  flex: 0 0 auto;
  height: 26px;
  padding: 0 10px;
  border-radius: 999px;
  font-size: 11.5px;
  color: var(--text-2);
  background: var(--panel-2);
  border: 1px solid transparent;
  transition: color 0.16s ease, background-color 0.16s ease, border-color 0.16s ease;
}

.fn-tab:hover {
  color: var(--primary);
  background: var(--primary-soft);
}

.fn-tab.is-on {
  color: #fff;
  background: linear-gradient(135deg, var(--primary), var(--primary-2));
  box-shadow: 0 6px 14px -10px rgba(91, 108, 255, 0.9);
}

.fn-home {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  flex: 0 0 auto;
  height: 26px;
  margin-left: auto;
  padding: 0 9px;
  border-radius: 999px;
  font-size: 11px;
  color: var(--text-3);
  background: var(--panel);
  border: 1px solid var(--border);
  transition: color 0.16s ease, border-color 0.16s ease;
}

.fn-home:hover {
  color: var(--primary);
  border-color: var(--primary-line);
}

.chat-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  height: 48px;
  padding: 0 16px;
  flex: 0 0 auto;
  border-bottom: 1px solid var(--border);
  background: color-mix(in srgb, var(--panel) 88%, transparent);
}

/* 深色：标题栏实色，避免透出背景造成的雾感 */
:global(html[data-theme='dark'] .chat-head) {
  background: var(--panel);
}

.chat-head-left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.live-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--outline);
  box-shadow: 0 0 0 3px var(--outline-soft);
}

.chat-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
  white-space: nowrap;
}

.chat-sub {
  font-size: 11px;
  color: var(--text-3);
  padding-left: 8px;
  border-left: 1px solid var(--border);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.model-tag {
  flex: 0 0 auto;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 10.5px;
  color: var(--text-3);
  background: var(--panel-2);
  border: 1px solid var(--border);
}

.chat-body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.chat-body > * {
  flex: 1;
  min-height: 0;
}

.welcome-scroll {
  overflow-y: auto;
}

@media (max-width: 560px) {
  .chat-head {
    padding: 0 12px;
  }

  .chat-sub,
  .model-tag {
    display: none;
  }
}
</style>