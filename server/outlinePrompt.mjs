/**
 * 大纲生成 Prompt 构造（零依赖）。
 * 输入字段：topic / template / template_label / page_count / minutes / audience / details / raw，
 * 以及（检索模式）sources —— 已编号的公开资料，供模型写论据时引用。
 */

export const OUTLINE_SYSTEM_PROMPT = [
  '你是一名资深的中文演讲与文档结构策划师，擅长把粗略主题整理成可以直接照着讲的大纲。',
  '你的输出必须是一个合法的 JSON 对象，不要 Markdown 代码块标记，不要任何解释性文字。',
  '你写的每一条要点都必须是可讲的具体事实、方案、机制或数据，不允许出现不含信息的万能短语。',
].join('\n')

const BANNED_PHRASES = ['目标用户与真实使用场景', '背景介绍', '需求分析', '核心内容', '总结与展望', '相关技术介绍']

/**
 * @typedef {Object} OutlineSource
 * @property {number} index 从 1 开始，对应 [S1] / [S2]
 * @property {string} title
 * @property {string} url
 * @property {string} content 已按字节安全截断的正文
 */

/**
 * @typedef {Object} OutlinePromptInput
 * @property {string} topic
 * @property {string} template
 * @property {string} template_label
 * @property {number} page_count
 * @property {number} [minutes]
 * @property {string} [audience]
 * @property {string} [details]
 * @property {string} [raw]
 */

/**
 * 构造发给 OpenAI 兼容接口的 messages。
 * @param {OutlinePromptInput} input
 * @param {OutlineSource[]} [sources] 检索到的资料；为空表示本轮不引用外部资料
 * @returns {{ role: 'system' | 'user', content: string }[]}
 */
export function buildOutlineMessages(input, sources = []) {
  const pageCount = input.page_count
  const totalSeconds = Math.round((input.minutes || Math.round(pageCount * 1) || 8) * 60)

  const lines = [
    `请为下面的主题生成一份中文大纲，模板类型：${input.template_label}（模板键：${input.template}）。`,
    '',
    `主题：${input.topic}`,
    '',
    '硬性要求：',
    `1. 恰好 ${pageCount} 页，页与页之间的逻辑要连贯，最后一页收束全篇。`,
    '2. 每页给出 2~4 条要点（bullets），每条不超过 32 个汉字，必须写明具体的做法、机制、数据或结论。',
    `3. 禁止空话：不得使用「${BANNED_PHRASES.join('」「')}」这类不含信息的短语；每条要点至少要出现主题词里的具体名词，或用户细节里的专有名词、数字。`,
    '4. note 写一句讲稿提示（不超过 40 字），说明这页怎么讲、重点落在哪。',
    `5. seconds 是整数，取值范围 30~180，全部页面的 seconds 之和尽量接近 ${totalSeconds} 秒。`,
    `6. title 形如「${input.topic} · ${input.template_label}」，可加限定词，不超过 30 字。`,
    '7. claim 写一句本页的核心结论，不超过 24 字，必须能独立成立。',
    '8. visual 写一句配图或图表建议，不超过 20 字。',
  ]

  if (input.audience) {
    lines.push('', `目标受众：${input.audience}。内容深度、举证方式和措辞都要贴合该类受众的关注点。`)
  }

  if (input.details) {
    lines.push(
      '',
      '用户补充细节（必须被引用：把其中的技术栈、用户、数据、创新点、难点具体写进对应页面的要点，至少 3 条要点直接使用这些细节）：',
      input.details,
    )
  }

  if (input.raw) {
    lines.push('', `用户原始请求（用于把握语气与范围）：${input.raw}`)
    if (!input.details) {
      lines.push('原始请求里提到的技术栈、用户规模、数据或创新点必须原样引用到对应页面的要点，不要泛泛而谈。')
    }
  }

  if (sources.length) {
    lines.push(
      '',
      '可用资料（论据只能来自这些资料，编号固定，不得新增 [S 编号]）：',
      ...sources.map((source) => `[S${source.index}] ${source.title}\nURL: ${source.url}\n${source.content}\n`),
      '论据要求：',
      '9. 每页 evidence 给 2~4 条论据，每条必须以 [S编号] 结尾（如「在线教育用户规模 3.5 亿[S1]」）。',
      '10. 每页 sources 从资料里挑 1~3 个 URL，只能填上面出现过的 URL，不得编造链接。',
      '11. 资料里没有的数字，一律写「暂无公开数据」，不要凭印象编造。',
    )
  } else {
    lines.push('', '本轮没有检索到外部资料：不要编造引用、链接或数据；确需数据时写「暂无公开数据」。')
  }

  const pageShape = sources.length
    ? '{"heading":"……","claim":"……","bullets":["……","……"],"evidence":["……[S1]","……[S2]"],"sources":["https://……"],"visual":"……","note":"……","seconds":60}'
    : '{"heading":"……","claim":"……","bullets":["……","……"],"visual":"……","note":"……","seconds":60}'

  lines.push(
    '',
    '只输出下面这一个 JSON 对象，字段名保持英文，取值用中文：',
    `{"title":"……","pages":[${pageShape}]}`,
  )

  return [
    { role: 'system', content: OUTLINE_SYSTEM_PROMPT },
    { role: 'user', content: lines.join('\n') },
  ]
}