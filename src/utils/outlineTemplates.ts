import type { OutlineCardData, OutlineKind, OutlinePage } from '@/types'
import { uid } from './id'
import { OUTLINE_LIBRARY, type LibraryScene, type LibrarySlide } from './outlineLibrary'

/** 关键页角色：领域化要点按角色追加到对应页 */
export type TemplateRole = 'background' | 'solution' | 'result'

export interface TemplatePage {
  heading: string
  bullets: string[]
  note?: string
  role?: TemplateRole
}

interface OutlineTemplate {
  /** 稳定键，写入 meta.template */
  template: string
  kind: OutlineKind
  label: string
  keywords: RegExp
  default_pages: number
  /** 每页默认秒数，PPT 类必填 */
  default_seconds?: number
  core: TemplatePage[]
  extras: TemplatePage[]
}

export type OutlineDomain = 'ai' | 'app' | 'research' | 'book' | 'event' | 'generic'

const TOPIC_MARK_RE = /主题\s*[是为：:]\s*([^\n，,。；;]+)/
const OLD_TITLE_RE = /^([^·\n]{1,40})\s*·\s*[^\n]*大纲/m
const PAGE_CN_RE = /(\d{1,2})\s*页/
const PAGE_EN_RE = /(\d{1,2})\s*pages?/i
const DURATION_RE = /(\d{1,3})\s*(分钟|min)/i
const AUDIENCE_RE = /(面向|给|向)\s*([\u4e00-\u9fa5A-Za-z0-9、]{2,12})/
const ADJUST_WORDS = ['换成', '改成', '改用', '调整为']
const OLD_PAGE_LINE_RE = /^[ \t]*P\d+[ \t]+.*$/gm
const OLD_INDENT_LINE_RE = /^[ \t]{2,}.*$/gm

