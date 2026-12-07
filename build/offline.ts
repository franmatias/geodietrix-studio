import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import type { Plugin } from 'vite'

export function offlineApp(): Plugin {
  return {
    name: 'geodietrix-offline',
    apply: 'build',
    generateBundle(_options, bundle) {
      const publicFiles = ['manifest.webmanifest', 'app-icon.svg', 'app-icon-192.png', 'app-icon-512.png']
      const assets = ['index.html', ...publicFiles, ...Object.keys(bundle).filter(file =>
        !file.endsWith('.map') && file !== 'index.html',
      )].sort()
      const hash = createHash('sha256').update(assets.join('\n'))
      for (const filename of publicFiles) hash.update(readFileSync(`public/${filename}`))
      for (const filename of Object.keys(bundle).sort()) {
        const item = bundle[filename]
        hash.update(item.type === 'asset' ? item.source : item.code)
      }
      const version = hash.digest('hex').slice(0, 12)
      this.emitFile({ type: 'asset', fileName: 'service-worker.js', source: `
const scope = self.registration.scope
const prefix = 'geodietrix:' + scope + ':'
const cacheName = prefix + '${version}'
const url = path => new URL(path, scope).href
const shell = url('index.html')
const assets = new Set(${JSON.stringify(assets)}.map(url))
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll([...assets].map(asset =>
    new Request(asset, { cache: 'reload' })
  ))))
})
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith(prefix) && key !== cacheName)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()))
})
self.addEventListener('message', event => {
  if (event.data === 'activate-update') event.waitUntil(self.skipWaiting())
})
self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return
  const target = request.mode === 'navigate' ? shell : request.url
  if (!assets.has(target)) return
  event.respondWith(caches.open(cacheName).then(cache => cache.match(target))
    .then(cached => cached || fetch(request)))
})
` })
    },
  }
}
