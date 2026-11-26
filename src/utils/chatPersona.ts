/** 本地人格化回复：不依赖付费模型，按时段、身份信息与今日数据给出自然回应 */

export type SmallTalkKind =
  | 'greeting'
  | 'listen'
  | 'identity'
  | 'capability'
  | 'thanks'
  | 'bye'
  | 'night'
  | 'tired'
  | 'praise'
  | 'laugh'
  | 'apology'
  | 'hobby'
  | 'mood-bad'
  | 'mood-good'
  | 'crisis'
  | 'about-me'
  | 'chat-invite'
  | null

export interface PersonaContext {
  hour: number
  pending: number
  completedPomodoros: number
  focusMinutes: number
  name?: string
  grade?: string
  major?: string
  interests?: string[]
  todayEvents?: string[]
  favoriteTags?: string[]
}

export interface ProfileView {
  name: string
  grade: string
  major: string
  interests: string[]
}

function pick(list: string[]): string {
  return list[Math.floor(Math.random() * list.length)]
}

function partOfDay(hour: number): string {
  if (hour < 5) return '凌晨'
  if (hour < 9) return '早上'
  if (hour < 12) return '上午'
  if (hour < 14) return '中午'
  if (hour < 18) return '下午'
  return '晚上'
}

export function detectSmallTalk(text: string): SmallTalkKind {
  const t = text.trim()
  if (!t) return null

  if (/不想活|自杀|伤害自己|活不下去|结束生命|轻生/.test(t)) return 'crisis'

  if (/你听我(说|吐槽)|听我说|听我吐槽|我想说说|我想吐槽/.test(t)) return 'listen'

  if (/^(晚安|睡了|去睡了|睡觉了)/.test(t) && t.length <= 8) return 'night'
  if (/^(拜拜|再见|bye|回头见|see\s*you)/i.test(t) && t.length <= 12) return 'bye'
  if (/^(谢谢|多谢|感谢|辛苦了|thx|thanks)/i.test(t) && t.length <= 14) return 'thanks'
  if (/你是谁|你叫什么|介绍一下你自己|你是机器人吗|你是AI吗/i.test(t)) return 'identity'
  if (/能做什么|有什么功能|怎么用|会什么|能帮我什么|可以帮助/.test(t)) return 'capability'
  if (
    /^(你好|您好|嗨|hi|hello|哈喽|在吗|在不在|喂|早上好|早安|中午好|下午好|晚上好|我回来了)/i.test(t) &&
    t.length <= 14
  ) {
    return 'greeting'
  }
  if (/心情不好|不开心|难过|失落|沮丧|委屈|想哭|孤独|烦死|烦人|好烦|郁闷|烦躁|崩溃|被骂|挂科|分手|难受|压抑|焦虑|不想上学|不想上课|不想去学校/.test(t)) {
    return 'mood-bad'
  }
  if (/开心|高兴|太棒了|太好了|顺利|好消息|过了|拿到了|兴奋|爽/.test(t)) return 'mood-good'
  if (/你喜欢(干什么|做什么|什么|哪种|哪个)|你的爱好|你平时.*(做|干)|你有什么兴趣|你爱好什么/.test(t)) {
    return 'hobby'
  }
  if (/你觉得我(怎么样|如何)|你喜欢我吗|你想我吗|你怎么看我/.test(t)) return 'about-me'
  if (/陪我聊|聊聊天|说说话|无聊|在干嘛|在做什么/.test(t)) return 'chat-invite'
  if (/累|不想学|学不进去|摆烂|拖延|压力大|emo|没动力/.test(t)) return 'tired'
  if (/厉害|真棒|优秀|好看|好听|靠谱|牛|可以啊/.test(t)) return 'praise'
  if (/哈哈|笑死|hhh|233|有趣|逗/.test(t)) return 'laugh'
  if (/对不起|抱歉|不好意思|打扰/.test(t)) return 'apology'
  return null
}

/** 用户问「你了解我什么 / 我是谁」 */
export function detectSelfInfo(text: string): boolean {
  return /你(了解|记得|知道)我(什么|哪些)?|我是谁|你记得我吗|我的信息|我的画像|你对我了解多少/.test(
    text.trim(),
  )
}

/** 用户要求清除个人信息 */
export function detectForgetMe(text: string): boolean {
  return /忘记我|清除我的信息|删除个人信息|清空我的资料/.test(text.trim())
}

