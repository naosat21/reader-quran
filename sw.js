const SHELL = 'quran-shell-v19';
const DATA = 'quran-data-v1';
const NETWORK_WAIT = 2500;
const FILES = [
  './', 'css/app.css', 'manifest.webmanifest', 'icons/sprite.svg', 'icons/ornament-v.svg', 'icons/star.svg', 'icons/icon-192.png', 'icons/favicon.png?v=2',
  ...['boot', 'app', 'card', 'chrome', 'clock', 'data', 'dom', 'i18n', 'ics', 'install', 'magnetic', 'palette', 'player', 'prayer', 'print', 'search', 'sections', 'sidebar', 'store', 'time'].map((n) => `js/${n}.js`),
  ...['azkar', 'calendar', 'dashboard', 'duas', 'fasting', 'fastingduas', 'hifz', 'home', 'khatm', 'mushaf', 'namaz', 'names', 'onboarding', 'place', 'poses', 'prayer', 'qibla', 'quran', 'ramadan', 'reader', 'saved', 'screen', 'settings', 'shared', 'sources', 'sun', 'tasbih'].map((n) => `js/views/${n}.js`),
  ...['amiri-quran', 'golos-cyrillic', 'golos-cyrillic-ext', 'golos-latin', 'lora-cyrillic', 'lora-cyrillic-ext', 'lora-latin'].map((n) => `fonts/${n}.woff2`),
  'data/surahs.json', 'data/calendar.json', 'data/names.json', 'data/prayers.json', 'data/wmm.json', 'data/quran/1.json',
];
const PERMANENT = /\/(data\/(quran\/|surahs|cities)|fonts\/|audio\/)/;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const shell = await caches.open(SHELL);
    const data = await caches.open(DATA);
    await Promise.all(FILES.map((file) => (PERMANENT.test(`/${file}`) ? data : shell).add(new Request(file, { cache: 'reload' }))));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((n) => n.startsWith('quran-') && n !== SHELL && n !== DATA).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

async function cacheFirst(request) {
  const cache = await caches.open(DATA);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

async function audioPart(request) {
  const response = await cacheFirst(new Request(request.url));
  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get('range') || '');
  if (!range || response.status !== 200) return response;
  const bytes = await response.arrayBuffer();
  const start = Number(range[1]);
  const end = Math.min(range[2] ? Number(range[2]) : Infinity, bytes.byteLength - 1);
  if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${bytes.byteLength}` } });
  return new Response(bytes.slice(start, end + 1), {
    status: 206,
    headers: { 'Content-Type': 'audio/mpeg', 'Accept-Ranges': 'bytes', 'Content-Length': String(end - start + 1), 'Content-Range': `bytes ${start}-${end}/${bytes.byteLength}` },
  });
}

async function networkFirst(event) {
  const cache = await caches.open(SHELL);
  const key = event.request.mode === 'navigate' ? './' : event.request;
  const network = fetch(event.request).then(async (response) => {
    if (response.ok) await cache.put(key, response.clone());
    return response;
  });
  event.waitUntil(network.catch(() => {}));
  const cached = await cache.match(key);
  if (!cached) return network;
  const wait = new Promise((resolve) => setTimeout(() => resolve(cached), NETWORK_WAIT));
  return Promise.race([network.catch(() => cached), wait]);
}

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.includes('/audio/')) event.respondWith(audioPart(event.request));
  else event.respondWith(PERMANENT.test(url.pathname) ? cacheFirst(event.request) : networkFirst(event));
});
