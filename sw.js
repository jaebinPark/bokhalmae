// 오프라인에서도 열리도록 앱 파일을 저장해 두는 서비스 워커
// 앱을 고쳐 올릴 때는 아래 VERSION 숫자를 바꿔 주세요 (예: v2). 그래야 휴대폰이 새 파일을 받아요.
const VERSION = "bokhalmae-v96";
const CORE = ["./", "index.html", "config.js", "css/style.css", "manifest.webmanifest",
  "js/app.js", "js/store.js", "js/comfort.js", "js/wish.js", "js/ads.js", "js/assets.js", "js/share.js", "js/nudge.js", "js/today.js", "js/persona.js", "js/samsin.js", "js/install.js", "js/zoom.js",
  "engine/fortune-engine.js", "engine/fortune-data.js", "engine/fortune-data-more.js", "engine/saju.js", "engine/lotto.js", "engine/fortune-data-saju.js", "engine/fortune-data-period.js", "engine/fortune-data-compat.js"];
// 받을 때 휴대폰에 남은 옛 파일(사이트가 10분 동안 보관하라고 함)을 쓰지 않고 새로 받음 (2026-12-28: 휴대폰에서 새 버전이 안 보이던 문제)
self.addEventListener("install", e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE.map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith("bokhalmae-") && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// 이 앱의 저장본에서만 찾음 (같은 주소의 다른 앱 저장본은 쓰지 않음)
const mine = req => caches.open(VERSION).then(c => c.match(req));
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  // 앱 파일: 먼저 인터넷에서 새로 받고(바뀌었는지 사이트에 꼭 물어봄 · no-cache), 안 되면 저장본 / 이미지·소리: 저장본 먼저
  const isAsset = /\/assets\//.test(req.url);
  e.respondWith(isAsset
    ? mine(req).then(hit => hit || fetch(req).then(res => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); } return res; }))
    : fetch(req, { cache: "no-cache" }).then(res => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); } return res; }).catch(() => mine(req).then(hit => hit || mine("index.html"))));
});