export function buildSmallTalkReply(kind: SmallTalkKind, context: PersonaContext): string {
  const part = partOfDay(context.hour)
  const pending =
    context.pending > 0 ? `今天还有 ${context.pending} 项待办` : '今天待办已经清空'
  const pomo =
    context.completedPomodoros > 0
      ? `已经完成 ${context.completedPomodoros} 个番茄`
      : '番茄钟还没开张'
  const prefix = context.name ? `${context.name}，` : ''
  const nameTail = context.name ? `，${context.name}` : ''

  switch (kind) {
    case 'greeting':
      if (context.hour < 12) {
        return pick([
          `${prefix}${part}好呀 ☀️ ${pending}，要不要先挑一件最重要的开始？`,
          `${prefix}${part}好！${pending}。我可以帮你把今天的安排理一理，也可以就聊两句。`,
        ])
      }
      if (context.hour < 18) {
        return pick([
          `${prefix}${part}好 ☕ ${pending}，${pomo}。接下来想先做什么？`,
          `${prefix}${part}好呀，${pending}。需要我帮你把剩下的时间排一下吗？`,
        ])
      }
      return pick([
        `${prefix}晚上好 🌙 ${pending}，${pomo}。要不要再专注 25 分钟收个尾？`,
        `${prefix}晚上好，今天辛苦了。${pending}，想聊聊还是先安排明天？`,
      ])
    case 'identity':
      return pick([
        `我是智伴 CampusMate${context.name ? `，${context.name} 的校园搭子` : '，你的校园搭子'}：排日程、找比赛、写大纲、陪你专注都在行。\n也可以只是随口聊两句。`,
        `我叫 CampusMate，主打一个“把事落地”：日程进日历、比赛有方向、大纲能交差。\n${context.name ? `${context.name}，` : ''}今天想先解决哪件？`,
      ])
    case 'capability':
      return '我能做三件事：\n1. 把你说的日程落进左侧日历\n2. 按年级和方向找竞赛\n3. 生成 PPT、论文、答辩大纲\n还能开番茄钟、放轻音乐；也会记住你告诉我的称呼、年级、专业和兴趣。\n今天过得怎么样？'
    case 'thanks':
      return pick([
        '不客气～ 能帮上就好。',
        `${prefix}举手之劳。对了，${context.pending > 0 ? `今天还有 ${context.pending} 项待办，别让它们过夜。` : '今天待办已经清空，给自己点个赞。'}`,
      ])
    case 'night':
      return `晚安${nameTail} 🌙 今天${
        context.completedPomodoros > 0
          ? `完成了 ${context.completedPomodoros} 个番茄、专注 ${context.focusMinutes} 分钟`
          : '也辛苦了一天'
      }。\n明天第一件事可以先写进日程，醒来就少纠结一点。`
    case 'bye':
      return `${prefix}好，随时回来。我会把日程和对话都留着。`
    case 'tired':
      return (
        pick([
          `${prefix}累了就先别硬扛。要不要来一个 25 分钟番茄，只做一件最小的事？做完就休息，我陪你。`,
          `${prefix}听起来是电量不足了。先喝口水、站起来走两分钟；回来我们只挑一件最重要的做，不贪多。`,
        ]) + (context.pending > 0 ? `\n今天还有 ${context.pending} 项待办，挑一件就够。` : '')
      )
    case 'praise':
      return pick([
        `${prefix}被夸到了，我记下了 😄 你今天也很稳，继续。`,
        `谢谢～ 不过真正厉害的是你：${pomo}。`,
      ])
    case 'laugh':
      return '哈哈，笑一笑继续干活。需要我帮你把下一件事排上吗？'
    case 'apology':
      return '不用道歉，问什么都可以。我们继续。'
    case 'listen':
      return `${prefix}好，我在。你说，我不打断。想从哪句开始都行。`
    case 'hobby':
      return pick([
        `${prefix}我喜欢把乱糟糟的日程理清楚、把合适的比赛挑出来、把大纲排得像样一点；也喜欢听你讲今天发生了什么。\n作为 AI 我没有味觉，但挺喜欢“事情被做完”的感觉。你呢？`,
        `${prefix}要说爱好，我最喜欢三件小事：把清单划掉、把日程排顺、陪你专注 25 分钟。\n你呢？最近有什么让你愿意花时间的事？`,
      ])
    case 'mood-bad':
      return pick([
        `${prefix}先不急着解决问题，我在这儿。发生什么了？想说就说，不想说也没关系，我陪你待一会儿。`,
        `${prefix}听起来今天不太好受。要不要先跟我说说是哪件事最让你堵？我听着。`,
        `${prefix}嗯，今天辛苦了。先把肩膀放松一下——你想让我听你说，还是帮你把今天的事减一点？`,
      ])
    case 'crisis':
      return `${prefix}听到你这么说，我有点担心你。先别一个人扛：能不能联系一个你信任的人，或者学校的心理中心聊聊？\n如果现在情况很紧急，请拨打 120 / 110。我会在这里陪你。`
    case 'mood-good':
      return pick([
        `${prefix}听起来不错！是什么好事，说来让我也高兴一下？`,
        `${prefix}替你开心。要不要把这件事记一笔，以后翻到会挺有意思。`,
      ])
    case 'about-me':
      return pick([
        `${prefix}我觉得你挺认真，也愿意把事往前推——这已经比很多人强了。\n不过我更想听你怎么看自己。`,
        `${prefix}我不敢替你做评价，但我注意到你会回来把事做完。这个挺难得。你自己觉得呢？`,
      ])
    case 'chat-invite':
      return `${prefix}在，正好有空。想聊今天的什么事？开心的、烦的、没头没脑的都可以。`
    default:
      return buildFallbackReply(context)
  }
}

