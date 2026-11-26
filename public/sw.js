/**
 * 智伴 CampusMate Service Worker
 * 首次安装预缓存应用外壳；静态资源 cache-first；接口一律走网络；离线导航回退到 index.html。
 * 不含任何第三方依赖，可直接以静态文件分发。
 */
const CACHE_NAME = 'campusmate-v1'
const PRECACHE_URLS = ['./', './index.html']
const OFFLINE_FALLBACK = './index.html'
const STATIC_PATH_PATTERNS = [/\/assets\//, /\/语音\//, /\/音乐\//]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
      .catch((error) => console.warn('[campusmate] 预缓存失败', error)),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  // 跨域请求（模型接口等）不介入，交给浏览器默认行为
  if (url.origin !== self.location.origin) return
  // 接口一律走网络，不写入缓存
  if (url.pathname.startsWith('/api/')) return

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() =>
        caches.match(request).then((cached) =>
          cached ||
          caches.match(OFFLINE_FALLBACK).then(
            (fallback) =>
              fallback ||
              new Response('当前离线，请连接网络后重试。', {
                status: 503,
                headers: { 'Content-Type': 'text/plain; charset=utf-8' },
              }),
          ),
        ),
      ),
    )
    return
  }

  if (!STATIC_PATH_PATTERNS.some((pattern) => pattern.test(url.pathname))) return

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached
      return fetch(request).then((response) => {
        if (response && response.ok) {
          const copy = response.clone()
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {})
        }
        return response
      })
    }),
  )
})