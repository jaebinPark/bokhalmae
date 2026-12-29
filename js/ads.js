// 광고: 디비디비딥(CPA) 광고 목록(ads/campaigns.json)을 읽어 배너와 초 밝히기 광고를 보여 줌
// - 광고를 바꿀 때는 이 파일이 아니라 ads/campaigns.json만 바꿉니다 (스킬 dbdbdeep-ads)
// - 보는 사람의 나이·성별 집단(10대·20대·30대·40대 이상 × 남·여)은 휴대폰 안에서만 계산하고 밖으로 보내지 않음
import { CONFIG } from "../config.js";
import { S } from "./store.js";
import { lunarToSolar } from "../engine/saju.js";

let listP = null;
function loadAds() {
  if (!listP) listP = fetch("ads/campaigns.json?b=" + encodeURIComponent(CONFIG.BUILD || ""), { cache: "no-cache" })
    .then(r => { if (!r.ok) throw Error("광고 목록 " + r.status); return r.json(); })
    .then(j => (Array.isArray(j.ads) ? j.ads : []).filter(okAd))
    .catch(() => { listP = null; return []; });
  return listP;
}
// 목록의 광고가 쓸 만한지: 디비디비딥 주소, 디비디비딥 공식 그림, 끝난 날짜 지나지 않음
const GROUPS = ["all", "M10", "F10", "M20", "F20", "M30", "F30", "M40", "F40"];
function okAd(a) {
  if (!a || !Array.isArray(a.groups) || !a.groups.length || !a.groups.every(g => GROUPS.includes(g))) return false;
  const teen = a.groups.filter(g => /10$/.test(g)).length;
  if (teen && teen !== a.groups.length) return false; // 10대 광고는 10대에게만 (어른 집단과 섞이면 뺌)
  if ( !/^https:\/\/([a-z0-9-]+\.)*dbdbdeep\.com\//.test(a.url || "")) return false;
  if (a.until && a.until < new Date().toISOString().slice(0, 10)) return false;
  return [a.banner, a.square].every(p => !p || /^https:\/\/dbdbdeep\.com\/site\d+\/land\/[\w/-]+\/img\/\d+x\d+\.(jpg|png|gif)(\?v=\d+)?$/.test(p)); // 디비디비딥 공식 배너 그림만
}

/** 보는 사람의 집단: "M30"처럼 성별+나이대. 모르면 "" (모든 광고 중에서 고름) */
export function audienceGroup(profile = S().profile) {
  const g = profile && profile.gender, y = profile && profile.birth && +profile.birth.year;
  if (!/^[MF]$/.test(g || "") || !y) return "";
  const now = new Date();
  let { month: m, day: d } = profile.birth, yy = y;
  if (profile.birth.calendar === "lunar" && m && d) { try { const s = lunarToSolar(y, m, d, !!profile.birth.leap); yy = s.year; m = s.month; d = s.day; } catch { /* 변환 못 하면 적힌 날짜로 */ } }
  let age = now.getFullYear() - yy;
  if (m && d && (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d))) age--; // 만 나이
  if (age < 10 || age > 120) return "";
  return g + (age < 20 ? "10" : age < 30 ? "20" : age < 40 ? "30" : "40");
}
// 집단에 맞는 광고만 (그 집단 광고가 없으면 "all" 광고, 그것도 없으면 10대 전용이 아닌 아무 광고)
export function pickAds(ads, group, kind, n) {
  const has = ads.filter(a => a[kind]);
  const forGroup = a => (a.groups || ["all"]).includes(group);
  let pool = group ? has.filter(forGroup) : [];
  if (!pool.length) pool = has.filter(a => (a.groups || ["all"]).includes("all"));
  if (!pool.length && !/10$/.test(group)) pool = has.filter(a => !(a.groups || []).every(g => /10$/.test(g)));
  const out = [...pool].sort(() => Math.random() - .5).slice(0, n);
  return out;
}
const esc = t => String(t == null ? "" : t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const adLink = (a, cls) => `<a class="${cls}" href="${esc(a.url)}" target="_blank" rel="noopener sponsored"><img src="${esc(a[cls === "ad-sq" ? "square" : "banner"])}" alt="${esc(a.name)}" decoding="async"></a>`;

/** 결과 화면 맨 아래 배너: 그 사람 집단의 광고를 BANNER_EACH초마다 바꿔 보여 줌 */
let bnTimer = 0;
let bnSeq = 0;
export function showBanner(el) {
  if (!el) return;
  clearInterval(bnTimer);
  const seq = ++bnSeq; // 결과 화면을 열 때마다 지금 프로필의 집단으로 다시 고름
  el.classList.add("on");
  if (!el.querySelector(".ad-bn")) el.innerHTML = `<div class="banner-placeholder">광고 자리 (배너)</div>`;
  loadAds().then(ads => {
    const list = pickAds(ads, audienceGroup(), "banner", 99);
    if (seq !== bnSeq || !el.classList.contains("on")) return;
    if (!list.length) { el.innerHTML = `<div class="banner-placeholder">광고 자리 (배너)</div>`; return; } // 지금 집단에 맞는 광고가 없으면 전 광고를 지움
    let i = 0;
    const put = () => { el.innerHTML = adLink(list[i++ % list.length], "ad-bn"); };
    put();
    if (list.length > 1) bnTimer = setInterval(() => { if (document.hidden || !el.offsetParent) return; put(); }, (CONFIG.REWARD_AD.BANNER_EACH || 2) * 1000); // 안 보일 때는 멈춤
  });
}
export function hideBanner(el) { if (el) el.classList.remove("on"); clearInterval(bnTimer); bnSeq++; }

/** 초 밝히기 광고: 끝까지 보면 true, 중간에 닫으면 false */
export async function showRewardedAd(testMode) {
  if (!testMode) {
    const ads = pickAds(await loadAds(), audienceGroup(), "square", CONFIG.REWARD_AD.COUNT);
    if (ads.length) return rewardAd(ads);
  }
  return fakeAd(testMode);
}

// 광고 COUNT개를 EACH초씩 차례로 보여 줌 (광고가 모자라면 되풀이). 광고를 누르면 새 창에서 신청 페이지가 열림
// 다 보면 "다 봤어요" 단추가 나오고, 그걸 눌러야 초를 받음. 맨 아래 "내가 본 광고 보기"는 지금까지 지나간 광고를 다시 보여 줌
function rewardAd(ads) {
  const { COUNT, EACH } = CONFIG.REWARD_AD;
  return new Promise(resolve => {
    const box = document.createElement("div");
    box.className = "fake-ad reward-ad";
    box.innerHTML = `<button class="reward-ad-x" aria-label="닫기">✕</button><div class="reward-ad-in"><div class="reward-ad-slot"></div><div class="reward-ad-dots">${Array.from({ length: COUNT }, () => "<i></i>").join("")}</div><b class="fake-ad-count"></b><button class="reward-ad-done" hidden>다 봤어요</button><button class="reward-ad-seen">내가 본 광고 보기</button></div><div class="reward-ad-list" hidden><div class="reward-ad-grid"></div><button class="reward-ad-back">돌아가기</button></div>`;
    document.body.appendChild(box);
    const $ = q => box.querySelector(q), slot = $(".reward-ad-slot"), dots = box.querySelectorAll(".reward-ad-dots i"), count = $(".fake-ad-count");
    const seen = [];
    const total = COUNT * EACH, STEP = 0.25;
    let shown = 0, cur = 0, listOpen = false; // shown: 광고가 실제로 보인 시간(초)
    const showN = i => { cur = i; const a = ads[i % ads.length]; if (!seen.includes(a)) seen.push(a); slot.innerHTML = adLink(a, "ad-sq"); dots.forEach((d, k) => d.classList.toggle("on", k <= i)); };
    showN(0); count.textContent = total;
    const t = setInterval(() => {
      const img = slot.querySelector("img");
      if (listOpen || document.hidden || !img || !img.complete) return; // 그림이 다 뜨고 화면에 보일 때만 셈 (그림을 못 받으면 그냥 셈: 초를 못 받는 일이 없게)
      shown += STEP;
      if (shown < total) { count.textContent = Math.ceil(total - shown); const n = Math.floor(shown / EACH); if (n !== cur) showN(n); }
      else { clearInterval(t); count.style.display = "none"; $(".reward-ad-done").hidden = false; }
    }, STEP * 1000);
    const end = ok => { clearInterval(t); box.remove(); resolve(ok); };
    $(".reward-ad-done").onclick = () => end(true);
    $(".reward-ad-x").onclick = () => end(false);
    $(".reward-ad-seen").onclick = () => { $(".reward-ad-grid").innerHTML = seen.map(a => adLink(a, "ad-sq")).join(""); $(".reward-ad-list").hidden = false; listOpen = true; };
    $(".reward-ad-back").onclick = () => { $(".reward-ad-list").hidden = true; listOpen = false; };
  });
}

function fakeAd(testMode) {
  return new Promise(resolve => {
    const box = document.createElement("div");
    box.className = "fake-ad";
    let left = CONFIG.FAKE_AD_SECONDS;
    box.innerHTML = `<div class="fake-ad-in"><div class="fake-ad-tag">${testMode ? "테스트 광고" : "광고 준비 중"}</div><p>${testMode ? "실제 광고가 여기에 나옵니다." : "아직 광고가 연결되지 않아 테스트 광고로 대신합니다."}</p><b class="fake-ad-count">${left}</b><button class="fake-ad-close">닫기</button></div>`;
    document.body.appendChild(box);
    const count = box.querySelector(".fake-ad-count");
    const t = setInterval(() => {
      left--; count.textContent = left > 0 ? left : "다 봤어요";
      if (left <= 0) { clearInterval(t); setTimeout(() => { box.remove(); resolve(true); }, 500); }
    }, 1000);
    box.querySelector(".fake-ad-close").onclick = () => { clearInterval(t); box.remove(); resolve(false); };
  });
}
