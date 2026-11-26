<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useCalendarStore } from '@/stores/calendar'
import { useFavoritesStore } from '@/stores/favorites'
import { usePomodoroStore } from '@/stores/pomodoro'
import { useToast } from '@/composables/useToast'
import { addDays, formatDate, parseDateStr, timeToMinutes, todayStr, WEEKDAY_LABELS } from '@/utils/dateParser'
import { buildInsights, heatLevel } from '@/utils/insights'
import { COMPETITIONS } from '@/utils/mockCompetitions'
import { downloadReportCard, renderReportCard } from '@/utils/reportImage'
import { summarizeSeason, type SeasonSummary, type SeasonState } from '@/utils/competitionSeason'
import { loadReviews, type FocusReview } from '@/utils/reviewLog'
import { computeAchievements, type Achievement } from '@/utils/achievements'
import GalaxyView, { type GalaxyCourse } from '@/components/insights/GalaxyView.vue'

const DAILY_GOAL_MINUTES = 120
const TREND_BASELINE = 100
const TREND_MAX_HEIGHT = 88

const pomodoro = usePomodoroStore()
const calendar = useCalendarStore()
const favorites = useFavoritesStore()
const toast = useToast()

const recentReviews = ref<FocusReview[]>([])
const reviewTotal = ref(0)

onMounted(() => {
  const reviews = loadReviews()
  recentReviews.value = reviews.slice(0, 3)
  reviewTotal.value = reviews.length
})

const favoriteTags = computed(() => {
  const tags: string[] = []
  for (const id of favorites.ids) {
    const item = COMPETITIONS.find((entry) => entry.id === id)
    if (item) tags.push(...item.tags)
  }
  return tags
})

const SEASON_BADGE: Record<SeasonState, { label: string; tone: string }> = {
  active: { label: '进行中', tone: 'is-active' },
  upcoming: { label: '即将开始', tone: 'is-upcoming' },
  past: { label: '已过窗口', tone: 'is-past' },
  unknown: { label: '未知', tone: 'is-unknown' },
}

const seasonNow = new Date()

const seasonRows = computed(() => {
  const rows: Array<SeasonSummary & { badge: string; tone: string; note: string }> = []
  for (const id of favorites.ids) {
    if (rows.length >= 3) break
    const item = COMPETITIONS.find((entry) => entry.id === id)
    if (!item) continue
    const summary = summarizeSeason(item, seasonNow)
    const badge = SEASON_BADGE[summary.state]
    rows.push({ ...summary, badge: badge.label, tone: badge.tone, note: seasonNote(summary) })
  }
  return rows
})

const favoriteCount = computed(() => seasonRows.value.length)

function seasonNote(summary: SeasonSummary): string {
  if (summary.state === 'active') return `窗口进行中 · ${summary.progress}%`
  if (summary.state === 'upcoming') return `还有 ${summary.nextWindow?.monthsUntil ?? 1} 个月`
  if (summary.state === 'past') return '本轮窗口已过'
  return '按官方通知为准'
}

const insights = computed(() =>
  buildInsights({
    history: pomodoro.history,
    events: calendar.events,
    favoriteTags: favoriteTags.value,
    today: todayStr(),
    focusGoalMinutes: DAILY_GOAL_MINUTES,
  }),
)

const hasRecords = computed(() => insights.value.totalMinutes > 0)

const GALAXY_WINDOW_DAYS = 14
const GALAXY_DEFAULT_EVENT_MINUTES = 60
const GALAXY_MAX_COURSES = 6

/** 单条日程折算的分钟数；无时长的日程按默认番茄时长估算 */
function eventMinutes(event: { startTime?: string; endTime?: string }): number {
  if (!event.startTime) return GALAXY_DEFAULT_EVENT_MINUTES
  const start = timeToMinutes(event.startTime)
  const end = event.endTime ? timeToMinutes(event.endTime) : start + GALAXY_DEFAULT_EVENT_MINUTES
  return Math.max(0, end - start) || GALAXY_DEFAULT_EVENT_MINUTES
}

