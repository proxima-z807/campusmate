/** 成就计算：纯函数，根据专注/日程/收藏/复盘数据推导 6 枚固定徽章 */

export type AchievementId =
  | 'streak7'
  | 'pomodoroDay4'
  | 'todosCleared'
  | 'favorites3'
  | 'review5'
  | 'focusWeek300'

export interface Achievement {
  id: AchievementId
  title: string
  desc: string
  icon: 'streak' | 'pomodoro' | 'check' | 'star' | 'pen' | 'chart'
  unlocked: boolean
  progress: number // 0..100
}

export interface AchievementInput {
  streakDays: number
  maxPomodoroInDay: number
  todosClearedToday: number
  favoriteCount: number
  reviewCount: number
  weekMinutes: number
}

function safeNumber(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0
}

/** 目标制进度：达到目标即 100%，否则按比例取整 */
function targetProgress(value: number, target: number): number {
  const v = safeNumber(value)
  if (v >= target) return 100
  return Math.max(0, Math.min(100, Math.round((v / target) * 100)))
}

interface AchievementSpec {
  id: AchievementId
  title: string
  desc: string
  icon: Achievement['icon']
  value: number
  target: number
}

export function computeAchievements(input: AchievementInput): Achievement[] {
  const specs: AchievementSpec[] = [
    {
      id: 'streak7',
      title: '连续专注 7 天',
      desc: '连续 7 天完成专注',
      icon: 'streak',
      value: safeNumber(input?.streakDays),
      target: 7,
    },
    {
      id: 'pomodoroDay4',
      title: '单日 4 个番茄',
      desc: '一天内完成 4 个番茄钟',
      icon: 'pomodoro',
      value: safeNumber(input?.maxPomodoroInDay),
      target: 4,
    },
    {
      id: 'favorites3',
      title: '收藏 3 个赛事',
      desc: '收藏 3 个心仪赛事',
      icon: 'star',
      value: safeNumber(input?.favoriteCount),
      target: 3,
    },
    {
      id: 'review5',
      title: '记录 5 条专注复盘',
      desc: '写下 5 条专注复盘',
      icon: 'pen',
      value: safeNumber(input?.reviewCount),
      target: 5,
    },
    {
      id: 'focusWeek300',
      title: '本周专注 300 分钟',
      desc: '本周累计专注满 300 分钟',
      icon: 'chart',
      value: safeNumber(input?.weekMinutes),
      target: 300,
    },
  ]

  const achievements: Achievement[] = specs.map((spec) => {
    const progress = targetProgress(spec.value, spec.target)
    return {
      id: spec.id,
      title: spec.title,
      desc: spec.desc,
      icon: spec.icon,
      unlocked: progress >= 100,
      progress,
    }
  })

  // 「今日清空待办」：完成 >=1 项即解锁，进度按完成数线性到 100%
  const todosCleared = Math.max(0, Math.round(safeNumber(input?.todosClearedToday)))
  const todosAchievement: Achievement = {
    id: 'todosCleared',
    title: '今日清空待办',
    desc: '完成今天的全部待办',
    icon: 'check',
    unlocked: todosCleared >= 1,
    progress: Math.min(100, todosCleared * 100),
  }

  // 固定顺序：streak7 · pomodoroDay4 · todosCleared · favorites3 · review5 · focusWeek300
  return [
    achievements[0],
    achievements[1],
    todosAchievement,
    achievements[2],
    achievements[3],
    achievements[4],
  ]
}