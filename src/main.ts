import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import './styles/main.css'
import './styles/cards.css'

createApp(App).use(createPinia()).mount('#app')
const canRegisterServiceWorker =
  'serviceWorker' in navigator &&
  (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')

// 单文件预览（file://）不注册 SW，保持双击离线打开的行为
if (canRegisterServiceWorker) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((error) => {
      console.warn('[campusmate] Service Worker 注册失败', error)
    })
  })
}