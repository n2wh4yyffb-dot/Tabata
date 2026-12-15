// Cambia este número cada vez que actualices la app.
const VERSION = 'tabata-v39';
const FILES = [
  './', './index.html', './manifest.webmanifest', './nosleep.mp4',
  './icons/apple-touch-icon.png', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png',
  './fonts/barlow-condensed-latin-500-normal.woff2', './fonts/barlow-condensed-latin-600-normal.woff2',
  './fonts/barlow-condensed-latin-700-normal.woff2', './fonts/barlow-condensed-latin-800-normal.woff2',
  './audio/equipo.mp3', './audio/tres.mp3', './audio/dos.mp3', './audio/uno.mp3', './audio/vamos-equipo.mp3',
  './audio/hyrox-equipo.mp3', './audio/hyrox-tres.mp3', './audio/hyrox-dos.mp3', './audio/hyrox-uno.mp3',
  './audio/hyrox-vamonos.mp3', './audio/hyrox-buen-trabajo.mp3',
  './audio/hyrox-ultima.mp3', './audio/hyrox-descanso.mp3', './audio/hyrox-carrera.mp3',
  './audio/descanso.mp3', './audio/ultima.mp3', './audio/buen-trabajo.mp3', './audio/carrera.mp3', './audio-carrera.js',
  './fonts/inter-latin-400-normal.woff2', './fonts/inter-latin-500-normal.woff2', './fonts/inter-latin-600-normal.woff2',
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(VERSION)
      .then(c => Promise.all(FILES.map(f => fetch(f, {cache: 'no-store'}).then(r => r.ok && c.put(f, r)).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// La página y el manifest: primero internet (así siempre ves la última versión);
// si no hay conexión o tarda más de 3 s, se usa la copia guardada.
// Fuentes e iconos: primero la copia guardada (no cambian).
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  // El vídeo antiapagado: primero la copia guardada (funciona sin conexión).
  // iOS lo pide por trozos (Range), así que se responde el trozo pedido desde la copia.
  if (url.pathname.endsWith('.mp4')) {
    e.respondWith((async () => {
      const hit = await caches.match(req, {ignoreSearch: true});
      if (hit) {
        const range = req.headers.get('range');
        if (!range) return hit;
        const buf = await hit.clone().arrayBuffer();
        const m = /bytes=(\d*)-(\d*)/.exec(range);
        let start = m && m[1] ? parseInt(m[1], 10) : 0;
        let end = m && m[2] ? parseInt(m[2], 10) : buf.byteLength - 1;
        if (m && !m[1] && m[2]) { start = Math.max(0, buf.byteLength - parseInt(m[2], 10)); end = buf.byteLength - 1; }
        end = Math.min(end, buf.byteLength - 1);
        if (start > end) return new Response(null, {status: 416, headers: {'Content-Range': `bytes */${buf.byteLength}`}});
        return new Response(buf.slice(start, end + 1), {status: 206, headers: {
          'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes',
          'Content-Range': `bytes ${start}-${end}/${buf.byteLength}`,
          'Content-Length': String(end - start + 1)}});
      }
      const res = await fetch(req);
      if (res && res.ok && res.status === 200) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return res;
    })());
    return;
  }

  const isPage = req.mode === 'navigate' || /\.(html|webmanifest)$/.test(url.pathname) || url.pathname.endsWith('/');
  if (isPage) {
    e.respondWith(new Promise(resolve => {
      let done = false;
      const finish = r => { if (!done && r) { done = true; resolve(r); } };
      const fromCache = () => caches.match(req, {ignoreSearch: true}).then(hit => hit || caches.match('./index.html'));
      const timer = setTimeout(() => fromCache().then(finish), 3000);
      fetch(req, {cache: 'no-store'}).then(res => {
        clearTimeout(timer);
        if (res && res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
        finish(res);
      }).catch(() => {
        clearTimeout(timer);
        fromCache().then(r => finish(r || Response.error()));
      });
    }));
    return;
  }

  e.respondWith(
    caches.match(req, {ignoreSearch: true}).then(hit => hit || fetch(req).then(res => {
      if (res && res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return res;
    }))
  );
});
