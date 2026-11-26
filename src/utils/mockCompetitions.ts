import type { CompetitionCardData, CompetitionItem } from '@/types'

export const COMPETITIONS: CompetitionItem[] = [
  {
    id: 'cmp-internet',
    name: '中国国际大学生创新大赛（原"互联网+"大赛）',
    time: '校赛 8-9月 · 省赛 9-10月 · 国赛 10-11月（报名8月上旬-9月下旬）',
    suitable: ['大一', '大二', '大三'],
    tags: ['创新创业', '综合'],
    link: 'https://cy.ncss.cn',
    description: '级别：国赛A类/最高含金量；主办：教育部等部委；全球性创新创业大赛，以"商业计划书+路演答辩"比拼项目创新性、商业性和团队实力，分高教主赛道、红旅赛道、产业命题等；备注：竞赛榜单首位赛事，保研/评优认可度极高；建议用大创项目或课程成果孵化项目参赛',
  },
  {
    id: 'cmp-tzb',
    name: '"挑战杯"全国大学生课外学术科技作品竞赛（"大挑"）',
    time: '校赛 11-12月 · 省赛 次年4-5月 · 国赛 6月提交作品、下半年现场决赛',
    suitable: ['大二', '大三'],
    tags: ['创新创业', '综合'],
    link: 'https://www.tiaozhanbei.net',
    description: '级别：国赛A类/最高含金量；主办：共青团中央、中国科协、教育部；大学生科技创新"奥林匹克"，比拼学术论文、科技发明制作、社会调查报告等"硬科技"作品，聚焦AI、集成电路、新能源等前沿领域；备注：奇数年办"大挑"（学术科技作品）、偶数年办"小挑"（创业计划竞赛），隔年交替',
  },
  {
    id: 'cmp-tzb-cy',
    name: '"挑战杯"中国大学生创业计划竞赛（"小挑"）',
    time: '校赛 3-5月 · 省赛 5-6月 · 国赛 9-11月',
    suitable: ['大二', '大三'],
    tags: ['创新创业', '综合'],
    link: 'https://www.tiaozhanbei.net',
    description: '级别：国赛A类；主办：共青团中央等；聚焦创业计划与商业实践，比拼项目商业模式与落地性，分科技创新、乡村振兴、社会治理等组别；备注：偶数年举办；适合有创业项目或商业构想的学生',
  },
  {
    id: 'cmp-dachuang',
    name: '全国大学生创新创业训练计划（"大创"）',
    time: '校赛 申报评审 3-4月 · 省赛 审核推荐 4-5月 · 国赛 结题验收与年会展示（立项次年）',
    suitable: ['大一', '大二'],
    tags: ['创新创业', '综合'],
    link: 'https://cy.ncss.cn',
    description: '级别：国家级项目（非竞赛，含年会展示）；主办：教育部高等教育司；立项制科研训练项目，分创新训练、创业训练、创业实践三类，产出论文、专利、软著等成果，是挑战杯/国创赛的项目孵化池；备注：严格说是项目不是竞赛，但几乎是本科生科研入门第一站，强烈推荐大一申请',
  },
  {
    id: 'cmp-lanqiao',
    name: '蓝桥杯全国软件和信息技术专业人才大赛',
    time: '校赛 （线上）12月 · 省赛 4月 · 国赛 6月中上旬（报名10-12月）',
    suitable: ['大一', '大二', '大三', '大四'],
    tags: ['算法编程', 'IT', '设计'],
    link: 'https://dasai.lanqiao.cn',
    description: '级别：国赛B类/参赛规模大；主办：工业和信息化部人才交流中心；分软件赛（C/C++、Java、Python、Web应用开发）、电子赛、人工智能赛、视觉艺术设计赛、数字科技创新赛等，个人赛为主，比拼编程与信息技术能力；备注：覆盖2100+高校、获奖面较大，适合作为大学第一张竞赛证书；前端/Web方向可选软件赛-Web应用开发科目',
  },
  {
    id: 'cmp-icpc',
    name: 'ACM-ICPC国际大学生程序设计竞赛 & CCPC中国大学生程序设计竞赛',
    time: '校赛 、校内选拔 3-9月 · 省赛 /网络预选赛 8-10月 · 国赛 区域赛/全国赛 10-11月',
    suitable: ['大一', '大二', '大三'],
    tags: ['算法编程'],
    link: 'https://icpc.pku.edu.cn',
    description: '级别：国际顶级/国赛A类；主办：ACM / 各高校承办（北大等）；三人一队、5小时现场解决10余道算法题，是大学生编程与算法能力的最高舞台；备注：持续训练型竞赛，需长期刷题（力扣/牛客/Codeforces），对实习、保研帮助极大',
  },
  {
    id: 'cmp-gplt',
    name: '中国高校计算机大赛（C4）',
    time: '校赛 校内选拔/天梯赛报名 12-3月 · 省赛 选拔 4-5月（视赛项） · 国赛 决赛 5-8月（视赛项）',
    suitable: ['大一', '大二', '大三', '大四'],
    tags: ['算法编程', 'AI', '大数据', '移动应用'],
    link: 'https://www.c4coding.cn',
    description: '级别：国赛B类；主办：全国高校计算机教育研究会等；含团体程序设计天梯赛、大数据挑战赛、移动应用创新赛、网络技术挑战赛、人工智能创意赛五个赛项；备注：天梯赛为团体排位赛、氛围好；想练移动端/Web开发可打移动应用创新赛和网络技术挑战赛',
  },
  {
    id: 'cmp-baidu',
    name: '百度之星·程序设计大赛',
    time: '校赛 线上初赛 5-6月 · 省赛 线上复赛 6-7月 · 国赛 8月',
    suitable: ['大一', '大二', '大三', '大四'],
    tags: ['算法编程', 'AI'],
    link: 'https://star.baidu.com',
    description: '级别：企业级/行业认可；主办：百度公司；老牌编程赛事，题目偏算法与工程结合，优胜者可获百度实习绿色通道及奖金；备注：免费参赛、以线上为主，可与ACM训练结合',
  },
  {
    id: 'cmp-4c',
    name: '中国大学生计算机设计大赛（4C）',
    time: '校赛 3-4月 · 省赛 5-6月 · 国赛 7-8月',
    suitable: ['大一', '大二', '大三'],
    tags: ['Web', '软件开发', '数媒', 'AI', '大数据'],
    link: 'https://jsjds.blcu.edu.cn',
    description: '级别：国赛A类（榜单内）；主办：教育部高校计算机类教指委等；分软件应用与开发（Web/网站/管理信息系统）、微课与教学辅助、物联网、大数据、人工智能、数媒动漫与游戏、计算机音乐创作等大类，以作品提交+答辩为主；备注：类别多、覆盖面广，前端网页、小软件、动画视频均可报名，综合性最强的大学生计算机赛事之一',
  },
  {
    id: 'cmp-cnsoftbei',
    name: '"中国软件杯"大学生软件设计大赛',
    time: '校赛 线上报名选题 3-6月 · 省赛 初赛评审 6-7月 · 国赛 8月',
    suitable: ['大二', '大三'],
    tags: ['软件开发', 'Web', 'AI'],
    link: 'https://www.cnsoftbei.com',
    description: '级别：国赛B类/企业命题；主办：工业和信息化部等；企业（华为、百度、京东等）出真实赛题，学生组队完成软件系统开发与答辩，赛题多为AI应用、云服务、Web平台类；备注：题目即企业真实需求，获奖对求职大厂加分明显；适合有项目开发经验的团队',
  },
  {
    id: 'cmp-huawei-ict',
    name: '华为ICT大赛',
    time: '校赛 院校报名 9-11月 · 省赛 /区域赛 11-12月 · 国赛 全球总决赛 次年3-5月',
    suitable: ['大一', '大二', '大三', '大四'],
    tags: ['网络', '云', 'AI'],
    link: 'https://e.huawei.com',
    description: '级别：国际性/行业认可；主办：华为技术有限公司；考察网络、云、计算、AI等ICT技术理论与实操（eNSP模拟器/真机实验），分网络、云、AI等多个赛道；备注：报名免费，获奖对进入华为产业链企业就业有帮助；大一开始学HCIA即可备赛',
  },
  {
    id: 'cmp-fwwb',
    name: '中国大学生服务外包创新创业大赛',
    time: '校赛 /报名 11月-次年1月 · 省赛 区域赛 3-4月 · 国赛 5-6月',
    suitable: ['大一', '大二', '大三', '大四'],
    tags: ['软件', '创新创业'],
    link: 'https://www.fwwb.org.cn',
    description: '级别：国赛A类（榜单内）；主办：教育部、商务部等；分创业实践类与创新研究类，企业出题（发包命题），涵盖软件开发、AI、数字化设计等方向，做项目+答辩；备注：命题多来自真实企业需求，文理科均可组队，获奖比例相对较高',
  },
  {
    id: 'cmp-craic',
    name: '中国机器人及人工智能大赛',
    time: '校赛 3-4月 · 省赛 4-6月 · 国赛 决赛 6-8月',
    suitable: ['大二', '大三'],
    tags: ['AI', '机器人'],
    link: 'https://www.caai.org.cn',
    description: '级别：国赛A类（榜单内）；主办：中国人工智能学会；含机器人足球、无人驾驶、AI创新应用、机器人任务挑战等赛项，比拼机器人控制与智能算法；备注：适合自动化、计算机、机械专业；可与睿抗RAICOM等机器人赛事搭配参加',
  },
  {
    id: 'cmp-mcm',
    name: '高教社杯全国大学生数学建模竞赛（国赛CUMCM）',
    time: '校赛 校内培训与选拔 5-8月 · 省赛 各赛区（省）评审 9-10月（无独立省赛环节） · 国赛 评审出奖 10-11月（比赛为9月第二个周四起72小时）',
    suitable: ['大一', '大二', '大三'],
    tags: ['数学建模', '数据分析'],
    link: 'https://www.mcm.edu.cn',
    description: '级别：国赛A类/最经典；主办：中国工业与应用数学学会；三人一队72小时解决一道开放性实际问题（A/B/C题），完成建模、编程求解与英文摘要论文写作；备注：2026年比赛时间9月10-13日；各赛区评审后推荐国奖，含金量极高、保研通用',
  },
  {
    id: 'cmp-mcm-icm',
    name: '美国大学生数学建模竞赛（MCM/ICM）',
    time: '校赛 无校赛（校内自行组队培训 11-1月） · 国赛 全球统一线上赛 1-2月（72/96小时）',
    suitable: ['大一', '大二', '大三', '大四'],
    tags: ['数学建模', '英语'],
    link: 'https://www.comap.com',
    description: '级别：国际赛；主办：美国数学及其应用联合会COMAP；全英文完成建模论文，题型A-F（连续、离散、大数据、运筹、环境、政策），评Outstanding/Finalist/Meritorious等奖项；备注：备赛与国赛可共用；适合英语+建模双强的团队，大一即可尝试',
  },
  {
    id: 'cmp-math',
    name: '全国大学生数学竞赛（CMC）',
    time: '校赛 校内初选 9-10月 · 省赛 预赛（省赛）10-11月 · 国赛 决赛 次年3-4月',
    suitable: ['大一', '大二'],
    tags: ['数学基础'],
    link: 'https://www.cms.org.cn',
    description: '级别：国赛B类；主办：中国数学会；考察高等数学/线性代数深度（非数学类）与数学分析/高等代数（数学类），是数学功底型笔试竞赛；备注：适合数学基础好、想以竞赛证明学习能力的学生',
  },
  {
    id: 'cmp-3chuang',
    name: '全国大学生电子商务"三创赛"（创新、创意及创业挑战赛）',
    time: '校赛 10-12月 · 省赛 次年3-4月 · 国赛 6-8月',
    suitable: ['大一', '大二', '大三', '大四'],
    tags: ['电商', '经济管理', '创新创业'],
    link: 'https://www.3chuang.net',
    description: '级别：国赛A类（榜单内）；主办：教育部高校电商教指委；围绕电商模式创新完成项目策划、运营与路演，含常规赛道与直播电商等实战赛道；备注：经管类学生竞赛首选之一，门槛低、组队灵活，大一直接上手',
  },
  {
    id: 'cmp-chinassc',
    name: '全国大学生市场调查与分析大赛',
    time: '校赛 9-11月 · 省赛 12月-次年3月 · 国赛 4-5月',
    suitable: ['大一', '大二', '大三'],
    tags: ['经济', '数据分析'],
    link: 'https://www.chinassc.org',
    description: '级别：国赛A类（榜单内）；主办：教育部统计学教指委、中国商业统计学会；完成"调查方案+问卷设计+数据分析+调研报告"全流程，统计知识与商业洞察并重；备注：经管、统计、社会学科性价比最高的竞赛之一，可直接将课程作业升级为参赛作品',
  },
  {
    id: 'cmp-neccs',
    name: '"外研社·国才杯""理解当代中国"全国大学生外语能力大赛',
    time: '校赛 9-10月 · 省赛 10-11月 · 国赛 12月',
    suitable: ['大一', '大二', '大三', '大四'],
    tags: ['外语', '文科'],
    link: 'https://ucc.fltrp.com',
    description: '级别：国赛A类（榜单内）；主办：外语教学与研究出版社；含英语演讲、写作、阅读及多语种赛道，考查语言综合能力与跨文化表达能力；备注：文科生核心赛事；演讲赛道适合表达力强、台风好的同学',
  },
  {
    id: 'cmp-ada',
    name: '全国大学生广告艺术大赛（大广赛）',
    time: '校赛 3-5月 · 省赛 5-6月 · 国赛 评审与颁奖 7-9月',
    suitable: ['大一', '大二', '大三', '大四'],
    tags: ['设计', '广告文创'],
    link: 'https://www.sun-ada.net',
    description: '级别：国赛A类（榜单内）；主办：教育部高教司指导、高校广告学教指委；企业真题命题，产出平面海报、视频、策划案、广播、互动类等广告作品；备注：参赛人数最多的设计类赛事，作品可直接丰富个人作品集，艺术传媒专业必打',
  },
  {
    id: 'cmp-ncda',
    name: '未来设计师·全国高校数字艺术设计大赛（NCDA）',
    time: '校赛 校内报名 12月-次年3月 · 省赛 评选 4-5月 · 国赛 评审 6-7月',
    suitable: ['大一', '大二', '大三', '大四'],
    tags: ['设计', '数字艺术'],
    link: 'https://www.ncda.org.cn',
    description: '级别：国赛B类；主办：工业和信息化部人才交流中心；数字媒体、视觉传达、UI/UX、动画、游戏美术、虚拟现实等设计作品比拼；备注：与大广赛互补，交互设计/UI方向同学的首选',
  },
  {
    id: 'cmp-chengtu',
    name: '全国大学生先进成图技术与产品信息建模创新大赛（成图大赛）',
    time: '校赛 校内选拔 3-4月 · 省赛 4-5月 · 国赛 7月',
    suitable: ['大一', '大二'],
    tags: ['设计', '工程制图'],
    link: 'http://www.chengtudasai.com',
    description: '级别：国赛B类；主办：中国高等教育学会等；考察工程制图、三维建模（CAD/SolidWorks/Revit等）与BIM应用技能，含手工绘图与计算机建模；备注：机械、土建、建筑类学生的建模基本功赛事',
  },
  {
    id: 'cmp-nuedc',
    name: '全国大学生电子设计竞赛（电赛/TI杯）',
    time: '校赛 校内培训与选拔 3-7月 · 省赛 赛区（省）测评 8月 · 国赛 综合测评与评审 8-10月',
    suitable: ['大二', '大三'],
    tags: ['电子', '嵌入式', '硬件'],
    link: 'https://nuedc.xjtu.edu.cn',
    description: '级别：国赛A类/最硬核；主办：教育部、工业和信息化部；四天三夜完成一个电子系统作品（控制、电源、信号、仪器仪表等类题），软硬件结合、动手能力要求极高；备注：电子信息类专业最高水平赛事；单年国赛、双年专题赛交替，具体以当年通知为准',
  },
  {
    id: 'cmp-smartcar',
    name: '全国大学生智能汽车竞赛',
    time: '校赛 3-5月 · 省赛 分赛区比赛 6-7月 · 国赛 7-8月',
    suitable: ['大一', '大二', '大三'],
    tags: ['电子', '控制', '嵌入式'],
    link: 'https://smartcar.cdstm.cn',
    description: '级别：国赛A类（榜单内）；主办：教育部高校自动化类教指委；制作循迹/竞速/创意类智能小车，涉及嵌入式开发、控制算法、传感器融合与机械调校；备注：全国规模最大的大学生科技竞赛之一，动手能力提升极快',
  },
  {
    id: 'cmp-ciscn',
    name: '全国大学生信息安全竞赛（CISCN）',
    time: '校赛 校内选拔 4-5月 · 省赛 线上初赛（分区）5-6月 · 国赛 7-8月',
    suitable: ['大二', '大三'],
    tags: ['网络安全', 'Web安全'],
    link: 'https://www.ciscn.cn',
    description: '级别：国赛A类（榜单内）；主办：教育部高教司、中央网信办指导；CTF夺旗赛形式：Web漏洞、逆向工程、密码学、二进制Pwn、Misc，另设创新作品实践赛道；备注：网络安全方向国家级标杆赛事；建议先在校CTF社团/平台训练再参赛',
  },
  {
    id: 'cmp-jnjp',
    name: '全国大学生节能减排社会实践与科技竞赛',
    time: '校赛 3-4月 · 省赛 /网评 4-5月 · 国赛 8月',
    suitable: ['大二', '大三'],
    tags: ['能源', '环保科技'],
    link: 'https://www.jienengjianpai.org',
    description: '级别：国赛A类（榜单内）；主办：教育部高教司；围绕节能减排主题完成科技作品（装置/系统）或社会实践调研，工科与人文社科均可参加；备注："硬科技"作品向，与挑战杯备赛可复用成果',
  },
  {
    id: 'cmp-osc',
    name: '全国大学生计算机系统能力大赛',
    time: '校赛 校内报名 3-4月 · 省赛 分项赛初赛 5-6月 · 国赛 决赛 7-8月',
    suitable: ['大二', '大三', '大四'],
    tags: ['系统能力', '底层开发'],
    link: 'https://os.educg.net',
    description: '级别：国赛B类；主办：全国高校计算机教育研究会等；含操作系统设计赛、编译系统设计赛、数据库大赛、CPU设计赛（龙芯杯）等，完成完整内核/编译器/CPU设计；备注：面向志在底层开发、系统软件方向深造的同学，保研面试含金量高',
  },
]