/** 剥离指令词与标点，抽出主题；优先识别「主题是 / 标题行」中的主题 */
/** 显式主题只做轻度清洗，避免「数据结构」被拆成「数据 结构」 */
function tidyTopic(value: string): string {
  const text = value
    .replace(/[\u300a\u300b\u201c\u201d\u2018\u2019]/g, '')
    .replace(/\d+\s*(页|分钟|min)/gi, ' ')
    .replace(/[?？!！。，,、；;：:·]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return (text || '我的项目').slice(0, 26)
}

export function extractTopic(raw: string): string {
  const marked = raw.match(TOPIC_MARK_RE)
  if (marked?.[1].trim()) return tidyTopic(marked[1])

  const oldTitle = raw.match(OLD_TITLE_RE)
  if (oldTitle?.[1].trim()) return tidyTopic(oldTitle[1])

  let source = raw
  const fromDirective = ADJUST_WORDS.some((word) => raw.includes(word))

  // 只给了「换成课程展示模板」这类调整指令时，主题无从得知，回落到默认值
  if (fromDirective) source = ''

  let topic = source
    .replace(/[?？!！。]/g, ' ')
    .replace(
      /(帮我|请|麻烦|我想|我要|想要|给我|生成|写|做|出|一个|一份|一套|关于|的|大纲|提纲|PPT|ppt|幻灯片|演示文稿|论文结构|论文|开题报告|答辩稿|框架|目录|结构|模板|思路)/g,
      ' ',
    )
    .replace(/换成|改用|改成|调整为|页|分钟|min|prez|随便来个|来个|随便/gi, ' ')
    .replace(/\d+/g, ' ')
    .replace(/[\u300a\u300b\u201c\u201d\u2018\u2019]/g, ' ')
    .replace(/[，,、；;：:·\s]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  if (!topic) topic = '我的项目'
  if (topic.length > 26) topic = topic.slice(0, 26)
  return topic
}

/** 用主题填充页面占位符，`{{topic}}` 与旧格式 `{topic}` 都支持 */
function fill(text: string, topic: string): string {
  return text.replace(/\{\{topic\}\}/g, topic).replace(/\{topic\}/g, topic)
}

const DOMAIN_RULES: { domain: OutlineDomain; keywords: RegExp }[] = [
  { domain: 'ai', keywords: /AI|智能|助手|模型|算法|大模型/i },
  { domain: 'app', keywords: /小程序|App|网站|平台|系统|管理端/i },
  { domain: 'research', keywords: /论文|研究|实验|数据集|课题/ },
  { domain: 'book', keywords: /读书|书|作者|章节|原则/ },
  { domain: 'event', keywords: /社团|活动|招新|宣讲|比赛|讲座/ },
]

/** 按主题关键词推断内容领域，未命中为 generic */
export function inferDomain(topic: string): OutlineDomain {
  for (const rule of DOMAIN_RULES) {
    if (rule.keywords.test(topic)) return rule.domain
  }
  return 'generic'
}

/** 三个关键页角色对应的领域化要点，顺序为 background / solution / result */
const DOMAIN_BULLETS: Record<OutlineDomain, string[]> = {
  ai: ['数据来源与模型/算法选型', '关键指标：准确率 / 响应时间', '典型使用场景演示'],
  app: ['主要页面与交互路径', '并发量与性能目标', '上线与迭代节奏'],
  research: ['实验设计与评价指标', '数据来源与样本量', '结论与假设的对应关系'],
  book: ['核心论点与论证方式', '关键原文引用', '与同主题作品的差异'],
  event: ['参与人数与活动频次', '资源与预算', '往期效果与口碑'],
  generic: [],
}

const ROLE_INDEX: Record<TemplateRole, number> = {
  background: 0,
  solution: 1,
  result: 2,
}

const PROJECT: OutlineTemplate = {
  template: 'project',
  kind: 'ppt',
  label: '项目汇报 PPT 大纲',
  keywords: /项目|路演|竞赛|汇报|作品展示/,
  default_pages: 10,
  default_seconds: 45,
  core: [
    {
      heading: '封面',
      bullets: ['汇报主题：{{topic}}', '团队名称与汇报日期', '一句话结论先行'],
      note: '开场 15 秒讲清主题与团队，再抛出一句话结论。',
    },
    {
      heading: '汇报目标',
      bullets: ['本次汇报要讲清的 3 个问题', '希望评委记住的一句话'],
      note: '先把听众的注意力锚在结论上。',
    },
    {
      heading: '听众与场景',
      bullets: ['听众构成与关注点', '汇报时长与形式（线上 / 现场）'],
      note: '按听众关注点调整详略。',
    },
    {
      heading: '背景与痛点',
      role: 'background',
      bullets: ['目标用户与真实使用场景', '{{topic}}面临的三个具体痛点（配数据或截图）'],
      note: '用一个真实场景引出痛点，控制在 1 分钟内。',
    },
    {
      heading: '产品方案',
      role: 'solution',
      bullets: ['一句话定位：为谁解决什么问题', '{{topic}}的核心功能 1-3（每项配界面图）', '完整使用流程：从进入到产出结果'],
      note: '先讲定位再讲功能，功能只挑最亮的 3 个。',
    },
    {
      heading: '进展与成果',
      role: 'result',
      bullets: ['已完成功能清单', '{{topic}}的可量化数据：用户数、耗时、准确率', 'Demo 演示动线'],
      note: '成果用数字说话，Demo 提前演练一遍防出错。',
    },
    {
      heading: '技术实现',
      bullets: ['技术选型：前端 / 后端 / 数据', '系统架构图与关键模块', '遇到的技术难点与解法'],
      note: '架构图一页讲完，难点只挑 1 个深入讲。',
    },
    {
      heading: '计划与团队',
      bullets: ['下一阶段迭代计划', '团队分工与排期', '致谢与 Q&A'],
      note: '留 30 秒收尾，把提问引向你准备充分的方向。',
    },
  ],
  extras: [
    { heading: '用户调研', bullets: ['调研对象与样本量', '关键结论与需求优先级'], note: '只讲 2 条最有说服力的结论。' },
    { heading: '竞品对比', bullets: ['对比维度：功能 / 体验 / 成本', '我们的差异化优势'], note: '对比表加一句「所以我们的选择是」。' },
    { heading: '风险与应对', bullets: ['技术风险 / 进度风险 / 人员风险', '每类风险的应对预案'], note: '主动提风险显得可信，别等评委问。' },
    { heading: '里程碑', bullets: ['关键节点与交付物', '完成判定的依据'], note: '时间轴一页，讲清已完成与待完成。' },
    { heading: '商业模式', bullets: ['目标用户规模与获取渠道', '收入来源与定价思路'], note: '一页讲清项目怎么活下去。' },
    { heading: '数据与隐私', bullets: ['采集的字段与用途', '权限与脱敏策略'], note: '涉及用户数据时主动交代边界。' },
    { heading: '团队与分工', bullets: ['核心成员与各自专长', '校内外指导资源'], note: '分工讲结果，不讲过程。' },
    { heading: '复盘与迭代', bullets: ['上线后发现的三个问题', '下一版的优先级'], note: '复盘体现持续迭代能力。' },
  ],
}

const COURSE: OutlineTemplate = {
  template: 'course',
  kind: 'ppt',
  label: '课程展示 PPT 大纲',
  keywords: /课程|课堂|展示/,
  default_pages: 10,
  default_seconds: 45,
  core: [
    {
      heading: '课程信息',
      bullets: ['课程与主题：{{topic}}', '姓名 / 学号 / 指导教师', '展示日期'],
      note: '自我介绍 15 秒，讲清汇报范围。',
    },
    {
      heading: '学习目标',
      bullets: ['本课程要掌握的核心能力', '与专业方向的关联'],
      note: '把目标与后面的内容一一对应。',
    },
    {
      heading: '考核方式',
      bullets: ['平时 / 实验 / 期末占比', '评分维度与扣分点'],
      note: '先说清得分规则，听众才知道重点在哪。',
    },
    {
      heading: '课程内容背景',
      role: 'background',
      bullets: ['{{topic}}在课程体系中的位置', '前置知识与常见学习难点'],
      note: '用一张知识点地图交代来龙去脉。',
    },
    {
      heading: '章节框架',
      role: 'solution',
      bullets: ['{{topic}}的整体结构', '各章节之间的逻辑关系与递进'],
      note: '用一张结构图代替大段文字。',
    },
    {
      heading: '实践与成果',
      role: 'result',
      bullets: ['实验 / 作业 / 项目完成情况', '{{topic}}的可量化学习成果'],
      note: '突出做过的实验与踩过的坑。',
    },
    {
      heading: '重点内容',
      bullets: ['3-5 个核心知识点', '每个知识点配一个例子'],
      note: '一个知识点不超过 1 分钟，例子优于定义。',
    },
    {
      heading: '总结与参考资料',
      bullets: ['学习收获与方法总结', '推荐教材与延伸阅读'],
      note: '收尾 30 秒，给出 1-2 本参考书。',
    },
  ],
  extras: [
    { heading: '案例分析', bullets: ['一个完整的应用案例', '从问题到方案的推理过程'], note: '案例要能回扣前面的知识点。' },
    { heading: '常见误区', bullets: ['易错点 1-3', '对应的正确做法'], note: '误区容易引起共鸣，适合互动。' },
    { heading: '作业展示', bullets: ['作业样例与评分要点', '常见扣分项'], note: '展示一份优秀作业做对比。' },
    { heading: '疑难解答', bullets: ['高频问题与解答', '联系与答疑渠道'], note: '预留 1 分钟给提问。' },
    { heading: '课堂笔记方法', bullets: ['笔记结构与复习节奏', '如何整理错题'], note: '方法讲完可以现场示范一页。' },
    { heading: '学习资源', bullets: ['教材与公开课', '题库与实验平台'], note: '资源清单留给听众拍照。' },
    { heading: '小组协作', bullets: ['小组分工与协作方式', '协作中的沟通机制'], note: '协作讲流程，不点评组员。' },
    { heading: '自我评价', bullets: ['掌握较好与薄弱的部分', '下一步改进计划'], note: '自评要具体到章节。' },
  ],
}

const READING: OutlineTemplate = {
  template: 'reading',
  kind: 'ppt',
  label: '读书报告 PPT 大纲',
  keywords: /读书|书评|读后感|文献分享/,
  default_pages: 8,
  default_seconds: 40,
  core: [
    {
      heading: '书籍信息',
      bullets: ['本次分享：《{{topic}}》', '作者 / 出版社 / 出版年份'],
      note: '封面停 15 秒，交代为什么选这本书。',
    },
    {
      heading: '选书理由',
      bullets: ['为什么读这本书、在什么场景下读的', '读前的三个预期'],
      note: '理由要具体，避免「评分高」这种泛泛说法。',
    },
    {
      heading: '阅读方法',
      bullets: ['精读与略读的章节划分', '笔记与摘录方式'],
      note: '方法一页带过，重点在后面的观点。',
    },
    {
      heading: '内容主线',
      role: 'background',
      bullets: ['《{{topic}}》的整体结构与章节划分', '全书核心论点一句话'],
      note: '一句话概括全书，别念目录。',
    },
    {
      heading: '关键观点',
      role: 'solution',
      bullets: ['观点 1 与书中依据', '{{topic}}中最触动的一点', '观点 3 与个人思考'],
      note: '每个观点配一段原文或案例。',
    },
    {
      heading: '与其他书对比',
      role: 'result',
      bullets: ['同主题的 2 本书', '{{topic}}与它们的观点差异与互补'],
      note: '对比能让理解显得更立体。',
    },
    {
      heading: '个人启发',
      bullets: ['对学习 / 工作的影响', '准备如何实践'],
      note: '讲一个自己真实照做的例子。',
    },
    {
      heading: '推荐与评分',
      bullets: ['适合的读者', '评分与一句话推荐语'],
      note: '给出明确推荐或谨慎推荐。',
    },
  ],
  extras: [
    { heading: '精彩摘录', bullets: ['3 段原文摘录', '每段配一句解读'], note: '摘录不超过 30 字，方便读。' },
    { heading: '作者背景', bullets: ['作者经历与写作动机', '对理解全书的作用'], note: '背景一句话带过即可。' },
    { heading: '争议与局限', bullets: ['书中被质疑的观点', '放到今天是否仍成立'], note: '提出质疑能体现独立思考。' },
    { heading: '延伸阅读', bullets: ['同主题书单', '相关课程或文章'], note: '留到最后，作为加分项。' },
    { heading: '阅读计划', bullets: ['章节阅读顺序与用时', '复盘与输出安排'], note: '给听众一份可照抄的计划。' },
    { heading: '概念辨析', bullets: ['书中容易混淆的 2-3 组概念', '每组给出区分方法'], note: '现场用一个例子说明区别。' },
    { heading: '应用清单', bullets: ['可直接落地的 3 个做法', '每个做法的最小行动'], note: '清单要能当场记住。' },
    { heading: '讨论问题', bullets: ['3 个值得讨论的问题', '每个问题的不同立场'], note: '留一个问题和听众互动。' },
  ],
}

const DEFENSE: OutlineTemplate = {
  template: 'defense',
  kind: 'defense',
  label: '答辩稿大纲',
  keywords: /答辩|毕业设计|课设/,
  default_pages: 10,
  core: [
    {
      heading: '开场',
      bullets: ['各位老师好，我的课题是《{{topic}}》', '一句话说明研究问题'],
      note: '开场 30 秒，语速放慢。',
    },
    {
      heading: '汇报结构',
      bullets: ['本次答辩的 5 个部分与时间分配', '重点放在哪一部分'],
      note: '先说结构，让老师知道后面会听到什么。',
    },
    {
      heading: '选题依据',
      bullets: ['题目来源与个人兴趣点', '与课程 / 实习的关联'],
      note: '依据讲清楚，避免被认为选题随意。',
    },
    {
      heading: '研究背景',
      role: 'background',
      bullets: ['{{topic}}的现实痛点与为什么要做', '一组有说服力的数据'],
      note: '背景 1 分钟，数据要能溯源。',
    },
    {
      heading: '方案与创新点',
      role: 'solution',
      bullets: ['{{topic}}的核心思路一句话讲清', '与现有方案相比的 2-3 个差异'],
      note: '创新点 2 分钟，避免夸大。',
    },
    {
      heading: '结果与分析',
      role: 'result',
      bullets: ['{{topic}}的关键指标与对比结果', '结论是否支撑假设'],
      note: '结果 1.5 分钟，图表一页一张。',
    },
    {
      heading: '实现与演示',
      bullets: ['技术选型与架构', '现场演示动线（先做什么、再做什么）'],
      note: '演示 2 分钟，提前录屏兜底。',
    },
    {
      heading: '不足与展望',
      bullets: ['当前工作的局限', '后续改进方向'],
      note: '主动说不足，比被问出来更好。',
    },
  ],
  extras: [
    { heading: '相关工作', bullets: ['国内外研究现状', '本文的定位'], note: '只讲最相关的 3 篇。' },
    { heading: '实验设计', bullets: ['数据集与实验设置', '评价指标'], note: '准备一页备查即可。' },
    { heading: 'Q&A 预案', bullets: ['高频问题 1 + 回答要点', '高频问题 2 + 回答要点', '高频问题 3 + 回答要点'], note: '每题回答控制在 30 秒。' },
    { heading: '致谢', bullets: ['指导教师与团队', '结束语'], note: '结尾致谢 15 秒。' },
    { heading: '工作量说明', bullets: ['自己独立完成的模块', '代码行数与文档页数'], note: '用数字回答「做了多少」。' },
    { heading: '复现说明', bullets: ['环境与依赖版本', '一键复现的步骤'], note: '能当场演示复现最有说服力。' },
    { heading: '局限与反思', bullets: ['未解决的问题', '如果重做会怎么改'], note: '反思要落到具体点子上。' },
    { heading: '时间控制', bullets: ['每部分的时间预算', '超时后的取舍顺序'], note: '提前掐表演练两遍。' },
  ],
}

const REVIEW: OutlineTemplate = {
  template: 'review',
  kind: 'ppt',
  label: '需求评审 PPT 大纲',
  keywords: /评审|需求|产品/,
  default_pages: 8,
  default_seconds: 40,
  core: [
    {
      heading: '评审信息',
      bullets: ['本次评审：{{topic}}', '版本 / 评审时间 / 参与人'],
      note: '开场 30 秒说明本次评审要拍板的结论。',
    },
    {
      heading: '评审目标',
      bullets: ['本次要拍板的 3 个结论', '评审不通过会造成的影响'],
      note: '目标写清楚，会议才不会跑题。',
    },
    {
      heading: '结论先行',
      bullets: ['推荐方案与一句话理由', '需要与会者当场确认的点'],
      note: '先给答案，再讲推导。',
    },
    {
      heading: '需求背景',
      role: 'background',
      bullets: ['{{topic}}的业务目标与用户痛点', '本次要解决的问题范围'],
      note: '用数据说明为什么现在做。',
    },
    {
      heading: '功能范围',
      role: 'solution',
      bullets: ['{{topic}}本期必做功能', '本期不做功能（明确边界）'],
      note: '边界写清楚，减少会后扯皮。',
    },
    {
      heading: '验收标准',
      role: 'result',
      bullets: ['{{topic}}每个功能的验收条件', '性能 / 兼容性要求'],
      note: '验收条件要可判定。',
    },
    {
      heading: '排期与依赖',
      bullets: ['里程碑与提测时间', '外部依赖与风险'],
      note: '依赖项指定到人。',
    },
    {
      heading: '待确认问题',
      bullets: ['需要决策的问题清单', '责任人与时间'],
      note: '会议结束前逐条过一遍。',
    },
  ],
  extras: [
    { heading: '用户与场景', bullets: ['目标用户画像', '核心使用场景 1-3'], note: '场景用「用户 + 动作 + 目标」句式。' },
    { heading: '原型与交互', bullets: ['关键页面流程', '交互细节约定'], note: '原型不追求精细，流程要完整。' },
    { heading: '数据与埋点', bullets: ['核心指标定义', '埋点方案'], note: '指标口径一次讲清。' },
    { heading: '风险与备选方案', bullets: ['识别到的风险', '每个风险的备选方案'], note: '备选方案要能落地。' },
    { heading: '成本与资源', bullets: ['人力投入估算', '测试与运维资源'], note: '资源不足要当场提出来。' },
    { heading: '竞品参考', bullets: ['参考的 2 个竞品做法', '我们采纳与不采纳的部分'], note: '说明取舍理由更有说服力。' },
    { heading: '上线与灰度', bullets: ['灰度范围与观察指标', '回滚方案'], note: '回滚方案是评审必问项。' },
    { heading: '历史版本回顾', bullets: ['上一版的问题清单', '本版的针对性改进'], note: '用上一版数据支撑本版决策。' },
  ],
}

const PROMO: OutlineTemplate = {
  template: 'promo',
  kind: 'ppt',
  label: '活动宣讲 PPT 大纲',
  keywords: /宣讲|招新|社团|活动/,
  default_pages: 6,
  default_seconds: 35,
  core: [
    {
      heading: '社团介绍',
      bullets: ['社团名称：{{topic}}', '成立时间 / 规模 / 定位'],
      note: '开场 30 秒，用一句话说清社团特色。',
    },
    {
      heading: '我们能给你什么',
      bullets: ['技能、作品与人脉', '一学期能拿到的具体收获'],
      note: '收获要具体到能拿出什么东西。',
    },
    {
      heading: '活动节奏',
      bullets: ['每周固定活动时间', '一学年的重点活动'],
      note: '让同学判断自己时间是否合适。',
    },
    {
      heading: '我们做什么',
      role: 'background',
      bullets: ['{{topic}}的典型活动 1-3（配现场照片）', '成员在活动中的角色'],
      note: '照片比文字更有说服力。',
    },
    {
      heading: '加入方式',
      role: 'solution',
      bullets: ['{{topic}}的报名时间与入口', '面试 / 考核流程与准备建议'],
      note: '流程写清楚，降低报名门槛。',
    },
    {
      heading: '活动展示',
      role: 'result',
      bullets: ['{{topic}}的往期活动成果', '成员作品或获奖情况'],
      note: '成果只讲最亮眼的 2 个。',
    },
    {
      heading: '常见问题',
      bullets: ['没有基础可以加入吗', '时间投入大概多少'],
      note: '提前预判同学最担心的两点。',
    },
    {
      heading: '招新号召',
      bullets: ['报名二维码', '联系与截止时间'],
      note: '结尾再喊一次报名，给出明确动作。',
    },
  ],
  extras: [
    { heading: '成员故事', bullets: ['一位老成员的成长经历', '他的收获与建议'], note: '真实故事最能打动新生。' },
    { heading: '部门与分工', bullets: ['各部门职责', '适合什么类型的同学'], note: '帮助同学对号入座。' },
    { heading: '训练与培养', bullets: ['新人培训计划', '进阶路线与考核方式'], note: '强调零基础也能上手。' },
    { heading: '资源与支持', bullets: ['场地、设备与经费', '指导老师与校友资源'], note: '资源是很多同学的决策点。' },
    { heading: '往期口碑', bullets: ['成员评价摘录', '活动参与人数变化'], note: '用真实评价替代自夸。' },
    { heading: '时间投入', bullets: ['每周投入小时数', '考试周如何安排'], note: '坦诚讲投入，反而更可信。' },
    { heading: '报名指引', bullets: ['报名材料清单', '常见填写错误'], note: '现场把二维码投在大屏上。' },
    { heading: '联系我们', bullets: ['负责人与联系方式', '答疑群入口'], note: '留到最后，方便同学当场进群。' },
  ],
}

const PAPER: OutlineTemplate = {
  template: 'paper',
  kind: 'paper',
  label: '论文结构大纲',
  keywords: /论文|期刊/,
  default_pages: 8,
  core: [
    {
      heading: '题目与摘要',
      bullets: ['论文题目：{{topic}}', '研究问题、方法、主要结论、关键词'],
    },
    {
      heading: '研究定位',
      bullets: ['论文类型（应用研究 / 系统实现）', '目标期刊或答辩要求'],
    },
    {
      heading: '写作计划',
      bullets: ['各章节的完成时间', '初稿与送审节点'],
    },
    {
      heading: '绪论',
      role: 'background',
      bullets: ['{{topic}}的研究背景与意义', '国内外研究现状', '研究内容与技术路线'],
    },
    {
      heading: '系统设计',
      role: 'solution',
      bullets: ['{{topic}}的总体架构设计', '功能模块设计', '数据库 / 数据结构设计'],
    },
    {
      heading: '系统实现与测试',
      role: 'result',
      bullets: ['{{topic}}的关键功能实现', '测试方案与结果分析'],
    },
    {
      heading: '相关理论与技术基础',
      bullets: ['核心概念界定', '关键技术 / 理论基础'],
    },
    {
      heading: '需求分析',
      bullets: ['功能需求', '非功能需求', '可行性分析'],
    },
  ],
  extras: [
    { heading: '总结与展望', bullets: ['全文工作总结', '不足与改进方向'] },
    { heading: '参考文献', bullets: ['核心文献 5-10 篇', '引用格式规范'] },
    { heading: '致谢', bullets: ['指导教师与同学', '资助项目'] },
    { heading: '附录', bullets: ['核心代码或数据表', '调查问卷'] },
    { heading: '图表清单', bullets: ['关键图表与数据来源', '图表编号与引用规范'] },
    { heading: '创新点提炼', bullets: ['与已有工作的差异', '可验证的贡献'] },
    { heading: '审稿意见应对', bullets: ['常见审稿问题', '回应策略与补充实验'] },
    { heading: '查重与规范', bullets: ['查重率控制目标', '格式与引用检查清单'] },
  ],
}

const PROPOSAL: OutlineTemplate = {
  template: 'proposal',
  kind: 'proposal',
  label: '开题报告大纲',
  keywords: /开题|立项|课题/,
  default_pages: 8,
  core: [
    {
      heading: '课题名称',
      bullets: ['拟研究课题：{{topic}}', '研究方向与所属学科'],
    },
    {
      heading: '立项依据',
      bullets: ['为什么选这个题目', '前期调研与预实验结论'],
    },
    {
      heading: '个人基础',
      bullets: ['已修课程与已掌握技能', '已完成的准备工作'],
    },
    {
      heading: '研究背景与意义',
      role: 'background',
      bullets: ['{{topic}}的现实问题与行业痛点', '理论价值与应用价值'],
    },
    {
      heading: '研究目标与内容',
      role: 'solution',
      bullets: ['{{topic}}的总体目标', '具体研究内容（分 3 点）'],
    },
    {
      heading: '预期成果',
      role: 'result',
      bullets: ['{{topic}}的预期成果：论文 / 系统 / 专利', '成果的考核指标'],
    },
    {
      heading: '国内外研究现状',
      bullets: ['国外研究进展', '国内研究进展', '现有研究的空白点'],
    },
    {
      heading: '研究方法与技术路线',
      bullets: ['文献研究 / 实验 / 原型开发', '技术路线图与关键步骤'],
    },
  ],
  extras: [
    { heading: '进度安排', bullets: ['第 1-2 周：资料收集与方案确定', '第 3-6 周：核心功能实现', '第 7-9 周：测试与优化', '第 10-12 周：论文撰写与答辩准备'] },
    { heading: '可行性分析', bullets: ['技术可行性', '时间与资源可行性'] },
    { heading: '重点文献清单', bullets: ['3-5 篇必读文献', '数据来源与获取方式'] },
    { heading: '风险与应对', bullets: ['主要风险', '应对措施'] },
    { heading: '经费预算', bullets: ['设备与软件支出', '调研与差旅支出'] },
    { heading: '指导教师建议', bullets: ['导师提出的修改点', '已采纳与未采纳的理由'] },
    { heading: '成果转化', bullets: ['可落地的应用场景', '可能的合作方'] },
    { heading: '自查清单', bullets: ['开题材料是否齐全', '格式与模板检查'] },
  ],
}

const PLAN: OutlineTemplate = {
  template: 'plan',
  kind: 'plan',
  label: '学习计划大纲',
  keywords: /计划|规划|复习|备考/,
  default_pages: 6,
  core: [
    {
      heading: '目标拆解',
      bullets: ['总目标：{{topic}}', '可量化的阶段目标（周 / 月）'],
    },
    {
      heading: '起点评估',
      bullets: ['当前基础与可用时间', '影响进度的现实约束'],
    },
    {
      heading: '优先级排序',
      bullets: ['必须完成的核心任务', '可以延后的次要任务'],
    },
    {
      heading: '现状盘点',
      role: 'background',
      bullets: ['{{topic}}目前的掌握程度', '薄弱环节（按优先级排序）'],
    },
    {
      heading: '任务清单',
      role: 'solution',
      bullets: ['{{topic}}的输入任务：听课 / 阅读 / 刷题', '输出任务：笔记 / 项目 / 模拟测试'],
    },
    {
      heading: '检查点与复盘',
      role: 'result',
      bullets: ['{{topic}}的每周复盘：完成率、卡点、下周调整', '阶段测评与计划修正'],
    },
    {
      heading: '时间安排',
      bullets: ['每周固定投入时段', '工作日 vs 周末的任务分配'],
    },
    {
      heading: '资料与工具',
      bullets: ['教材、题库、课程', '笔记与时间管理工具'],
    },
  ],
  extras: [
    { heading: '风险与调整', bullets: ['容易中断的环节', '补救方案'] },
    { heading: '激励与监督', bullets: ['阶段性奖励', '找同伴互相监督'] },
    { heading: '每日节奏', bullets: ['早中晚三段任务分配', '碎片时间的利用方式'] },
    { heading: '复习方法', bullets: ['间隔重复与自测频率', '错题整理方式'] },
    { heading: '健康与作息', bullets: ['睡眠与运动安排', '防止连续熬夜的规则'] },
    { heading: '进度看板', bullets: ['看板字段与更新频率', '可视化方式'] },
    { heading: '阶段奖励', bullets: ['里程碑与对应奖励', '奖励的兑现方式'] },
    { heading: '复盘模板', bullets: ['本周完成率与卡点记录', '下周三项调整'] },
  ],
}

const GENERAL: OutlineTemplate = {
  template: 'general',
  kind: 'general',
  label: '通用内容大纲',
  keywords: /$^/,
  default_pages: 6,
  core: [
    {
      heading: '主题与目标',
      bullets: ['本次主题：{{topic}}', '希望达成的 2-3 个具体结果'],
    },
    {
      heading: '范围与边界',
      bullets: ['包含哪些内容', '明确不包含哪些内容'],
    },
    {
      heading: '关键假设',
      bullets: ['前提条件与依赖', '如果假设不成立怎么办'],
    },
    {
      heading: '背景与现状',
      role: 'background',
      bullets: ['{{topic}}为什么现在做、已有的基础', '同类做法的现状'],
    },
    {
      heading: '核心内容拆解',
      role: 'solution',
      bullets: ['{{topic}}的第一部分：概念与范围', '第二部分：关键方法', '第三部分：案例或数据'],
    },
    {
      heading: '实施步骤',
      role: 'result',
      bullets: ['{{topic}}的步骤 1：资料收集与调研', '步骤 2：方案设计与验证', '步骤 3：落地执行与产出'],
    },
    {
      heading: '风险与应对',
      bullets: ['时间不足 / 资料缺失 / 技术难点', '对应的解决思路'],
    },
    {
      heading: '总结与下一步',
      bullets: ['本次要交付的成果', '下一步计划'],
    },
  ],
  extras: [
    { heading: '参考资料', bullets: ['关键资料清单', '可借鉴的案例'] },
    { heading: '分工与协作', bullets: ['角色与职责', '沟通机制'] },
    { heading: '时间线', bullets: ['关键节点与截止时间', '缓冲时间安排'] },
    { heading: '成本与资源', bullets: ['人力与时间成本', '需要的外部支持'] },
    { heading: '质量标准', bullets: ['交付物清单', '合格与不合格的判定'] },
    { heading: '沟通计划', bullets: ['汇报频率与对象', '问题升级路径'] },
    { heading: '复盘要点', bullets: ['做对了什么', '下次要避免什么'] },
    { heading: '备选方案', bullets: ['主方案与备选方案', '切换方案的触发条件'] },
  ],
}

/** 按契约顺序排列；general 作为最后兜底 */
const TEMPLATES: OutlineTemplate[] = [
  PROJECT,
  COURSE,
  READING,
  DEFENSE,
  REVIEW,
  PROMO,
  PAPER,
  PROPOSAL,
  PLAN,
]

const BROAD_PPT_RE = /ppt|幻灯片|演示文稿|prez/i

const AUDIENCE_PAGE_SPECS: { match: RegExp; page: TemplatePage }[] = [
  {
    match: /评委|老师/,
    page: {
      heading: '创新点与工作量',
      bullets: ['与同类工作的差异', '你独立完成的部分与工作量', '可验证的量化结果'],
      note: '评委最关心「新在哪、做了多少、能否复现」。',
    },
  },
  {
    match: /投资人|客户/,
    page: {
      heading: '价值与回报',
      bullets: ['用户价值与付费意愿', '成本结构与增长路径', '下一阶段资金用途'],
      note: '先讲价值，再讲成本。',
    },
  },
  {
    match: /同学/,
    page: {
      heading: '上手与参与',
      bullets: ['参与方式与门槛', '能获得什么', '时间投入'],
      note: '给同学一个明确的参与动作。',
    },
  },
]

/** 按受众插入 0~2 页专属页；kind 预留给后续按模板类型细化 */
export function audiencePages(audience: string | undefined, kind: OutlineKind): TemplatePage[] {
  void kind
  if (!audience) return []
  return AUDIENCE_PAGE_SPECS.filter((spec) => spec.match.test(audience))
    .map((spec) => spec.page)
    .slice(0, 2)
}

/** 页数不足时的补齐页，seq 保证任意两页不相同 */
export function deepDivePage(topic: string, seq: number): TemplatePage {
  return {
    heading: `深入 ${topic}（${seq}）`,
    bullets: [`围绕${topic}的关键细节 ${seq * 2 - 1}`, `对应的数据、案例或结论 ${seq * 2}`],
    note: `这是第 ${seq} 页补充，控制在 30 秒内。`,
  }
}

/** 去掉主题描述段，避免主题中的词干扰模板命中 */
function stripTopicSegment(raw: string): string {
  return raw.replace(/主题\s*[是为：:]\s*[^，,。；;\n]*/g, ' ')
}

/** 去掉历史大纲正文（页码行与缩进要点），只保留标题行与新指令 */
function dropOldBody(raw: string): string {
  const head = raw.replace(OLD_PAGE_LINE_RE, ' ').replace(OLD_INDENT_LINE_RE, ' ')
  return head === raw ? raw : head
}

function resolveTemplate(raw: string): OutlineTemplate {
  const body = dropOldBody(raw)

  // 「换成 XX 模板」这类指令本身点名了模板，优先按它匹配
  let last = -1
  for (const word of ADJUST_WORDS) last = Math.max(last, body.lastIndexOf(word))
  if (last >= 0) {
    const tail = body.slice(last)
    const tailHit = TEMPLATES.find((item) => item.keywords.test(tail))
    if (tailHit) return tailHit
  }

  const source = stripTopicSegment(body)
  const hit = TEMPLATES.find((item) => item.keywords.test(source))
  if (hit) return hit
  return BROAD_PPT_RE.test(source) ? PROJECT : GENERAL
}

function resolvePageCount(raw: string, fallback: number): number {
  // 中英文两种写法同时出现时，取位置靠前的那个数字
  const source = dropOldBody(raw)
  const matched = [source.match(PAGE_CN_RE), source.match(PAGE_EN_RE)]
    .filter((item): item is RegExpMatchArray => item !== null)
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))[0]
  if (!matched) return fallback
  const value = Number(matched[1])
  if (!Number.isFinite(value) || value <= 0) return fallback
  return Math.min(30, Math.max(5, value))
}

