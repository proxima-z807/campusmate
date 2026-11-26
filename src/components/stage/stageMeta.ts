import type { StageKey } from '@/types'

/** 导航图标键：侧栏导航条与舞台顶部条共用 */
export type StageIconKey =
  | 'calendar'
  | 'check'
  | 'broom'
  | 'timer'
  | 'music'
  | 'trophy'
  | 'star'
  | 'outline'
  | 'upload'
  | 'table'
  | 'shield'
  | 'chart'

export const STAGE_META: Record<StageKey, { title: string; desc: string }> = {
  schedule: { title: '日程管理', desc: '月历、待办与清理' },
  todos: { title: '今日待办', desc: '勾选完成，按日期跳转' },
  cleanup: { title: '批量清理', desc: '按时间段删除日程' },
  competitions: { title: '竞赛库', desc: '27 项赛事速查' },
  favorites: { title: '我的收藏', desc: '已收藏的赛事' },
  outline: { title: '大纲模板', desc: '10 类汇报结构' },
  data: { title: '数据管理', desc: '导入、备份与恢复' },
  music: { title: '轻音乐', desc: '本地曲库，可切歌' },
  insights: { title: '学习洞察', desc: '专注热力图与完成率' },
}

export const STAGE_ICON: Record<StageKey, StageIconKey> = {
  schedule: 'calendar',
  todos: 'check',
  cleanup: 'broom',
  competitions: 'trophy',
  favorites: 'star',
  outline: 'outline',
  data: 'upload',
  music: 'music',
  insights: 'chart',
}

/** 24×24 viewBox 的描边路径，未知键由调用方回退为圆点 */
export const ICON_PATHS: Record<StageIconKey, string[]> = {
  calendar: [
    'M4.5 7.5h15',
    'M8 4.5v3M16 4.5v3',
    'M5.5 5.5h13A1.5 1.5 0 0 1 20 7v11a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18V7a1.5 1.5 0 0 1 1.5-1.5Z',
  ],
  check: ['M5 12.5 9.5 17 19 7.5'],
  broom: [
    'M4.5 7h15',
    'M9.5 7V5.5A1.5 1.5 0 0 1 11 4h2a1.5 1.5 0 0 1 1.5 1.5V7',
    'M6.5 7l.8 12.2A1.8 1.8 0 0 0 9.1 21h5.8a1.8 1.8 0 0 0 1.8-1.8L17.5 7',
  ],
  timer: ['M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z', 'M12 9.5V13l2.5 1.8', 'M9 2.8h6'],
  music: [
    'M9 17.5V6.2l10-2v11.3',
    'M9 17.5a2.4 2.4 0 1 1-4.8 0 2.4 2.4 0 0 1 4.8 0Z',
    'M19 15.5a2.4 2.4 0 1 1-4.8 0 2.4 2.4 0 0 1 4.8 0Z',
  ],
  trophy: [
    'M8 4.5h8v4a4 4 0 0 1-8 0v-4Z',
    'M12 12.5V16',
    'M9 20h6',
    'M8 6H4.5v1.5a3 3 0 0 0 3 3M16 6h3.5v1.5a3 3 0 0 1-3 3',
  ],
  star: ['M12 4l2.6 5.2 5.7.8-4.1 4 1 5.7-5.2-2.7-5.2 2.7 1-5.7-4.1-4 5.7-.8L12 4Z'],
  outline: ['M6.5 3.5h6.5l4.5 4.5v12.5h-11Z', 'M13 3.5V8h4.5', 'M9 12.5h6M9 16h4'],
  upload: ['M12 16.5V5', 'M8 9l4-4 4 4', 'M4.5 15.5V19h15v-3.5'],
  table: ['M4.5 6.5h15v11h-15Z', 'M4.5 11h15', 'M10 6.5v11'],
  shield: [
    'M12 3.5l7 2.6v5.4c0 4-2.9 7.2-7 8.5-4.1-1.3-7-4.5-7-8.5V6.1L12 3.5Z',
    'M9 12l2.1 2.1L15 10.2',
  ],
  chart: ['M4.5 19.5h15', 'M7.5 16V10', 'M12 16V6.5', 'M16.5 16v-4'],
}