const KEYWORDS = [
  '前端',
  'web',
  '算法',
  '编程',
  '程序',
  '软件',
  '设计',
  '数学',
  '建模',
  '数据',
  '人工智能',
  'ai',
  '创业',
  '创新',
  '英语',
  '电子',
  '硬件',
  '嵌入式',
  '机器人',
  '产品',
  'ui',
  '视觉',
  '团队',
  '科研',
  '证书',
  '经济',
  '经管',
  '金融',
  '电商',
  '市场',
  '统计',
  '商科',
]

/** 同义词：把口语查询映射到数据里的领域词 */
const SYNONYMS: Record<string, string[]> = {
  前端: ['前端', 'web', '网站', '小程序', 'ui'],
  web: ['web', '网站', '前端', '小程序'],
  算法: ['算法', '程序设计', '编程', 'acm', '天梯'],
  编程: ['编程', '程序设计', '算法'],
  软件: ['软件', '开发', '系统'],
  设计: ['设计', '视觉', 'ui', '数媒', '广告', '成图'],
  数学: ['数学', '建模', '统计'],
  建模: ['建模', '数学', '仿真', '三维'],
  数据: ['数据', '大数据', '分析', '统计'],
  人工智能: ['人工智能', 'ai', '智能', '算法', '机器人'],
  ai: ['ai', '人工智能', '智能'],
  创业: ['创业', '创新创业', '商业计划', '三创'],
  创新: ['创新', '创新创业', '创意'],
  英语: ['英语', '外语', '语言', '演讲', '写作'],
  电子: ['电子', '硬件', '嵌入式', '电路', '电赛'],
  硬件: ['硬件', '电子', '嵌入式'],
  嵌入式: ['嵌入式', '电子', '硬件', '智能车'],
  机器人: ['机器人', '智能车', '自动化'],
  产品: ['产品', '需求', '商业'],
  ui: ['ui', '界面', '视觉', '交互'],
  视觉: ['视觉', '数媒', '动画', 'ui', '设计'],
  团队: ['团队', '组队', '三人'],
  科研: ['科研', '论文', '学术', '大创'],
  证书: ['证书', '获奖', '含金量'],
  经济: ['经济', '经管', '商科', '商业', '市场', '电商', '统计', '金融', '调查', '调研'],
  经管: ['经管', '经济', '商业', '市场', '管理'],
  金融: ['金融', '经济', '投资', '商业'],
  电商: ['电商', '电子商务', '市场', '商业', '三创'],
  市场: ['市场', '调查', '调研', '营销', '商业'],
  统计: ['统计', '数据分析', '调查', '市场'],
  商科: ['商科', '经济', '经管', '商业', '市场'],
}