function resolveDurationMinutes(raw: string): number | null {
  const matched = dropOldBody(raw).match(DURATION_RE)
  if (!matched) return null
  const value = Number(matched[1])
  if (!Number.isFinite(value) || value <= 0) return null
  return value
}

function resolveAudience(raw: string): string | undefined {
  const matched = dropOldBody(raw).match(AUDIENCE_RE)
  return matched ? matched[2] : undefined
}

/** 组装模板页：按 target 挑选 core/extras，补足页交给 deepDivePage */
function pickTemplatePages(template: OutlineTemplate, count: number): TemplatePage[] {
  const { core, extras } = template

  if (count >= core.length) {
    return [...core, ...extras.slice(0, count - core.length)]
  }
  // 页数不足时保留首两页与末两页，中间按需截取
  const middle = core.slice(2, core.length - 2).slice(0, Math.max(0, count - 4))
  return [...core.slice(0, 2), ...middle, ...core.slice(-2)].slice(0, count)
}

function renderPage(page: TemplatePage, index: number, topic: string, domain: OutlineDomain): OutlinePage {
  const heading = fill(page.heading, topic).trim() || `第 ${index + 1} 页`
  const bullets = page.bullets.map((bullet) => fill(bullet, topic))

  if (page.role) {
    const extra = DOMAIN_BULLETS[domain][ROLE_INDEX[page.role]]
    if (extra && bullets.length < 4 && !bullets.includes(extra)) bullets.push(extra)
  }

  const note = page.note ? fill(page.note, topic) : undefined
  return note ? { index: index + 1, heading, bullets, note } : { index: index + 1, heading, bullets }
}

