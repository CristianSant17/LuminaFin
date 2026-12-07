const CACHE_VERSION = '2.0.0-64c4b7c-mxdinum5';
const LOCAL_CACHE = `LuminaFin-local-${CACHE_VERSION}`;
const RUNTIME_CACHE = `LuminaFin-runtime-${CACHE_VERSION}`;
const LOCAL_ASSETS = [
  '.',
  'index.html',
  'style.css',
  'script.js',
  'src/core/money.js',
  'src/core/finance.js',
  'src/core/fixed-expenses.js',
  'src/core/currency.js',
  'src/core/coffers.js',
  'src/core/credit-cards.js',
  'src/core/planning.js',
  'src/core/presets.js',
  'src/core/help.js',
  'src/core/demo-data.js',
  'src/core/missions.js',
  'src/core/device-sync.js',
  'src/core/backup.js',
  'src/core/destructive-actions.js',
  'src/core/month-close.js',
  'src/core/state-preview.js',
  'src/core/version.js',
  'src/core/validation.js',
  'src/core/appearance.js',
  'src/storage/schema.js',
  'src/storage/recovery.js',
  'src/ui/interface-mode.js',
  'src/ui/focus-management.js',
  'src/ui/navigation.js',
  'src/ui/service-worker-updates.js',
  'src/ui/shortcuts.js',
  'vendor/qrcode.mjs',
  'version.json',
  'manifest.json',
  'icon.svg',
  'icon-192.png',
  'icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(LOCAL_CACHE);
    await Promise.all(LOCAL_ASSETS.map(async (asset) => {
      try {
        await cache.add(asset);
      } catch (error) {
        console.warn(`Não foi possível armazenar o recurso opcional ${asset}:`, error);
      }
    }));
  })());
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames
      .filter((name) => name.startsWith('LuminaFin-')
        && name !== LOCAL_CACHE
        && name !== RUNTIME_CACHE)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  const isLocal = url.origin === self.location.origin;
  const cacheName = isLocal ? LOCAL_CACHE : RUNTIME_CACHE;
  const immutableAsset = /(?:\.svg|\.png|\.jpe?g|\.gif|\.webp|\.ico|\.woff2?|\.ttf|\.otf)$/i
    .test(url.pathname);

  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    let cached = null;
    try {
      cached = await cache.match(event.request);
    } catch (error) {
      console.warn('Não foi possível ler o cache local:', error);
    }

    if (immutableAsset && cached) return cached;

    try {
      const request = new self.Request(event.request, { cache: 'no-store' });
      const response = await fetch(request);
      if (response.ok && response.type !== 'opaque') {
        await cache.put(event.request, response.clone()).catch((error) => {
          console.warn('Não foi possível atualizar o cache local:', error);
        });
      }
      return response;
    } catch {
      if (cached) return cached;
      if (event.request.destination === 'document') {
        const fallback = await cache.match('index.html');
        if (fallback) return fallback;
      }
      return new Response('', { status: 504, statusText: 'Offline' });
    }
  })());
});
