<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useToast } from '@/composables/useToast'
import { formatHumanDate, todayStr } from '@/utils/dateParser'
import {
  addCustomQuote,
  allQuotes,
  loadCustomQuotes,
  loadOffset,
  quoteForDate,
  removeCustomQuote,
  saveOffset,
} from '@/utils/motivation'

const toast = useToast()

const quotes = ref(allQuotes())
const custom = ref(loadCustomQuotes())
const today = ref(todayStr())
const offset = ref(loadOffset(today.value))

const current = computed(() => quoteForDate(quotes.value, today.value, offset.value))
const dateLabel = computed(() => formatHumanDate(today.value))

const editorOpen = ref(false)
const manageOpen = ref(false)
const draft = ref('')
const draftAuthor = ref('')

let dayTimer: ReturnType<typeof setInterval> | null = null

function next() {
  const size = quotes.value.length
  if (!size) return
  offset.value = (offset.value + 1) % size
  saveOffset(offset.value, today.value)
}

function addQuote() {
  const text = draft.value.trim()
  if (!text) return
  custom.value = addCustomQuote(text, draftAuthor.value)
  quotes.value = allQuotes()
  draft.value = ''
  draftAuthor.value = ''
  editorOpen.value = false
  toast.success('已添加语录，之后每天会轮换到')
}

function removeQuote(id: string) {
  custom.value = removeCustomQuote(id)
  quotes.value = allQuotes()
  if (offset.value >= quotes.value.length) {
    offset.value = 0
    saveOffset(0, today.value)
  }
  toast.show('已删除该语录')
}

onMounted(() => {
  // 页面长时间打开时，跨过零点自动换一条
  dayTimer = setInterval(() => {
    const now = todayStr()
    if (now === today.value) return
    today.value = now
    offset.value = 0
  }, 60_000)
})

onBeforeUnmount(() => {
  if (dayTimer) clearInterval(dayTimer)
})
</script>

<template>
  <section class="panel-card motivation-card">
    <div class="card-head">
      <span class="card-title">今日励志</span>
      <span class="chip">{{ dateLabel }}</span>
    </div>

    <blockquote class="quote-body">
      <p class="quote-text">{{ current?.text ?? '还没有语录，先写一句给自己。' }}</p>
      <footer v-if="current?.author" class="quote-author">—— {{ current.author }}</footer>
    </blockquote>

    <div class="quote-actions">
      <button class="btn btn-soft btn-sm" @click="next">换一条</button>
      <button class="btn btn-ghost btn-sm" @click="editorOpen = !editorOpen">添加</button>
      <button class="btn btn-ghost btn-sm" @click="manageOpen = !manageOpen">管理</button>
    </div>

    <div v-if="editorOpen" class="quote-editor">
      <input
        v-model="draft"
        class="quote-input"
        maxlength="60"
        placeholder="写一句给自己打气的话"
      />
      <div class="quote-editor-row">
        <input
          v-model="draftAuthor"
          class="quote-input author-input"
          maxlength="20"
          placeholder="出处（可选）"
        />
        <button class="btn btn-primary btn-sm" :disabled="!draft.trim()" @click="addQuote">
          保存
        </button>
      </div>
    </div>

    <div v-if="manageOpen" class="quote-manage">
      <p v-if="!custom.length" class="manage-empty">
        还没有自定义语录。点「添加」写一条，之后每天会和内置语录一起轮换。
      </p>
      <div v-for="quote in custom" :key="quote.id" class="manage-row">
        <span class="manage-text">{{ quote.text }}</span>
        <button class="btn btn-ghost btn-sm danger" @click="removeQuote(quote.id)">删除</button>
      </div>
    </div>

    <p class="quote-foot">每天自动换一条；「换一条」只影响今天，明天继续自动轮换。</p>
  </section>
</template>

<style scoped>
.motivation-card {
  background:
    linear-gradient(160deg, var(--primary-soft), transparent 62%),
    var(--panel);
}

.quote-body {
  margin: 0;
  padding: 2px 0 0;
}

.quote-text {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.75;
  font-weight: 500;
  color: var(--text);
}

.quote-author {
  margin-top: 6px;
  font-size: 10.5px;
  color: var(--text-3);
  text-align: right;
}

.quote-actions {
  display: flex;
  gap: 6px;
  margin-top: 10px;
}

.quote-editor {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px dashed var(--border);
}

.quote-input {
  width: 100%;
  height: 30px;
  padding: 0 9px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--panel-2);
  color: var(--text);
  font-size: 12px;
}

.quote-editor-row {
  display: flex;
  gap: 6px;
}

.author-input {
  flex: 1;
}

.quote-manage {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px dashed var(--border);
}

.manage-empty {
  margin: 0;
  font-size: 10.5px;
  line-height: 1.6;
  color: var(--text-3);
}

.manage-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.manage-text {
  font-size: 11.5px;
  line-height: 1.5;
  color: var(--text-2);
}

.manage-row .btn {
  flex: 0 0 auto;
}

.danger {
  color: #e5484d;
}

.quote-foot {
  margin: 8px 0 0;
  font-size: 10px;
  color: var(--text-3);
}
</style>