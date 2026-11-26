import { defineStore } from 'pinia'

/** 用户主动告诉过我的信息，只存本机，可一键清除 */
export interface UserProfile {
  name: string
  grade: string
  major: string
  interests: string[]
  updatedAt: number
}

export const USER_PROFILE_KEY = 'campusmate.identity.v1'

const EMPTY_PROFILE: UserProfile = {
  name: '',
  grade: '',
  major: '',
  interests: [],
  updatedAt: 0,
}

const GRADE_WORDS = /^(大一|大二|大三|大四|学生|同学|老师|研究生|本科生)$/
const MAJOR_WORDS = [
  '计算机',
  '软件工程',
  '软件',
  '电子信息',
  '电子',
  '通信',
  '数学',
  '人工智能',
  '自动化',
  '英语',
  '汉语言',
  '金融',
  '会计',
  '设计',
  '机械',
  '物理',
  '化学',
]

function readProfile(): UserProfile {
  if (typeof window === 'undefined') return { ...EMPTY_PROFILE }
  try {
    const raw = window.localStorage.getItem(USER_PROFILE_KEY)
    if (!raw) return { ...EMPTY_PROFILE }
    const parsed = JSON.parse(raw) as Partial<UserProfile>
    return {
      name: typeof parsed.name === 'string' ? parsed.name.slice(0, 12) : '',
      grade: typeof parsed.grade === 'string' ? parsed.grade.slice(0, 4) : '',
      major: typeof parsed.major === 'string' ? parsed.major.slice(0, 16) : '',
      interests: Array.isArray(parsed.interests)
        ? parsed.interests.filter((item): item is string => typeof item === 'string').slice(0, 8)
        : [],
      updatedAt: Number(parsed.updatedAt) || 0,
    }
  } catch {
    return { ...EMPTY_PROFILE }
  }
}

function saveProfile(profile: UserProfile): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(USER_PROFILE_KEY, JSON.stringify(profile))
  } catch {
    // 忽略存储失败
  }
}

export const useUserProfileStore = defineStore('userProfile', {
  state: () => ({ profile: readProfile() }),
  getters: {
    hasProfile: (state) =>
      Boolean(state.profile.name || state.profile.grade || state.profile.major || state.profile.interests.length),
    displayName: (state) => state.profile.name,
  },
  actions: {
    /** 从一句话里识别称呼/年级/专业/兴趣，返回是否学到新信息 */
    capture(text: string): { changed: boolean; learned: string[] } {
      const learned: string[] = []
      const next: UserProfile = { ...this.profile, interests: [...this.profile.interests] }

      const nameMatch = text.match(
        /(?:我叫|我是|叫我|喊我)([\u4e00-\u9fa5A-Za-z]{2,6})(?=[，,。！!？?\s]|$)/,
      )
      if (nameMatch) {
        const value = nameMatch[1].trim()
        const invalid =
          GRADE_WORDS.test(value) ||
          MAJOR_WORDS.some((word) => value.includes(word)) ||
          /学生|同学|老师|专业/.test(value)
        if (!invalid && value !== next.name) {
          next.name = value
          learned.push('名字')
        }
      }

      const gradeMatch = text.match(/(大一|大二|大三|大四)/)
      if (gradeMatch && gradeMatch[1] !== next.grade) {
        next.grade = gradeMatch[1]
        learned.push('年级')
      }

      const majorMatch = text.match(
        /(?:我学|我是|专业是|读的是|学的是|学|读)(计算机|软件工程|软件|电子信息|电子|通信|数学|人工智能|自动化|英语|汉语言|金融|会计|设计|机械|物理|化学)/,
      )
      if (majorMatch && majorMatch[1] !== next.major) {
        next.major = majorMatch[1]
        learned.push('专业')
      }

      const interestMatches = text.matchAll(
        /(?:我喜欢|喜欢|我对|对|我感兴趣的是|感兴趣的是|想学|想做|方向是)(前端|后端|全栈|算法|AI|人工智能|数据|设计|产品|嵌入式|考研|保研|就业|英语)/g,
      )
      for (const match of interestMatches) {
        const value = match[1]
        if (!next.interests.includes(value)) {
          next.interests.push(value)
          learned.push('兴趣')
        }
      }
      next.interests = next.interests.slice(0, 8)

      if (learned.length) {
        next.updatedAt = Date.now()
        this.profile = next
        saveProfile(next)
      }
      return { changed: learned.length > 0, learned }
    },

    /** 全量恢复时合并身份信息 */
    restore(profile: Partial<UserProfile>) {
      const patch = profile && typeof profile === 'object' ? profile : {}
      const next: UserProfile = {
        name: typeof patch.name === 'string' ? patch.name.slice(0, 12) : this.profile.name,
        grade: typeof patch.grade === 'string' ? patch.grade.slice(0, 4) : this.profile.grade,
        major: typeof patch.major === 'string' ? patch.major.slice(0, 16) : this.profile.major,
        interests: Array.isArray(patch.interests)
          ? patch.interests.filter((item): item is string => typeof item === 'string').slice(0, 8)
          : this.profile.interests,
        updatedAt: Number(patch.updatedAt) || this.profile.updatedAt || Date.now(),
      }
      this.profile = next
      saveProfile(next)
    },

    clear() {
      this.profile = { ...EMPTY_PROFILE }
      saveProfile(this.profile)
    },
  },
})