function composePages(
  template: OutlineTemplate,
  target: number,
  topic: string,
  audience: string | undefined,
  domain: OutlineDomain,
): OutlinePage[] {
  const audienceAdds = audiencePages(audience, template.kind)
  const templateCount = Math.max(4, target - audienceAdds.length)

  let picked = pickTemplatePages(template, templateCount)

  if (audienceAdds.length > 0) {
    // 插在 core 最后一页之前，保持受众页紧跟主体内容
    const insertAt = Math.min(Math.max(picked.length - 1, 0), Math.max(template.core.length - 1, 0))
    picked = [...picked.slice(0, insertAt), ...audienceAdds, ...picked.slice(insertAt)]
  }

  let seq = 1
  while (picked.length < target) {
    picked.push(deepDivePage(topic, seq))
    seq += 1
  }
  picked = picked.slice(0, target)

  const pages = picked.map((page, index) => renderPage(page, index, topic, domain))

  if (audience) {
    const last = pages[pages.length - 1]
    last.note = `面向${audience}，重点讲与${audience}最相关的一到两点。`
  }
  return pages
}

/** 指定时长时按页均分（余数给最后一页），否则用模板默认秒数 */
function applySeconds(pages: OutlinePage[], template: OutlineTemplate, minutes: number | null): void {
  if (minutes !== null) {
    const total = minutes * 60
    const count = pages.length
    const per = Math.round(total / count)
    pages.forEach((page, index) => {
      page.seconds = index === count - 1 ? total - per * (count - 1) : per
    })
    return
  }
  if (template.default_seconds) {
    pages.forEach((page) => {
      page.seconds = template.default_seconds
    })
  }
  pages.forEach((page) => {
    if (!page.seconds) page.seconds = 40
  })
}