interface ScoredItem {
  item: CompetitionItem
  score: number
}

const GENERIC_WORDS =
  /比赛|竞赛|赛事|大赛|活动|资料|证书|推荐|有什么|哪些|适合|参加|可以|方向|相关|随便|都行|不知道|无所谓|看看|哪个|什么|我|的|想|能/g

function scoreCompetitions(query: string, grade: string): ScoredItem[] {
  const compact = query.replace(/\s/g, '').toLowerCase()
  const words = query
    .toLowerCase()
    .split(/\s+/)
    .filter((word) => word.length >= 2)
  if (!compact) return []

  // 「电子」不等于「电子商务」，「设计」不等于「程序设计 / 软件设计」
  const skipElectronic = compact.includes('电子') && !compact.includes('商务')
  const skipProgramDesign = compact.includes('设计') && !compact.includes('程序')
  const skipSoftwareDesign = compact.includes('设计') && !compact.includes('软件')

  const scored: ScoredItem[] = []

  for (const item of COMPETITIONS) {
    const name = item.name.toLowerCase()
    const tagText = item.tags.join(' ').toLowerCase()
    const haystack = `${item.name} ${item.tags.join(' ')} ${item.description ?? ''}`.toLowerCase()
    let score = 0
    if (name.includes(compact)) score += 12
    if (tagText.includes(compact)) score += 8
    for (const word of words) {
      if (haystack.includes(word)) score += 4
    }
    for (const tag of item.tags) {
      const normalized = tag.toLowerCase()
      if (normalized.includes(compact) || compact.includes(normalized)) score += 5
    }
    for (const kw of KEYWORDS) {
      if (!compact.includes(kw)) continue
      const synonyms = SYNONYMS[kw] ?? [kw]
      if (synonyms.some((word) => haystack.includes(word))) score += 3
      const nameHit = synonyms.some((word) => name.includes(word))
      const blocked =
        (kw === '电子' && skipElectronic && item.name.includes('电子商务')) ||
        (kw === '设计' && skipProgramDesign && item.name.includes('程序设计')) ||
        (kw === '设计' && skipSoftwareDesign && item.name.includes('软件设计'))
      if (nameHit && !blocked) score += 6
      if (item.tags.some((tag) => synonyms.some((word) => tag.toLowerCase().includes(word)))) {
        score += 4
      }
    }
    if (item.suitable.includes(grade)) score += 1
    if (score > 0) scored.push({ item, score })
  }

  return scored.sort((a, b) => b.score - a.score)
}