/** 从最近出现的一天往前，连续出现的天数 */
function consecutiveDays(dateSet: Set<string>): number {
  if (dateSet.size === 0) return 0
  const latest = [...dateSet].sort()[dateSet.size - 1]
  const cursor = parseDateStr(latest)
  let streak = 0
  while (dateSet.has(formatDate(cursor))) {
    streak += 1
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}

/** 近 14 天日程标题聚合为星系课程；无数据时返回空数组，交由 GalaxyView 使用演示数据 */
const galaxyCourses = computed<GalaxyCourse[]>(() => {
  const today = parseDateStr(todayStr())
  const windowStart = formatDate(addDays(today, -(GALAXY_WINDOW_DAYS - 1)))
  const windowEnd = formatDate(today)

  const grouped = new Map<string, { minutes: number; dates: Set<string> }>()
  for (const event of calendar.events) {
    if (event.date < windowStart || event.date > windowEnd) continue
    const title = event.title?.trim()
    if (!title) continue
    const entry = grouped.get(title) ?? { minutes: 0, dates: new Set<string>() }
    entry.minutes += eventMinutes(event)
    entry.dates.add(event.date)
    grouped.set(title, entry)
  }

  if (grouped.size === 0) return []

  return [...grouped.entries()]
    .map(([name, entry]) => ({
      name,
      hours: Math.max(0.5, Math.round((entry.minutes / 60) * 10) / 10),
      streak: consecutiveDays(entry.dates),
    }))
    .sort((a, b) => b.hours - a.hours)
    .slice(0, GALAXY_MAX_COURSES)
})

const todayCompleted = computed(() => {
  const days = insights.value.focusDays
  return days[days.length - 1]?.completed ?? 0
})

const ACHIEVEMENT_ICON_PATHS: Record<Achievement['icon'], string[]> = {
  streak: ['M12 2.4c3.9 4 6 6.5 6 10a6 6 0 0 1-12 0c0-3.5 2.1-6 6-10Z'],
  pomodoro: ['M11 4.6h2v1.6h-2z', 'M12 7a7.4 7.4 0 1 0 0 14.8A7.4 7.4 0 0 0 12 7Z'],
  check: ['M9.4 17.6 3.8 12l1.7-1.7 3.9 3.9 8.1-8.1L19.2 7.8Z'],
  star: ['M12 2.6l2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.5l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9Z'],
  pen: [
    'M3 17.4V21h3.6L18.4 9.2l-3.6-3.6L3 17.4Z',
    'M19.8 7.8a1 1 0 0 0 0-1.4l-1.2-1.2a1 1 0 0 0-1.4 0l-1.6 1.6 3.6 3.6 1.6-1.6Z',
  ],
  chart: ['M4 13h4v8H4z', 'M10 8h4v13h-4z', 'M16 3h4v18h-4z'],
}

const achievementBadges = computed<Achievement[]>(() =>
  computeAchievements({
    streakDays: insights.value.streakDays,
    maxPomodoroInDay: Object.values(pomodoro.history).reduce(
      (max, entry) => Math.max(max, entry.completed),
      0,
    ),
    todosClearedToday: calendar.events.filter((event) => event.done === true && event.date === todayStr())
      .length,
    favoriteCount: favorites.ids.length,
    reviewCount: reviewTotal.value,
    weekMinutes: insights.value.weekMinutes,
  }),
)

const unlockedAchievementCount = computed(
  () => achievementBadges.value.filter((badge) => badge.unlocked).length,
)

/** 徽章环的周长（半径 19），用于把进度映射成 stroke-dashoffset */
const RING_CIRCUMFERENCE = 2 * Math.PI * 19

const overallBadgeProgress = computed(() => {
  const list = achievementBadges.value
  if (list.length === 0) return 0
  return Math.round(list.reduce((sum, badge) => sum + badge.progress, 0) / list.length)
})

function badgeRingOffset(progress: number): string {
  const clamped = Math.min(100, Math.max(0, progress))
  return String(Number((RING_CIRCUMFERENCE * (1 - clamped / 100)).toFixed(2)))
}

const kpis = computed(() => [
  {
    key: 'week',
    label: '本周专注',
    value: insights.value.weekMinutes,
    unit: '分钟',
    foot: `${deltaLabel(insights.value.weekDeltaPct)} 对比前 7 天`,
    tone: insights.value.weekDeltaPct > 0 ? 'is-up' : insights.value.weekDeltaPct < 0 ? 'is-down' : '',
  },
  {
    key: 'today',
    label: '今日专注',
    value: insights.value.todayMinutes,
    unit: '分钟',
    foot: `已完成 ${todayCompleted.value} 个番茄`,
    tone: '',
  },
  {
    key: 'streak',
    label: '连续打卡',
    value: insights.value.streakDays,
    unit: '天',
    foot: insights.value.bestDay
      ? `最佳 ${dayLabel(insights.value.bestDay.date)} · ${insights.value.bestDay.minutes} 分钟`
      : '还没有最佳记录',
    tone: '',
  },
  {
    key: 'score',
    label: '专注评分',
    value: insights.value.focusScore,
    unit: '分',
    foot: `目标 ${DAILY_GOAL_MINUTES} 分钟/天`,
    tone: '',
  },
])

const heatCells = computed(() =>
  insights.value.focusDays.map((day) => ({
    date: day.date,
    level: heatLevel(day.minutes, insights.value.heatMax),
    title: `${day.date} · ${day.minutes} 分钟 · ${day.completed} 个番茄`,
  })),
)

const trendBars = computed(() => {
  const days = insights.value.weekTrend
  const max = Math.max(1, ...days.map((day) => day.minutes))
  return days.map((day, index) => ({
    key: day.date,
    minutes: day.minutes,
    x: 6 + index * 37,
    height: Math.max(day.minutes > 0 ? 4 : 0, Math.round((day.minutes / max) * TREND_MAX_HEIGHT)),
    label: WEEKDAY_LABELS[parseDateStr(day.date).getDay()].replace('周', ''),
  }))
})

const ring = { radius: 34, stroke: 10 }
const ringCircumference = 2 * Math.PI * ring.radius
const ringOffset = computed(
  () => ringCircumference * (1 - Math.min(100, Math.max(0, insights.value.schedule.rate)) / 100),
)

const tagMax = computed(() => Math.max(1, ...insights.value.tags.map((tag) => tag.count)))

function deltaLabel(pct: number): string {
  if (pct === 0) return '持平'
  return pct > 0 ? `+${pct}%` : `${pct}%`
}

function dayLabel(date: string): string {
  const parsed = parseDateStr(date)
  return `${parsed.getMonth() + 1}/${parsed.getDate()}`
}

/** 把洞察拼成可直接粘贴到周报/答辩稿的 Markdown 片段 */
function buildReport(): string {
  const data = insights.value
  const lines = [
    `# 学习周报 · ${todayStr()}`,
    '',
    `- 本周专注 ${data.weekMinutes} 分钟（比前 7 天 ${deltaLabel(data.weekDeltaPct)}）`,
    `- 今日专注 ${data.todayMinutes} 分钟 · 连续打卡 ${data.streakDays} 天`,
    `- 日程完成率 ${data.schedule.rate}%（本周 ${data.schedule.weekRate}%，共 ${data.schedule.total} 项）`,
    `- 专注评分 ${data.focusScore}/100 · 累计 ${data.totalMinutes} 分钟`,
  ]
  if (data.bestDay) lines.push(`- 最佳一天：${data.bestDay.date}（${data.bestDay.minutes} 分钟）`)
  if (data.tags.length) {
    lines.push(`- 竞赛方向：${data.tags.map((tag) => `${tag.tag} ×${tag.count}`).join('、')}`)
  }
  lines.push('', '## 下一步', ...data.tips.map((tip, index) => `${index + 1}. ${tip}`))
  return lines.join('\n')
}

const exporting = ref(false)

function reportDateLabel(): string {
  const now = parseDateStr(todayStr())
  return `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日 ${WEEKDAY_LABELS[now.getDay()]}`
}

async function exportImage() {
  if (exporting.value) return
  exporting.value = true
  try {
    const data = insights.value
    const canvas = renderReportCard({
      headline: data.headline,
      weekMinutes: data.weekMinutes,
      todayMinutes: data.todayMinutes,
      streakDays: data.streakDays,
      focusScore: data.focusScore,
      rate: data.schedule.rate,
      tags: data.tags,
      tips: data.tips,
      dateLabel: reportDateLabel(),
    })
    await downloadReportCard(canvas, `campusmate-report-${todayStr().replace(/-/g, '')}.png`)
    toast.success('周报图片已导出，可直接分享')
  } catch {
    toast.warn('导出失败，请稍后重试')
  } finally {
    exporting.value = false
  }
}

/** 下周一：今天之后最近的周一（今天周一则取 7 天后） */
function nextMondayStr(): string {
  const base = parseDateStr(todayStr())
  return formatDate(addDays(base, (8 - base.getDay()) % 7 || 7))
}

function generateReviewEvent() {
  const data = insights.value
  const date = nextMondayStr()
  const title = `本周复盘：专注 ${data.weekMinutes} 分钟`
  if (calendar.events.some((event) => event.date === date && event.title === title)) {
    toast.warn('本周复盘日程已经在日历里了')
    return
  }
  calendar.addEvent({
    title,
    date,
    startTime: '19:00',
    endTime: '19:30',
    color: 'purple',
    description: `${data.headline}；${data.tips.join('；')}`,
  })
  toast.success(`已加入 ${date} 19:00 的复盘日程`)
}

function fallbackCopy(text: string): boolean {
  const area = document.createElement('textarea')
  area.value = text
  area.style.position = 'fixed'
  area.style.opacity = '0'
  document.body.appendChild(area)
  area.select()
  const ok = document.execCommand('copy')
  document.body.removeChild(area)
  return ok
}

async function copyReport() {
  const text = buildReport()
  try {
    if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable')
    await navigator.clipboard.writeText(text)
    toast.success('学习周报已复制，可直接粘贴到周报或答辩稿')
  } catch {
    if (fallbackCopy(text)) toast.success('学习周报已复制，可直接粘贴到周报或答辩稿')
    else toast.show('复制失败，请手动选中文本')
  }
}
</script>

<template>
  <div class="insights-panel">
    <section class="panel-card hero">
      <p class="hero-text">{{ insights.headline }}</p>
      <div class="hero-foot">
        <div class="hero-chips">
          <span class="chip">累计 {{ insights.totalMinutes }} 分钟</span>
          <span class="chip">连续 {{ insights.streakDays }} 天</span>
          <span class="chip">完成率 {{ insights.schedule.rate }}%</span>
        </div>
        <div class="hero-actions">
          <button class="btn btn-ghost btn-sm" @click="generateReviewEvent">生成复盘日程</button>
          <button class="btn btn-ghost btn-sm" @click="copyReport">复制周报</button>
          <button class="btn btn-primary btn-sm" :disabled="exporting" @click="exportImage">
            {{ exporting ? '导出中…' : '导出图片' }}
          </button>
        </div>
      </div>
    </section>

    <div class="kpi-grid">
      <div v-for="kpi in kpis" :key="kpi.key" class="kpi">
        <span class="kpi-label">{{ kpi.label }}</span>
        <span class="kpi-num">{{ kpi.value }}<em>{{ kpi.unit }}</em></span>
        <span class="kpi-foot" :class="kpi.tone">{{ kpi.foot }}</span>
      </div>
    </div>

    <section class="panel-card galaxy-card">
      <div class="card-head">
        <span class="card-title">学习星系</span>
        <span class="chip">近 14 天课程分布</span>
      </div>
      <p class="galaxy-desc">
        每门课是一颗主星，专注越久越明亮，把它们连起来就是你的星座主轨迹。
      </p>
      <GalaxyView :courses="galaxyCourses" />
    </section>

    <section v-if="!hasRecords" class="panel-card empty-state">
      <p class="empty-title">还没有专注数据</p>
      <p class="empty-text">跑完一个 25 分钟番茄，这里就会出现热力图、趋势和完成率。</p>
      <div class="empty-tips">
        <p v-for="tip in insights.tips" :key="tip" class="tip-item">{{ tip }}</p>
      </div>
    </section>

    <div v-else class="chart-grid">
      <section class="panel-card">
        <div class="card-head">
          <span class="card-title">最近 14 天专注热力图</span>
          <span class="chip">峰值 {{ insights.heatMax }} 分钟</span>
        </div>
        <div class="heat-grid">
          <span
            v-for="cell in heatCells"
            :key="cell.date"
            class="heat-cell"
            :class="`heat-${cell.level}`"
            :title="cell.title"
          />
        </div>
        <div class="heat-legend">
          <span>少</span>
          <span class="heat-cell heat-0" />
          <span class="heat-cell heat-1" />
          <span class="heat-cell heat-2" />
          <span class="heat-cell heat-3" />
          <span class="heat-cell heat-4" />
          <span>多</span>
        </div>
      </section>

      <section class="panel-card">
        <div class="card-head">
          <span class="card-title">最近 7 天专注趋势</span>
          <span class="chip">日均 {{ Math.round(insights.weekMinutes / 7) }} 分钟</span>
        </div>
        <svg class="trend-svg" viewBox="0 0 266 112" role="img" aria-label="最近 7 天专注趋势">
          <line
            x1="0"
            :y1="TREND_BASELINE"
            x2="266"
            :y2="TREND_BASELINE"
            stroke="var(--border)"
            stroke-width="1"
          />
          <rect
            v-for="bar in trendBars"
            :key="bar.key"
            :x="bar.x"
            :y="TREND_BASELINE - bar.height"
            width="24"
            :height="bar.height"
            rx="4"
            fill="var(--primary)"
          >
            <title>{{ bar.key }} · {{ bar.minutes }} 分钟</title>
          </rect>
        </svg>
        <div class="trend-labels">
          <span v-for="bar in trendBars" :key="bar.key" class="trend-label">{{ bar.label }}</span>
        </div>
      </section>

      <section class="panel-card">
        <div class="card-head">
          <span class="card-title">日程完成率</span>
          <span class="chip">{{ insights.schedule.done }}/{{ insights.schedule.total }} 已完成</span>
        </div>
        <div class="ring-wrap">
          <svg class="ring-svg" viewBox="0 0 88 88" role="img" aria-label="日程完成率">
            <circle
              cx="44"
              cy="44"
              r="34"
              fill="none"
              stroke="var(--panel-3)"
              :stroke-width="ring.stroke"
            />
            <circle
              cx="44"
              cy="44"
              r="34"
              fill="none"
              stroke="var(--primary)"
              :stroke-width="ring.stroke"
              stroke-linecap="round"
              :stroke-dasharray="ringCircumference"
              :stroke-dashoffset="ringOffset"
              transform="rotate(-90 44 44)"
            />
            <text x="44" y="49" text-anchor="middle" class="ring-num">
              {{ insights.schedule.rate }}%
            </text>
          </svg>
          <div class="ring-stats">
            <div class="ring-stat">
              <span class="ring-label">待完成</span>
              <span class="ring-value">{{ insights.schedule.pending }}</span>
            </div>
            <div class="ring-stat">
              <span class="ring-label">本周完成率</span>
              <span class="ring-value">{{ insights.schedule.weekRate }}%</span>
            </div>
          </div>
        </div>
      </section>

      <section class="panel-card">
        <div class="card-head">
          <span class="card-title">竞赛兴趣分布</span>
          <span class="chip">按收藏赛事统计</span>
        </div>
        <p v-if="!insights.tags.length" class="empty-text">收藏赛事后就会看到方向分布。</p>
        <div v-else class="tag-list">
          <div v-for="tag in insights.tags" :key="tag.tag" class="tag-row">
            <span class="tag-name">{{ tag.tag }}</span>
            <span class="tag-bar">
              <span
                class="tag-fill"
                :style="{ width: `${Math.round((tag.count / tagMax) * 100)}%` }"
              />
            </span>
            <span class="tag-count">{{ tag.count }}</span>
          </div>
        </div>
      </section>
    </div>

    <section class="panel-card season-card">
      <div class="card-head">
        <span class="card-title">赛季雷达</span>
        <span class="chip">基于收藏赛事的赛程文本推断</span>
      </div>
      <p v-if="favoriteCount === 0" class="empty-text">
        还没有收藏赛事，去「竞赛库」收藏 2 个方向
      </p>
      <div v-else class="season-list">
        <div v-for="row in seasonRows" :key="row.id" class="season-row">
          <div class="season-line">
            <span class="season-badge" :class="row.tone">{{ row.badge }}</span>
            <span class="season-name" :title="row.name">{{ row.name }}</span>
            <span class="season-note">{{ row.note }}</span>
          </div>
          <span v-if="row.state === 'active'" class="season-bar">
            <span class="season-fill" :style="{ width: `${row.progress}%` }" />
          </span>
        </div>
      </div>
      <p class="season-foot">月份粒度推断，具体以官方通知为准</p>
    </section>

    <section class="panel-card">
      <div class="card-head">
        <span class="card-title">专注复盘</span>
        <span v-if="recentReviews.length" class="chip">最近 {{ recentReviews.length }} 条</span>
      </div>
      <p v-if="!recentReviews.length" class="empty-text">
        完成一个番茄并记下复盘，这里会积累你的学习轨迹
      </p>
      <div v-else class="review-list">
        <div v-for="review in recentReviews" :key="review.id" class="review-row">
          <div class="review-meta">
            <span class="review-date">{{ review.date }}</span>
            <span class="review-time">{{ review.time }}</span>
            <span class="review-minutes">{{ review.minutes }} 分钟</span>
          </div>
          <p class="review-line" :title="review.learned || '未填写'">学了：{{ review.learned || '未填写' }}</p>
          <p class="review-line is-dim" :title="review.difficulty || '未填写'">
            困难：{{ review.difficulty || '未填写' }}
          </p>
        </div>
      </div>
    </section>

    <section class="panel-card">
      <div class="card-head">
        <span class="card-title">成就徽章</span>
        <span class="chip">{{ unlockedAchievementCount }} / {{ achievementBadges.length }} 已解锁</span>
      </div>

      <div class="badge-summary">
        <span class="summary-bar">
          <span class="summary-fill" :style="{ width: `${overallBadgeProgress}%` }" />
        </span>
        <span class="summary-text">
          {{
            unlockedAchievementCount === achievementBadges.length
              ? '全部集齐，继续保持'
              : `再解锁 ${achievementBadges.length - unlockedAchievementCount} 枚即可集齐`
          }}
        </span>
      </div>

      <div class="badge-grid">
        <div
          v-for="badge in achievementBadges"
          :key="badge.id"
          class="badge"
          :class="{ 'is-unlocked': badge.unlocked }"
          :title="badge.desc"
        >
          <span class="badge-medal">
            <svg class="medal-ring" viewBox="0 0 44 44" aria-hidden="true">
              <circle class="ring-track" cx="22" cy="22" r="19" />
              <circle
                class="ring-value"
                cx="22"
                cy="22"
                r="19"
                :style="{ strokeDashoffset: badgeRingOffset(badge.progress) }"
              />
            </svg>
            <span class="badge-icon">
              <svg class="badge-svg" viewBox="0 0 24 24" aria-hidden="true">
                <path v-for="(path, index) in ACHIEVEMENT_ICON_PATHS[badge.icon]" :key="index" :d="path" />
              </svg>
            </span>
            <span v-if="badge.unlocked" class="medal-star" aria-hidden="true">✦</span>
          </span>
          <span class="badge-body">
            <span class="badge-title">{{ badge.title }}</span>
            <span class="badge-desc">{{ badge.desc }}</span>
          </span>
          <span class="badge-side">
            <span v-if="badge.unlocked" class="badge-state">已解锁</span>
            <template v-else>
              <span class="badge-bar">
                <span class="badge-fill" :style="{ width: `${badge.progress}%` }" />
              </span>
              <span class="badge-pct">{{ badge.progress }}%</span>
            </template>
          </span>
        </div>
      </div>
    </section>

    <section v-if="hasRecords" class="panel-card">
      <div class="card-head">
        <span class="card-title">下一步建议</span>
      </div>
      <p v-for="tip in insights.tips" :key="tip" class="tip-item">{{ tip }}</p>
    </section>
  </div>
</template>

<style scoped>
.insights-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.panel-card {
  min-width: 0;
  padding: 13px 14px 14px;
  border-radius: var(--radius);
  background: var(--panel);
  border: 1px solid var(--border);
  box-shadow: var(--shadow-sm);
}

.hero {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.hero-text {
  margin: 0;
  font-size: 13.5px;
  font-weight: 600;
  line-height: 1.7;
  color: var(--text);
}

.hero-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.hero-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.hero-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 0 0 auto;
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}

.kpi {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: 10px 12px;
  border-radius: var(--radius);
  background: var(--panel);
  border: 1px solid var(--border);
  box-shadow: var(--shadow-sm);
}

.kpi-label {
  font-size: 10.5px;
  color: var(--text-3);
}

.kpi-num {
  font-size: 20px;
  font-weight: 700;
  line-height: 1.2;
  color: var(--primary);
  font-variant-numeric: tabular-nums;
}

.kpi-num em {
  margin-left: 2px;
  font-size: 10.5px;
  font-style: normal;
  font-weight: 500;
  color: var(--text-3);
}

.kpi-foot {
  font-size: 10.5px;
  color: var(--text-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.kpi-foot.is-up {
  color: var(--outline);
}

.kpi-foot.is-down {
  color: var(--danger);
}

.chart-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  align-items: start;
}

.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
}

.card-title {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-2);
  letter-spacing: 0.02em;
}