/** ---- 本地细节注入：把用户输入里的技术栈 / 数据 / 用户 / 创新 / 风险写进对应页 ---- */
export interface OutlineDetails {
  tech: string[]
  metrics: string[]
  users: string[]
  innovations: string[]
  risks: string[]
}

const DETAIL_SEGMENT_RE = /[，,；;。\n（）()]/
const DETAIL_TECH_RE =
  /Vue|React|Node|Python|Java|Go|MySQL|Redis|Docker|API|SDK|小程序|App|Web|前端|后端|数据库|模型|算法|框架/i
const DETAIL_METRIC_RE = /\d+(\.\d+)?\s*(%|万|亿|人|名|次|秒|分钟|小时|天|周|元|单|个|页|项|户)/
const DETAIL_USERS_RE = /用户|同学|学生|老师|客户|评委|投资人/
const DETAIL_INNOVATION_RE = /创新|亮点|差异|首创|独特|优势/
const DETAIL_RISK_RE = /风险|难点|挑战|不足|瓶颈|隐患/
const DETAIL_DIRECTIVE_RE = /^(生成|帮我|请|写|做|一份|一个|大纲|提纲|PPT|ppt|模板)/
const DETAIL_EXCLUDE_RE = /^(面向|主题|细节|时长|页数)/

