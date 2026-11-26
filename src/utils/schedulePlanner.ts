import type { ScheduleCardData } from '@/types'
import { addDays, formatDate, startOfWeek } from './dateParser'
import { uid } from './id'

interface DailyTask {
  title: string
  start: string
  end: string
  description: string
}

interface PlanTheme {
  match: RegExp
  label: string
  tasks: DailyTask[]
}

const THEMES: PlanTheme[] = [
  {
    match: /考研/,
    label: '考研备考',
    tasks: [
      { title: '考研数学 · 高数强化', start: '19:00', end: '20:30', description: '极限与导数专题 + 20 道真题' },
      { title: '考研英语 · 阅读精读', start: '19:00', end: '20:30', description: '2 篇真题阅读 + 长难句拆解' },
      { title: '专业课 · 章节精读', start: '19:00', end: '20:40', description: '课本一章 + 思维导图整理' },
      { title: '考研政治 · 选择题', start: '19:00', end: '20:00', description: '一节网课 + 30 道选择题' },
      { title: '本周错题复盘', start: '19:00', end: '20:30', description: '整理错题本，标记二刷题目' },
    ],
  },
  {
    match: /四级|六级|英语|雅思|托福/,
    label: '英语冲刺',
    tasks: [
      { title: '英语 · 高频词 50 个', start: '07:30', end: '08:10', description: '新词 50 + 昨日复习' },
      { title: '英语 · 听力精听', start: '19:00', end: '20:00', description: '一套听力真题 + 逐句跟读' },
      { title: '英语 · 阅读限时训练', start: '19:00', end: '20:20', description: '2 篇阅读，控制在 20 分钟内' },
      { title: '英语 · 写作模板', start: '19:00', end: '20:00', description: '背 1 个模板 + 手写 1 篇' },
      { title: '英语 · 真题模拟', start: '19:00', end: '21:00', description: '完整一套真题，限时完成' },
    ],
  },
  {
    match: /前端|web|项目|比赛|竞赛|开发/,
    label: '前端进阶',
    tasks: [
      { title: '前端 · CSS 布局专项', start: '19:00', end: '20:30', description: 'Flex / Grid 布局练习 3 个页面' },
      { title: '前端 · JavaScript 核心', start: '19:00', end: '20:30', description: '闭包、原型、异步，各 5 道手写题' },
      { title: '前端 · Vue 组件实战', start: '19:00', end: '20:40', description: '实现一个可复用列表组件' },
      { title: '项目实战 · 功能开发', start: '19:00', end: '21:00', description: '完成一个完整业务模块' },
      { title: '项目复盘 · 代码整理', start: '19:00', end: '20:00', description: '重构 + 写 README + 截图归档' },
    ],
  },
  {
    match: /建模|数模|数学/,
    label: '数学建模',
    tasks: [
      { title: '建模 · 评价类模型', start: '19:00', end: '20:30', description: '层次分析法 + TOPSIS 代码实现' },
      { title: '建模 · 预测类模型', start: '19:00', end: '20:30', description: '回归与时间序列，跑通一个案例' },
      { title: '建模 · 优化类模型', start: '19:00', end: '20:40', description: '线性规划与启发式算法' },
      { title: '建模 · 论文写作', start: '19:00', end: '21:00', description: '按国赛模板写一篇完整论文' },
      { title: '建模 · 真题演练', start: '19:00', end: '20:30', description: '选一年真题做思路拆解' },
    ],
  },
  {
    match: /期末|考试|复习/,
    label: '期末复习',
    tasks: [
      { title: '高等数学 · 章节复习', start: '19:00', end: '20:30', description: '公式梳理 + 课后题重做' },
      { title: '数据结构 · 专题突破', start: '19:00', end: '20:30', description: '树与图，手写 3 道算法题' },
      { title: '大学英语 · 词汇与阅读', start: '19:00', end: '20:00', description: '高频词 + 2 篇阅读' },
      { title: '专业核心课 · 笔记复盘', start: '19:00', end: '20:40', description: '整理课堂笔记，补全知识框架' },
      { title: '本周错题与自测', start: '19:00', end: '20:30', description: '错题重做 + 一套小测' },
    ],
  },
]

/** 生成一周学习计划卡片（周一到周六） */
export function buildWeeklyPlan(raw: string, base: Date = new Date()): ScheduleCardData[] {
  const theme = THEMES.find((t) => t.match.test(raw)) ?? THEMES[0]
  const monday = startOfWeek(base)

  const cards: ScheduleCardData[] = theme.tasks.map((task, index) => ({
    type: 'schedule',
    id: uid('sch'),
    title: task.title,
    date: formatDate(addDays(monday, index)),
    startTime: task.start,
    endTime: task.end,
    description: task.description,
    status: 'pending',
  }))

  cards.push({
    type: 'schedule',
    id: uid('sch'),
    title: `${theme.label} · 周复盘与模拟测试`,
    date: formatDate(addDays(monday, 5)),
    startTime: '09:30',
    endTime: '11:00',
    description: '统计完成率，找出卡点，调整下周计划',
    status: 'pending',
  })

  return cards
}

export function planThemeLabel(raw: string): string {
  return (THEMES.find((t) => t.match.test(raw)) ?? THEMES[0]).label
}