.heat-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 5px;
}

.heat-cell {
  display: block;
  height: 26px;
  border-radius: 6px;
  background: var(--panel-3);
}

.heat-0 {
  background: var(--panel-3);
}

.heat-1 {
  background: var(--schedule-soft);
}

.heat-2 {
  background: var(--primary-soft);
}

.heat-3 {
  background: var(--primary-line);
}

.heat-4 {
  background: var(--primary);
}

.heat-legend {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 5px;
  margin-top: 8px;
  font-size: 10.5px;
  color: var(--text-3);
}

.heat-legend .heat-cell {
  width: 12px;
  height: 12px;
  border-radius: 3px;
}

.trend-svg {
  display: block;
  width: 100%;
  height: 112px;
}

.trend-labels {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  margin-top: 4px;
  font-size: 10.5px;
  color: var(--text-3);
  text-align: center;
}

.ring-wrap {
  display: flex;
  align-items: center;
  gap: 14px;
}

.ring-svg {
  flex: 0 0 auto;
  width: 96px;
  height: 96px;
}

.ring-num {
  fill: var(--text);
  font-size: 17px;
  font-weight: 700;
}

.ring-stats {
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex: 1 1 auto;
  min-width: 0;
}

.ring-stat {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 9px;
  border-radius: var(--radius-sm);
  background: var(--panel-2);
  border: 1px solid var(--border);
}