function pickSegments(segments: string[], test: RegExp, skip?: RegExp): string[] {
  const picked: string[] = []
  for (const rawSegment of segments) {
    if (picked.length >= 4) break
    const original = rawSegment.trim()
    const segment = original
      .replace(/^(补充)?细节\s*[：:]\s*/, '')
      .replace(/^(技术栈|用户|数据|创新点|难点|风险|项目)\s*[：:]?\s*/, '')
    if (!original || original.length < 3) continue
    if (segment.length < 2) continue
    // 指令/排除用去前缀后的文本判断（"细节：…" 不应被当成排除词）
    if (DETAIL_DIRECTIVE_RE.test(segment)) continue
    if (DETAIL_EXCLUDE_RE.test(segment)) continue
    if (/^\d+$/.test(original)) continue
    if (!test.test(original)) continue
    if (skip && skip.test(original)) continue
    const line = segment.slice(0, 32)
    if (!picked.includes(line)) picked.push(line)
  }
  return picked
}

export function extractDetails(raw: string): OutlineDetails {
  const segments = raw.split(DETAIL_SEGMENT_RE)
  return {
    tech: pickSegments(segments, DETAIL_TECH_RE),
    metrics: pickSegments(segments, DETAIL_METRIC_RE, /\d+\s*(页|分钟|min)\s*$/),
    users: pickSegments(segments, DETAIL_USERS_RE),
    innovations: pickSegments(segments, DETAIL_INNOVATION_RE),
    risks: pickSegments(segments, DETAIL_RISK_RE),
  }
}

function detailTargets(heading: string, details: OutlineDetails): string[] {
  if (/背景|痛点|问题|现状/.test(heading)) return [...details.users, ...details.metrics]
  if (/方案|实现|技术|架构|路线|方法|核心|内容|章节|框架/.test(heading))
    return [...details.tech, ...details.innovations]
  if (/创新|总结|展望/.test(heading)) return [...details.innovations, ...details.risks]
  if (/成果|结果|数据|进展|验证|效果/.test(heading)) return [...details.metrics, ...details.innovations]
  if (/风险|难点|挑战|应对|不足/.test(heading)) return [...details.risks]
  return []
}

