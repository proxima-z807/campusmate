/** 本地轻音乐曲库：文件需与 preview.html 放在同一目录的「音乐」文件夹里 */

export interface MusicTrack {
  id: string
  name: string
  src: string
}

function trackSrc(fileName: string): string {
  // 浏览器会自动对中文与空格做 URL 编码；保留原名便于排查
  return `./音乐/${fileName}`
}

export const MUSIC_TRACKS: MusicTrack[] = [
  { id: 'goodbye', name: '8bite - goodbye', src: trackSrc('8bite - goodbye.mp3') },
  {
    id: 'polaris',
    name: 'Asia D, JAMMERC - Polaris',
    src: trackSrc('Asia D,JAMMERC - Polaris.mp3'),
  },
  {
    id: 'outside',
    name: 'Calvin Harris, Ellie Goulding - Outside',
    src: trackSrc('Calvin Harris,Ellie Goulding - Outside.mp3'),
  },
]

export const MUSIC_KEY = 'campusmate.music.v1'

export interface MusicPrefs {
  trackId: string
  volume: number
}

const DEFAULT_PREFS: MusicPrefs = { trackId: MUSIC_TRACKS[0].id, volume: 0.35 }

function clampVolume(value: number): number {
  return Math.min(1, Math.max(0, value))
}

export function loadMusicPrefs(): MusicPrefs {
  if (typeof window === 'undefined') return { ...DEFAULT_PREFS }
  try {
    const raw = window.localStorage.getItem(MUSIC_KEY)
    if (!raw) return { ...DEFAULT_PREFS }
    const parsed = JSON.parse(raw) as { track_id?: unknown; volume?: unknown }
    const trackId =
      typeof parsed.track_id === 'string' && MUSIC_TRACKS.some((track) => track.id === parsed.track_id)
        ? parsed.track_id
        : DEFAULT_PREFS.trackId
    return {
      trackId,
      volume: Number.isFinite(parsed.volume)
        ? clampVolume(Number(parsed.volume))
        : DEFAULT_PREFS.volume,
    }
  } catch {
    return { ...DEFAULT_PREFS }
  }
}

export function saveMusicPrefs(prefs: MusicPrefs): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(
      MUSIC_KEY,
      JSON.stringify({ track_id: prefs.trackId, volume: clampVolume(prefs.volume) }),
    )
  } catch {
    // 忽略存储失败
  }
}