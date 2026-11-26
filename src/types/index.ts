/** 单条聊天消息 */
export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: number
  /** 附带的功能卡片（可多张） */
  cards?: CardItem[]
  /** 是否正在打字机输出 */
  isTyping?: boolean
}

/** 卡片统一类型 */
export type CardItem = ScheduleCardData | CompetitionCardData | OutlineCardData

/** 日程卡片 */
export interface ScheduleCardData {
  type: 'schedule'
  id: string
  /** 任务名，如“复习高数” */
  title: string
  /** YYYY-MM-DD */
  date: string
  /** HH:mm */
  startTime?: string
  endTime?: string
  description?: string
  status: 'pending' | 'added'
}

/** 竞赛卡片 */
export interface CompetitionCardData {
  type: 'competition'
  id: string
  name: string
  /** 展示用时间文本 */
  time: string
  /** 适合年级 */
  suitable: string
  link?: string
  tags?: string[]
  description?: string
}

/** 大纲模板大类 */
export type OutlineKind = 'ppt' | 'paper' | 'proposal' | 'defense' | 'plan' | 'general'

/** 大纲单页 */
export interface OutlinePage {
  /** 从 1 开始 */
  index: number
  /** 页 / 章标题，非空 */
  heading: string
  /** 2~4 条要点，无缩进 */
  bullets: string[]
  /** 讲稿提示 */
  note?: string
  /** 建议停留秒数，PPT 类每页必填 */
  seconds?: number
  /** 页面结论，一句话 */
  claim?: string
  /** 论据，每条以 [S编号] 结尾 */
  evidence?: string[]
  /** 引用来源 URL，仅 http(s) */
  sources?: string[]
  /** 配图 / 图表建议 */
  visual?: string
}

/** 大纲卡片元信息 */
export interface OutlineMeta {
  kind: OutlineKind
  /** 稳定键：project/course/reading/defense/review/promo/paper/proposal/plan/general */
  template: string
  template_label: string
  /** === pages.length */
  page_count: number
  /** 各页 seconds 之和（无 seconds 的模板按 0 计） */
  total_seconds: number
  audience?: string
  /** 大纲来源：AI 代理生成或本地模板回退 */
  source?: 'ai' | 'local'
  /** 本次生成是否实际使用了联网检索 */
  search?: boolean
}

/** 大纲卡片 */
export interface OutlineCardData {
  type: 'outline'
  id: string
  title: string
  /** 大纲每一行 */
  content: string[]
  /** 完整可复制文本 */
  rawText: string
  pages?: OutlinePage[]
  meta?: OutlineMeta
  /** 服务端校验发现的问题，仅提示，不阻塞使用 */
  validation_issues?: string[]
}

/** 日程重复方式 */
export type EventRepeat = 'none' | 'daily' | 'weekly'

/** 日历事件（真正存在左侧的） */
export interface CalendarEvent {
  id: string
  title: string
  /** YYYY-MM-DD */
  date: string
  startTime?: string
  endTime?: string
  description?: string
  /** 可选颜色标记 */
  color?: string
  done?: boolean
  createdAt: number
  /** 重复方式，旧数据视为 'none' */
  repeat?: EventRepeat
  /** 提前多少分钟提醒，旧数据视为 10 */
  reminderMinutes?: number
  /** 重复实例共用的系列 ID */
  seriesId?: string
  /** 地点，最长 40 字 */
  location?: string
  /** 通勤时间（分钟），0~180 整数 */
  commuteMinutes?: number
}

/** 竞赛 Mock 数据 */
export interface CompetitionItem {
  id: string
  name: string
  time: string
  /** ['大一', '大二'] */
  suitable: string[]
  /** ['前端', 'Web'] */
  tags: string[]
  link: string
  description?: string
  /** 是否为用户导入的自定义竞赛 */
  custom?: boolean
}

/** 全量备份文件（六个本地存储键） */
export interface FullBackupFile {
  app: 'campusmate'
  version: 1
  exported_at: number
  data: {
    events: unknown
    chat: unknown
    favorites: unknown
    identity: unknown
    pomodoro: unknown
    competitions: unknown
  }
}

export type Theme = 'light' | 'dark'

export type MobilePanel = 'calendar' | 'tools' | null
/** 首页功能卡片点击后的动作 */
export interface FeaturePayload {
  prompt?: string
  action: 'prompt' | 'import' | 'stage'
  /** 对应的功能标识，用于工作台功能条高亮 */
  feature?: string
  /** 仅 action === 'stage' 时使用：直接打开的工作台页面 */
  stage?: StageKey
}

export type AppView = 'home' | 'workspace'
/** 中间舞台可展示的详情页 */
export type StageKey =
  | 'schedule'
  | 'todos'
  | 'cleanup'
  | 'competitions'
  | 'favorites'
  | 'outline'
  | 'data'
  | 'music'
  | 'insights'

export type CenterView = 'chat' | 'pomodoro' | 'stage'