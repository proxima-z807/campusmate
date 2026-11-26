export type Intent = 'schedule' | 'competition' | 'outline' | 'chat'

const OUTLINE_RE = /大纲|提纲|ppt|幻灯片|演示稿|演示文稿|论文结构|开题|答辩|框架|目录|思维导图|写作思路/i
const COMPETITION_RE = /比赛|竞赛|赛事|大赛|活动|资料|证书|蓝桥|挑战杯|互联网\+|acm|icpc|大创|建模|数模/i
const SCHEDULE_RE =
  /安排|日程|提醒|日历|计划|复习|预习|截止|deadline|ddl|考试|上课|课表|作业|会议|约|打卡|今天|明天|后天|周[一二三四五六日天]|下周|这周|本周|上午|下午|晚上|点/

/** 规则式意图识别：大纲 > 竞赛 > 日程 > 闲聊 */
export function detectIntent(raw: string): Intent {
  const text = raw.trim()
  if (!text) return 'chat'
  if (OUTLINE_RE.test(text)) return 'outline'
  if (COMPETITION_RE.test(text)) return 'competition'
  if (SCHEDULE_RE.test(text)) return 'schedule'
  return 'chat'
}

/** 大纲的调整类指令：换模板 / 改页数 / 加页 / 指定受众 */
export function isOutlineAdjust(raw: string): boolean {
  return /换成|改用|改成|调整为|加一页|多一页|再加一页|面向(评委|老师|同学|投资人|客户|面试官)/.test(
    raw,
  )
}

/** 是否属于「帮我安排这周计划」这类批量排期 */
export function isWeeklyPlan(raw: string): boolean {
  return /(这周|本周|下周|一周|七天|7天|每天|每日)/.test(raw) && /(复习|计划|安排|规划|冲刺|备考)/.test(raw)
}
export type ChatCommand = 'data-info' | 'today-brief' | 'week-brief' | 'stats'

const DATA_INFO_RE =
  /数据.*(保存|存储|丢|同步|备份|隐私|安全)|localStorage|存(到|在)哪|保存(到|在)?哪|会不会丢|备份|隐私/
const STATS_RE = /统计|完成率|多少项|总数|做了多少/
const WEEK_BRIEF_RE = /(这周|本周|一周).*(安排|日程|要做什么)|本周安排/
const TODAY_BRIEF_RE = /(今天|今日).*(安排|日程|要做什么|待办|有什么)/

/** 数据化问句识别：按 data-info > stats > week-brief > today-brief 顺序首个命中即返回 */
export function detectCommand(raw: string): ChatCommand | null {
  const text = raw.trim()
  if (!text) return null
  // 明确在要大纲时，不让数据化问句抢占（如「数据结构课程设计PPT大纲」）
  if (OUTLINE_RE.test(text) && !isOutlineAdjust(text)) return null
  if (DATA_INFO_RE.test(text)) return 'data-info'
  if (STATS_RE.test(text)) return 'stats'
  if (WEEK_BRIEF_RE.test(text)) return 'week-brief'
  if (TODAY_BRIEF_RE.test(text)) return 'today-brief'
  return null
}