/**
 * 对话推荐：按方向严格匹配，命中不足时宁可少给也不拿无关赛事凑数；
 * 只有「随便看看 / 有什么比赛」这类泛查询才按年级推荐。
 */
export function recommendCompetitions(
  query: string,
  grade = '大二',
  limit = 4,
): { items: CompetitionItem[]; strict: boolean } {
  const scored = scoreCompetitions(query, grade)
  const top = scored[0]?.score ?? 0
  const threshold = Math.max(8, Math.ceil(top * 0.4))
  const strong = scored
    .filter((entry) => entry.score >= threshold)
    .slice(0, limit)
    .map((entry) => entry.item)

  if (strong.length > 0) return { items: strong, strict: true }

  const direction = query.replace(GENERIC_WORDS, '').trim()
  if (!direction) {
    return {
      items: COMPETITIONS.filter((item) => item.suitable.includes(grade)).slice(0, limit),
      strict: false,
    }
  }
  return { items: [], strict: false }
}

/** 旧入口：保留按年级兜底的行为 */
export function searchCompetitions(query: string, grade = '大二'): CompetitionItem[] {
  const { items } = recommendCompetitions(query, grade)
  if (items.length > 0) return items
  return COMPETITIONS.filter((item) => item.suitable.includes(grade)).slice(0, 4)
}

export function competitionToCard(item: CompetitionItem): CompetitionCardData {
  return {
    type: 'competition',
    id: item.id,
    name: item.name,
    time: item.time,
    suitable: item.suitable.join(' / '),
    link: item.link,
    tags: item.tags,
    description: item.description,
  }
}