// 이미지 자리: assets 폴더에서 이름으로 찾고, 없으면 이름표가 붙은 칸을 보여 줌
// 속도: 확장자(webp·png·jpg)를 한꺼번에 동시에 물어보고, 앱을 열 때 모든 자리를 미리 확인해 기억해 둠
import { CONFIG } from "../config.js";

const found = new Map(); // 이름 → Promise<주소 또는 null>
const CACHE_KEY = "bokhalmae.assets." + (CONFIG.BUILD || CONFIG.VERSION); // 올릴 때마다 BUILD가 바뀌어 예전 기억을 버림
let saved = {};
try { saved = JSON.parse(sessionStorage.getItem(CACHE_KEY) || "{}"); } catch (e) { saved = {}; }
const remember = (name, url) => { saved[name] = url; try { sessionStorage.setItem(CACHE_KEY, JSON.stringify(saved)); } catch (e) {} };

function probe(url) {
  return new Promise(res => { const img = new Image(); img.onload = () => res(true); img.onerror = () => res(false); img.src = url; });
}
/** 이미지 주소를 찾아 줌 (webp → png → jpg 우선순위, 요청은 동시에). 없으면 null */
export function findAsset(name) {
  if (found.has(name)) return found.get(name);
  if (name in saved) { const p = Promise.resolve(saved[name]); found.set(name, p); return p; }
  const exts = CONFIG.ASSET_EXT;
  const p = Promise.all(exts.map(ext => probe(`assets/${name}.${ext}`))).then(oks => {
    const i = oks.indexOf(true), url = i >= 0 ? `assets/${name}.${exts[i]}` : null;
    remember(name, url);
    return url;
  });
  found.set(name, p);
  return p;
}

// 소리·영상: 확장자를 동시에 확인
const media = new Map();
export function findMedia(name, exts) {
  if (media.has(name)) return media.get(name);
  const key = "m:" + name;
  if (key in saved) { const p = Promise.resolve(saved[key]); media.set(name, p); return p; }
  const p = Promise.all(exts.map(ext => fetch(`assets/${name}.${ext}`, { method: "HEAD" }).then(r => r.ok).catch(() => false))).then(oks => {
    const i = oks.indexOf(true), url = i >= 0 ? `assets/${name}.${exts[i]}` : null;
    remember(key, url);
    return url;
  });
  media.set(name, p);
  return p;
}

// 앱에서 쓰는 모든 그림 자리 (앱을 열 때 한꺼번에 미리 확인)
export const ALL_SLOTS = [
  "halmae-face", "secret-birthday", "secret-gold", "secret-wish100", "secret-danger",
  "door-closed", "door-open", "room-bg-1", "room-bg-2", "room-bg-3", "wish-bg", "sleep-bg",
  "halmae-idle", "halmae-talk", "halmae-pray", "halmae-grumpy", "halmae-warm", "halmae-comfort", "halmae-awaken", "halmae-true", "halmae-point",
  "candle-desk", "envelope", "candle-lit", "candle-lit-off", "item-silver", "item-gold", "item-silver-off", "item-gold-off",
  "sign-daily", "sign-weekly", "sign-monthly", "sign-compat", "sign-saju", "sign-friend",
  "tile-back", ...Array.from({ length: 12 }, (_, i) => "tile-" + String(i + 1).padStart(2, "0")),
  "hanji-bg", "wish-paper", "share-frame", "burn-candle", "burn-silver", "burn-gold", "cabinet", "pouch",
];
export function preloadAssets() { return Promise.all(ALL_SLOTS.map(findAsset)); }
export function preloadMedia() {
  const A = ["mp3", "m4a", "ogg"], V = ["mp4", "webm"], list = [];
  for (let i = 1; i <= CONFIG.SLEEP.VOICE_FILES; i++) list.push(findMedia("voice-pray-" + i, A));
  for (let i = 1; i <= CONFIG.SLEEP.VIDEO_FILES; i++) list.push(findMedia("sleep-" + i, V));
  list.push(findMedia("sleep-sound", A));
  list.push(findMedia("burn-candle", V)); // 초 타는 영상
  list.push(findMedia("burn-silver", V)); // 은잔 타오르다 꺼지는 영상 (2026-12-27)
  list.push(findMedia("burn-gold", V));   // 금잔 타오르다 꺼지는 영상
  list.push(findMedia("wish-loop", V));   // 소원빌기 배경 영상 (바닷가 모닥불)
  list.push(findMedia("wish-ascend", V)); // 소원 마무리 영상 (불이 솟고 하늘로)
  return Promise.all(list);
}

/** 상자(el)에 이미지를 채움. 이미지가 없으면 자리 표시 */
export async function fillSlot(el, name, { label, cover = false } = {}) {
  el.dataset.slot = name;
  const url = await findAsset(name);
  if (url) {
    el.classList.remove("placeholder");
    el.style.backgroundImage = `url("${url}")`;
    el.style.backgroundSize = cover ? "cover" : "contain";
    el.textContent = "";
  } else {
    el.classList.add("placeholder");
    el.style.backgroundImage = "";
    el.innerHTML = `<span>${label || name}<small>assets/${name}</small></span>`;
  }
  return url;
}
export const assetUrl = findAsset;