/** 每页一句话结论：讲的时候先说它，再用要点支撑 */
function claimFor(heading: string, topic: string, details: OutlineDetails): string {
  if (/封面|标题/.test(heading)) return `用一句话说明「${topic}」解决什么问题`
  if (/背景|痛点|现状|问题/.test(heading)) {
    const who = details.users[0] ?? details.metrics[0]
    return who ? `目标用户（${who}）的需求已被验证` : `「${topic}」的核心痛点已明确`
  }
  if (/用户调研|市场调查|调研/.test(heading)) return '用样本与数据说明需求真实存在'
  if (/竞品|对比/.test(heading)) return '与 2~3 个同类方案对比，说明差异'
  if (/阅读方法|内容主线|关键观点/.test(heading)) return '用 3 个关键观点串起全书主线'
  if (/误区|易错/.test(heading)) return '列出 3 个最容易犯的错误与正确做法'
  if (/作业|评分/.test(heading)) return '用样例说明评分标准与常见扣分点'
  if (/重点|知识点/.test(heading)) return '本页只讲 2~3 个最关键的知识点'
  if (/考核/.test(heading)) return '说明考核构成与得分要点'
  if (/案例/.test(heading)) return '用一个完整案例走通从问题到方案的路径'
  if (/课题名称|项目名称/.test(heading)) return '用一句话说明研究对象与要解决的问题'
  if (/立项依据/.test(heading)) return '用政策、痛点与空白说明为什么值得做'
  if (/研究内容|研究点/.test(heading)) return '把大问题拆成 3 个可执行的研究点'
  if (/技术路线|研究路线/.test(heading)) return '用一张路线图说明每一步做什么、产出什么'
  if (/进度|排期|时间安排/.test(heading)) return '用甘特图说明关键节点与里程碑'
  if (/预期成果|成果清单/.test(heading)) return '列出可验收的成果（论文/软著/样机/报告）'
  if (/经费|预算/.test(heading)) return '说明钱花在哪、对应产出是什么'
  if (/需求评审|评审/.test(heading)) return '先给评审结论，再列待确认项与风险'
  if (/社团介绍|我们是谁/.test(heading)) return '用一句话说明社团是谁、做什么'
  if (/能给你什么|获得什么/.test(heading)) return '列出 3 个具体收益，让人愿意加入'
  if (/怎么加入|参与方式|加入方式/.test(heading)) return '给出明确的加入步骤与时间节点'
  if (/活动安排|活动设计|活动流程/.test(heading)) return '用时间线说明活动流程与分工'
  if (/方案|实现|技术|架构|核心|内容|章节|框架/.test(heading)) {
    return details.tech[0]
      ? `方案以 ${details.tech[0]} 实现「${topic}」的核心流程`
      : `方案覆盖「${topic}」的关键流程`
  }
  if (/创新/.test(heading)) {
    return details.innovations[0]
      ? `差异点：${details.innovations[0]}`
      : `「${topic}」与同类方案的差异已说清`
  }
  if (/成果|结果|数据|进展|验证|效果/.test(heading)) {
    const metric =
      details.metrics.find((item) => /秒|分钟|小时|%|降到|提升|下降|减少|增长/.test(item)) ??
      details.metrics[0]
    return metric ? `用数据证明效果：${metric}` : `用可量化数据证明「${topic}」的效果`
  }
  if (/风险|难点|挑战|应对|不足/.test(heading)) {
    return details.risks[0] ? `已识别难点：${details.risks[0]}` : '主要风险已识别并有应对'
  }
  if (/团队|分工/.test(heading)) return '说明谁负责什么、如何协作'
  if (/致谢|Q&A|问答/.test(heading)) return '致谢并留出提问时间'
  if (/汇报目标|学习目标|课程信息|书籍信息|选书理由/.test(heading))
    return `用 1~2 句话交代${heading}，让听众知道接下来听什么`
  if (/听众|受众|场景/.test(heading)) return '先明确听众是谁、他们最关心什么'
  if (/总结|展望|计划|参考/.test(heading)) return `总结「${topic}」的结论与下一步`
  return `本页说明：${heading}`
}

/** 配图建议：让每页知道该放什么图，而不是只有文字 */
function visualFor(heading: string): string {
  if (/封面/.test(heading)) return '项目 Logo + 一句话定位'
  if (/背景|痛点|现状|问题/.test(heading)) return '用户痛点场景截图或流程图'
  if (/用户调研|市场调查|调研/.test(heading)) return '问卷截图 + 样本分布图'
  if (/竞品|对比/.test(heading)) return '功能对比矩阵'
  if (/阅读方法|内容主线|关键观点/.test(heading)) return '书中结构图或摘录卡片'
  if (/误区|易错/.test(heading)) return '错误 vs 正确对照表'
  if (/作业|评分/.test(heading)) return '样例作品截图 + 评分表'
  if (/重点|知识点/.test(heading)) return '知识结构图'
  if (/考核/.test(heading)) return '考核占比饼图'
  if (/案例/.test(heading)) return '案例流程图或界面截图'
  if (/课题名称|项目名称/.test(heading)) return '题目 + 一句话定位'
  if (/立项依据/.test(heading)) return '政策文件截图 + 痛点数据'
  if (/研究内容|研究点/.test(heading)) return '研究点结构图'
  if (/技术路线|研究路线/.test(heading)) return '技术路线图'
  if (/进度|排期|时间安排/.test(heading)) return '甘特图'
  if (/预期成果|成果清单/.test(heading)) return '成果清单表'
  if (/经费|预算/.test(heading)) return '预算表或占比饼图'
  if (/需求评审|评审/.test(heading)) return '评审结论表'
  if (/社团介绍|我们是谁/.test(heading)) return '社团活动照片墙'
  if (/能给你什么|获得什么/.test(heading)) return '3 个价值卡片'
  if (/怎么加入|参与方式|加入方式/.test(heading)) return '报名流程图 + 二维码'
  if (/活动安排|活动设计|活动流程/.test(heading)) return '活动时间线'
  if (/方案|实现|技术|架构|核心|内容|章节|框架/.test(heading)) return '系统架构图或关键界面截图'
  if (/创新/.test(heading)) return '与同类方案的对比表'
  if (/成果|结果|数据|进展|验证|效果/.test(heading)) return '折线图或柱状图：关键指标变化'
  if (/风险|难点|挑战|应对|不足/.test(heading)) return '风险矩阵或应对时间线'
  if (/团队|分工/.test(heading)) return '团队分工表或排期甘特图'
  if (/致谢|Q&A|问答/.test(heading)) return '致谢页 + 联系方式二维码'
  if (/汇报目标|学习目标|课程信息|书籍信息|选书理由/.test(heading))
    return '3 个问题清单 + 一句话结论'
  if (/听众|受众|场景/.test(heading)) return '听众画像或场景照片'
  if (/总结|展望|计划|参考/.test(heading)) return '未来 3 个月路线图'
  return `${heading}相关的图表或截图`
}

/** 从输入里提取具体功能名，如「功能：对话问答、日程管理、竞赛推荐」 */
export function extractModules(raw: string): string[] {
  const hit = raw.match(/(?:核心)?(?:功能|模块|能力|特性)\s*[：:是为]\s*([^。；;\n]+)/)
  if (!hit) return []
  return hit[1]
    .split(/[、，,；;/\s]+/)
    .map((part) => part.trim())
    .filter((part) => /^[\u4e00-\u9fa5]{2,8}$/.test(part))
    .slice(0, 4)
}

/** 用具体功能名替换方案页的「核心功能 1-3」占位 */
function applyModules(pages: OutlinePage[], modules: string[], topic: string): void {
  if (!modules.length) return
  const label = `${topic} 的核心功能：${modules.join('、')}`
  for (const page of pages) {
    if (!/方案|实现|核心|内容|章节|框架/.test(page.heading)) continue
    const index = page.bullets.findIndex((bullet) => /核心功能|功能 1-3|核心内容|知识点/.test(bullet))
    if (index >= 0) {
      page.bullets[index] = label
      return
    }
    if (page.bullets.length < 4) {
      page.bullets.unshift(label)
    } else {
      page.bullets[page.bullets.length - 1] = label
    }
    return
  }
}

/** 给每页补上 claim / visual，让卡片有「结论」和「配图建议」 */
export function applyInsights(
  pages: OutlinePage[],
  details: OutlineDetails,
  topic: string,
): void {
  for (const page of pages) {
    page.claim = page.claim ?? claimFor(page.heading, topic, details)
    page.visual = page.visual ?? visualFor(page.heading)
  }
}

/** 细节优先进入对应页；每页最多 2 条细节，总条数不超过 4，与已有要点去重 */
export function applyDetails(pages: OutlinePage[], details: OutlineDetails, topic: string): void {
  void topic
  for (const page of pages) {
    const extras = detailTargets(page.heading, details).slice(0, 2)
    if (!extras.length) continue
    const merged = [...extras, ...page.bullets].filter(
      (item, index, list) => list.indexOf(item) === index,
    )
    page.bullets = merged.slice(0, 4)
  }
}

