import { todayStr } from '@/utils/dateParser'
import { uid } from '@/utils/id'

export interface MotivationQuote {
  id: string
  text: string
  author?: string
  custom?: boolean
}

/** 只存自定义语录与「今天换到第几条」，避免污染其它键 */
export const MOTIVATION_KEY = 'campusmate.motivation.v1'

export const BUILTIN_QUOTES: MotivationQuote[] = [
  { id: 'builtin-01', text: '路虽远，行则将至；事虽难，做则必成。', author: '《荀子》' },
  { id: 'builtin-02', text: '不积跬步，无以至千里；不积小流，无以成江海。', author: '荀子《劝学》' },
  { id: 'builtin-03', text: '种一棵树最好的时间是十年前，其次是现在。', author: '非洲谚语' },
  { id: 'builtin-04', text: '你不需要很厉害才能开始，但你需要开始才会很厉害。' },
  { id: 'builtin-05', text: '与其焦虑未来，不如把今天这一页写完。' },
  { id: 'builtin-06', text: '坚持不是因为看到希望，而是坚持了才看到希望。' },
  { id: 'builtin-07', text: '真正的自律，是把想做的事变成不用想就去做的事。' },
  { id: 'builtin-08', text: '把大目标拆成今天能做完的一小步。' },
  { id: 'builtin-09', text: '先完成，再完美。' },
  { id: 'builtin-10', text: '别急，你走过的每一步都算数。' },
  { id: 'builtin-11', text: '慢慢来，比较快。' },
  { id: 'builtin-12', text: '今天流的汗，会变成明天选择的权利。' },
  { id: 'builtin-13', text: '学习的苦是主动吃的，生活的苦是被动挨的。' },
  { id: 'builtin-14', text: '当你觉得晚了的时候，恰恰是最早的时候。' },
  { id: 'builtin-15', text: '你只负责努力，剩下的交给时间。' },
  { id: 'builtin-16', text: '把注意力放在能改变的事上。' },
  { id: 'builtin-17', text: '不要用战术上的勤奋，掩盖战略上的懒惰。' },
  { id: 'builtin-18', text: '哪怕只前进一厘米，也比原地焦虑强。' },
  { id: 'builtin-19', text: '没有一个冬天不可逾越，没有一个春天不会来临。' },
  { id: 'builtin-20', text: '现在多学一样本事，以后就少说一句求人的话。' },
]

interface StoredMotivation {
  custom: MotivationQuote[]
  offset_date: string
  offset: number
}

const EMPTY_STORE: StoredMotivation = { custom: [], offset_date: '', offset: 0 }

function readStore(): StoredMotivation {
  if (typeof window === 'undefined') return { ...EMPTY_STORE }
  try {
    const raw = window.localStorage.getItem(MOTIVATION_KEY)
    if (!raw) return { ...EMPTY_STORE }
    const parsed = JSON.parse(raw) as Partial<StoredMotivation>
    const custom = Array.isArray(parsed.custom)
      ? parsed.custom.filter(
          (item): item is MotivationQuote =>
            !!item && typeof item.text === 'string' && item.text.trim().length > 0,
        )
      : []
    return {
      custom,
      offset_date: typeof parsed.offset_date === 'string' ? parsed.offset_date : '',
      offset: Number.isFinite(parsed.offset) ? Number(parsed.offset) : 0,
    }
  } catch {
    return { ...EMPTY_STORE }
  }
}

function writeStore(store: StoredMotivation): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(MOTIVATION_KEY, JSON.stringify(store))
  } catch {
    // 存储不可用时静默
  }
}

export function loadCustomQuotes(): MotivationQuote[] {
  return readStore().custom
}

export function allQuotes(): MotivationQuote[] {
  return [...BUILTIN_QUOTES, ...loadCustomQuotes()]
}

export function addCustomQuote(text: string, author?: string): MotivationQuote[] {
  const store = readStore()
  const value = text.trim().slice(0, 60)
  if (!value) return store.custom
  store.custom = [
    {
      id: uid('quote'),
      text: value,
      ...(author?.trim() ? { author: author.trim().slice(0, 20) } : {}),
      custom: true,
    },
    ...store.custom,
  ].slice(0, 60)
  writeStore(store)
  return store.custom
}

export function removeCustomQuote(id: string): MotivationQuote[] {
  const store = readStore()
  store.custom = store.custom.filter((item) => item.id !== id)
  writeStore(store)
  return store.custom
}

/** 以 1970-01-01 为基准的本地日期序号 */
export function dayNumber(date: string): number {
  const [year, month, day] = date.split('-').map(Number)
  return Math.floor(Date.UTC(year || 1970, (month || 1) - 1, day || 1) / 86400000)
}

/** 同一天稳定；第二天自动顺延；手动「换一条」用 offset 顺延，次日归零 */
export function quoteForDate(
  quotes: MotivationQuote[],
  date: string,
  offset = 0,
): MotivationQuote | null {
  if (!quotes.length) return null
  const index = (((dayNumber(date) + offset) % quotes.length) + quotes.length) % quotes.length
  return quotes[index]
}

/** 读取当天已换到的偏移；日期变了则自动归零 */
export function loadOffset(date = todayStr()): number {
  const store = readStore()
  if (store.offset_date !== date) return 0
  return ((store.offset % Math.max(1, allQuotes().length)) + Math.max(1, allQuotes().length)) % Math.max(1, allQuotes().length)
}

export function saveOffset(offset: number, date = todayStr()): void {
  const store = readStore()
  store.offset_date = date
  store.offset = offset
  writeStore(store)
}