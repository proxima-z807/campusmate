<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useToast } from '@/composables/useToast'
import { useMusicStore } from '@/stores/music'

const toast = useToast()
const music = useMusicStore()

const fileInput = ref<HTMLInputElement | null>(null)

async function toggle() {
  if (music.playing) {
    music.pause()
    return
  }
  const ok = await music.play()
  if (!ok) {
    toast.warn('无法播放：请确认「音乐」文件夹与 preview.html 在同一目录，或用「导入音乐」')
  }
}

async function pick(trackId: string) {
  const ok = await music.select(trackId)
  if (!ok) toast.warn('找不到音乐文件：请把「音乐」文件夹放在 preview.html 同目录')
}

function pickFile() {
  fileInput.value?.click()
}

async function onFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  const ok = await music.playLocal(file)
  if (ok) toast.success(`正在播放：${file.name}`)
  else toast.warn('无法播放该音频文件，试试 mp3 / m4a / wav')
  input.value = ''
}

function onVolume(event: Event) {
  const value = Number((event.target as HTMLInputElement).value)
  music.setVolume(value / 100)
}

onMounted(() => music.init())
</script>

<template>
  <section class="panel-card music-card">
    <div class="card-head">
      <span class="card-title">专注音乐</span>
      <span class="chip">{{ music.playing ? '播放中' : '已暂停' }}</span>
    </div>

    <div class="track-list">
      <button
        v-for="track in music.tracks"
        :key="track.id"
        class="track-item"
        :class="{ 'is-active': track.id === music.trackId && !music.localName }"
        @click="pick(track.id)"
      >
        <span class="track-label">{{ track.name }}</span>
        <small>{{ track.id === music.trackId && music.playing ? '播放中' : '轻音乐' }}</small>
      </button>
    </div>

    <div class="music-controls">
      <button class="btn btn-primary btn-sm" @click="toggle">
        {{ music.playing ? '暂停' : '播放' }}
      </button>
      <button class="btn btn-ghost btn-sm" @click="pickFile">导入音乐</button>
      <label class="volume-row">
        <span>音量</span>
        <input
          class="volume-range"
          type="range"
          min="0"
          max="100"
          step="1"
          :value="music.volumePct"
          @input="onVolume"
        />
        <em>{{ music.volumePct }}%</em>
      </label>
    </div>

    <input ref="fileInput" class="hidden-input" type="file" accept="audio/*" @change="onFile" />

    <p v-if="music.localName" class="local-note">
      本地音乐：{{ music.localName }}（不上传，刷新后需重新选择）
    </p>
    <p v-else class="music-note">
      歌曲来自 preview.html 同目录的「音乐」文件夹；也可导入自己的 mp3。
    </p>
  </section>
</template>

<style scoped>
.music-card {
  background:
    linear-gradient(160deg, var(--outline-soft), transparent 66%),
    var(--panel);
}

.track-list {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.track-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 9px;
  border-radius: 9px;
  border: 1px solid var(--border);
  background: var(--panel-2);
  text-align: left;
}

.track-item small {
  flex: 0 0 auto;
  font-size: 10px;
  color: var(--text-3);
}

.track-item.is-active {
  border-color: var(--outline);
  box-shadow: 0 0 0 2px var(--outline-soft);
}

.track-label {
  font-size: 11.5px;
  line-height: 1.45;
  color: var(--text);
  word-break: break-all;
}

.music-controls {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}

.volume-row {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1;
  min-width: 120px;
  font-size: 10.5px;
  color: var(--text-3);
}

.volume-range {
  flex: 1;
  accent-color: var(--primary);
}

.volume-row em {
  font-style: normal;
  font-size: 10px;
  color: var(--text-3);
  min-width: 28px;
  text-align: right;
}

.hidden-input {
  display: none;
}

.local-note {
  margin: 8px 0 0;
  font-size: 10px;
  line-height: 1.6;
  color: var(--competition);
  word-break: break-all;
}

.music-note {
  margin: 8px 0 0;
  font-size: 10px;
  line-height: 1.6;
  color: var(--text-3);
}
</style>