/** 短时长精简要点，长时长补充展开提示 */
function applyDurationTrim(pages: OutlinePage[]): number {
  const total = pages.reduce((sum, page) => sum + (page.seconds ?? 0), 0)
  if (total < 300) {
    for (const page of pages) page.bullets = page.bullets.slice(0, 2)
  }
  if (pages.length > 0 && total / pages.length > 90) {
    for (const page of pages) {
      page.note = page.note ? `${page.note} 可补一个案例或数据展开。` : '可补一个案例或数据展开。'
    }
  }
  return total
}

function flattenPages(pages: OutlinePage[]): string[] {
  const lines: string[] = []
  for (const page of pages) {
    lines.push(`P${page.index} ${page.heading}`)
    for (const bullet of page.bullets) lines.push(`    ${bullet}`)
    if (page.note) lines.push(`    ${page.note}`)
  }
  return lines
}

/** 命中资料库场景：title / alias 精确命中优先，泛词不抢现有模板 */
function resolveLibraryScene(raw: string): LibraryScene | null {
  const compact = raw
    .replace(/\s+/g, '')
    .replace(/生成|帮我|请|写|做|一份|一个|大纲|提纲|PPT|ppt|幻灯片|演示文稿|模板/g, '')
  if (!compact) return null

  let best: { scene: LibraryScene; score: number } | null = null
  for (const scene of OUTLINE_LIBRARY) {
    let score = 0
    if (compact.includes(scene.title.replace(/\s+/g, ''))) score = 12
    for (const alias of scene.aliases) {
      if (compact.includes(alias.replace(/\s+/g, ''))) score = Math.max(score, 14)
    }
    if (score > 0 && (!best || score > best.score)) best = { scene, score }
  }
  // 「答辩稿 / 竞赛答辩」这类没带具体别名的，落到竞赛答辩
  if (!best && /答辩/.test(compact)) {
    const defense = OUTLINE_LIBRARY.find((scene) => scene.id === 'OUT-02')
    if (defense) best = { scene: defense, score: 6 }
  }
  return best?.scene ?? null
}

/** 页数不足/超出时，从库骨架里均匀取页，保留首尾 */
function pickLibrarySlides(slides: LibrarySlide[], target: number): LibrarySlide[] {
  if (slides.length <= target) return slides
  const keep = new Set<number>()
  keep.add(0)
  keep.add(slides.length - 1)
  const step = (slides.length - 1) / Math.max(1, target - 1)
  for (let i = 0; i < target; i += 1) keep.add(Math.round(i * step))
  return [...keep].sort((a, b) => a - b).map((index) => slides[index])
}

/** 用库骨架组装页面，并保留 40 秒/页的默认讲法 */
function composeLibraryPages(
  scene: LibraryScene,
  target: number,
  topic: string,
  minutes: number | null,
): OutlinePage[] {
  const picked = pickLibrarySlides(scene.slides, target)
  const pages: OutlinePage[] = picked.map((slide, position) => {
    const bullets = slide.bullets.slice(0, 4)
    if (position === 0 && !bullets.some((bullet) => bullet.includes(topic))) {
      bullets.unshift(`汇报主题：${topic}`)
    }
    return {
      index: position + 1,
      heading: slide.heading,
      bullets,
      ...(slide.note ? { note: slide.note } : {}),
      visual: slide.visual,
      seconds: 40,
    }
  })

  let seq = 1
  while (pages.length < target) {
    const extra = deepDivePage(topic, seq)
    seq += 1
    pages.push({
      index: pages.length + 1,
      heading: extra.heading,
      bullets: extra.bullets,
      ...(extra.note ? { note: extra.note } : {}),
      seconds: 40,
    })
  }

  if (minutes && minutes > 0) {
    const total = minutes * 60
    const each = Math.max(15, Math.round(total / pages.length))
    pages.forEach((page) => {
      page.seconds = each
    })
    const last = pages[pages.length - 1]
    last.seconds = Math.max(15, total - each * (pages.length - 1))
  }
  return pages
}

/** 结构化大纲：pages / meta 为准，content / rawText 保持旧格式兼容 */
export function buildOutline(raw: string): OutlineCardData {
  const topic = extractTopic(raw)
  const audience = resolveAudience(raw)
  const details = extractDetails(raw)
  const minutes = resolveDurationMinutes(raw)
  const modules = extractModules(raw)
  const library = resolveLibraryScene(raw)

  let pages: OutlinePage[]
  let kind: OutlineKind
  let templateKey: string
  let templateLabel: string

  if (library) {
    pages = composeLibraryPages(library, resolvePageCount(raw, library.pages), topic, minutes)
    kind = library.id === 'OUT-02' || library.id === 'OUT-05' ? 'defense' : 'ppt'
    templateKey = library.id.toLowerCase()
    templateLabel = library.title
  } else {
    const template = resolveTemplate(raw)
    const domain = inferDomain(topic)
    pages = composePages(
      template,
      resolvePageCount(raw, template.default_pages),
      topic,
      audience,
      domain,
    )
    kind = template.kind
    templateKey = template.template
    templateLabel = template.label
    applySeconds(pages, template, minutes)
  }

  applyDetails(pages, details, topic)
  applyModules(pages, modules, topic)
  applyInsights(pages, details, topic)
  const totalSeconds = applyDurationTrim(pages)

  const title = `${topic} · ${templateLabel}`
  const content = flattenPages(pages)

  return {
    type: 'outline',
    id: uid('outline'),
    title,
    content,
    rawText: `${title}\n\n${content.join('\n')}`,
    pages,
    meta: {
      kind,
      template: templateKey,
      template_label: templateLabel,
      page_count: pages.length,
      total_seconds: totalSeconds,
      ...(audience ? { audience } : {}),
    },
  }
}

export interface OutlineQuickTemplate {
  label: string
  prompt: string
  kind: OutlineKind
}

export const OUTLINE_QUICK_TEMPLATES: OutlineQuickTemplate[] = [
  { label: '项目 PPT', prompt: '生成一个项目汇报PPT大纲，主题是校园智能学习助手', kind: 'ppt' },
  { label: '课程展示', prompt: '生成一份课程展示PPT大纲，主题是数据结构课程设计，12页', kind: 'ppt' },
  { label: '读书报告', prompt: '生成一份读书报告PPT大纲，主题是《人月神话》，10页', kind: 'ppt' },
  { label: '答辩稿', prompt: '生成一份答辩稿大纲，主题是我的课程设计项目，面向评委', kind: 'defense' },
  { label: '需求评审', prompt: '生成一份产品需求评审PPT大纲，主题是校园二手交易平台', kind: 'ppt' },
  { label: '活动宣讲', prompt: '生成一份社团招新宣讲PPT大纲，主题是编程社团', kind: 'ppt' },
  { label: '论文结构', prompt: '生成一份论文结构大纲，主题是基于 Vue 的校园助手系统', kind: 'paper' },
  { label: '开题报告', prompt: '写一个开题报告大纲，主题是大学生时间管理小程序', kind: 'proposal' },
]

export const OUTLINE_TEMPLATE_HINTS: string[] = [
  '换成课程展示模板',
  '改成 12 页',
  '面向评委',
  '加一页风险预案',
  '换成读书报告模板',
]