export function buildFallbackReply(context: PersonaContext): string {
  const pending =
    context.pending > 0 ? `今天还有 ${context.pending} 项待办` : '今天待办已经清空'
  const greeting = context.name ? `${context.name}，` : ''
  const scheduleHint =
    context.todayEvents && context.todayEvents.length > 0
      ? `今天的安排里有「${context.todayEvents[0]}」`
      : pending

  return pick([
    `${greeting}这句我还没太接住，不过没关系。${scheduleHint}，你可以直接说「明天下午三点复习高数」，我就落进日历。`,
    `${greeting}我们慢慢说。先告诉我：今天最想完成的一件事是什么？我可以帮你排进日程。`,
    `${greeting}没听懂你的点，但我在。你可以让我排日程、找比赛、写大纲，或者只是聊聊今天。`,
  ])
}

/** 纯情绪表达优先走对话，避免被日程意图抢走（如“我今天好累”） */
export function isEmotionStatement(text: string): boolean {
  const kind = detectSmallTalk(text.trim())
  if (!kind) return false
  if (
    kind !== 'tired' &&
    kind !== 'mood-bad' &&
    kind !== 'mood-good' &&
    kind !== 'listen' &&
    kind !== 'crisis'
  ) {
    return false
  }
  // 含明确时间格式/提醒动作时，仍按日程处理
  return !/\d{1,2}\s*[:：]\s*\d{2}|\d{1,2}\s*点|周[一二三四五六日天]|提醒我|帮我安排|添加到日程/.test(
    text,
  )
}

/** 先判断情绪指向哪类事，再给针对性回应 */
export type MoodTopic = 'study' | 'social' | 'family' | 'health' | 'vague'

export function detectMoodTopic(text: string): MoodTopic | null {
  if (
    /上学|上课|学校|课程|考试|挂科|补考|重修|作业|论文|毕设|复习|成绩|老师|专业|保研|考研/.test(
      text,
    )
  ) {
    return 'study'
  }
  if (/室友|朋友|同学|吵架|闹掰|孤立|喜欢的人|恋爱|分手|社交|社团/.test(text)) return 'social'
  if (/爸妈|父母|家里|家人|亲戚|回家/.test(text)) return 'family'
  if (/睡不着|失眠|头疼|身体|生病|医院|吃不下|暴食/.test(text)) return 'health'
  if (/烦|难受|不开心|心情不好|累|郁闷/.test(text)) return 'vague'
  return null
}

export function buildMoodReply(topic: MoodTopic, context: PersonaContext, text = ''): string {
  const prefix = context.name ? `${context.name}，` : ''
  if (topic === 'study') {
    if (/挂科|补考|重修/.test(text)) {
      return pick([
        `${prefix}挂科确实难受，先别急着给自己下结论。是怕补考，还是觉得努力没被看见？`,
        `${prefix}这门课没过，不代表你不行。最让你堵的是补考压力，还是那种“白学了”的感觉？`,
      ])
    }
    if (/论文|毕设|开题/.test(text)) {
      return pick([
        `${prefix}论文卡住的时候，最折磨人的是“不知道下一步写什么”。你现在卡在选题、数据，还是写不出来？`,
        `${prefix}毕设这事拖不得也急不得。先说说导师那边卡在哪，我帮你拆下一步。`,
      ])
    }
    return pick([
      `${prefix}是课程太满，还是某门课/某个人让你不想去？先说最具体的那一件，我听着。`,
      `${prefix}学业上的这种堵，通常不是懒。是哪门课、哪次考试，还是整体节奏压得你喘不过气？`,
    ])
  }
  if (topic === 'social') {
    return pick([
      `${prefix}是跟谁闹别扭了吗？被误解、被忽略，还是单纯不想应付人？`,
      `${prefix}人际的事最磨人。你可以只说发生了什么，不用先判断谁对谁错。`,
    ])
  }
  if (topic === 'family') {
    return pick([
      `${prefix}家里的事最不好说。是期待、比较，还是沟通不了？想说哪段就说哪段。`,
      `${prefix}有些压力是家里给的，不全是你的问题。你想先吐槽，还是想理一理怎么应对？`,
    ])
  }
  if (topic === 'health') {
    return pick([
      `${prefix}身体先于情绪在报警了。最近睡够了吗？要不要先把今天最耗神的一件事拿掉？`,
      `${prefix}先照顾身体：喝水、吃点东西、躺十分钟。剩下的事等缓过来再说。`,
    ])
  }
  return pick([
    `${prefix}烦的是学习、人，还是说不清的累？随便挑一个说，不用组织。`,
    `${prefix}先不急着给这团东西命名。你从最刺的那一下说起就行。`,
    `${prefix}嗯，这口气堵着确实难受。要不要先深呼吸一下，再告诉我今天最糟的一刻？`,
  ])
}

