// 오프라인에서도 열리도록 앱 파일을 저장해 두는 서비스 워커
// 앱을 고쳐 올릴 때는 아래 VERSION 숫자를 바꿔 주세요 (예: v2). 그래야 휴대폰이 새 파일을 받아요.
const VERSION = "bokhalmae-v91";
const CORE = ["./", "index.html", "config.js", "css/style.css", "manifest.webmanifest",
  "js/app.js", "js/store.js", "js/comfort.js", "js/wish.js", "js/ads.js", "js/assets.js", "js/share.js", "js/nudge.js", "js/today.js", "js/persona.js", "js/samsin.js", "js/install.js", "js/zoom.js",
  "engine/fortune-engine.js", "engine/fortune-data.js", "engine/fortune-data-more.js", "engine/saju.js", "engine/lotto.js", "engine/fortune-data-saju.js", "engine/fortune-data-period.js", "engine/fortune-data-compat.js"];
self.addEventListener("install", e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  // 앱 파일: 먼저 인터넷에서 새로 받고, 안 되면 저장본 / 이미지·소리: 저장본 먼저
  const isAsset = /\/assets\//.test(req.url);
  e.respondWith(isAsset
    ? caches.match(req).then(hit => hit || fetch(req).then(res => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); } return res; }))
    : fetch(req).then(res => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); } return res; }).catch(() => caches.match(req).then(hit => hit || caches.match("index.html"))));
});
