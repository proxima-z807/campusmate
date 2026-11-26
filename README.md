# 智伴 CampusMate

面向大学生的一站式智能学习助手 —— 把日程、竞赛、汇报大纲收进同一个对话框。

- 说一句话就能建日程，月历/周视图直接拖拽改期
- 27 条精选赛事 + 10 类大纲模板，找竞赛、写大纲不用再翻群聊
- 专注、洞察、桌宠、命令面板围绕同一条日程闭环
- 前端 2 个运行时依赖；后端零第三方依赖；构建产物是约 573 KB 的单文件 HTML，双击即用、可离线

## 快速体验

生产构建会同时产出两份产物：

| 文件 | 用途 |
| --- | --- |
| `dist/` | 部署用静态目录（`index.html` + 外置的 `assets/`、`音乐/`、`语音/`） |
| `preview.html` | 完全自包含的单文件版本，双击即可离线打开，适合当面演示 |

> `preview.html` 在 `file://` 协议下会跳过 Service Worker 注册、也不发起任何 `/api` 请求，所有功能走本地规则与本地数据。

## 功能清单

| 模块 | 能力 |
| --- | --- |
| 对话式日程 | 中文口语解析日期与时段（大后天/周X/X月X日/下午3点…），生成日程卡一键入历；竞赛推荐、大纲生成、情绪化闲聊共用同一个对话框 |
| 竞赛库 | 按年级与关键词筛选赛事、收藏、生成备赛计划与报名提醒，赛程可直接转成日历事项 |
| 大纲引擎 | 10 类结构模板按页数、时长切分，支持连续调整页数、按受众插页，一键复制 Markdown / 下载 |
| 专注 | 番茄钟可关联日程，计时结束自动勾完成；本地轻音乐跨页面持续播放 |
| 学习洞察 | 专注热力图、趋势柱状图、日程完成率、竞赛方向分布、自然语言结论与周报导出（含学习星系视图） |
| 桌宠陪伴 | 纯 CSS / SVG 绘制，7 种状态、上下文文案、可执行建议、成长形态与离线语音片段 |
| 命令面板 | `Ctrl / Cmd + K` 唤起，模糊过滤全站页面、快捷指令、切换主题与导出数据 |

数据全部保存在浏览器 `localStorage`，支持整包 JSON 备份/恢复与 ICS 日历导出，不上传业务数据。

## 技术栈

| 层 | 选型 |
| --- | --- |
| 前端 | Vue 3.5 + TypeScript 5.7 + Pinia 2.3 + Vite 6 |
| 样式 | 无 UI 组件库，自研 CSS 设计令牌（浅色 / 深色双主题），动效使用 CSS / SVG，并适配 `prefers-reduced-motion` |
| 智能层 | 规则引擎负责意图路由、日期解析、大纲切分；GLM-4-flash 仅做可选增强，失败自动降级 |
| 服务端 | 单文件 `server/index.mjs`，仅用 Node 内置模块，负责模型代理与安全防护 |
| 运行时依赖 | 仅 `vue`、`pinia` 两个 |

## 运行

环境要求：Node.js 20 LTS 或更高版本。

```bash
npm install
npm run server    # 启动模型代理，默认 http://127.0.0.1:8787
npm run dev       # 启动前端开发服务，默认 http://localhost:5173，/api 已代理到 8787
```

构建与类型检查：

```bash
npm run typecheck   # vue-tsc --noEmit
npm run build       # 类型检查 + 生产构建，输出 dist/ 与 preview.html
npm run preview     # 本地预览构建产物
```

开启真 AI（可选）：复制 `.env.example` 为 `.env`，填写 `LLM_API_KEY`（留空或未配置时接口返回 503，前端自动回落本地规则，功能不中断）。`.env` 只被服务端读取，前端构建产物中不含任何 Key。

## 目录结构