export function buildListenReply(context: PersonaContext): string {
  const prefix = context.name ? `${context.name}，` : ''
  return pick([
    `${prefix}好，我在。你说，我不打断。`,
    `${prefix}嗯，我听着。想从哪句开始都行。`,
    `${prefix}可以，慢慢说。不用先想好怎么讲。`,
  ])
}

/** 用户说“今天心情不好”之后的下一两句，先接情绪，不急着安排任务 */
export function buildMoodFollowUp(mood: 'bad' | 'good', context: PersonaContext): string {
  const prefix = context.name ? `${context.name}，` : ''
  if (mood === 'bad') {
    return pick([
      `${prefix}嗯，我在听。你可以慢慢说，不用组织得很完整。`,
      `${prefix}这听起来确实挺消耗的。你最希望我现在做什么：听你说，还是帮你把今天的事减一点？`,
      `${prefix}不用急着振作。先把这口气缓过来，剩下的事我们一件一件来。`,
    ])
  }
  return pick([
    `${prefix}哈哈，那挺好。再多说一点？`,
    `${prefix}挺好的，我记下了。今天还有别的好事吗？`,
  ])
}

/** 汇总「我记住的」与「从数据里看到的」 */
export function buildProfileReply(context: PersonaContext, profile: ProfileView): string {
  const known: string[] = []
  if (profile.name) known.push(`名字：${profile.name}`)
  if (profile.grade) known.push(`年级：${profile.grade}`)
  if (profile.major) known.push(`专业：${profile.major}`)
  if (profile.interests.length) known.push(`兴趣：${profile.interests.join('、')}`)

  const fromData: string[] = []
  if (context.pending > 0) fromData.push(`今天还有 ${context.pending} 项待办`)
  if (context.completedPomodoros > 0) {
    fromData.push(`已完成 ${context.completedPomodoros} 个番茄、专注 ${context.focusMinutes} 分钟`)
  }
  if (context.todayEvents && context.todayEvents.length > 0) {
    fromData.push(`今天的安排里有「${context.todayEvents[0]}」`)
  }
  if (context.favoriteTags && context.favoriteTags.length > 0) {
    fromData.push(`收藏的赛事偏 ${context.favoriteTags.slice(0, 3).join('、')}`)
  }

  if (!known.length && !fromData.length) {
    return '我还不太了解你。可以告诉我：「我叫小明，大二，学计算机，喜欢前端」，我会记住，回答也会更像在跟你说话。'
  }

  const lines: string[] = []
  lines.push(known.length ? `我记住的：${known.join('；')}` : '我还没记住你的名字/年级/专业，随时可以告诉我。')
  if (fromData.length) lines.push(`从你的数据里看到：${fromData.join('；')}`)
  lines.push('这些只存在本机；想清掉就说「忘记我」。')
  return lines.join('\n')
}

/** 用户自我介绍后的确认 */
export function buildSelfIntroReply(profile: ProfileView, context: PersonaContext): string {
  const parts: string[] = []
  if (profile.name) parts.push(profile.name)
  if (profile.grade) parts.push(profile.grade)
  if (profile.major) parts.push(`学${profile.major}`)
  if (profile.interests.length) parts.push(`对${profile.interests.join('、')}感兴趣`)
  const who = parts.length ? parts.join('，') : '你'
  const pending = context.pending > 0 ? `今天还有 ${context.pending} 项待办，要不要先挑一件？` : ''
  return `记住啦，${who}。以后问候和建议会按这个来。${pending}`
}