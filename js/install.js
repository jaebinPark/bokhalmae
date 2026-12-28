// 바탕화면(홈 화면) 바로가기 깔기
// - 안드로이드(크롬·삼성 인터넷): 설치 신호(beforeinstallprompt)를 받아 두었다가, 할매 버튼을 누르면 휴대폰의 설치 창을 띄움
// - 아이폰(사파리): 설치 창이 없으므로 "공유 → 홈 화면에 추가"를 그림으로 안내
// - 그 밖의 브라우저: 메뉴에서 "홈 화면에 추가"를 안내
import { CONFIG } from "../config.js";
import { S, save, today, daysBetween } from "./store.js";

let deferred = null;
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; });

const ua = navigator.userAgent || "";
export const isIOS = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
export const isStandalone = () => (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
const isMobile = /Android|iPhone|iPad|iPod/i.test(ua) || isIOS;

function st() { const s = S(); s.install = s.install || { done: false, rewarded: false, asks: 0, lastAsk: null, nextAsk: null }; return s.install; }

/** 깔았다는 신호(안드로이드)나 바로가기로 처음 열었을 때(공통) 한 번만 보상 */
export function onInstalled(reward) {
  window.addEventListener("appinstalled", () => { const i = st(); i.done = true; save(); if (!i.rewarded) { i.rewarded = true; save(); reward(); } });
  if (isStandalone()) { const i = st(); i.done = true; if (!i.rewarded) { i.rewarded = true; save(); reward(); } else save(); }
}

/** 지금 할매가 바로가기를 권해도 되는지 */
export function canAskInstall({ crisis = false } = {}) {
  if (crisis || isStandalone() || !isMobile) return false;
  const i = st(), t = today(), C = CONFIG.INSTALL;
  if (i.done || i.barHidden || i.asks >= C.MAX_ASKS || i.lastAsk === t) return false; // barHidden: 홈 버튼에서 "이미 만들었어요"를 누름
  if (i.nextAsk && t < i.nextAsk) return false;
  return true;
}
export function markAsked(declined) {
  const i = st(), t = today();
  i.asks++; i.lastAsk = t;
  if (declined) { const d = new Date(t + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + CONFIG.INSTALL.RETRY_DAYS); i.nextAsk = d.toISOString().slice(0, 10); }
  save();
}

/** 실제로 깔기: 안드로이드면 설치 창, 아니면 안내 종류를 돌려줌 */
export async function doInstall() {
  if (deferred) {
    const e = deferred; deferred = null;
    try { e.prompt(); const r = await e.userChoice; if (r && r.outcome === "accepted") { st().done = true; save(); return "accepted"; } return "dismissed"; }
    catch (err) { return "guide-android"; }
  }
  return isIOS ? "guide-ios" : "guide-android";
}
export const hasNativePrompt = () => !!deferred;