```
web/
├─ index.html                 # 入口 HTML（含 PWA manifest 引用）
├─ package.json
├─ vite.config.ts             # 构建配置 + 单文件内联插件
├─ tsconfig.json
├─ preview.html               # 构建产物：单文件离线版
├─ dist/                      # 构建产物：部署静态根
├─ public/                    # 原样拷贝到 dist/ 的静态文件（manifest、Service Worker、图标）
├─ src/
│  ├─ main.ts / App.vue
│  ├─ components/
│  │  ├─ calendar/            # 月视图、周视图、事件表单、待办、批量清理
│  │  ├─ chat/                # 对话框、消息卡（日程 / 竞赛 / 大纲）
│  │  ├─ insights/            # 学习洞察与学习星系
│  │  ├─ layout/              # 顶栏、主布局、Toast
│  │  ├─ pomodoro/  tools/  pet/  command/  landing/  sidebar/  splash/  stage/
│  ├─ stores/                 # Pinia：日程、对话、竞赛、收藏、番茄、音乐、用户档案
│  ├─ utils/                  # 日期解析、意图识别、大纲模板、洞察统计、备份、导入导出
│  ├─ styles/                 # 设计令牌与全局样式（双主题）
│  └─ types/
├─ server/
│  ├─ index.mjs               # 零依赖 HTTP 服务：/api/health、/api/outline、/api/chat
│  └─ ...
├─ deploy/                    # Nginx 配置、systemd 单元、安装与更新脚本
├─ scripts/                   # 图标、桌宠语音等资源的生成脚本
├─ 音乐/                       # 轻音乐资源（外置，随 dist 与 preview 一起交付）
├─ 语音/                       # 桌宠离线语音片段（外置）
└─ docs/                      # 发布稿与截图
```

## 部署（Nginx + systemd）

线上形态保持不变：前端静态资源由 Nginx 直接托管，Node 服务常驻在 8787，Nginx 把 `/api/` 反向代理过去。

1. 构建后把 `dist/` 同步到服务器静态根 `/var/www/campusmate/dist`，同时保留同级的 `音乐/`、`语音/` 目录。
2. 将 `server/` 部署到进程目录，写入生产 `.env`（`LLM_BASE_URL`、`LLM_API_KEY`、`LLM_MODEL`、`PORT`、`HOST`），文件权限 600。
3. 用 `deploy/campusmate.service` 注册 systemd 服务并设置开机自启：

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now campusmate
sudo systemctl status campusmate
```

4. 用 `deploy/nginx.conf` 配置站点：`root /var/www/campusmate/dist;`，`location /api/ { proxy_pass http://127.0.0.1:8787; }`，静态资源加缓存头，并开启 gzip。
5. 发布后在 HTTPS 域名下访问，浏览器即可把站点「安装到桌面」（需要 manifest 与 Service Worker，HTTP 内网地址不支持）。

常用运维：

```bash
sudo systemctl restart campusmate     # 更新后端后重启
sudo journalctl -u campusmate -f      # 查看服务日志
```

## 离线单文件说明

`npm run build` 会在 `dist/` 之外额外生成根目录的 `preview.html`：

- JS 打包结果与 CSS 全部内联进 HTML，图标使用内联 SVG，字体使用系统字体栈，页面不发起任何第三方请求；
- 音频等大文件保持外置（`音乐/`、`语音/`），与 `preview.html` 同目录即可使用，不占用单文件体积；
- 双击打开即为完整应用，与线上版本共用同一套代码与数据格式；
- 构建时不做任何依赖联网的动作，产物可拷进 U 盘带到任意离线环境。

## 截图

截图统一放在 `docs/screenshots/`，命名规则：`两位序号-小写英文短名.png`，建议 1920×1080 无损导出。

| 文件名 | 内容 |
| --- | --- |
| `01-home.png` | 首页（浅色主题） |
| `02-chat-schedule.png` | 对话框一句话建日程 |
| `03-calendar-month.png` | 日程管理 · 月视图 |
| `04-calendar-week.png` | 日程管理 · 周视图与冲突并排 |
| `05-competitions.png` | 竞赛库筛选 |
| `06-outline.png` | 大纲生成结果卡 |
| `07-pomodoro.png` | 专注 · 番茄钟 |
| `08-insights.png` | 学习洞察看板 |
| `09-pet.png` | 桌宠互动气泡 |
| `10-command-palette.png` | 命令面板 |
| `11-dark-theme.png` | 深色主题（星空背景） |
| `12-narrow-screen.png` | 窄屏响应式布局 |

## 资源与版权

- 仓库**不包含** `音乐/`（3 首第三方轻音乐）与 `语音/`（桌宠离线语音包）：前者涉及第三方音乐版权，后者为可再生成的派生资源，二者体积也较大。
- 克隆后这两个目录为空：轻音乐列表会为空，桌宠语音会回退到浏览器 TTS；其余功能不受影响。语音包可用 `python scripts/gen_pet_voice.py`（Edge TTS，需联网一次）重新生成。
- 项目内字体、图标为系统字体栈与内联 SVG，无第三方图片素材。

## 许可证

本项目为个人学习作品，保留所有权利。未经作者书面许可，请勿用于商业用途；如需引用代码或方案，请注明出处。