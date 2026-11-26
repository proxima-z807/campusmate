<script setup lang="ts">
const emit = defineEmits<{
  (e: 'pick', prompt: string): void
}>()

const examples = [
  {
    key: 'calendar',
    title: '安排这周复习',
    desc: '一句话生成一周计划，逐条加入日历',
    prompt: '帮我安排这周复习计划，重点准备期末考试',
  },
  {
    key: 'trophy',
    title: '找适合的比赛',
    desc: '按年级和专业方向筛出能报的赛事',
    prompt: '最近有什么适合大二的前端比赛？',
  },
  {
    key: 'doc',
    title: '生成汇报大纲',
    desc: 'PPT / 论文 / 答辩，一键生成结构',
    prompt: '生成一个项目汇报PPT大纲，主题是校园智能学习助手',
  },
]
</script>

<template>
  <div class="welcome">
    <div class="welcome-hero">
      <div class="hero-icon">
        <svg viewBox="0 0 24 24" fill="none" width="26" height="26">
          <path
            d="M6 16.5V7.5l6 4.6 6-4.6v9"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <circle cx="12" cy="19.5" r="1.2" fill="currentColor" />
        </svg>
      </div>
      <h1>你好，我是智伴 <em>CampusMate</em></h1>
      <p>把你的课表、复习、比赛、汇报交给我。说一句话，我帮你落到日程、找到比赛、写出大纲。</p>
    </div>

    <div class="example-grid">
      <button v-for="item in examples" :key="item.key" class="example-card" @click="emit('pick', item.prompt)">
        <span class="example-icon" :class="`i-${item.key}`">
          <svg v-if="item.key === 'calendar'" viewBox="0 0 24 24" fill="none" width="16" height="16">
            <rect x="3.5" y="5" width="17" height="15" rx="3" stroke="currentColor" stroke-width="1.7" />
            <path d="M8 3v4M16 3v4M3.5 10h17M8 14h2M14 14h2M8 17.5h2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
          </svg>
          <svg v-else-if="item.key === 'trophy'" viewBox="0 0 24 24" fill="none" width="16" height="16">
            <path d="M8 4h8v4.5a4 4 0 0 1-8 0V4Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" />
            <path d="M8 5.5H5.5v1A3.5 3.5 0 0 0 9 10M16 5.5h2.5v1A3.5 3.5 0 0 1 15 10M12 12.5V16M8.5 20h7M10 20v-4h4v4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          <svg v-else viewBox="0 0 24 24" fill="none" width="16" height="16">
            <path d="M6 3.5h8l4 4V20a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 5 20V5A1.5 1.5 0 0 1 6.5 3.5Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" />
            <path d="M13.5 3.5V8H18M8.5 12h7M8.5 15.5h7M8.5 19h4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
          </svg>
        </span>
        <strong>{{ item.title }}</strong>
        <span class="example-desc">{{ item.desc }}</span>
        <em>点一下填入输入框 →</em>
      </button>
    </div>

    <div class="capability-row">
      <span class="chip">智能日程管家</span>
      <span class="chip">竞赛 / 资料速查</span>
      <span class="chip">一键大纲生成</span>
      <span class="chip">本地数据持久化</span>
    </div>
  </div>
</template>

<style scoped>
.welcome {
  max-width: 720px;
  margin: 0 auto;
  padding: 26px 24px 18px;
  animation: fadeUp 0.4s ease both;
}

.welcome-hero {
  text-align: center;
}

.hero-icon {
  display: grid;
  place-items: center;
  width: 54px;
  height: 54px;
  margin: 0 auto 14px;
  border-radius: 16px;
  color: #fff;
  background: linear-gradient(135deg, var(--primary), var(--primary-2));
  box-shadow: 0 16px 34px -14px rgba(91, 108, 255, 0.9);
}

.welcome-hero h1 {
  margin: 0 0 8px;
  font-size: 20px;
  font-weight: 700;
  letter-spacing: 0.01em;
}

.welcome-hero em {
  font-style: normal;
  background: linear-gradient(120deg, var(--primary), var(--primary-2));
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.welcome-hero p {
  max-width: 520px;
  margin: 0 auto;
  font-size: 13px;
  line-height: 1.8;
  color: var(--text-2);
}

.example-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin-top: 22px;
}

.example-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 5px;
  padding: 14px;
  border-radius: var(--radius);
  text-align: left;
  background: var(--panel);
  border: 1px solid var(--border);
  box-shadow: var(--shadow-sm);
  transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
}

.example-card:hover {
  transform: translateY(-2px);
  border-color: var(--primary-line);
  box-shadow: var(--shadow);
}

.example-icon {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  margin-bottom: 4px;
  border-radius: 9px;
  color: var(--primary);
  background: var(--primary-soft);
}

.example-icon.i-trophy {
  color: var(--competition);
  background: var(--competition-soft);
}

.example-icon.i-doc {
  color: var(--outline);
  background: var(--outline-soft);
}

.example-card strong {
  font-size: 13px;
  color: var(--text);
}

.example-desc {
  font-size: 11.5px;
  line-height: 1.6;
  color: var(--text-3);
}

.example-card em {
  margin-top: 4px;
  font-style: normal;
  font-size: 11px;
  font-weight: 500;
  color: var(--primary);
}

.capability-row {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6px;
  margin-top: 20px;
}

@media (max-width: 760px) {
  .welcome {
    padding: 18px 16px 12px;
  }

  .example-grid {
    grid-template-columns: 1fr;
  }

  .welcome-hero h1 {
    font-size: 18px;
  }
}
</style>