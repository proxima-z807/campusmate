import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'

const rootDir = fileURLToPath(new URL('.', import.meta.url))

/**
 * 把 dist 中的 JS / CSS 内联进 index.html，另存为 preview.html。
 * 产物是完全自包含的单文件，双击即可离线打开（file:// 协议）。
 */
function inlineSingleFile(): Plugin {
  return {
    name: 'campusmate-inline-single-file',
    apply: 'build',
    closeBundle() {
      const distDir = resolve(rootDir, 'dist')
      let html = readFileSync(resolve(distDir, 'index.html'), 'utf8')

      html = html.replace(
        /<script\b([^>]*?)\ssrc="\.\/([^"]+)"([^>]*)><\/script>/g,
        (_match, before: string, src: string, after: string) => {
          const code = readFileSync(resolve(distDir, src), 'utf8').replace(/<\/script>/g, '<\\/script>')
          return `<script${before.replace(/\scrossorigin\b/g, '')}${after}>${code}</script>`
        },
      )

      html = html.replace(
        /<link\b([^>]*?)href="\.\/([^"]+)"([^>]*)>/g,
        (_match, before: string, href: string, after: string) => {
          if (!/\srel="stylesheet"/.test(`${before}${after}`)) return _match
          return `<style>${readFileSync(resolve(distDir, href), 'utf8')}</style>`
        },
      )

      writeFileSync(resolve(rootDir, 'preview.html'), html, 'utf8')

      // 曲库文件夹随预览一起交付；dist 也放一份，便于 npm start 访问
      const musicDir = resolve(rootDir, '音乐')
      if (existsSync(musicDir)) {
        cpSync(musicDir, resolve(distDir, '音乐'), { recursive: true })
      }

      // 桌宠离线语音包同样随预览交付（与 preview.html 同级）
      const voiceDir = resolve(rootDir, '语音')
      if (existsSync(voiceDir)) {
        cpSync(voiceDir, resolve(distDir, '语音'), { recursive: true })
      }
    },
  }
}

export default defineConfig({
  // 相对路径产物，dist 可直接用浏览器打开
  base: './',
  plugins: [vue(), inlineSingleFile()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    open: false,
    proxy: {
      // 本地大纲 AI 代理（server/index.mjs）默认监听 8787
      '/api': 'http://localhost:8787',
    },
  },
})