.ring-label {
  font-size: 10.5px;
  color: var(--text-3);
}

.ring-value {
  font-size: 13px;
  font-weight: 700;
  color: var(--text);
  font-variant-numeric: tabular-nums;
}

.tag-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.tag-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.tag-name {
  flex: 0 0 66px;
  font-size: 11px;
  color: var(--text-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tag-bar {
  flex: 1 1 auto;
  height: 8px;
  border-radius: 999px;
  background: var(--panel-3);
  overflow: hidden;
}

.tag-fill {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: var(--competition);
}

.tag-count {
  flex: 0 0 auto;
  font-size: 10.5px;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}

.empty-state {
  text-align: center;
}

.empty-title {
  margin: 0 0 4px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
}

.empty-text {
  margin: 0;
  font-size: 11.5px;
  line-height: 1.7;
  color: var(--text-3);
}

.empty-tips {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 10px;
}

.tip-item {
  margin: 0;
  font-size: 11.5px;
  line-height: 1.7;
  color: var(--text-2);
}

.tip-item + .tip-item {
  margin-top: 6px;
}

.season-list {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.season-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.season-line {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.season-badge {
  flex: 0 0 auto;
  padding: 2px 7px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 600;
  border: 1px solid var(--border);
  background: var(--panel-2);
  color: var(--text-3);
}

.season-badge.is-active {
  border-color: var(--outline);
  color: var(--outline);
}

.season-badge.is-upcoming {
  border-color: var(--competition);
  color: var(--competition);
}

.season-badge.is-past,
.season-badge.is-unknown {
  border-color: var(--border);
  color: var(--text-3);
}

.season-name {
  flex: 1 1 auto;
  min-width: 0;
  font-size: 11.5px;
  color: var(--text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.season-note {
  flex: 0 0 auto;
  font-size: 10.5px;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}

.season-bar {
  display: block;
  height: 6px;
  border-radius: 999px;
  background: var(--panel-3);
  overflow: hidden;
}

.season-fill {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: var(--outline);
  transition: width 0.3s ease;
}

.season-foot {
  margin: 10px 0 0;
  font-size: 10px;
  color: var(--text-3);
}

.review-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.review-row {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
  padding: 8px 10px;
  border-radius: var(--radius-sm);
  background: var(--panel-2);
  border: 1px solid var(--border);
}

.review-meta {
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-size: 10.5px;
  color: var(--text-3);
}

.review-date,
.review-time,
.review-minutes {
  font-variant-numeric: tabular-nums;
}

.review-minutes {
  margin-left: auto;
}

.review-line {
  margin: 0;
  font-size: 11.5px;
  line-height: 1.55;
  color: var(--text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.review-line.is-dim {
  color: var(--text-2);
}

@container (max-width: 760px) {
  .kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .chart-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

.badge-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 9px;
}

@container (max-width: 760px) {
  .badge-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 720px) {
  .kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .chart-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .badge-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.badge {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  min-width: 0;
  padding: 11px 9px 10px;
  border-radius: var(--radius-sm);
  background: var(--panel-2);
  border: 1px solid var(--border);
  text-align: center;
  transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
}

.badge:hover {
  transform: translateY(-1px);
  box-shadow: var(--shadow-sm);
}

.badge.is-unlocked {
  border-color: var(--primary-line);
  background: linear-gradient(180deg, var(--primary-soft), transparent 72%), var(--panel-2);
  box-shadow: inset 0 0 0 1px var(--primary-line), var(--shadow-sm);
}

.badge-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: var(--panel-3);
  color: var(--text-3);
}

.badge.is-unlocked .badge-icon {
  background: var(--primary-soft);
  color: var(--primary);
  box-shadow: 0 0 12px var(--primary-soft);
}

.badge-svg {
  width: 19px;
  height: 19px;
  fill: currentColor;
}

.badge-title {
  font-size: 11.5px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--text-2);
}

.badge:not(.is-unlocked) .badge-title {
  color: var(--text-3);
}

.badge-desc {
  display: -webkit-box;
  min-height: 2.9em;
  overflow: hidden;
  font-size: 10px;
  line-height: 1.45;
  color: var(--text-3);
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.badge-state {
  margin-top: 2px;
  font-size: 10px;
  font-weight: 600;
  color: var(--primary);
}

.badge-progress {
  display: flex;
  align-items: center;
  gap: 5px;
  width: 100%;
  margin-top: 2px;
}

.badge-bar {
  flex: 1 1 auto;
  height: 4px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--panel-3);
}

.badge-fill {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: var(--primary-line);
  transition: width 0.3s ease;
}

.badge-pct {
  flex: 0 0 auto;
  font-size: 9.5px;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}

@media (prefers-reduced-motion: reduce) {
  .badge,
  .badge-fill {
    transition: none;
  }

  .badge:hover {
    transform: none;
  }
}
/* ---- 成就徽章：环状奖章（覆盖上方基础样式） ---- */
.badge-summary {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
}

.summary-bar {
  flex: 1 1 auto;
  height: 6px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--panel-3);
}

.summary-fill {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--primary), var(--primary-2));
  transition: width 0.4s ease;
}

.summary-text {
  flex: 0 0 auto;
  font-size: 10px;
  color: var(--text-3);
}

.badge {
  gap: 5px;
  padding: 12px 9px 11px;
  border-radius: var(--radius);
}

.badge:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-md);
}

.badge-medal {
  position: relative;
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  margin-bottom: 1px;
}

.medal-ring {
  position: absolute;
  inset: 0;
  width: 48px;
  height: 48px;
  transform: rotate(-90deg);
}

.ring-track {
  fill: none;
  stroke: var(--panel-3);
  stroke-width: 2.6;
}

.ring-value {
  fill: none;
  stroke: var(--primary-line);
  stroke-width: 2.6;
  stroke-linecap: round;
  stroke-dasharray: 119.38;
  transition: stroke-dashoffset 0.5s ease;
}

.badge.is-unlocked .ring-value {
  stroke: var(--primary);
  filter: drop-shadow(0 0 4px var(--primary-soft));
}

.badge-icon {
  width: 32px;
  height: 32px;
}

.badge.is-unlocked .badge-icon {
  box-shadow: 0 0 14px var(--primary-soft);
}

.medal-star {
  position: absolute;
  top: -3px;
  right: 0;
  font-size: 10px;
  line-height: 1;
  color: var(--primary);
  text-shadow: 0 0 6px var(--primary-soft);
}

.badge-title {
  font-size: 11px;
}

/* ---- 适当展开：更宽松的徽章布局（覆盖上方的紧凑版本） ---- */
.badge-grid {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

@container (max-width: 760px) {
  .badge-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 720px) {
  .badge-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

.badge {
  align-items: flex-start;
  gap: 7px;
  padding: 15px 15px 14px;
  text-align: left;
}

.badge-medal {
  align-self: center;
  width: 56px;
  height: 56px;
}

.medal-ring {
  width: 56px;
  height: 56px;
}

.badge-icon {
  width: 38px;
  height: 38px;
}

.badge-svg {
  width: 20px;
  height: 20px;
}

.badge-title {
  font-size: 12.5px;
}

.badge-desc {
  display: block;
  min-height: 0;
  overflow: visible;
  font-size: 10.5px;
  line-height: 1.6;
  -webkit-line-clamp: unset;
}

.badge-state,
.badge-progress {
  align-self: stretch;
  margin-top: 4px;
}

/* ---- 单列横向：每枚徽章占一行，环在左、文字在右，彻底避免两列互相挤压 ---- */
.badge-grid {
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;
}

@container (max-width: 760px) {
  .badge-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 720px) {
  .badge-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

.badge {
  flex-direction: row;
  align-items: center;
  gap: 14px;
  padding: 13px 16px;
  border-radius: var(--radius);
}

.badge-medal {
  flex: 0 0 auto;
  align-self: center;
  width: 52px;
  height: 52px;
  margin-bottom: 0;
}

.medal-ring {
  width: 52px;
  height: 52px;
}

.badge-icon {
  width: 36px;
  height: 36px;
}

.badge-body {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1 1 auto;
  min-width: 0;
}

.badge-title {
  font-size: 12.5px;
  white-space: normal;
}

.badge-desc {
  font-size: 10.5px;
  line-height: 1.55;
}

.badge-state {
  align-self: flex-start;
  margin-top: 2px;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 10px;
  background: var(--primary-soft);
  border: 1px solid var(--primary-line);
}

.badge-progress {
  align-self: stretch;
  margin-top: 3px;
}

@container (max-width: 560px) {
  .badge {
    align-items: flex-start;
  }

  .badge-medal {
    width: 44px;
    height: 44px;
  }

  .medal-ring {
    width: 44px;
    height: 44px;
  }

  .badge-icon {
    width: 30px;
    height: 30px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .summary-fill,
  .ring-value {
    transition: none;
  }
}
/* ---- 最终尺寸：单列 + 更大的环形与行高，让每枚徽章真正展开 ---- */
.badge-grid {
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
}

.badge {
  flex-direction: row;
  align-items: center;
  gap: 16px;
  padding: 16px 18px;
}

.badge-medal {
  flex: 0 0 auto;
  align-self: center;
  width: 60px;
  height: 60px;
  margin-bottom: 0;
}

.medal-ring {
  width: 60px;
  height: 60px;
}

.badge-icon {
  width: 42px;
  height: 42px;
}

.badge-title {
  font-size: 13px;
  line-height: 1.5;
}

.badge-desc {
  font-size: 11px;
  line-height: 1.65;
}

.badge-state {
  margin-top: 4px;
  padding: 2px 10px;
  font-size: 10.5px;
}

.badge-progress {
  margin-top: 6px;
}

@container (max-width: 640px) {
  .badge {
    gap: 12px;
    padding: 14px;
  }

  .badge-medal {
    width: 48px;
    height: 48px;
  }

  .medal-ring {
    width: 48px;
    height: 48px;
  }

  .badge-icon {
    width: 34px;
    height: 34px;
  }
}
/* ---- 最终：三列网格对齐，杜绝每行内部参差不齐 ---- */
.badge-grid {
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;
}

.badge {
  display: grid;
  grid-template-columns: 60px minmax(0, 1fr) 150px;
  align-items: center;
  gap: 16px;
  min-height: 88px;
  padding: 14px 18px;
  text-align: left;
}

.badge-medal {
  width: 60px;
  height: 60px;
  margin: 0;
  align-self: center;
}

.medal-ring {
  width: 60px;
  height: 60px;
}

.badge-icon {
  width: 42px;
  height: 42px;
}

.badge-body {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.badge-title {
  font-size: 13px;
  line-height: 1.5;
}

.badge-desc {
  display: block;
  min-height: 0;
  overflow: visible;
  font-size: 11px;
  line-height: 1.6;
  -webkit-line-clamp: unset;
}

.badge-side {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 5px;
  min-width: 0;
}

.badge-side .badge-bar {
  width: 100%;
  height: 5px;
}

.badge-side .badge-fill {
  background: var(--primary);
}

.badge-side .badge-pct {
  font-size: 10px;
  color: var(--text-3);
}

.badge-side .badge-state {
  margin: 0;
}

@container (max-width: 640px) {
  .badge {
    grid-template-columns: 48px minmax(0, 1fr);
    gap: 12px;
    padding: 13px 14px;
  }

  .badge-medal {
    width: 48px;
    height: 48px;
  }

  .medal-ring {
    width: 48px;
    height: 48px;
  }

  .badge-icon {
    width: 34px;
    height: 34px;
  }

  .badge-side {
    grid-column: 1 / -1;
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }

  .badge-side .badge-bar {
    flex: 1 1 auto;
  }
}
.galaxy-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.galaxy-card .card-head {
  margin-bottom: 0;
}

.galaxy-desc {
  margin: 0;
  font-size: 11.5px;
  line-height: 1.6;
  color: var(--text-3);
}
</style>