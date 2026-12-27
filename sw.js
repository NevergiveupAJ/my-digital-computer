/* sw.js — makes the computer work without internet.
   It tries the newest files first; if you are offline it uses the saved copy. */
const CACHE = 'my-digital-computer-2';
const FILES = ['./', 'index.html', 'style.css', 'core.js', 'storage.js', 'zip.js', 'windows.js', 'runner.js', 'app-files.js', 'app-notepad.js', 'app-media.js', 'app-tools.js', 'app-browser.js', 'app-code.js', 'app-terminal.js', 'app-ai.js', 'app-settings.js', 'desktop.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('my-digital-computer') && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url), base = new URL('./', self.location).pathname;
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.pathname.startsWith(base)) return;
  const name = url.pathname.slice(base.length) || './'; if (!FILES.includes(name)) return;
  const net = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(name, copy))); } return r; });
  const saved = () => caches.open(CACHE).then(c => c.match(name));
  const slow = new Promise(ok => setTimeout(ok, 3000)).then(saved);
  e.respondWith(Promise.race([net.then(r => r.ok ? r : saved().then(s => s || r)), slow.then(s => s || net)]).catch(() => saved().then(s => s || Response.error())));
});
