import { defineStore } from 'pinia'
import { MUSIC_TRACKS, loadMusicPrefs, saveMusicPrefs } from '@/utils/musicTracks'

/** 全局单例音频元素：顶栏与左栏卡片共用，避免两处各自播放 */
let audio: HTMLAudioElement | null = null
let initialized = false
let objectUrl = ''

function getAudio(): HTMLAudioElement {
  if (!audio) {
    audio = new Audio()
    audio.loop = true
    audio.preload = 'metadata'
  }
  return audio
}

export const useMusicStore = defineStore('music', {
  state: () => {
    const prefs = loadMusicPrefs()
    return {
      trackId: prefs.trackId,
      volume: prefs.volume,
      playing: false,
      localName: '',
      localUrl: '',
    }
  },
  getters: {
    tracks: () => MUSIC_TRACKS,
    current(state) {
      return MUSIC_TRACKS.find((track) => track.id === state.trackId) ?? MUSIC_TRACKS[0]
    },
    currentName(state): string {
      if (state.localName) return state.localName
      return (MUSIC_TRACKS.find((track) => track.id === state.trackId) ?? MUSIC_TRACKS[0]).name
    },
    volumePct(state): number {
      return Math.round(state.volume * 100)
    },
  },
  actions: {
    /** 只注册一次：音量同步、切后台自动暂停 */
    init() {
      if (initialized) return
      initialized = true
      getAudio().volume = this.volume
      if (typeof document === 'undefined') return
      document.addEventListener('visibilitychange', () => {
        if (document.hidden && this.playing) this.pause()
      })
    },

    persist() {
      saveMusicPrefs({ trackId: this.trackId, volume: this.volume })
    },

    async playSource(src: string): Promise<boolean> {
      const el = getAudio()
      el.src = src
      try {
        await el.play()
        this.playing = true
        return true
      } catch {
        this.playing = false
        return false
      }
    },

    async play(): Promise<boolean> {
      this.init()
      const src = this.localUrl || this.current.src
      return this.playSource(src)
    },

    pause() {
      getAudio().pause()
      this.playing = false
    },

    async next(): Promise<boolean> {
      const index = MUSIC_TRACKS.findIndex((track) => track.id === this.trackId)
      const next = MUSIC_TRACKS[(index + 1 + MUSIC_TRACKS.length) % MUSIC_TRACKS.length]
      this.trackId = next.id
      this.localName = ''
      this.localUrl = ''
      this.persist()
      if (this.playing) return this.play()
      return true
    },

    async select(trackId: string): Promise<boolean> {
      this.trackId = trackId
      this.localName = ''
      this.localUrl = ''
      this.persist()
      return this.play()
    },

    setVolume(volume: number) {
      this.volume = Math.min(1, Math.max(0, volume))
      getAudio().volume = this.volume
      this.persist()
    },

    async playLocal(file: File): Promise<boolean> {
      if (objectUrl) URL.revokeObjectURL(objectUrl)
      objectUrl = URL.createObjectURL(file)
      this.localName = file.name
      this.localUrl = objectUrl
      return this.playSource(objectUrl)
    },
  },
})