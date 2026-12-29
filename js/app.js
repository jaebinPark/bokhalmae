// 복할매 점방 — 화면 흐름 전체
import { CONFIG } from "../config.js";
import { nextSajuDate, sajuYearOf } from "../engine/saju.js";
// 운세 엔진(약 340KB)은 문 화면을 띄운 뒤 뒤에서 불러옴
let enginePromise = null;
const engine = () => enginePromise || (enginePromise = import("../engine/fortune-engine.js"));
import { S, save, resetAll, today, nowKST, hourKST, weekKey, monthKey, addDays, daysBetween, light, lightStage, addItem, addLanterns, pruneLanterns, lanternCount, rerollCost, payCost, logEvent, doorElementOf } from "./store.js";
import { fillSlot, findAsset, findMedia, preloadAssets, preloadMedia } from "./assets.js";
import { pickComfort, markComfort, isCrisisDay, COMFORT } from "./comfort.js";
import { checkWish, prayerFor, CHANT, HARM_REPLY } from "./wish.js";
import { showRewardedAd, showBanner, hideBanner } from "./ads.js";
import { prepareShare } from "./share.js";
import { canNudge, nudgeLine, markNudge, declineNudge } from "./nudge.js";
import { canAskInstall, markAsked, doInstall, onInstalled, isStandalone } from "./install.js";
import { todayTasks, checkTodayThree, rememberForTomorrow, tomorrowLine, TOMORROW_TEASE } from "./today.js";
import { GRUMPY, pickLine } from "./persona.js";
import { initZoom } from "./zoom.js";
import { SECRETS, SECRET_ORDER, BACK_TO_NORMAL, POEMS, dueSecret, markSecret, gotSecrets } from "./samsin.js";

// ---------- 작은 도구 ----------
const $ = s => document.querySelector(s);
const esc = t => String(t == null ? "" : t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ITEM_NAME = { lantern: "초", silver: "은잔", gold: "금잔" };
const ITEM_ICON = { lantern: "초", silver: "은", gold: "금" };
const SIGNS = [
  { type: "daily", label: "하루운세", sub: "패 2장", n: 2, item: "lantern" },
  { type: "weekly", label: "주운세", sub: "패 3장", n: 3, item: "silver" },
  { type: "monthly", label: "월운세", sub: "패 4장", n: 4, item: "gold" },
  { type: "compat", label: "궁합", sub: "패 4장", n: 4, item: "lantern" },
  { type: "saju", label: "사주", sub: "패 5장", n: 5, item: null },
  { type: "friend", label: "친구운세", sub: "패 2장", n: 2, item: "lantern" },
];
const SIGN = Object.fromEntries(SIGNS.map(s => [s.type, s]));
SIGN.nextyear = { type: "nextyear", label: "내년 운 미리 보기", sub: "패 3장", n: 3 }; // 사주 풀이 끝에서만 들어감
SIGN.nextyear2 = { type: "nextyear2", label: "내후년 운 미리 보기", sub: "패 3장", n: 3 }; // 내년을 본 뒤 사주 풀이 끝에서만
SIGN.lotto = { type: "lotto", label: "할매 로또", sub: "신목 패 3장", n: 3 }; // 촛불 창 → 할매 로또에서만 들어감
const lottoMod = () => import("../engine/lotto.js");
const NEXT_COST = 3; // 내년 운 미리 보기: 초 3개
const NEXT2_COST = 5; // 내후년 운 미리 보기: 초 5개
const nextCost = type => (type === "nextyear2" ? NEXT2_COST : NEXT_COST);
const eun = w => { const c = w.charCodeAt(w.length - 1); return w + (c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? "은" : "는"); };
const fmtDate = d => { const [y, m, dd] = d.split("-").map(Number); return `${y}년 ${m}월 ${dd}일`; };
function vibrate(ms = 30) { if (S().settings.vibrate && navigator.vibrate) navigator.vibrate(ms); }
const sounds = {}, soundLoads = {};
// 효과음 파일 찾아서 불러 두기 (한 번만)
function loadSfx(name) {
  return soundLoads[name] || (soundLoads[name] = (async () => {
    for (const ext of ["mp3", "ogg", "m4a", "wav"]) {
      const ok = await fetch(`assets/sfx-${name}.${ext}`, { method: "HEAD" }).then(r => r.ok).catch(() => false);
      if (ok) { const a = new Audio(`assets/sfx-${name}.${ext}`); a.preload = "auto"; return (sounds[name] = a); }
    }
    return (sounds[name] = null);
  })());
}
async function sfx(name) {
  if (!S().settings.sound) return;
  try {
    await loadSfx(name);
    if (sounds[name]) { sounds[name].currentTime = 0; sounds[name].volume = .6; await sounds[name].play(); }
  } catch (e) { /* 소리는 없어도 됨 */ }
}
// 아이폰은 손으로 누를 때 한 번 틀어 본 소리만 나중에 저절로 낼 수 있음 →
// 처음 누를 때 짤랑 소리(액운 봉투가 흔들릴 때 저절로 나는 소리)를 소리 없이 한 번 틀어 둠
let coinPrimed = false;
addEventListener("click", () => {
  const a = sounds.coin; if (coinPrimed || !a) return; coinPrimed = true;
  a.muted = true;
  a.play().then(() => { a.pause(); a.currentTime = 0; a.muted = false; }).catch(() => { a.muted = false; coinPrimed = false; });
}, true);
let toastTimer;
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("on"), 2200); }

// 할매가 한 글자씩 말하기 (말풍선을 누르면 바로 다 보임)
function say(el, text, speed = 26) {
  el.classList.add("on");
  return new Promise(resolve => {
    let i = 0, done = false;
    const finish = () => { if (done) return; done = true; el.textContent = text; el.onclick = null; resolve(); };
    el.onclick = finish;
    const step = () => {
      if (done) return;
      i++; el.textContent = text.slice(0, i);
      if (i >= text.length) return finish();
      const ch = text[i - 1];
      setTimeout(step, ch === "~" || ch === "…" ? speed * 9 : /[.?!,]/.test(ch) ? speed * 5 : speed);
    };
    step();
  });
}

// ---------- 화면과 창 (뒤로 가기 · 창 바깥 누르기) ----------
let current = null;
function show(id) {
  document.querySelectorAll(".screen").forEach(s => s.classList.toggle("on", s.id === id));
  current = id;
  // 소원빌기 배경 영상은 소원빌기 화면에서만
  const wv = document.getElementById("wishVideo");
  if (wv && id !== "scr-wish" && !wv.paused) wv.pause();
  // 홈 영상은 홈화면이 보일 때만 재생 (다른 화면에서는 멈춰 배터리·인터넷 아끼기)
  if (roomVid) {
    if (id !== "scr-room") { roomVid.pause(); loopEls.forEach(v => v.pause()); }
    else if (roomPhase === "entry") roomVid.play().catch(() => {});
    else if (roomPhase === "loop" && loopActive) loopActive.play().catch(() => {});
    if (id === "scr-room") { startFlicker(); rewatchRoom(); }
  }
  if (id === "scr-room" && S().install && S().install.owed) setTimeout(installThanks, 600); // 풀이 화면에서 설치했으면 홈에 돌아와서 초를 줌
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && current === "scr-room" && roomVid) startFlicker(); });
// 홈 영상은 두 가지
// ① 입장 영상 (config.js의 ROOM_VIDEOS): 문을 열고 들어올 때 무작위로 하나를 한 번만 재생 (하얀 빛 → 방, 할매 목소리)
//    signsAt이 있는 영상은 팻말이 보이기 전엔 팻말을 눌러도 반응 없음
// ② 홈 반복 영상 (config.js의 ROOM_LOOPS): 입장 영상이 끝나면 무작위 순서로 이어서 계속 재생 (같은 영상이 연달아 나오지 않게), 소리도 계속
//    영상 두 개를 번갈아 쓰면서, 하나가 나오는 동안 다음 영상을 미리 받아 두고 끝나는 순간 바로 바꿔 끼움 → 끊김 없이
//    (반복 영상이 없으면 입장 영상의 마지막 장면에서 멈춤)
// - 첫 장면이 실제로 그려진 뒤에 보이게 해서 동영상 표시가 번쩍이지 않게 함
// - 휴대폰은 사람이 화면을 눌러야 소리를 허락하므로, 문을 누를 때(또는 처음 화면을 누를 때) 영상들의 소리 허락을 받아 둠
let roomVid = null, roomVidReady = null, roomEntry = null, roomPhase = null; // roomPhase: entry(입장 영상) · hold(멈춤) · loop(반복 영상)
let loopEls = [], loopList = [], loopActive = null, roomSoundOk = false;
const afterFrame = (v, fn) => { if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(() => requestAnimationFrame(fn)); else setTimeout(fn, 150); };
// 영상(.vwait)을 첫 장면이 그려진 뒤에 보이게 → 재생 전 아이폰의 세모(재생 버튼)나 빈 화면이 안 보임. 혹시 신호가 안 와도 재생 시간이 흐르면 보이게
function revealOnFrame(v) {
  const show = () => v.classList.remove("vwait");
  v.addEventListener("playing", () => afterFrame(v, show), { once: true });
  const tu = () => { if (v.currentTime > 0.15) { show(); v.removeEventListener("timeupdate", tu); } };
  v.addEventListener("timeupdate", tu);
}
const pickOne = (list, last) => { const pool = list.length > 1 ? list.filter(e => e.file !== last) : list; return pool[Math.floor(rand() * pool.length)]; };
// 홈 영상 고르기: 말하는 영상 뒤에는 말 없는 영상(talk: false)을 넣어 할매가 쉬는 틈을 줌 (config.js의 ROOM_QUIET)
let quietLeft = 0;
function pickLoopAfter(list, lastFile) {
  const last = list.find(e => e.file === lastFile), q = CONFIG.ROOM_QUIET || { after: 1, more: 0.35 };
  const quiet = list.filter(e => e.talk === false), talk = list.filter(e => e.talk !== false);
  if (!quiet.length || !talk.length) return pickOne(list, lastFile);
  if (!last || last.talk !== false) quietLeft = Math.max(1, q.after || 1) - 1; // 말한 뒤(또는 입장 영상 뒤): 말 없는 영상부터
  else if (quietLeft > 0) quietLeft--;
  else if (rand() >= (q.more || 0)) return pickOne(talk, lastFile);
  return pickOne(quiet, lastFile);
}
let secretOpen = false; // 할미의 비밀 화면이 떠 있는 동안 홈 영상 소리 끔
const roomSound = () => roomSoundOk && S().settings.sound && !secretOpen;
async function haveMedia(list) {
  const urls = await Promise.all(list.map(e => findMedia(e.file, ["mp4", "webm"])));
  return list.map((e, i) => ({ ...e, url: urls[i] })).filter(e => e.url);
}
// 영상마다 크기·위치가 조금씩 달라서 넘어갈 때 화면이 커졌다 작아졌다 하지 않게 맞춤
// (config.js의 fit: [가로 배율, 세로 배율, 가로 이동 %, 세로 이동 %], 옛 형식 [배율, 가로 %, 세로 %]도 받음)
// 이동 %는 영상 그림 크기에 대한 비율 → 화면에 실제로 그려지는 영상 크기(cover)로 바꿔서 적용
const VIDEO_AR = 720 / 1280;
function applyFit(el, fit) {
  el.fit = fit;
  if (!fit) { el.style.transform = ""; return; }
  const w = el.clientWidth || el.parentElement?.clientWidth || 0, h = el.clientHeight || el.parentElement?.clientHeight || 0;
  const fw = Math.max(w, h * VIDEO_AR), fh = fw / VIDEO_AR;
  el.style.transformOrigin = "50% 50%";
  const [sx, sy, dx, dy] = fit.length >= 4 ? fit : [fit[0], fit[0], fit[1], fit[2]];
  el.style.transform = `translate(${(dx / 100 * fw).toFixed(2)}px, ${(dy / 100 * fh).toFixed(2)}px) scale(${sx}, ${sy})`;
}
window.addEventListener("resize", () => [roomVid, ...loopEls, $("#roomBg"), $("#roomSigns")].forEach(el => el && el.fit && applyFit(el, el.fit)));
function loadLoop(el, item) { el.src = item.url; el.dataset.file = item.file; el.hold = item.hold; el.noSigns = item.signs === false; applyFit(el, item.fit); el.handed = false; el.load(); }
// 영상이 끝난 뒤 넘어가기: hold가 있는 영상은 마지막 장면에서 hold초 멈췄다가, 없는 영상은 바로
function afterEnd(v, hold, go) {
  if (v.handed) return;
  v.handed = true;
  if (hold != null) setTimeout(go, hold * 1000); else go();
}
// 영상이 넘어갈 때 녹아들듯 겹쳐 바뀌는 시간(초). 끝나기 이만큼 전에 다음 영상을 같이 틀기 시작
const XFADE = () => (CONFIG.ROOM_XFADE != null ? CONFIG.ROOM_XFADE : 0.8);
// 끝나기 XFADE초 전이 되면 한 번만 handoff() 실행 (영상 끝에 다음 영상을 겹쳐 틀려고)
// (hold가 있는 영상은 겹치지 않고 끝난 뒤 넘어감 → afterEnd)
function armHandoff(v, isMine, handoff) {
  v.addEventListener("timeupdate", () => {
    if (v.handed || v.hold != null || !isMine() || !v.duration) return;
    if (v.currentTime >= v.duration - XFADE() - 0.1) { v.handed = true; handoff(); }
  });
}
function setupRoomVideo() {
  if (roomVidReady) return roomVidReady;
  return (roomVidReady = (async () => {
    const [entries, loops] = await Promise.all([haveMedia(CONFIG.ROOM_VIDEOS || []), haveMedia(CONFIG.ROOM_LOOPS || [])]);
    if (!entries.length) return null;
    // 무작위로 고르되, 지난번과 같은 영상은 되도록 피함
    const s = S();
    roomEntry = pickOne(entries, s.lastRoomVideo);
    s.lastRoomVideo = roomEntry.file; save();
    const v = $("#roomVideo");
    v.muted = true; v.loop = false; v.controls = false; v.preload = "auto"; v.src = roomEntry.url; v.hidden = false;
    v.hold = roomEntry.hold;
    applyFit(v, roomEntry.fit);
    // 영상이 뜨기 전에 보이는 방 그림(room-bg-1 = entry-1의 첫 장면)도 entry-1과 같은 크기로
    const bgFit = (CONFIG.ROOM_VIDEOS || []).find(e => e.file === "entry-1");
    if (bgFit && bgFit.fit) applyFit($("#roomBg"), bgFit.fit);
    // 입장 영상이 끝나 갈 때(또는 끝나면): 반복 영상이 있으면 겹쳐서 넘어감 · 없으면 마지막 장면에서 멈춤
    armHandoff(v, () => roomPhase === "entry" && loopEls.length > 0, () => goRoomLoop(true));
    v.addEventListener("ended", () => { if (roomPhase === "entry") afterEnd(v, v.hold, () => { if (roomPhase === "entry") goRoomLoop(true); }); });
    v.addEventListener("pause", () => setTimeout(() => keepRoomPlaying(v), 0)); // 저절로 멈추면 다시
    // 반복 영상 자리 두 개 (하나 재생 · 하나는 다음 영상을 미리 받아 둠). 영상이 하나뿐이어도 두 자리에 같은 영상을 넣어 겹쳐 되풀이
    loopList = loops;
    loopEls = loops.length ? [0, 1].map(i => {
      const el = document.createElement("video");
      el.className = "layer room-video wait"; el.id = "roomLoop" + (i + 1);
      el.muted = true; el.playsInline = true; el.preload = "auto"; el.controls = false; el.disablePictureInPicture = true;
      el.setAttribute("playsinline", ""); el.setAttribute("disableremoteplayback", "");
      armHandoff(el, () => roomPhase === "loop" && el === loopActive, () => nextRoomLoop(el));
      el.addEventListener("ended", () => { // hold가 있는 영상, 또는 혹시 겹치기를 놓쳤을 때
        if (el.hold == null) return nextRoomLoop(el);
        if (roomPhase === "loop" && el === loopActive) afterEnd(el, el.hold, () => nextRoomLoop(el, true));
      });
      el.addEventListener("pause", () => setTimeout(() => keepRoomPlaying(el), 0)); // 저절로 멈추면 다시
      return el;
    }) : [];
    if (loopEls.length) {
      const first = pickLoopAfter(loops, null);
      loadLoop(loopEls[0], first);
      loadLoop(loopEls[1], pickLoopAfter(loops, first.file));
      v.after(...loopEls);
    }
    // 아래 목패 6개: 영상마다 그림이 조금씩 달라서 한 장의 고정 그림(entry-1 끝 장면)을 영상 위에 얹음 (entry-1과 같은 맞춤)
    // 영상이 넘어갈 때 방이 살짝 어두워졌다 밝아지게 하는 막 (목패 위, 어둠 단계 막 아래)
    const last = loopEls.length ? loopEls[loopEls.length - 1] : v;
    const dip = document.createElement("div"); dip.className = "layer room-dip"; dip.id = "roomDip";
    last.after(dip);
    const e1 = (CONFIG.ROOM_VIDEOS || []).find(e => e.file === "entry-1");
    if (CONFIG.ROOM_SIGNS_FIXED && e1) {
      const img = new Image(); img.className = "layer room-video room-signs"; img.id = "roomSigns"; img.alt = ""; img.decoding = "async";
      img.onerror = () => img.remove(); // 그림이 없으면 영상 속 목패 그대로
      img.src = "assets/room-signs.webp?b=" + (CONFIG.BUILD || "");
      last.after(img); applyFit(img, e1.fit);
    }
    $("#scr-room").classList.add("has-video");
    roomVid = v;
    return v;
  })());
}
// 반복 영상 시작 (입장 영상이 끝나 갈 때, 또는 문을 거치지 않고 홈으로 왔을 때)
function goRoomLoop(fromEntry) {
  $("#scr-room").classList.remove("signs-wait");
  if (roomPhase === "loop") return;
  if (!loopEls.length) { roomPhase = "hold"; return; } // 반복 영상이 없으면 입장 영상 마지막 장면 그대로
  roomPhase = "loop";
  showLoop(loopEls[0], fromEntry ? roomVid : null);
}
// 두 영상을 녹아들듯 겹쳐 바꿈: 위에 있는 쪽의 투명도만 천천히 바꿔서 중간에 화면이 비치지 않게
// (들어오는 영상이 위면 서서히 나타나게, 아래면 바로 깔고 위의 나가는 영상을 서서히 사라지게)
function crossfade(incoming, outgoing, done) {
  const ms = Math.round(XFADE() * 1000), ease = `opacity ${ms}ms cubic-bezier(.37, 0, .63, 1)`; // 사인 곡선처럼 아주 부드럽게
  dipRoom(outgoing ? ms : 0);
  const above = !outgoing || (outgoing.compareDocumentPosition(incoming) & Node.DOCUMENT_POSITION_FOLLOWING);
  if (above) {
    incoming.style.transition = ease; incoming.classList.remove("wait");
    setTimeout(() => { incoming.style.transition = ""; if (outgoing) { outgoing.style.transition = "none"; outgoing.classList.add("wait"); } done(); }, ms + 60);
  } else {
    incoming.style.transition = "none"; incoming.classList.remove("wait");
    outgoing.style.transition = ease; outgoing.classList.add("wait");
    setTimeout(() => { outgoing.style.transition = ""; done(); }, ms + 60);
  }
}
// 고정 목패 그림 보이기/숨기기 (signs: false인 영상은 동전이 목패 위로 떨어져서 영상 속 목패를 그대로 보여 줌). 영상이 바뀌는 시간 동안 천천히
function showFixedSigns(on) {
  const s = $("#roomSigns"); if (!s) return;
  s.style.transition = `opacity ${Math.round(XFADE() * 1000)}ms ease-in-out`;
  s.style.opacity = on ? "" : "0";
}
// 영상이 넘어가는 동안 방을 살짝 어둡게 했다가 다시 밝게 (겹치는 한가운데가 가장 어두움)
// + 평소에도 촛불이 일렁이듯 아주 미세하게 어두워졌다 밝아졌다 함 (ROOM_FLICKER) → 영상이 넘어가는 순간이 그 일렁임에 묻힘
let dipFrom = 0, dipLen = 0, flickOn = false;
function dipRoom(ms) { if (!ms) return; dipFrom = performance.now(); dipLen = ms + 600; startFlicker(); }
const flickPhase = [0, 1, 2, 3].map(() => Math.random() * Math.PI * 2); // 화면 꾸밈용이라 Math.random으로 충분
function startFlicker() {
  if (flickOn) return; flickOn = true;
  let last = 0;
  const tick = now => {
    const d = $("#roomDip");
    if (!d || current !== "scr-room" || document.hidden) { flickOn = false; return; }
    if (now - last > 45) { // 1초에 20번쯤만 바꿈 (배터리)
      last = now;
      const t = now / 1000, a = CONFIG.ROOM_FLICKER != null ? CONFIG.ROOM_FLICKER : 0.06, k = CONFIG.ROOM_DIP != null ? CONFIG.ROOM_DIP : 0.08;
      // 느린 숨 + 잔떨림을 섞은 촛불 일렁임 (0 ~ a)
      const w = 0.5 + 0.5 * (0.5 * Math.sin(t * 2.1 + flickPhase[0]) + 0.3 * Math.sin(t * 5.3 + flickPhase[1]) + 0.15 * Math.sin(t * 11.7 + flickPhase[2]) + 0.05 * Math.sin(t * 23.1 + flickPhase[3]));
      const p = dipLen ? (now - dipFrom) / dipLen : 1;
      const boost = p >= 0 && p < 1 ? k * Math.sin(Math.PI * p) ** 2 : 0;
      d.style.opacity = (a * w + boost).toFixed(3);
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
// el을 재생해서 첫 장면이 그려지면 앞의 영상(prev)과 녹아들듯 바꾸고, 다 쓴 자리에는 그다음 영상을 미리 받아 둠
function showLoop(el, prev) {
  loopActive = el;
  showFixedSigns(!el.noSigns);
  startFlicker();
  applyFit(el, el.fit); // 화면에 붙은 뒤에 실제 크기로 다시 계산
  S().lastRoomLoop = el.dataset.file; save();
  el.muted = !roomSound();
  el.addEventListener("playing", () => afterFrame(el, () => crossfade(el, prev, () => {
    if (!prev) return;
    prev.pause();
    if (prev !== roomVid) loadLoop(prev, pickLoopAfter(loopList, el.dataset.file));
  })), { once: true });
  if (current === "scr-room") el.play().catch(() => { el.muted = true; el.play().catch(() => {}); });
}
// 반복 영상 하나가 끝나 가면 다른 자리(미리 받아 둔 다음 영상)를 겹쳐 틀며 넘어감
function nextRoomLoop(ending, held) {
  if (roomPhase !== "loop" || ending !== loopActive) return;
  if (ending.handed && !held && ending.hold != null) return; // hold 중에는 afterEnd가 넘김
  ending.handed = true;
  const next = loopEls[0] === ending ? loopEls[1] : loopEls[0];
  if (next.currentTime > 0) next.currentTime = 0;
  showLoop(next, ending);
}
const seekTo = (v, t) => { const go = () => { v.currentTime = typeof t === "function" ? t() : t; }; if (v.readyState >= 1) go(); else v.addEventListener("loadedmetadata", go, { once: true }); };
async function startRoomVideo(fromWhite) {
  const v = await setupRoomVideo();
  if (!v) return;
  [v, $("#roomBg"), $("#roomSigns")].forEach(el => el && el.fit && applyFit(el, el.fit));
  const room = $("#scr-room");
  const reveal = () => { v.classList.remove("wait"); room.classList.remove("from-white"); };
  if (!fromWhite) {
    // 문을 거치지 않고 홈으로 (이미 문을 연 날 다시 열었을 때 등): 입장 영상은 건너뜀
    room.classList.remove("signs-wait");
    if (roomPhase === "loop" || roomPhase === "entry") return; // 이미 보이는 중
    if (loopEls.length) { v.pause(); return goRoomLoop(); }
    roomPhase = "hold"; v.muted = true; v.pause();
    v.addEventListener("seeked", () => { afterFrame(v, reveal); setTimeout(reveal, 400); }, { once: true });
    seekTo(v, () => Math.max(0, v.duration - 0.05)); // 마지막 장면에서 멈춘 모습
    return;
  }
  // 문 열고 들어올 때: 입장 영상을 처음부터 한 번, 할매 목소리와 함께 (설정에서 소리를 껐으면 조용히)
  roomPhase = "entry";
  showFixedSigns(true);
  loopEls.forEach(el => { el.pause(); el.classList.add("wait"); el.handed = false; if (el.currentTime) el.currentTime = 0; });
  v.handed = false; // 끝나 갈 때 홈 영상으로 겹쳐 넘어가도록 다시 준비
  // 팻말이 늦게 나타나는 영상: 팻말이 나타날 때(signsAt초)까지 팻말 누르기를 막아 둠
  if (roomEntry.signsAt) {
    room.classList.add("signs-wait");
    let started = false;
    const unlock = () => { room.classList.remove("signs-wait"); v.removeEventListener("timeupdate", tu); };
    const tu = () => { if (!started) { started = v.currentTime < 1; return; } if (v.currentTime >= roomEntry.signsAt) unlock(); };
    v.addEventListener("timeupdate", tu);
    setTimeout(unlock, (roomEntry.signsAt + 8) * 1000); // 영상이 멈춰도 팻말을 영영 못 누르는 일은 없게
  } else room.classList.remove("signs-wait");
  room.classList.add("from-white"); seekTo(v, 0); v.muted = !roomSound();
  v.addEventListener("playing", () => afterFrame(v, reveal), { once: true });
  v.addEventListener("seeked", () => { if (!v.paused) afterFrame(v, reveal); }, { once: true }); // 이미 재생 중이던 영상을 처음으로 돌린 경우
  setTimeout(() => room.classList.remove("from-white"), 2500); // 영상이 늦게 와도 하얀 화면에 머물지 않게
  // 소리와 함께 재생이 막히면 (휴대폰이 허락하지 않을 때) 소리 없이라도 재생
  if (current === "scr-room") v.play().catch(() => { v.muted = true; v.play().catch(() => {}); });
}
// 휴대폰은 사람이 화면을 누른 그 순간에만 소리 재생을 허락함 → 문을 누를 때(또는 홈에서 처음 화면을 누를 때)
// 홈 영상들을 소리 켠 채로 아주 잠깐 재생했다가 멈춰서 "소리 허락"을 받아 둠 (영상들 맨 앞은 조용해서 들리지 않음)
// 이미 재생 중인 영상은 그대로 소리만 켬
function unlockRoomVoice() {
  if (!roomVid || !S().settings.sound) return;
  roomSoundOk = true;
  // 입장 영상은 문 앞이나 재생 중일 때만 (멈춰 있는 마지막 장면을 건드리면 처음 하얀 장면이 번쩍이므로)
  [...(roomPhase === null || roomPhase === "entry" ? [roomVid] : []), ...loopEls].forEach(v => {
    const playingNow = current === "scr-room" && !v.paused && ((v === roomVid && roomPhase === "entry") || v === loopActive);
    v.muted = false;
    if (playingNow) return;
    const t = v.currentTime, p = v.play();
    if (p) p.then(() => { if (!(current === "scr-room" && ((v === roomVid && roomPhase === "entry") || v === loopActive))) { v.pause(); v.currentTime = v === roomVid && roomPhase !== "entry" ? t : 0; } }).catch(() => { v.muted = true; });
  });
}
// 문을 거치지 않고 홈에 왔을 때는 소리 허락이 없으니, 화면을 누르는 순간 받아 둠
// - 아이폰은 손가락을 "뗄 때"(touchend·click)만 소리 허락으로 쳐 줌. 누르기 시작할 때(pointerdown) 소리를 켜면 영상을 멈춰 버림
// - 앱을 나갔다 오면 휴대폰이 소리를 다시 막을 수 있어서, 지금 영상이 소리 없이 나오고 있으면 누를 때마다 다시 허락받음
function tapUnlock() {
  if (!roomVid || current !== "scr-room" || !S().settings.sound) return;
  const now = roomPhase === "entry" ? roomVid : roomPhase === "loop" ? loopActive : null;
  if (!roomSoundOk || (now && now.muted)) unlockRoomVoice();
}
document.addEventListener("touchend", tapUnlock, true);
document.addEventListener("click", tapUnlock, true);
// 홈 영상이 홈화면에서 저절로 멈췄을 때(휴대폰이 소리를 막아 멈춤, 앱을 나갔다 옴 등) 다시 재생. 소리가 막히면 소리 없이라도
function keepRoomPlaying(v) {
  if (!v || current !== "scr-room" || document.hidden || v.ended || !v.paused) return;
  const mine = (v === roomVid && roomPhase === "entry") || (v === loopActive && roomPhase === "loop");
  if (mine) v.play().catch(() => { v.muted = true; v.play().catch(() => {}); });
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && roomVid) { setTimeout(() => keepRoomPlaying(roomPhase === "entry" ? roomVid : loopActive), 150); rewatchRoom(); } });
window.addEventListener("pageshow", () => { if (roomVid) { keepRoomPlaying(roomPhase === "entry" ? roomVid : loopActive); rewatchRoom(); } });
// 홈 영상 지킴이 (2026-12-28): 휴대폰에서 오래 켜 두었다 돌아오거나 풀이를 오래 보다 오면 홈 영상이 멈춰 있을 때가 있었음
// (숨어 있는 동안 영상이 끝나 버림 · 다음 영상 재생을 휴대폰이 막음 · 오래 멈춘 영상을 휴대폰이 내려놓음 등 이벤트가 안 오는 경우)
// → 홈이 보이는 동안 2초마다 지금 영상의 재생 시간이 흐르는지 봄. 안 흐르면 ① 다시 틀기(2번) ② 같은 자리부터 다시 받기 ③ 그래도 안 되면 다음 영상으로
let watchT = -1, watchBad = 0;
const roomNow = () => roomPhase === "entry" ? roomVid : roomPhase === "loop" ? loopActive : null;
const playOrMute = v => v.play().catch(() => { v.muted = true; v.play().catch(() => {}); });
function rewatchRoom() { watchT = -1; watchBad = 0; setTimeout(checkRoomVideo, 400); }
// 반복 영상 하나를 건너뛰고 다른 자리의 영상으로 넘어감 (다른 자리가 망가졌으면 새 영상을 넣어서)
function skipRoomLoop() {
  const cur = loopActive, next = loopEls[0] === cur ? loopEls[1] : loopEls[0];
  cur.handed = true; cur.pause();
  if (!next.currentSrc || next.error) loadLoop(next, pickLoopAfter(loopList, cur.dataset.file));
  else if (next.currentTime > 0) next.currentTime = 0;
  next.handed = false;
  showLoop(next, cur);
}
function forceNextRoom(v) {
  watchBad = 0; watchT = -1;
  if (roomPhase === "entry") { v.handed = true; goRoomLoop(true); }
  else if (roomPhase === "loop" && loopEls.length) skipRoomLoop();
}
function checkRoomVideo() {
  if (!roomVid || current !== "scr-room" || document.hidden) return;
  const v = roomNow(); if (!v) return;
  if (v.ended) { // 끝났는데 다음으로 안 넘어감 (hold 영상은 멈춰 있는 시간만큼 기다려 줌)
    if (v.hold != null && ++watchBad * 2 < v.hold + 4) return;
    return forceNextRoom(v);
  }
  const t = v.currentTime;
  if (!v.paused && t !== watchT) { watchT = t; watchBad = 0; return; } // 잘 흐르는 중
  watchT = t; watchBad++;
  const patient = !v.error && v.networkState === 2 ? 5 : 0; // 아직 받는 중이면(느린 인터넷) 10초 더 기다려 줌 → 받다 말고 처음부터 다시 받는 일이 없게
  if (watchBad <= 2 + patient) playOrMute(v);
  else if (watchBad === 3 + patient) { v.load(); seekTo(v, t); playOrMute(v); }
  else if (watchBad >= 5 + patient) forceNextRoom(v);
}
setInterval(checkRoomVideo, 2000);
// 설정에서 소리를 켜고 끌 때 홈 영상에도 바로 반영
function applyRoomSound() {
  const on = roomSound();
  if (roomPhase === "entry" && roomVid) roomVid.muted = !on;
  if (loopActive) loopActive.muted = !on;
  const wv = $("#wishVideo"); if (wv && wv.src) wv.muted = !S().settings.sound || secretOpen;
}
// 풀이를 읽는 동안 홈 영상들(반복 영상·입장 영상)을 뒤에서 한 개씩 받아 둠 → 다음에 나올 영상이 끊기지 않게
// - 홈 영상은 풀이 화면에서 멈춰 있으므로 인터넷을 나눠 쓰지 않음
// - 지금 쓰는 영상·미리 받아 둔 영상은 건너뜀 · 데이터 절약 모드면 받지 않음 · 앱을 열 때마다 한 번만
let roomMediaWarmed = false;
async function warmRoomMedia() {
  if (roomMediaWarmed) return;
  roomMediaWarmed = true;
  if (navigator.connection && navigator.connection.saveData) return;
  const [loops, entries] = await Promise.all([haveMedia(CONFIG.ROOM_LOOPS || []), haveMedia(CONFIG.ROOM_VIDEOS || [])]);
  const inUse = new Set([roomVid, ...loopEls].filter(Boolean).map(v => v.src));
  // 영상이 19개(약 100MB)라 다 받으면 휴대폰 데이터를 많이 씀 → 앱을 열 때마다 무작위로 4개까지만 (받은 건 캐시에 남아 다음엔 바로 나옴)
  const pool = [...loops, ...entries].filter(e => !inUse.has(new URL(e.url, location.href).href)).sort(() => rand() - 0.5).slice(0, 4);
  for (const e of pool) {
    try { await (await fetch(e.url, { priority: "low" })).arrayBuffer(); } catch (err) { /* 못 받아도 그때 다시 받으면 됨 */ }
  }
}
const stack = []; // 열린 창과 화면 (맨 위가 가장 최근)
function pushLayer(layer) { stack.push(layer); return layer; }
function closeLayer(layer = stack[stack.length - 1]) {
  const i = stack.indexOf(layer);
  if (i < 0) return;
  stack.splice(i, 1);
  layer.cleanup && layer.cleanup();
}
function closeAll() { while (stack.length) closeLayer(); }
/** 화면을 창처럼 엶: 닫으면 이전 화면으로 */
function openScreen(id, opts = {}) {
  const prev = current;
  show(id);
  return pushLayer({ ...opts, cleanup: () => { show(prev); opts.onClose && opts.onClose(); } });
}
/** 맨 위 화면을 다른 화면으로 바꿈 (돌아가면 그 아래로) */
function replaceScreen(id, opts = {}) {
  const top = stack[stack.length - 1];
  const prev = top && top.prevScreen ? top.prevScreen : findBaseScreen();
  if (top) { stack.pop(); top.onReplace && top.onReplace(); }
  show(id);
  return pushLayer({ ...opts, prevScreen: prev, cleanup: () => { show(prev); opts.onClose && opts.onClose(); } });
}
function findBaseScreen() { return "scr-room"; }
function modal(html, { locked = false, cls = "", backCls = "", onClose } = {}) {
  const back = document.createElement("div");
  back.className = "modal-back " + backCls;
  back.innerHTML = `<div class="modal ${cls}">${html}</div>`;
  $("#layers").appendChild(back);
  const layer = pushLayer({ locked, el: back, cleanup: () => { back.remove(); onClose && onClose(); } });
  back.addEventListener("click", e => { if (e.target === back && !layer.locked) closeLayer(layer); });
  return { box: back.firstElementChild, layer, close: () => closeLayer(layer) };
}
/** 확인 창 (창 쌓임과 따로, 바깥 누르면 취소) */
function confirmBox(text, ok = "예", cancel = "아니요") {
  return new Promise(resolve => {
    const back = document.createElement("div");
    back.className = "modal-back"; back.style.zIndex = 30;
    back.innerHTML = `<div class="modal"><p class="say">${esc(text)}</p><div class="row2"><button class="btn" data-v="0">${esc(cancel)}</button><button class="btn main" data-v="1">${esc(ok)}</button></div></div>`;
    $("#layers").appendChild(back);
    const end = v => { back.remove(); resolve(v); };
    back.addEventListener("click", e => { if (e.target === back) end(false); const b = e.target.closest("button"); if (b) end(b.dataset.v === "1"); });
  });
}
// 무대 밖(위아래 여백)을 눌러도 맨 위 창이 닫힘
document.getElementById("app").addEventListener("click", e => {
  if (e.target.id !== "app") return;
  const top = stack[stack.length - 1];
  if (top && top.el && !top.locked) closeLayer(top);
});
// 휴대폰 뒤로 가기: 맨 위 창을 닫음. 아무것도 없으면 나갈지 물음
// 브라우저는 사람이 누르지 않았을 때 만든 기록을 뒤로 가기에서 건너뛰어 버림(바로 나가짐) →
// 막이 기록은 누르기·글쇠를 누른 순간에만 두 칸까지 쌓고(안드로이드 크롬은 누르지 않고 만든 기록 때문에 그 아래 기록까지 건너뜀),
// 뒤로 가기로 한 칸 쓰면 다음 누를 때 다시 채움. 누르지 않고 연달아 뒤로 가도 두 번까지는 앱 안에서 처리됨
const GUARD_MAX = 2;
let guardDepth = 0, leaving = false; // guardDepth: 바탕 기록 위에 쌓인 막이 기록 수
function guard() {
  const ua = navigator.userActivation;
  if (ua && !ua.isActive) return; // 누른 순간이 아니면 만들지 않음 (다음 누를 때 채움)
  while (guardDepth < GUARD_MAX) { guardDepth++; history.pushState({ guard: guardDepth }, ""); }
}
for (const t of ["click", "keydown", "touchend"]) document.addEventListener(t, () => { if (!leaving) guard(); }, true);
/** 정말 나가기: 막이 기록을 거둬 바탕 기록으로 내려간 뒤 한 번 더 뒤로.
 *  앞선 페이지가 없으면(홈 화면 아이콘·새 탭으로 연 경우) 그대로 남으니, 휴대폰 뒤로 가기를 한 번 더 누르라고 알림 */
function leave() {
  leaving = true;
  const n = guardDepth; guardDepth = 0;
  let timer = 0;
  const done = () => { // 아직 이 페이지에 남아 있으면 지금 기록 위치를 다시 읽고 지키기를 되살림
    clearTimeout(timer); removeEventListener("popstate", out);
    leaving = false; guardDepth = history.state && history.state.guard || 0;
    if (!guardDepth) toast("휴대폰 뒤로 가기를 한 번 더 누르면 나가진단다");
  };
  function out() { removeEventListener("popstate", out); history.back(); clearTimeout(timer); timer = setTimeout(done, 800); }
  timer = setTimeout(done, 1500); // 기록 이동이 안 되었을 때를 대비
  if (n > 0) { addEventListener("popstate", out); history.go(-n); } else out();
}
window.addEventListener("popstate", async e => {
  if (leaving) return;
  const d = e.state && e.state.guard || 0;
  if (d > guardDepth) { guardDepth = d; return; } // 앞으로 가기로 막이 기록에 돌아옴: 그대로 둠
  guardDepth = d; // 뒤로 가기가 막이 기록을 한 칸 씀
  if (backAsking) return; // 묻는 창이 떠 있는 동안 또 뒤로 가면 창을 겹쳐 띄우지 않음
  const top = stack[stack.length - 1];
  if (top) {
    if (top.locked) return;
    if (top.confirm) { if (await askBack(top.confirm, "내려놓고 가기", "계속 고르기")) closeLayer(top); return; }
    closeLayer(top);
    return;
  }
  if (current === "scr-room" && canNudge()) return exitNudge();
  if (await askBack("오늘은 그만 가겠느냐?", "나가기", "더 있기")) leave();
  else guard();
});
let backAsking = false;
async function askBack(...a) { backAsking = true; try { return await confirmBox(...a); } finally { backAsking = false; } }

// ---------- 프로필 입력 양식 ----------
function formHtml({ withRelation = false, values = {}, submit = "일러 드리기", nameLabel = "이름" } = {}) {
  const y0 = new Date().getFullYear(), b = values.birth || {};
  const ySel = b.year || 1990; // 처음 적을 때는 1990년에서 시작 (목록은 그대로 올해~1920년)
  const years = Array.from({ length: y0 - 1919 }, (_, i) => y0 - i).map(y => `<option ${ySel === y ? "selected" : ""}>${y}</option>`).join("");
  const opt = (n, sel, from = 1) => Array.from({ length: n }, (_, i) => i + from).map(v => `<option value="${v}" ${sel === v ? "selected" : ""}>${v}</option>`).join("");
  const m30 = (b.minute || 0) >= 15 && (b.minute || 0) < 45 ? 30 : 0; // 예전 5분 단위 값은 가까운 쪽으로
  const mins = [0, 30].map(m => `<option value="${m}" ${m30 === m ? "selected" : ""}>${m}분</option>`).join("");
  const hours = `<option value="">모름</option>` + Array.from({ length: 24 }, (_, h) => `<option value="${h}" ${b.hour === h ? "selected" : ""}>${h}시</option>`).join("");
  return `<form class="form" autocomplete="off">
    <label>${nameLabel}</label><div class="row name-row"><input type="text" name="family" maxlength="3" value="${esc(values.family || "")}" placeholder="성" class="fam"><input type="text" name="name" maxlength="8" value="${esc(values.name || "")}" placeholder="이름 (성 빼고)"></div>
    <label>성별</label><div class="seg" data-name="gender"><button type="button" data-v="F" class="${values.gender === "F" ? "on" : ""}">여자</button><button type="button" data-v="M" class="${values.gender === "M" ? "on" : ""}">남자</button></div>
    <label>생년월일</label><div class="seg" data-name="calendar"><button type="button" data-v="solar" class="${b.calendar !== "lunar" ? "on" : ""}">양력</button><button type="button" data-v="lunar" class="${b.calendar === "lunar" ? "on" : ""}">음력</button></div>
    <div class="row" style="margin-top:.45em"><select name="year">${years}</select><select name="month">${opt(12, b.month)}</select><select name="day">${opt(31, b.day)}</select></div>
    <div class="check leap" style="display:${b.calendar === "lunar" ? "flex" : "none"}"><input type="checkbox" name="leap" ${b.leap ? "checked" : ""}> 윤달</div>
    <label>태어난 시각 (몰라도 괜찮아요)</label><div class="row"><select name="hour">${hours}</select><select name="minute" ${b.hour == null ? "disabled" : ""}>${mins}</select></div>
    <p class="hint form-hint">한국 표준시와 실제 해의 시간 차이(약 30분)는 할매가 알아서 맞춰 준단다.</p>
    ${withRelation ? `<label>어떤 사이냐</label><div class="seg" data-name="relation"><button type="button" data-v="lover">연인·부부</button><button type="button" data-v="friend">친구</button><button type="button" data-v="work">동료</button><button type="button" data-v="ex">헤어진 사이</button></div>` : ""}
    <p class="err"></p>
    <button type="submit" class="btn main block">${submit}</button></form>`;
}
function bindForm(root, onSubmit) {
  const f = root.querySelector("form"), val = {};
  f.querySelectorAll(".seg").forEach(seg => {
    const on = seg.querySelector(".on"); if (on) val[seg.dataset.name] = on.dataset.v;
    seg.addEventListener("click", e => {
      const b = e.target.closest("button"); if (!b) return;
      seg.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b));
      val[seg.dataset.name] = b.dataset.v;
      if (seg.dataset.name === "calendar") f.querySelector(".leap").style.display = b.dataset.v === "lunar" ? "flex" : "none";
    });
  });
  f.hour.addEventListener("change", () => { f.minute.disabled = f.hour.value === ""; });
  f.addEventListener("submit", async e => {
    e.preventDefault();
    const err = f.querySelector(".err"), name = f.name.value.trim(), family = f.family.value.trim();
    if (!family) return (err.textContent = "성을 적어 주거라.");
    if (!name) return (err.textContent = "성을 뺀 이름을 적어 주거라.");
    if (!val.gender) return (err.textContent = "성별을 골라 주거라.");
    if (f.querySelector('[data-name="relation"]') && !val.relation) return (err.textContent = "어떤 사이인지 골라 주거라.");
    const birth = { calendar: val.calendar || "solar", year: +f.year.value, month: +f.month.value, day: +f.day.value, leap: val.calendar === "lunar" && f.leap.checked, hour: f.hour.value === "" ? null : +f.hour.value, minute: f.hour.value === "" ? null : +f.minute.value };
    const p = { name, family, gender: val.gender, birth }; // 안에서는 성을 빼고 이름만 다정하게 부름
    try { const { readFortune } = await engine(); readFortune("daily", [{ id: 1 }, { id: 2 }], { profile: p, relationship: "single", door: 1, date: today() }); }
    catch (ex) { return (err.textContent = /윤/.test(ex.message) ? "그해에는 그 윤달이 없구나. 다시 보거라." : "날짜를 다시 보거라. (1900~2100년)"); }
    onSubmit(p, val.relation);
  });
}

// =====================================================================
// ① 앱 열기
// =====================================================================
// 미리 받기: 화면 뒤에서 조용히, 나중에 쓸 것들을 다 받아 둠 (한 번만)
// 처음 온 사람은 이름을 적는 동안(introScreen), 다시 온 사람은 첫 화면이 뜬 뒤 조금 있다가
// 받는 것: 점·사주 계산 코드와 풀이 문장, 로또 코드, 모든 그림, 효과음, 소리·영상 파일
let warmed = false;
function warmUp() {
  if (warmed) return;
  warmed = true;
  const idle = f => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 2000 }) : setTimeout(f, 200));
  // 계산 코드는 받은 뒤 한 번 돌려 두면 첫 풀이가 더 빨리 나옴
  engine().then(E => idle(() => { try { E.readFortune("daily", E.drawRandom("daily"), { date: today() }); } catch (e) { /* 미리 돌려 보기만 */ } })).catch(() => {});
  lottoMod().catch(() => {});
  preloadAssets();
  idle(() => ["door", "tile", "bell", "candle", "paper", "burn", "fire", "coin"].forEach(loadSfx));
  // 소리·영상은 크니까 휴대폰 데이터 절약 모드에서는 건너뜀
  if (navigator.connection && navigator.connection.saveData) return;
  preloadMedia().then(urls => urls.filter(Boolean).forEach(u => idle(() => fetch(u, { priority: "low" }).catch(() => {}))));
}

function start() {
  const s = S(), t = today();
  engine(); // 계산 코드는 바로 받기 시작
  setTimeout(warmUp, s.profile ? 1500 : 4000); // 나머지는 첫 화면이 먼저 뜬 뒤에 (처음 온 사람은 이름 적는 화면에서 바로 시작)
  if (s.settings.test) document.title = "[테스트] " + CONFIG.APP_NAME;
  // 새로고침했을 때 이미 막이 기록 위라면 그 아래가 바탕 기록이니 그대로 씀 (바탕이 둘 생기지 않게)
  if (history.state && history.state.guard) guardDepth = history.state.guard;
  else { history.replaceState({ base: 1 }, ""); guard(); }
  // 늦은 밤 기록 (하루 한 번)
  const h = hourKST(), c = CONFIG.COMFORT.E_night;
  if (h >= c.from && h < c.to && (s.events.night || []).slice(-1)[0] !== t) logEvent("night");
  if (s.door.date !== t || !s.profile) doorScreen();
  else enterRoom({});
  // 바로가기를 깔았거나 바로가기로 처음 열었을 때 초 하나 (한 번만)
  onInstalled(() => { installState().owed = true; save(); pendingInstallThanks = true; showInstallBar(); setTimeout(installThanks, 1500); });
}

// ② 문 화면 (하루 한 번)
async function doorScreen() {
  setupRoomVideo(); // 홈 영상을 미리 준비 (문을 누를 때 소리 허락을 받으려면 먼저 있어야 함)
  closeAll(); show("scr-door");
  const scr = $("#scr-door");
  scr.classList.remove("opening", "whiteout"); scr.style.removeProperty("--white");
  const closedUrl = await fillSlot($("#doorBg"), "door-closed", { label: "닫힌 문", cover: true });
  // 문 열리는 영상(assets/door-open.mp4)이 있으면 문을 누를 때 재생
  // 영상은 첫 장면이 화면에 "실제로 그려진 뒤"에야 보이게 함 → 휴대폰이 재생 직전에 띄우는 재생 표시·검은 화면이 안 보이고,
  // 그동안은 닫힌 문 그림(assets/door-closed.jpg = 영상 첫 장면)이 그대로 보임
  // ('playing' 신호는 그림이 그려지기 조금 전에 와서, 그때 보이면 아이폰에서 재생 표시가 깜빡 보임)
  scr.querySelector(".door-video")?.remove();
  scr.querySelector(".door-hint").classList.remove("gone");
  const vidUrl = await findMedia("door-open", ["mp4", "webm"]);
  let vid = null;
  if (vidUrl) {
    vid = document.createElement("video");
    vid.className = "layer door-video wait";
    Object.assign(vid, { src: vidUrl, muted: true, playsInline: true, preload: "auto", controls: false, disablePictureInPicture: true });
    vid.setAttribute("playsinline", ""); vid.setAttribute("muted", ""); vid.setAttribute("disableremoteplayback", "");
    if (closedUrl) vid.poster = closedUrl; // 혹시 일찍 보이더라도 검은 화면 대신 닫힌 문
    let shown = false;
    const reveal = () => { if (!shown) { shown = true; vid.classList.remove("wait"); } };
    const revealOnFrame = () => {
      // 첫 장면이 실제로 그려졌을 때 (지원 안 하는 휴대폰은 재생 시간이 조금 흐른 뒤)
      if (vid.requestVideoFrameCallback) vid.requestVideoFrameCallback(() => requestAnimationFrame(reveal));
      else vid.addEventListener("timeupdate", function tu() { if (vid.currentTime > 0.08) { vid.removeEventListener("timeupdate", tu); reveal(); } });
    };
    vid.addEventListener("playing", revealOnFrame, { once: true });
    if (!closedUrl) { vid.src += "#t=0.001"; vid.addEventListener("loadeddata", reveal, { once: true }); } // 닫힌 문 그림이 없으면 영상 첫 장면으로 대신
    $("#doorBg").after(vid);
  }
  // 구역 자리는 config.js의 DOOR.zones에서 (showZones면 살짝 보이게)
  const zb = scr.querySelector(".door-zones");
  zb.classList.toggle("show", !!(CONFIG.DOOR && CONFIG.DOOR.showZones));
  // front 구역(문고리)은 맨 뒤에 그려서 다른 구역 위에 오게 함 → 겹친 자리를 누르면 문고리만 눌림
  const zones = (CONFIG.DOOR ? CONFIG.DOOR.zones : []).map((z, i) => ({ ...z, id: z.id || i + 1 }));
  zb.innerHTML = [...zones.filter(z => !z.front), ...zones.filter(z => z.front)].map(z => `<button class="zone${z.front ? " front" : ""}" data-zone="${z.id}" aria-label="문" style="left:${z.left}%;top:${z.top}%;width:${z.width}%;height:${z.height}%"><span>${z.id}</span></button>`).join("");
  let opening = false;
  scr.querySelectorAll(".zone").forEach(z => z.onclick = async () => {
    if (opening) return; // 여러 번 눌러도 한 번만
    opening = true;
    unlockRoomVoice(); // 문을 누르는 이 순간에 홈 영상 소리 허락을 받아 둠 (할매 목소리)
    const s = S(), prevVisit = s.lastVisit;
    const spot = +z.dataset.zone; // 누른 자리 (1 왼쪽 문 … 5 오른쪽 문)
    const day = today(); // 자정 무렵에도 저장 날짜와 섞는 날짜가 같도록 한 번만
    s.door = { date: day, spot, zone: doorElementOf(spot, day, s.profile) }; save(); // zone = 그날 이 자리에 숨은 기운 번호
    vibrate(40);
    if (vid) {
      zb.classList.remove("show");
      scr.querySelector(".door-hint").classList.add("gone");
      // 영상 속 소리를 그대로 씀 (설정에서 소리를 끄면 무음). 문을 누른 순간 재생해야 휴대폰이 소리를 막지 않음
      vid.muted = !s.settings.sound; vid.volume = 1;
      // 영상이 끝나면 들어감 (재생이 막히거나 멈춰도 정해 둔 시간이 지나면 들어감)
      const maxMs = Math.min(((vid.duration || 4) + 1) * 1000, CONFIG.DOOR.VIDEO_MAX_SECONDS * 1000);
      await Promise.race([
        new Promise(res => {
          vid.onended = res; vid.onerror = res;
          // 문 안으로 다가가기 시작하면(config DOOR.WHITE_FROM초) 화면 전체가 점점 밝아져 끝에서 하얗게 → 방 입장(하얀 바탕)과 이어짐
          const from = CONFIG.DOOR.WHITE_FROM ?? 5.5;
          const tick = () => {
            if (!vid.isConnected || scr.classList.contains("whiteout")) return;
            const d = vid.duration || 8, p = Math.min(1, Math.max(0, (vid.currentTime - from) / Math.max(0.5, d - 0.15 - from)));
            scr.style.setProperty("--white", (p * p * (3 - 2 * p)).toFixed(3)); // 천천히 시작해 천천히 끝나게
            requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
          // 소리 있는 재생이 막히면 소리 없이라도 재생
          vid.play().catch(() => { vid.muted = true; vid.play().catch(res); });
        }),
        sleep(maxMs),
      ]);
      scr.classList.add("whiteout"); await sleep(250); // 막히거나 일찍 끝나도 하얗게 덮인 뒤 들어감
      if (!s.profile) introScreen(); else enterRoom({ fromDoor: true, prevVisit });
      return;
    }
    sfx("door");
    const open = await findAsset("door-open");
    if (open) $("#doorBg").style.backgroundImage = `url("${open}")`;
    await sleep(open ? 500 : 50);
    scr.classList.add("opening");
    await sleep(1000);
    if (!s.profile) introScreen(); else enterRoom({ fromDoor: true, prevVisit });
  });
}

// ③ 처음 온 사람: 인사 → 정보 입력
async function introScreen() {
  show("scr-intro");
  warmUp(); // 이름을 적는 동안 뒤에서 미리 받기
  // 정보 입력 화면: 흰 바탕, 할매 그림 없이 인사말과 입력칸만 (모양은 style.css의 #scr-intro)
  const { greet } = await engine();
  const g = greet();
  await say($("#introSay"), g.lines.join("\n"));
  const sheet = $("#introForm");
  sheet.innerHTML = formHtml({ submit: "일러 드리기" });
  sheet.classList.add("on");
  // 입력칸을 누르면(휴대폰 키보드가 올라오면) 위의 할매 말을 숨겨 쓰는 칸을 넓게. 칸에서 벗어나면 다시 보임
  const scrIntro = $("#scr-intro");
  // (onfocusin 속성은 크롬에서 안 먹어서 addEventListener로. 이 화면은 다시 열릴 수 있으니 한 번만 붙임)
  if (!sheet.dataset.typingBound) {
    sheet.dataset.typingBound = "1";
    sheet.addEventListener("focusin", e => { if (e.target.matches("input, select, textarea")) scrIntro.classList.add("typing"); });
    sheet.addEventListener("focusout", () => setTimeout(() => { const a = document.activeElement; if (!a || !sheet.contains(a) || !a.matches("input, select, textarea")) scrIntro.classList.remove("typing"); }, 120));
  }
  bindForm(sheet, p => {
    scrIntro.classList.remove("typing");
    const s = S(); s.profile = p; save();
    sheet.classList.remove("on"); $("#introSay").classList.remove("on");
    enterRoom({ fromDoor: true, first: true });
  });
}

// 할매 그림: 상태 그림이 없으면 기본 그림
async function setHalmae(el, state = "idle") {
  const url = (await findAsset("halmae-" + state)) || (await findAsset("halmae-idle"));
  if (url) { el.classList.remove("placeholder"); el.style.backgroundImage = `url("${url}")`; el.textContent = ""; }
  else fillSlot(el, "halmae-idle", { label: "할매" });
}

// =====================================================================
// ④ 할매 앞 (메인)
// =====================================================================
function attendance() {
  const s = S(), t = today(), a = s.attendance, msgs = [], ev = [];
  if (!a.firstDay) { a.firstDay = t; a.monthChecked = monthKey(t); }
  if (!a.days.includes(t)) {
    a.days.push(t); a.days = a.days.slice(-70);
    ev.push(...addLanterns(CONFIG.REWARD.attendance));
    msgs.push(pickLine(GRUMPY.attend, { C: CONFIG.REWARD.attendance }));
  }
  if (a.monthChecked !== monthKey(t)) { // 새 달: 지난달 개근 확인
    const pm = monthKey(addDays(monthKey(t) + "-01", -1)), first = pm + "-01", last = addDays(monthKey(t) + "-01", -1);
    let d = a.firstDay > first ? a.firstDay : first, all = a.firstDay <= last;
    while (all && d <= last) { if (!a.days.includes(d)) all = false; d = addDays(d, 1); }
    if (all) { ev.push(...addItem("silver", CONFIG.REWARD.monthPerfect)); msgs.push(`지난달 하루도 안 빠지고 왔구나. …장하다. 은잔 ${CONFIG.REWARD.monthPerfect}개에 불을 켜 주마. 할미가 칭찬하는 거 흔치 않다.`); }
    a.perfectStreak = all ? (a.perfectStreak || 0) + 1 : 0;
    a.monthChecked = monthKey(t);
  }
  save();
  return { msgs, ev };
}

async function enterRoom({ fromDoor, prevVisit, first }) {
  closeAll(); show("scr-room"); startRoomVideo(!!fromDoor);
  await setupRoomVideo(); // 홈 영상이 있는지 먼저 알아야 누르는 자리를 영상 속 촛불·주머니·팻말에 맞춤
  const s = S(), t = today();
  const out = pruneLanterns();
  const at = fromDoor ? attendance() : { msgs: [], ev: [] };
  if (fromDoor) { s.lastVisit = t; save(); }
  await renderRoom();
  if (!s.coachDone) maybeCoach(); // 처음 홈에 왔을 때 한 번: 누르는 자리 안내
  const lines = [];
  if (first) { const { welcome } = await engine(); lines.push(welcome(s.profile.name).lines.join(" ")); }
  else if (fromDoor) {
    lines.push(pickLine(GRUMPY.welcome, { N: s.profile.name }));
    if (s.sleptOn && daysBetween(s.sleptOn, t) <= 1 && s.sleptOn !== s.morningSaid) { lines.push("잘 잤느냐. 네 소원은 할미가 밤새 지켜 두었다."); s.morningSaid = s.sleptOn; save(); }
    else lines.push(tomorrowLine());
    lines.push(...at.msgs);
  }
  if (out > 0) lines.push(out === 1 ? "초 하나가 다 타서 꺼졌구나. 아깝다, 쯧. 새로 밝히면 되지." : `초 ${out}개가 다 타서 꺼졌구나. 아깝다, 쯧. 새로 달면 되지.`);
  if (lines.length) say($("#roomSay"), lines.join("\n"));
  if (at.ev.length) { await sleep(2200); await afterConvert(at.ev); }
  if (!fromDoor) return;
  const secret = dueSecret("door") || goldPending(); // 금잔 비밀을 못 보고 앱을 닫았으면 다음에 문을 열 때
  if (secret) { await sleep(2600); if (roomIdle()) return revealSecret(secret); } // 그새 다른 창을 열었으면 다음에 문 열 때
}  // 2026-12-27: '오랜만에 돌아옴' 다독임은 뺌


// 방에 아무 창도 안 떠 있을 때만 비밀을 띄움 (쓰고 있는 화면을 강제로 닫지 않게)
const roomIdle = () => current === "scr-room" && !stack.length && !secretOpen && !$("#layers .modal-back"); // 확인 창(쌓임 밖)도 확인
// 금잔을 가지고 있는데 아직 금잔 비밀을 못 봤으면 "gold" (보상 경로·앱 종료와 상관없이 지금 상태로 판단)
const goldPending = () => ((S().items && S().items.gold) || 0) > 0 ? dueSecret("gold") : null;
// 초가 넘쳐 은잔·금잔으로 바뀌었을 때
async function afterConvert(ev) {
  if (!ev || !ev.length) return;
  await renderLight();
  sfx("bell"); vibrate([30, 60, 30]);
  $("#altar").classList.remove("merge-glow"); void $("#altar").offsetWidth; $("#altar").classList.add("merge-glow");
  if (current === "scr-room") say($("#roomSay"), ev.includes("gold") ? pickLine(GRUMPY.mergeGold) : "초 일곱이 은잔 하나가 되었구나! " + pickLine(GRUMPY.mergeSilver));
  if (ev.includes("gold")) { const k = dueSecret("gold"); if (k) { await sleep(2600); if (roomIdle()) await revealSecret(k); } } // 끝날 때까지 기다려 생일 비밀과 겹치지 않게
}
/** 초나 잔을 받고 방을 다시 그림 */
async function gainLanterns(n, line) {
  const ev = addLanterns(n);
  await renderLight();
  if (line && current === "scr-room") say($("#roomSay"), line);
  if (ev.length) { await sleep(line ? 2000 : 300); await afterConvert(ev); }
  return ev;
}

async function renderRoom() {
  const s = S(), L = roomVid ? { ...CONFIG.LAYOUT, ...CONFIG.LAYOUT_VIDEO } : CONFIG.LAYOUT; // 홈 영상이 있으면 영상 속 자리에 맞춤
  const place = (el, r) => Object.assign(el.style, { left: r.left + "%", top: r.top + "%", width: r.width + "%", height: r.height + "%" });
  place($("#altar"), L.altar); place($("#halmae"), L.halmae); place($("#candleDesk"), L.candleDesk); place($("#envelope"), L.envelope); place($("#signs"), L.signs);
  setHalmae($("#halmae"), "grumpy");
  $("#halmae").onclick = () => { vibrate(10); say($("#roomSay"), pickLine(GRUMPY.poke)); };
  fillSlot($("#candleDesk"), "candle-desk", { label: "촛불" });
  fillSlot($("#envelope"), "envelope", { label: "돈봉투" });
  $("#candleDesk").onclick = candleMenu;
  $("#envelope").onclick = envelope;
  $("#gear").onclick = settings;
  $("#threeBtn").onclick = threeScroll;
  // 팻말
  const box = $("#signs");
  if (!box.children.length) {
    box.innerHTML = SIGNS.map(g => `<button class="sign" data-type="${g.type}"><span class="label">${g.label}<small>${g.sub}</small></span></button>`).join("");
    box.querySelectorAll(".sign").forEach(b => { fillSlot(b, "sign-" + b.dataset.type, { label: SIGN[b.dataset.type].label }).then(url => { if (!url) b.innerHTML = `<span class="label">${SIGN[b.dataset.type].label}<small>${SIGN[b.dataset.type].sub}</small></span>`; }); b.onclick = () => onSign(b.dataset.type); });
  }
  const tasks = todayTasks(), nDone = tasks.filter(x => x.done).length;
  $("#threeBtn").innerHTML = `오늘의 세 가지 <b>${nDone}/3</b>`;
  $("#threeBtn").classList.toggle("done", nDone === 3);
  box.querySelectorAll(".sign").forEach(b => { const v = s.views[b.dataset.type]; b.classList.toggle("seen", !!v && v.key === viewKey(b.dataset.type)); });
  showInstallBar();
  await renderLight();
}

// ---------- 첫 홈 안내 (2026-12-28) ----------
// 처음 홈에 들어와 입장 영상이 끝나고 아무 창도 없을 때 한 번: 어두운 막 위에 촛불·봉투·팻말 자리를 점선 네모로 묶어 설명
// 아무 데나 누르거나 뒤로 가기를 누르면 닫힘 (막이 화면 전체를 덮어서, 닫으려고 누른 손가락이 뒤의 버튼을 누르지 않음)
// 닫으면 바탕화면 바로가기 글씨 버튼을 반짝여 알려 줌. 설정의 "홈 안내 다시 보기"로 다시 볼 수 있음
let coachOn = false, coachWaiting = false;
async function maybeCoach() {
  if (coachWaiting) return;
  coachWaiting = true;
  try {
    for (let i = 0; i < 180; i++) { // 1분 반까지 기다림 (그동안 못 띄우면 다음에 홈에 올 때)
      await sleep(500);
      if (S().coachDone || coachOn) return;
      const room = $("#scr-room");
      if (roomPhase === "entry" || room.classList.contains("signs-wait") || !$("#pickLayer").hidden || !roomIdle()) continue;
      await sleep(900);
      if (roomPhase !== "entry" && $("#pickLayer").hidden && roomIdle() && !S().coachDone && !coachOn) return showCoach();
    }
  } finally { coachWaiting = false; }
}
function showCoach() {
  const lay = $("#layers"), base = $("#stage").getBoundingClientRect(); // #layers는 높이가 없는 자리라 무대 크기로 잼
  if (!base.width) return;
  const box = (el, label, cls) => {
    const r = el.getBoundingClientRect(), pct = (v, w) => (v / w * 100).toFixed(2) + "%";
    return `<div class="coach-box" style="left:${pct(r.left - base.left, base.width)};top:${pct(r.top - base.top, base.height)};width:${pct(r.width, base.width)};height:${pct(r.height, base.height)}"><span class="coach-label ${cls}">${label}</span></div>`;
  };
  const back = document.createElement("div");
  back.className = "coach";
  back.innerHTML = `<p class="coach-title">할미 방 둘러보기</p>${box($("#candleDesk"), "로또 · 소원빌기 · 초 밝히기", "")}${box($("#envelope"), "액운을 털어놓는 곳", "right")}${box($("#signs"), "운세 보기", "mid")}<p class="coach-hint">아무 데나 누르면 닫혀요</p>`;
  lay.appendChild(back);
  coachOn = true;
  const layer = pushLayer({ el: back, cleanup: () => { back.remove(); coachOn = false; S().coachDone = true; save(); showInstallBar(true); } });
  back.addEventListener("click", e => { e.stopPropagation(); closeLayer(layer); });
}
// ---------- 바탕화면 바로가기 글씨 버튼 ----------
// 바로가기로 연 게 아니면(인터넷 창으로 열면) 홈에 늘 보임. 설치를 마치거나 "이미 만들었어요"를 누르면 숨김
// (인터넷 창에서는 바로가기가 이미 있는지 휴대폰이 알려 주지 않아서 "이미 만들었어요"를 둠)
const installState = () => S().install || (S().install = { done: false, rewarded: false, asks: 0, lastAsk: null, nextAsk: null });
function showInstallBar(pulse) {
  const bar = $("#installBar"); if (!bar) return;
  const i = installState(), on = !!S().coachDone && !isStandalone() && !i.done && !i.barHidden;
  bar.hidden = !on;
  if (on && pulse) { bar.classList.remove("pulse"); void bar.offsetWidth; bar.classList.add("pulse"); }
  if (bar.dataset.bound) return;
  bar.dataset.bound = "1";
  $("#installGo").onclick = async () => {
    const r = await doInstall();
    if (r === "accepted") rewardInstall();
    else if (r !== "dismissed") installGuide(r === "guide-ios");
  };
  $("#installHide").onclick = () => { installState().barHidden = true; save(); showInstallBar(); toast("바로가기는 설정에서도 걸 수 있단다"); };
}

// 제사상과 방 밝기
async function renderLight() {
  const s = S(), stage = lightStage(), L = CONFIG.LAYOUT;
  const staged = (await findAsset("room-bg-2")) && (await findAsset("room-bg-3")); // 배경 3장을 넣었으면 단계마다 바꿔 끼움
  await fillSlot($("#roomBg"), staged ? "room-bg-" + stage : "room-bg-1", { label: "방 배경 (room-bg-1~3)", cover: true });
  $("#roomDark").style.opacity = staged ? 0 : (roomVid && CONFIG.DARKNESS_VIDEO ? CONFIG.DARKNESS_VIDEO : CONFIG.DARKNESS)[stage - 1];
  // 방에는 초·은잔·금잔을 걸지 않음 (촛불 창과 왼쪽 위 숫자로만 보여 줌)
  $("#altar").style.display = "none"; $("#lanterns").innerHTML = "";
  // 위쪽 작은 표시
  const icon = async k => { const u = await findAsset(k === "lantern" ? "candle-lit" : "item-" + k); return u ? `<i style="background-image:url('${u}')"></i>` : `<i>${ITEM_ICON[k]}</i>`; };
  const n = v => Math.max(0, Math.floor(Number(v) || 0)), cnt = { lantern: n(s.lanterns.length), silver: n(s.items.silver), gold: n(s.items.gold) };
  $("#itemsBar").innerHTML = (await Promise.all(["lantern", "silver", "gold"].map(async k => `<span>${await icon(k)}${cnt[k]}</span>`))).join("");
  if (s.lastStage && s.lastStage !== stage && current === "scr-room") say($("#roomSay"), pickLine(stage > s.lastStage ? GRUMPY.stageUp : GRUMPY.stageDown));
  s.lastStage = stage; save();
}

// =====================================================================
// ⑤ 팻말
// =====================================================================
function viewKey(type) {
  const t = today();
  return type === "weekly" ? weekKey(t) : type === "monthly" ? monthKey(t) : type === "saju" ? String(sajuYearOf(t)) : t;
}
async function onSign(type) {
  const s = S(), v = s.views[type], g = SIGN[type];
  vibrate(15);
  // 궁합·친구운세는 이미 봤어도 다시 들어오면 바로 입력 창. 새 풀이가 나오면 앞의 것을 바꿔 끼움 (입력을 그만두면 앞의 것 그대로)
  if (type === "compat" || type === "friend") return startFlow(type);
  if (v && v.key === viewKey(type)) {
    if (type === "saju") {
      const m = modal(`<h2>사주</h2><p class="say">올해 사주는 이미 보았느니라. 입춘이 지나 ${esc(fmtDate(nextSajuDate(v.date)))}부터 다시 볼 수 있단다.</p><button class="btn main block" id="mRead">지난 풀이 다시 읽기</button>`);
      m.box.querySelector("#mRead").onclick = () => { m.close(); showResult(v, { stored: true }); };
      return;
    }
    const cost = rerollCost(type), pay = cost.pay;
    const alt = pay && pay !== cost.first ? ` <span class="small">(${cost.first.label}가 없어 대신)</span>` : "";
    const m = modal(`<h2>${g.label}</h2><p class="say">${type === "weekly" ? "이번 주" : type === "monthly" ? "이번 달" : "오늘"} ${eun(g.label)} 이미 보았느니라.</p>
      <button class="btn block" id="mRead">지난 풀이 다시 읽기</button>
      <button class="btn main block" id="mReroll" ${pay ? "" : "disabled"}>${pay ? pay.label : cost.first.label}로 파하고 다시 보기${alt}</button>
      <p class="small" style="text-align:center">가진 것: 초 ${lanternCount()} · 은잔 ${s.items.silver} · 금잔 ${s.items.gold}${pay ? "" : " · 촛불을 눌러 초를 밝혀 보거라"}</p>`);
    m.box.querySelector("#mRead").onclick = () => { m.close(); showResult(v, { stored: true }); };
    m.box.querySelector("#mReroll").onclick = async () => {
      m.close();
      // 파하기 전 풀이의 등급과 몇 번째 풀이였는지 기억 (다시 본 풀이에 할매의 말씀을 붙이려고)
      if (["daily", "weekly", "monthly"].includes(type) && v.result && v.result.grade) s.rerollPrev = { ...(s.rerollPrev || {}), [type]: { key: v.key, grade: v.result.grade.key, nth: v.nth || 1 } };
      payCost(pay); delete s.views[type]; save();
      logEvent("reroll"); vibrate(40);
      await renderLight();
      // 낸 것(초 1개·초 7개·은잔·금잔)이 가운데서 타오르는 장면을 보여 준 뒤 패 고르기로
      await burnScene(pay.kind, pay.n, pickLine([GRUMPY.reroll[pay.kind === "gold" ? 5 : pay.kind === "silver" ? 4 : Math.floor(Math.random() * 4)]]));
      startFlow(type);
    };
    return;
  }
  startFlow(type);
}

function startFlow(type) {
  if (type === "friend") {
    const m = modal(`<h2>친구운세</h2><p class="say">어느 벗의 하루를 봐 줄꼬? 그 아이 이름과 태어난 때를 일러 주거라.</p>${formHtml({ submit: "패 고르러 가기", nameLabel: "친구 이름" })}`);
    bindForm(m.box, p => { m.close(); pickTiles(type, { friend: p }); });
  } else if (type === "compat") {
    const m = modal(`<h2>궁합</h2><p class="say">그 사람 이름과 태어난 때를 일러 주거라. 너와 어떤 사이냐?</p>${formHtml({ withRelation: true, submit: "패 고르러 가기", nameLabel: "상대 이름" })}`);
    bindForm(m.box, (p, relation) => { m.close(); pickTiles(type, { partner: p, relation }); });
  } else pickTiles(type, {});
}

// 패 고르기: 다른 화면으로 넘어가지 않고, 홈화면 위로 패 12장이 아래에서 4장씩 3줄로 차례로 올라옴
// (뒤에서는 홈 영상이 계속 재생됨)
let pickToken = 0;
function hidePick(animate) {
  const room = $("#scr-room"), layer = $("#pickLayer"), my = ++pickToken;
  room.classList.remove("picking");
  $("#roomSay").classList.remove("on");
  const reset = () => { if (my !== pickToken) return; layer.hidden = true; layer.className = "pick-layer"; $("#tiles").innerHTML = ""; };
  if (!animate) return reset();
  layer.classList.remove("ready"); layer.classList.add("out"); // 패가 다시 아래로 가라앉음
  setTimeout(reset, 700);
}
async function pickTiles(type, ctx) {
  const g = SIGN[type], picks = [];
  const P = { RISE_MS: 550, ROW_GAP_MS: 280, TILE_GAP_MS: 70, ...(CONFIG.PICK || {}) };
  const room = $("#scr-room"), layer = $("#pickLayer"), box = $("#tiles"), my = ++pickToken;
  if (current !== "scr-room") show("scr-room");
  pushLayer({ confirm: "패를 내려놓고 가겠느냐?", cleanup: () => hidePick(true), onReplace: () => hidePick(false) });
  const guide = type === "lotto" ? "신목 패 3장을 고른 순서대로 집거라" : `마음 가는 패 ${g.n}장을 고르거라`; // 맨 위 안내 글귀
  const order = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  // --d: 올라오기 시작하는 때 (줄마다, 줄 안에서도 한 장씩 조금씩 늦게) · --od: 가라앉을 때 (아래 줄부터)
  box.innerHTML = order.map((id, i) => {
    const r = Math.floor(i / 4), c = i % 4;
    return `<button class="tile" data-id="${id}" style="--d:${r * P.ROW_GAP_MS + c * P.TILE_GAP_MS}ms;--od:${(2 - r) * 70 + c * 25}ms"><span class="no"></span></button>`;
  }).join("");
  const backUrl = await findAsset("tile-back");
  if (my !== pickToken) return; // 그사이 그만둠
  layer.style.setProperty("--rise", P.RISE_MS + "ms");
  layer.className = "pick-layer"; layer.hidden = false;
  void layer.offsetWidth; // 처음 자리(화면 아래)를 먼저 그려 두고 움직임 시작
  room.classList.add("picking"); layer.classList.add("in");
  for (let r = 0; r < 3; r++) setTimeout(() => { if (my === pickToken) sfx("tile"); }, r * P.ROW_GAP_MS + P.RISE_MS * .7);
  setTimeout(() => { if (my === pickToken) layer.classList.add("ready"); }, 2 * P.ROW_GAP_MS + 3 * P.TILE_GAP_MS + P.RISE_MS);
  box.querySelectorAll(".tile").forEach(b => {
    if (backUrl) b.style.backgroundImage = `url("${backUrl}")`; else b.classList.add("placeholder");
    b.onclick = () => {
      const id = +b.dataset.id, i = picks.findIndex(p => p.id === id);
      if (i >= 0) picks.splice(i, 1);
      else if (picks.length < g.n) picks.push({ id }); // 위아래는 아직 정하지 않음 (펼치는 순간 정해짐)
      else return toast(`${g.n}장까지만 고를 수 있느니라`);
      vibrate(12); sfx("tile");
      box.querySelectorAll(".tile").forEach(t => { const k = picks.findIndex(p => p.id === +t.dataset.id); t.classList.toggle("sel", k >= 0); t.querySelector(".no").textContent = k + 1; });
      update();
    };
  });
  const update = () => { const left = g.n - picks.length; $("#pickCount").innerHTML = `${esc(guide)}<small>${picks.length} / ${g.n}</small>`; $("#pickGo").disabled = left !== 0; $("#pickGo").textContent = "패 펼치기"; };
  update();
  $("#pickGo").onclick = async () => {
    if ($("#pickGo").disabled) return;
    $("#pickGo").disabled = true;
    // [패 펼치기]를 누르는 이 순간 고른 패들의 위아래가 정해지고, 빙글빙글 뒤집힌 뒤 바로 다음(연애 상태 묻기 → 풀이)으로
    picks.forEach(p => { p.reversed = rand() < .5; });
    await revealTiles(picks, backUrl);
    if (type === "lotto") return lottoCompute(picks);
    if (type === "compat") return compute(type, picks, ctx);
    askRel(type === "friend", rel => compute(type, picks, { ...ctx, relationship: rel }));
  };
}
// 고른 패를 엎어 둔 채로 늘어놓았다가, 동시에 빙글빙글 뒤집혀 떨어지며 위아래가 드러남 (할매 글귀 없이 패만)
async function revealTiles(picks, backUrl) {
  const R = CONFIG.REVEAL || { FLIP_MS: 900, HOLD_MS: 900 };
  const faces = await Promise.all(picks.map(p => findAsset("tile-" + String(p.id).padStart(2, "0"))));
  const back = document.createElement("div");
  back.className = "reveal-scene n" + picks.length;
  back.innerHTML = `<div class="reveal-row">${picks.map((p, i) => `
    <div class="rv-tile" style="--d:${i * 70}ms"><div class="rv-in${p.reversed ? " rev" : ""}">
      <div class="rv-back" style="${backUrl ? `background-image:url('${backUrl}')` : ""}"></div>
      <div class="rv-face" style="${faces[i] ? `background-image:url('${faces[i]}')` : ""}">${faces[i] ? "" : `<span>${p.id}</span>`}</div>
    </div></div>`).join("")}</div>`;
  $("#layers").appendChild(back);
  sfx("tile"); vibrate(20);
  await sleep(60);
  back.classList.add("flip");
  return new Promise(resolve => {
    let done = false;
    const end = () => { if (done) return; done = true; back.classList.add("out"); setTimeout(() => { back.remove(); resolve(); }, 300); };
    back.onclick = end;
    setTimeout(end, R.FLIP_MS + picks.length * 70 + R.HOLD_MS);
  });
}
const rand = () => { try { return crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296; } catch (e) { return Math.random(); } };
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// 연애 상태 묻기 (매번)
function askRel(friend, done) {
  const opts = [["single", "짝 없음"], ["crush", "짝사랑 중"], ["dating", "연애 중"], ["breakup", "이별 후"], ["married", "기혼"]];
  if (friend) opts.push(["unknown", "모름"]);
  const m = modal(`<p class="say">${friend ? "그 벗의 마음은 요즘 어디에 머물러 있느냐? 모르면 모른다 해도 괜찮다." : "패를 다 골랐구나. 하나만 더 묻자. 요즘 네 마음은 어디에 머물러 있느냐?"}</p>
    <div class="seg" style="margin-top:.6em">${opts.map(([v, l]) => `<button data-v="${v}">${l}</button>`).join("")}</div>`);
  m.box.querySelectorAll(".seg button").forEach(b => b.onclick = () => { m.close(); done(b.dataset.v); });
}

// 엔진으로 풀이
async function compute(type, picks, ctx) {
  const s = S(), t = today(), door = s.door.date === t ? s.door.zone : null;
  const base = { date: t, recent: s.recent };
  let result;
  const { readFortune, readSaju, readCompatibility, readNextYear, rerollWords } = await engine();
  try {
    if (type === "friend") result = readFortune("daily", picks, { ...base, profile: ctx.friend, relationship: ctx.relationship, door: null });
    else if (type === "compat") result = readCompatibility(picks, { ...base, me: s.profile, partner: ctx.partner, relation: ctx.relation, door });
    else if (type === "saju") result = readSaju(s.profile, picks, { ...base, relationship: ctx.relationship, door });
    else if (type === "nextyear" || type === "nextyear2") result = readNextYear(s.profile, picks, { ...base, relationship: ctx.relationship, offset: type === "nextyear2" ? 2 : 1 });
    else result = readFortune(type, picks, { ...base, profile: s.profile, relationship: ctx.relationship, door });
  } catch (e) { toast("패를 읽다가 막혔구나: " + e.message); return; }
  if (type === "nextyear" || type === "nextyear2") {
    if (ctx.sajuKey && ctx.sajuKey !== viewKey("saju")) { toast("그새 입춘이 지났구나. 새해 사주부터 보거라."); return; }
    if (lanternCount() < nextCost(type)) { toast("초가 모자라는구나"); return; }
    payCost({ kind: "lantern", n: nextCost(type) }); logEvent("nextyear"); sfx("candle"); vibrate(40);
  }
  // 파하고 다시 본 풀이: 할매의 한 줄 대신 할매의 말씀
  const vkey = type === "nextyear" || type === "nextyear2" ? viewKey("saju") : viewKey(type);
  const rp = s.rerollPrev && s.rerollPrev[type];
  let nth = 1, reroll = null;
  if (["daily", "weekly", "monthly"].includes(type) && rp && rp.key === vkey) {
    nth = rp.nth + 1;
    try { reroll = rerollWords(rp.grade, result.grade.key, s.profile.name, nth, vkey + type + (result.usedPhrases || []).length); } catch (e) { reroll = null; }
  }
  const v = { id: type + ":" + Date.now().toString(36) + Math.floor(rand() * 1e6).toString(36), type, key: vkey, nth, reroll, date: t, result, extra: { friend: ctx.friend ? ctx.friend.name : null, partner: ctx.partner ? ctx.partner.name : null } };
  s.views[type] = v;
  s.recent = s.recent.concat(result.usedPhrases || []).slice(-300);
  save();
  // 발걸음 기록
  if (type === "friend") logEvent("friend");
  if (type === "compat") { logEvent("compat"); if (ctx.relation === "ex") { logEvent("breakup"); s.exCompatDate = t; } }
  if (ctx.relationship && type !== "friend") { s.lastRelationship = ctx.relationship; if (ctx.relationship === "breakup") logEvent("breakup"); }
  const gk = type === "saju" ? result.yearFortune.grade.key : ["daily", "weekly", "monthly"].includes(type) ? result.grade.key : null;
  if (gk) { logEvent("grades", gk); s.lastGradeDate = t; }
  rememberForTomorrow(type === "saju" ? result.cards.slice(1, 4) : result.cards);
  save();
  pendingSay = checkTodayThree();
  if (type === "saju") pendingSecret = dueSecret("saju");
  showResult(v, { replace: true, fresh: true }); // 중간 장면 없이 바로 한지로
}

// ---------- 한지 풀이 ----------
let pendingSay = null, skipRoomNudge = false, pendingSecret = null;
// 접는 단락: 제목을 누르면 펼쳐지고, 펼친 상태를 기억
const sec = (t, body) => body ? `<h3>${t}</h3>${body}` : "";
const P = t => t ? `<p>${esc(t)}</p>` : "";
const figs = cards => `<div class="drawn">${cards.map(c => `<figure><div class="img${c.reversed ? " rev" : ""}" data-tile="${String(c.id).padStart(2, "0")}"></div><figcaption><b>${esc(c.name)}</b>${esc(c.role)}</figcaption></figure>`).join("")}</div>`
  + (cards[0] && cards[0].verse ? `<div class="verses-open">${cards.map(c => `<p><b>${esc(c.name)}</b> · ${esc(c.verse)}</p>`).join("")}</div>` : ""); // 패마다 시구를 펼쳐서
// 파한 뒤 할매의 말씀: 첫째·둘째 마디는 한 단락, 셋째 마디는 한 문장씩 천천히
const rerollHtml = w => `<div class="reroll-words"><p>${esc(w.one)} ${esc(w.two)}</p>${w.again ? `<p>${esc(w.again)}</p>` : ""}<p class="slow">${w.three.split(/(?<=[.?!])\s+/).map(esc).join("<br>")}</p></div>`;
const closingHtml = c => c && c.text ? `<p class="closing-line">${esc(c.text)}</p>` : "";
const missionHtml = m => m ? `<div class="mission"><b>${esc(m.label)}</b>${esc(m.text)}</div>` : "";
const remedyBox = r => r ? `<div class="box"><b>행운 처방 · ${esc(r.name)}</b><br>${esc(r.text)}${missionHtml(r.mission)}</div>` : "";

// 사주 풀이를 다시 열 때마다 첫마디·편지를 다음 것으로 (뜻은 그대로)
// 풀이마다 따로 셈: 사주는 입춘 해, 다른 운세는 종류+날(주·달)
const openKey = v => v.id || (v.type === "saju" ? v.key : v.type + ":" + v.key); // 새 풀이는 저마다 번호(id)
function bumpSajuOpen(v, fresh) {
  const s = S(), o = s.sajuOpen && typeof s.sajuOpen.n !== "number" ? s.sajuOpen : {}, k = openKey(v);
  o[k] = fresh || !(k in o) ? 0 : o[k] + 1;
  const ks = Object.keys(o); if (ks.length > 60) for (const x of ks.slice(0, ks.length - 60)) delete o[x]; // 오래된 셈은 버림
  s.sajuOpen = o; save();
}
const sajuOpenN = v => { const o = S().sajuOpen, k = openKey(v); return o && typeof o[k] === "number" ? o[k] : 0; };
function renderResult(v) {
  const r = v.result, type = v.type, g = SIGN[type];
  if (type === "compat") { // 궁합 개편: 전체 → 맞물리는 법 → 판 읽기 → 다섯 칸 → 둘이 함께 할 일 → 맺음말
    const w = r.view, n = sajuOpenN(v), big = (t, body) => body ? `<h2 class="sj">${t}</h2>${body}` : "";
    return `<div class="seal"><div class="stamp small">${esc(r.grade.label.replace(" ", "\n")).replace("\n", "<br>")}</div><div><div class="t1">${esc(r.relationLabel)} 궁합 · ${fmtDate(r.date)}</div><div class="t2">${esc(S().profile.name)} · ${esc(v.extra.partner)}</div></div></div>
      <div class="reading saju2"><p class="intro">${esc(w.intros[n % w.intros.length])}</p>
      ${big("전체 궁합", P(w.overall) + (w.shiftWhy ? `<p class="why">${esc(w.shiftWhy)}</p>` : "") + sec("두 기운이 맞물리는 법", P(w.mesh)))}
      ${big("판 읽기", figs(r.cards) + P(r.meaning.text))}
      ${w.order.map(k => big(w.titles[k], P([w.topicLeads[k][n % w.topicLeads[k].length], w.topicBody[k]].filter(Boolean).join(" ")))).join("")}
      ${big(r.relation === "ex" ? "너를 위한 처방" : "둘이 함께 할 일", remedyBox(r.remedy))}</div>
      <p class="closing-line">${esc(w.closings[n % w.closings.length])}</p>`;
  }
  if (type === "saju") { // 풀이 개편: 첫마디 → 다섯 기운 → 타고난 나 → 지나온 길 → 키울 것·고칠 것 → 지금·앞으로 → 대운 → 주제별 → 올해 (편지는 끝, hanjiEnd)
    const y = r.yearFortune, tone = { bright: "밝음", steady: "고름", heavy: "무거움" }, n = sajuOpenN(v), tp = r.topics;
    const EL = [["木", "나무"], ["火", "불"], ["土", "흙"], ["金", "쇠"], ["水", "물"]], c = r.five.counts, max = Math.max(4, ...EL.map(([e]) => c[e]));
    const bars = `<div class="five">${EL.map(([e, k]) => `<div class="el el-${e}"><span>${k} ${e}</span><i><b style="width:${c[e] / max * 100}%"></b></i><em>${c[e]}</em></div>`).join("")}</div>`;
    const big = (t, body) => body ? `<h2 class="sj">${t}</h2>${body}` : "";
    const pt = r.ptype; // 사주 성격유형: 제목 아래 큰 글씨, 첫 할매 말 맨 앞에 유형 설명
    return `<div class="seal"><div class="stamp small">사주</div><div><div class="t1">${fmtDate(r.date)} · 다음은 ${fmtDate(r.nextAvailable)}부터</div><div class="t2">${esc(r.title)}</div>${pt ? `<div class="ptype">${esc(pt.name)}</div>` : `<div class="t3">타고난 기운과 대운, 올 한 해</div>`}</div></div>
      <div class="reading saju2"><p class="say">${pt ? `${esc(pt.intro)}<br><br>` : ""}${esc(r.hello[n % r.hello.length])}</p>
      ${big("다섯 기운", bars + P(r.five.text) + P(r.five.yong))}
      ${big("타고난 나", `<h3>힘이 될 때</h3>${P(r.nature2.p)}<h3>짐이 될 때</h3>${P(r.nature2.b)}${P(r.nature2.strength)}`)}
      ${r.past ? big("지나온 길", P(r.past.text)) : ""}
      ${big("키울 것 · 고칠 것", `<div class="pair"><div><b>키울 것 · ${esc(r.grow.label)}</b>${esc(r.grow.text)}</div><div><b>고칠 것 · ${esc(r.fix.label)}</b>${esc(r.fix.text)}</div></div>`)}
      ${big("지금 · 앞으로", figs(r.cards) + `<h3>지금</h3>${P(r.now2.text)}<h3>앞으로</h3>${P(r.next2.text)}`)}
      ${big("대운의 흐름", P(r.daewoon.preface) + P(r.daewoon.before) + `<div class="dw">${r.daewoon.list.map(d => `<div class="${d.current ? "cur" : d.next ? "nxt" : ""}"><b>만 ${d.startAge}~${d.endAge}세 · ${esc(d.label)}</b>${d.current ? " · 지금" : d.next ? " · 다음" : ""}${d.tone ? ` · ${tone[d.tone]}` : ""}<div class="age">${d.startYear}년 ${d.startMonth}월부터</div>${esc(d.text)}</div>`).join("")}</div>` + P(r.nextChange && r.nextChange.text))}
      ${[["love", "사랑"], ["money", "돈"], ["work", "일"], ["honor", "명예"], ["health", "건강"], ["people", "사람"]].map(([k, t]) => big(t, P((tp[k].leads ? tp[k].leads[n % tp[k].leads.length] + " " : "") + tp[k].text) + (tp[k].now ? `<p class="why">${esc(tp[k].now)}</p>` : ""))).join("")}</div>
      <div class="seal big" style="margin-top:1.6em"><div class="stamp">${y.grade.hanja}</div><div><div class="t1">${fmtDate(y.from)} ~ ${fmtDate(addDays(y.until, -1))}</div><div class="t2">${esc(y.title)} · ${esc(y.grade.label)}</div><div class="t3">${esc(y.grade.tagline)}</div></div></div>
      <div class="reading saju2">${r.yearWhy ? `<p class="why">${esc(r.yearWhy.text)}</p>` : ""}<p class="intro">${esc(y.intro)}</p>${sec("판 읽기", P(y.meaning.text))}${sec("한 해의 흐름", P(y.myCard.text) + P(y.overall.text))}
      ${sec("금전운", P(y.money.text))}${sec("이성운", P(y.love.text))}${sec("일 · 도움 · 사람", P(y.career.text) + P(y.help.text) + P(y.peers.text))}
      ${sec("몸과 마음 · 귀인 · 조심할 일", P(y.health.text) + P(y.helper.text) + P(y.caution.text))}${sec("기운의 흐름", P(y.flow.text))}
      ${remedyBox(y.remedy)}${closingHtml(y.closingLine)}</div>`;
  }
  if (type === "nextyear" || type === "nextyear2") { // 개편 예고편: 큰 흐름 → 판 읽기 → 칸마다 한두 문장(성별 순서) → 넘어야 할 고개 → 맺음말
    const w = r.view, n = sajuOpenN(v), big = (t, body) => body ? `<h2 class="sj">${t}</h2>${body}` : "", W = r.offset === 2 ? "내후년" : "내년";
    return `<div class="seal"><div class="stamp">${r.grade.hanja}</div><div><div class="t1">${fmtDate(r.from)}부터 · 미리 보기</div><div class="t2">${esc(r.title)} · ${esc(r.grade.label)}</div><div class="t3">${esc(r.grade.tagline)}</div></div></div>
      <div class="reading saju2"><p class="intro">${esc(w.intros[n % w.intros.length])}</p>
      ${big(W + "의 큰 흐름", P(w.overall) + (w.shiftWhy ? `<p class="why">${esc(w.shiftWhy)}</p>` : ""))}
      ${big("판 읽기", figs(r.cards) + P(w.meaning || w.tileRead))}
      ${w.order.map(k => big(w.titles[k], P([w.topicLeads[k][n % w.topicLeads[k].length], w.topicBody[k]].filter(Boolean).join(" ")))).join("")}
      ${big("넘어야 할 고개", P(w.caution))}</div>
      <p class="closing-line">${esc(w.closings[n % w.closings.length])}</p>`;
  }
  const friendNote = type === "friend" ? `<p class="note">이 풀이는 ${esc(v.extra.friend)}에게 들려주는 말이니, 네가 잘 전해 주거라.</p>` : "";
  // 하루·주간·월간·친구: 전체 → 패·판 읽기 → 칸마다(성별 순서) → 할 일·처방 → 맺음말(다시 열 때마다 다음 것)
  {
    const w = r.view, n = sajuOpenN(v), big = (t, body) => body ? `<h2 class="sj">${t}</h2>${body}` : "";
    return `<div class="seal"><div class="stamp">${r.grade.hanja}</div><div><div class="t1">${type === "friend" ? esc(v.extra.friend) + "의 " : ""}${esc(g.label)} · ${fmtDate(r.date)}</div><div class="t2">${esc(r.grade.label)}</div><div class="t3">${esc(r.grade.tagline)}</div></div></div>
      ${friendNote}<div class="reading saju2"><p class="intro">${esc(w.intros[n % w.intros.length])}</p>
      ${big("전체 운세", P(w.overall) + (w.shiftWhy ? `<p class="why">${esc(w.shiftWhy)}</p>` : ""))}
      ${big("판 읽기", figs(r.cards) + sec("나의 패", P(r.myCard && r.myCard.text)) + sec("기운의 흐름", P(r.flow.text)))}
      ${w.order.map(k => big(w.titles[k], P([w.topicLeads[k][n % w.topicLeads[k].length], w.topicBody[k]].filter(Boolean).join(" ")))).join("")}
      ${big(type === "daily" || type === "friend" ? "오늘 할 일" : type === "weekly" ? "이번 주 할 일" : "이번 달 할 일", remedyBox(r.remedy))}</div>
      ${v.reroll ? rerollHtml(v.reroll) : `<p class="closing-line">${esc(w.closings[n % w.closings.length])}</p>`}`;
  }
}

async function showResult(v, { replace = false, fresh = false } = {}) {
  const opts = { onClose: async () => {
    if (current !== "scr-room") return;
    await renderRoom();
    if (pendingSecret) { const k = pendingSecret; pendingSecret = null; return revealSecret(k); }
    if (pendingSay) { say($("#roomSay"), pendingSay); pendingSay = null; sfx("candle"); return; }
    if (fresh && canAskInstall({ crisis: isCrisisDay() })) return askInstall();
    if (fresh && !skipRoomNudge && canNudge()) roomNudge("room");
    skipRoomNudge = false;
  } };
  if (replace) replaceScreen("scr-result", opts); else openScreen("scr-result", opts);
  warmRoomMedia(); // 풀이를 읽는 동안(홈 영상은 멈춰 있음) 다른 홈 영상들을 뒤에서 받아 둠
  const hanji = $("#hanji");
  const paper = await findAsset("hanji-bg");
  hanji.style.backgroundImage = paper ? `url("${paper}")` : "";
  if (v.type === "saju" || v.result.view) bumpSajuOpen(v, fresh);
  $("#resultBody").innerHTML = renderResult(v) + hanjiEnd(v, fresh);
  // 하루운세 · 궁합 · 친구운세 결과 맨 아래 배너 (3단계 다독임이 나온 날은 띄우지 않음)
  const rb = $("#resultBanner");
  if ((CONFIG.RESULT_BANNER_TYPES || []).includes(v.type) && !isCrisisDay()) showBanner(rb); else hideBanner(rb);
  bindHanjiEnd(v);
  $("#resultBody").scrollTop = 0;
  hanji.classList.remove("unroll", "rollup"); void hanji.offsetWidth; hanji.classList.add("unroll");
  sfx("paper");
  $("#resultBody").querySelectorAll("[data-tile]").forEach(async d => { const u = await findAsset("tile-" + d.dataset.tile); if (u) d.style.backgroundImage = `url("${u}")`; else d.style.background = "#b08a5a"; });
  $("#btnBack").onclick = async () => { hanji.classList.add("rollup"); await sleep(400); closeLayer(); };
  // 공유 카드는 결과 화면이 열릴 때 미리 그려 둠 (누르는 순간 바로 공유창을 열어야 휴대폰이 허락함)
  // 카드에는 화면에 나온 풀이 글 전체를 담음 (버튼·봉투·다음 걸음은 빼고, 사주 편지는 넣음)
  const shareBlocks = (() => {
    const out = [], root = $("#resultBody"), firstSeal = root.querySelector(".seal"), txt = el => (el.innerText || el.textContent || "").replace(/[ \t]+/g, " ").trim();
    const sel = ".seal .t1, .seal .t2, .seal .t3, .seal .ptype, .note, .five, h2, h3, p, .box, .pair > div, .dw > div, .reroll-words .slow";
    for (const el of root.querySelectorAll(sel)) {
      const end = el.closest(".hanji-end");
      if (end && !el.closest(".letter")) continue; // 끝의 버튼·권유 칸은 빼고 편지만
      if (el.closest(".box, .pair, .dw, .five") && !el.matches(".box, .pair > div, .dw > div, .five")) continue; // 이미 담은 칸 안의 글
      if (el.closest(".seal") === firstSeal && el.matches(".t1")) continue; // 첫 줄은 아래 shareP에서 따로
      if (el.closest(".seal") === firstSeal && el.matches(".t2, .t3")) { out.push({ k: el.matches(".t2") ? "h3" : "why", t: txt(el), head: true }); continue; } // 카드 머리와 같으면 뒤에서 뺌
      const t = el.matches(".five") ? [...el.querySelectorAll(".el")].map(e => txt(e).replace(/\s+/g, " ")).join(" · ") : txt(el);
      if (!t) continue;
      const k = el.matches("h2") ? "h2" : el.matches("h3") ? "h3" : el.matches(".box, .pair > div, .dw > div") ? "box"
        : el.matches(".sign") ? "sign" : el.matches(".why, .note, .seal .t1, .seal .t3, .five") ? "why" : el.matches(".seal .t2, .seal .ptype") ? "h3" : "p";
      out.push({ k, t });
    }
    return out;
  })();
  const shareP = (() => {
    const r = v.result, g = SIGN[v.type];
    const grade = v.type === "saju" ? r.yearFortune.grade : r.grade;
    const summary = v.type === "compat" ? r.summary.text : v.type === "saju" ? r.yearFortune.overall.text : r.overall.text;
    // 친구운세·궁합은 그 사람 이름으로 (공유창 제목·글·그림 제목·파일 이름)
    const named = v.type === "friend" ? `${v.extra.friend}의 오늘 운세` : v.type === "compat" ? `${S().profile.name} · ${v.extra.partner} 궁합` : "";
    const head = named || g.label;
    const title = `${head} · ${fmtDate(v.date)}`, same = new Set([title, grade.label, grade.tagline || "", v.type === "compat" ? `${S().profile.name} · ${v.extra.partner}` : ""].map(s => s.trim()));
    const t1 = $("#resultBody .seal .t1"); // 화면 맨 위 첫 줄(궁합 사이·사주 다음 날짜·내년 시작일 등)이 카드 제목과 다르면 앞에 붙임
    const blocks = (t1 && !same.has(t1.textContent.trim()) ? [{ k: "why", t: t1.textContent.trim() }] : []).concat(shareBlocks.filter(b => !(b.head && same.has(b.t))));
    return prepareShare({ title, gradeChar: grade.hanja || grade.label.slice(0, 1), gradeLabel: grade.label, tagline: grade.tagline || "",
      tiles: r.cards.map(c => ({ id: c.id, name: c.name, role: c.role, reversed: c.reversed })), summary: summary.split(/(?<=[.?!])\s/).slice(0, 2).join(" "), blocks },
      named ? `${named}: ${grade.label} · ${CONFIG.APP_NAME}` : `${CONFIG.APP_NAME} · ${g.label}: ${grade.label}`,
      named ? { title: named, fileName: named.replace(/\s*·\s*/g, "-").replace(/\s+/g, "") } : {});
  })();
  // 사진 공유 뒤: 링크를 한 번 더 따로 보내게 (새로 누르는 순간이어야 공유창이 열림)
  const askShareLink = () => {
    const m = modal(`<h2>링크도 보내거라</h2><p class="say">카톡 같은 곳에는 사진만 갔을 수 있느니라. 앱 주소도 같은 방에 보내 주거라.</p><div class="row2"><button class="btn" data-l="no">괜찮아요</button><button class="btn main" data-l="go">링크 보내기</button></div>`);
    m.box.querySelector('[data-l="no"]').onclick = () => m.close();
    m.box.querySelector('[data-l="go"]').onclick = async () => {
      m.close();
      const { res, text } = await shareP.shareLink();
      if (res === "copied") toast("앱 주소를 복사했느니라. 붙여 넣어 보내거라");
      else if (res === "manual") { const m2 = modal(`<h2>링크 보내기</h2><p class="small">아래 글을 길게 눌러 복사해서 보내거라.</p><textarea class="share-text" readonly rows="4">${esc(text)}</textarea>`); const ta = m2.box.querySelector(".share-text"); ta.focus(); ta.select(); }
    };
  };
  $("#btnShare").onclick = async () => {
    const { res, text, file, withFile } = await shareP.share();
    if (withFile) return askShareLink(); // 사진을 보냈으면 링크도 따로 보낼지 물음 (카톡 등은 사진만 감)
    if (res === "cancel-copied") toast("공유는 그만두었고, 글과 앱 주소는 복사해 두었느니라");
    else if (res === "shared-copied") toast("글과 앱 주소도 복사해 두었느니라. 사진만 갔으면 붙여 넣어 보내거라");
    else if (res === "copied") toast("공유 글과 앱 주소를 복사했느니라. 붙여 넣어 보내거라");
    else if (res === "saved") toast("카드 그림 받기를 시작하고 글과 주소도 복사했느니라");
    else if (res === "manual") { // 복사도 막힌 곳: 글을 보여 주고 직접 복사하게
      let objUrl = null;
      const m = modal(`<h2>공유하기</h2><p class="small">아래 글을 길게 눌러 복사해서 보내거라.</p><textarea class="share-text" readonly rows="4">${esc(text)}</textarea>${file ? `<p class="small"><a id="shareImg" download="${esc(file.name || "bokhalmae.png")}">카드 그림 받기</a></p>` : ""}`, { onClose: () => objUrl && URL.revokeObjectURL(objUrl) });
      const ta2 = m.box.querySelector(".share-text"); ta2.focus(); ta2.select();
      const a = m.box.querySelector("#shareImg"); if (a) a.href = objUrl = URL.createObjectURL(file);
    }
  };

}

// =====================================================================
// ⑥ 촛불: 소원 빌기 · 초 밝히기
// =====================================================================
// 촛불 창 = 찬장 그림(assets/cabinet). 맨 윗칸 금잔 × 개수, 둘째 칸 은잔 7칸, 셋째 칸 초 7칸, 아래 문짝에 버튼·설명
// 할매 로또를 누르면 새 창 없이 문짝 안만 로또 버튼·설명으로 바뀜 (side: "main" | "lotto")
async function candleMenu(side = "main") {
  const s = S();
  // 광고 남은 횟수는 문짝을 그릴 때마다 새로 셈 (로또에서 돌아오는 사이 날짜가 바뀔 수 있음)
  const adLeft = () => { const t = today(); if (s.ads.date !== t) { s.ads = { date: t, count: 0 }; save(); } return CONFIG.AD_DAILY_LIMIT - s.ads.count; };
  const m = modal(`<div class="cab-gold" id="cabGold"></div><div class="cab-row cab-silver" id="cabSilver"></div><div class="cab-row cab-candle" id="cabCandle"></div><div class="cab-door" id="cabDoor"></div>`, { cls: "cabinet", backCls: "cabinet-back" });
  // 찬장 그림은 기다리지 않고 버튼부터 보여 줌
  findAsset("cabinet").then(cab => { if (cab) m.box.style.backgroundImage = `url("${cab}")`; else m.box.classList.add("no-img"); });
  renderCabinet(m.box);
  const door = m.box.querySelector("#cabDoor");
  const showMain = () => {
    const left = adLeft(), crisis = isCrisisDay();
    door.innerHTML = `<button class="btn main block" id="mWish">소원 빌기</button>
      ${crisis ? "" : `<button class="btn block" id="mAd" ${left > 0 ? "" : "disabled"}>초 밝히기 <span class="small">광고 보고 ${CONFIG.REWARD.ad}개 · 오늘 ${left}번</span></button>`}
      <button class="btn block" id="mLotto">할매 로또</button>
      ${!crisis && left <= 0 ? `<p class="cab-note">${esc(pickLine(GRUMPY.adLimit))}</p>` : ""}
      <p class="cab-note">초는 하루운세·궁합·친구운세를, 은잔은 주운세를, 금잔은 월운세를 다시 보게 해 준단다. 초가 일곱이 되면 은잔 하나로, 은잔이 일곱이 되면 금잔 하나로 바뀌지. 초는 열흘이 지나면 꺼지니 아껴 두지만 말거라.</p>`;
    door.querySelector("#mWish").onclick = () => { m.close(); wishFlow(); };
    door.querySelector("#mLotto").onclick = showLotto;
    const ad = door.querySelector("#mAd");
    if (ad) ad.onclick = onAd;
  };
  const showLotto = async () => {
    try { await lottoPurge(); } catch (e) { toast("숫자 상자를 못 열었구나. 잠시 뒤 다시 오너라"); return; }
    door.innerHTML = `<p class="cab-say">흠, 숫자가 궁금하냐? 초 하나 태우고 신목 패 셋을 골라 보거라. 대신 큰돈 걸지는 말거라.</p>
      <button class="btn main block" id="lGet">번호 받기 <span class="small">· 초 1개</span></button>
      <button class="btn block" id="lView">번호 보기</button>
      <button class="btn block" id="lBack">뒤로</button>
      <p class="cab-note">재미로 보는 번호예요. 당첨을 약속하지 않아요. 로또 구매는 만 19세 이상.</p>`;
    door.querySelector("#lGet").onclick = () => { m.close(); lottoGet(); };
    door.querySelector("#lView").onclick = () => { m.close(); lottoView(); };
    door.querySelector("#lBack").onclick = showMain;
  };
  const onAd = async () => {
    if (adLeft() <= 0) return showMain();
    m.close();
    const ok = await showRewardedAd(s.settings.test);
    if (!ok) return toast("불을 붙이다 말았구나. 쯧, 다음에 다시 붙여 보자.");
    adLeft(); s.ads.count++; save(); // 광고 보는 사이 자정이 지나면 오늘 횟수로 셈
    sfx("candle"); vibrate(40);
    await gainLanterns(CONFIG.REWARD.ad, pickLine(GRUMPY.itemGet));
  };
  if (side === "lotto") await showLotto(); else showMain();
}
// 찬장 칸 채우기 (누를 수 없음). 그림이 없으면 글자 칸으로 대신함
async function renderCabinet(box) {
  const s = S(), num = v => Math.max(0, Math.floor(Number(v) || 0)); // 저장값이 숫자가 아니어도 화면에는 숫자만
  const cnt = { lantern: num(s.lanterns.length), silver: num(s.items.silver), gold: num(s.items.gold) };
  const slot = { lantern: "candle-lit", silver: "item-silver", gold: "item-gold" };
  const cell = async (k, on) => {
    const lit = await findAsset(slot[k]), off = await findAsset(slot[k] + "-off"), img = on ? lit : (off || lit);
    return `<span class="cab-ico k-${k}${on ? " on" : ""}${img ? " has-img" : ""}" ${img ? `style="background-image:url('${img}')"` : ""}>${img ? "" : ITEM_ICON[k]}</span>`;
  };
  const row = async k => (await Promise.all(Array.from({ length: 7 }, (_, i) => cell(k, i < cnt[k])))).join("") + (cnt[k] > 7 ? `<em class="cab-more">+${cnt[k] - 7}</em>` : "");
  box.querySelector("#cabGold").innerHTML = `${await cell("gold", cnt.gold > 0)}<b>× ${cnt.gold}</b>`;
  box.querySelector("#cabSilver").innerHTML = await row("silver");
  box.querySelector("#cabCandle").innerHTML = await row("lantern");
}

// 소원빌기 배경 영상 (assets/wish-loop.mp4, 2026-12-27): 바닷가 모닥불, 끝과 처음을 겹쳐 녹여 둔 파일이라 그냥 반복 재생
// - 영상이 있으면 할매·초 자리는 숨김(불은 영상 속 모닥불), 접은 소원 종이는 모닥불 쪽으로 날아가 탐
// - 누른 그 순간에 재생을 시작해야 휴대폰이 소리를 허락함 → 주소는 앱을 열 때 미리 찾아 둠
let wishVideoUrl;
findMedia("wish-loop", ["mp4", "webm"]).then(u => (wishVideoUrl = u));
function startWishVideo() {
  const scr = $("#scr-wish"), v = $("#wishVideo");
  if (!wishVideoUrl) { scr.classList.remove("has-video"); v.style.display = "none"; return; }
  scr.classList.add("has-video"); v.style.display = "";
  if (v.getAttribute("src") !== wishVideoUrl) { v.src = wishVideoUrl; v.classList.add("vwait"); revealOnFrame(v); } // 그 전엔 아래 배경 그림이 보임
  v.loop = true; v.volume = 1; v.muted = !S().settings.sound;
  v.play().catch(() => { v.muted = true; v.play().catch(() => {}); });
}
// 소리가 막혀 소리 없이 나오고 있으면, 소원빌기 화면을 누를 때 소리를 켬
document.addEventListener("click", () => {
  const v = $("#wishVideo");
  if (current === "scr-wish" && !secretOpen && v && v.muted && v.src && !v.paused && S().settings.sound) { v.muted = false; v.play().catch(() => { v.muted = true; }); }
}, true);

// 소원 마무리 영상 (assets/wish-ascend.mp4): 반복 영상 위에 겹쳐 0.4초 동안 녹아들듯 바꾸고, 끝 3초는 검은 막과 함께 소리도 줄임
// 영상이 없으면 잠깐 쉬었다가 넘어감
// 아이폰은 손으로 누른 그 순간에 재생을 시작한 영상만 소리를 냄. 마무리 영상은 합장 몇 초 뒤에 나오므로
// "다 적었어요"·합장을 누를 때 미리 만들어 아주 잠깐 재생했다 멈춰 두면(소리 허락 받기) 나중에 소리와 함께 나옴
let ascendUrl, ascendEl = null;
findMedia("wish-ascend", ["mp4", "webm"]).then(u => (ascendUrl = u));
function primeAscend() {
  if (!ascendUrl || !S().settings.sound) return;
  if (ascendEl && ascendEl.dataset.primed) return;
  const v = ascendEl || document.createElement("video");
  if (!ascendEl) {
    v.className = "wish-video wish-ascend"; v.src = ascendUrl; v.playsInline = true; v.setAttribute("playsinline", ""); v.preload = "auto";
    v.disablePictureInPicture = true; v.setAttribute("disableremoteplayback", "");
    $("#scr-wish").appendChild(v); ascendEl = v;
  }
  v.muted = false; v.volume = 1;
  const p = v.play();
  if (p && p.then) p.then(() => { v.pause(); v.currentTime = 0; v.dataset.primed = "1"; }).catch(() => {});
  else { v.pause(); v.currentTime = 0; v.dataset.primed = "1"; }
}
async function ascendPlay() {
  const url = ascendUrl || await findMedia("wish-ascend", ["mp4", "webm"]);
  const scr = $("#scr-wish"), loop = $("#wishVideo"), black = $("#wishBlack");
  if (!url) { await sleep(2500); return; }
  let v = ascendEl; ascendEl = null; // 미리 소리 허락을 받아 둔 영상이 있으면 그것을 씀
  if (!v) {
    v = document.createElement("video");
    v.className = "wish-video wish-ascend"; v.src = url; v.playsInline = true; v.setAttribute("playsinline", ""); v.preload = "auto";
    v.disablePictureInPicture = true; v.setAttribute("disableremoteplayback", "");
    scr.appendChild(v);
  }
  v.pause(); v.currentTime = 0;
  v.muted = !S().settings.sound; v.volume = 1;
  const C = CONFIG.WISH_ASCEND || { XFADE: 0.4, BLACK: 3 };
  await new Promise(res => {
    let done = false, blacked = false;
    const end = () => { if (done) return; done = true; res(); };
    const fade = (el, from, to, sec) => { const t0 = performance.now(); const f = () => { const p = Math.min(1, (performance.now() - t0) / (sec * 1000)); el.volume = from + (to - from) * p; if (p < 1) requestAnimationFrame(f); }; f(); };
    v.addEventListener("playing", () => afterFrame(v, () => {
      v.classList.add("on"); // 0.4초 동안 녹아들듯 나타남 (css)
      if (!loop.paused) { fade(loop, loop.volume, 0, C.XFADE); setTimeout(() => { loop.pause(); loop.volume = 1; }, C.XFADE * 1000 + 50); }
    }), { once: true });
    v.addEventListener("timeupdate", () => {
      if (!blacked && v.duration && v.currentTime >= v.duration - C.BLACK) { blacked = true; black.style.transitionDuration = C.BLACK + "s"; black.classList.add("on"); fade(v, v.volume, 0, C.BLACK); }
    });
    v.addEventListener("ended", () => setTimeout(end, 200));
    v.addEventListener("error", end);
    setTimeout(end, 20000);
    v.play().catch(() => { v.muted = true; v.play().catch(end); });
  });
  black.style.transitionDuration = "0s"; black.classList.add("on"); // 잠자리로 넘어갈 때까지 검게
  return new Promise(r => setTimeout(() => { v.remove(); r(); }, 50));
}

async function wishFlow() {
  const s = S(), t = today();
  // 2026-12-27: 소원 회향(7일 전 소원이 어찌 되었는지 묻기)은 뺌
  // 소원 적기
  openScreen("scr-wish", { onClose: () => { stopVoice(); if (current === "scr-room") renderRoom(); } });
  startWishVideo();
  fillSlot($("#wishBg"), "wish-bg", { label: "소원 배경", cover: true });
  setHalmae($("#wishHalmae"), "idle");
  const paper = $("#wishPaper"), ta = $("#wishText"), say1 = $("#wishSay"), act = $("#wishActions"), cnd = $("#wishCandle");
  paper.className = "wish-paper"; paper.style.display = ""; ta.value = ""; ta.maxLength = CONFIG.WISH_MAX_LENGTH; ta.disabled = false;
  const wp = await findAsset("wish-paper"); paper.style.backgroundImage = wp ? `url("${wp}")` : "";
  say1.classList.remove("on"); cnd.classList.remove("glow"); cnd.style.setProperty("--g", 0); $("#scr-wish").style.setProperty("--g", 0);
  // 적는 동안(키보드가 올라온 동안)은 종이를 화면 위쪽으로 올려 종이 전체가 보이게 (모닥불은 가려도 됨)
  const scrW = $("#scr-wish"); scrW.classList.remove("typing", "praying"); $("#wishBlack").classList.remove("on");
  if (!ta.dataset.typingBound) {
    ta.dataset.typingBound = "1";
    ta.addEventListener("focus", () => scrW.classList.add("typing"));
    ta.addEventListener("blur", () => scrW.classList.remove("typing"));
  }
  const count = () => $("#wishCount").textContent = `${ta.value.length} / ${CONFIG.WISH_MAX_LENGTH}`;
  ta.oninput = count; count();
  act.innerHTML = `<button class="btn main" id="wDone">다 적었어요</button>`;
  $("#wDone").onclick = async () => {
    primeAscend(); // 누른 순간에 마무리 영상 소리 허락 받기
    const text = ta.value.trim();
    if (!text) return toast("소원을 적어 주거라");
    const chk = checkWish(text);
    if (chk === "danger") { ta.blur(); return showComfort(pickComfort("Z", { text })); } // 3단계 · 위험: 소지를 올리지 않고 바로 삼신할미
    if (chk === "harm") { setHalmae($("#wishHalmae"), "talk"); return say(say1, HARM_REPLY); }
    ta.blur(); ta.disabled = true; act.innerHTML = "";
    // 2026-12-27: "요즘 마음이 어떠냐" 묻기와 그 뒤 다독임 이벤트는 뺌 (사용자 요청) → 바로 합장. 위험한 소원은 위에서 그대로 삼신할미로
    pray(text);
  };
}

function pray(text) {
  const layer = stack[stack.length - 1];
  const act = $("#wishActions"), cnd = $("#wishCandle"), sec = CONFIG.PRAY_SECONDS, R = 52, C = 2 * Math.PI * R;
  setHalmae($("#wishHalmae"), "pray");
  $("#scr-wish").classList.add("praying"); // 합장 단추가 커서 종이를 조금 위로 (css)
  say($("#wishSay"), "자, 할미와 함께 두 손을 모으자꾸나. 아래 손을 꾹 누르고 있거라.");
  act.innerHTML = `<button class="hold" id="wHold"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="${R}" stroke-dasharray="${C}" stroke-dashoffset="${C}"/></svg>합장</button><p class="hint" id="wHint">${sec}초 동안 꾹 누르고 있거라</p>`;
  const btn = $("#wHold"), ring = btn.querySelector("circle");
  let t0 = 0, raf = 0, done = false;
  const tick = () => {
    const p = Math.min(1, (performance.now() - t0) / (sec * 1000));
    ring.style.strokeDashoffset = C * (1 - p);
    cnd.classList.add("glow"); cnd.style.setProperty("--g", p.toFixed(2)); $("#scr-wish").style.setProperty("--g", p.toFixed(2)); // 영상이면 모닥불이 점점 밝아짐
    if (p >= 1) { done = true; vibrate(60); finish(); return; }
    raf = requestAnimationFrame(tick);
  };
  const down = e => { e.preventDefault(); primeAscend(); if (done) return; t0 = performance.now(); layer.locked = true; vibrate(15); raf = requestAnimationFrame(tick); };
  const up = () => {
    if (done || !t0) return;
    cancelAnimationFrame(raf); t0 = 0; layer.locked = false;
    ring.style.strokeDashoffset = C; cnd.style.setProperty("--g", 0); $("#scr-wish").style.setProperty("--g", 0);
    $("#wHint").textContent = "할미와 끝까지 손을 모아 보거라";
  };
  btn.addEventListener("pointerdown", down);
  ["pointerup", "pointerleave", "pointercancel"].forEach(ev => btn.addEventListener(ev, up));
  btn.oncontextmenu = e => e.preventDefault();

  async function finish() {
    const s = S(), t = today(), paper = $("#wishPaper");
    act.innerHTML = ""; $("#wishSay").classList.remove("on"); // 합장이 끝나면 할매 말 상자 닫음
    paper.classList.add("fold"); sfx("paper");
    await sleep(700);
    paper.classList.add("burn"); sfx("fire");
    for (let i = 0; i < 6; i++) { const sm = document.createElement("div"); sm.className = "smoke"; sm.style.setProperty("--dx", (rand() * 80 - 40) + "%"); sm.style.animationDelay = i * .25 + "s"; $("#scr-wish").appendChild(sm); setTimeout(() => sm.remove(), 4000); }
    const pr = prayerFor(text, s.profile.name, s.wishes.length);
    s.wishes.unshift({ id: Date.now(), date: t, text, topic: pr.topic, returned: false });
    s.wishes = s.wishes.slice(0, 100);
    logEvent("wish");
    s.wishTotal = (s.wishTotal || 0) + 1;
    let quiet = "";
    if (s.wishReward.date !== t) { // 하루 첫 소원: 광고 없이 초 하나
      s.wishReward.date = t; addLanterns(CONFIG.REWARD.firstWish);
      quiet = "첫 소원이니 할미가 초 하나 밝혀 두마. 공짜는 오늘뿐이다, 흥.";
      const ws = s.wishStreak;
      ws.count = ws.last === addDays(t, -1) ? ws.count + 1 : 1; ws.last = t;
      if (ws.count >= 7) { addLanterns(CONFIG.REWARD.wishStreak7); ws.count = 0; quiet += ` 이레를 빠짐없이 빌었으니 초 ${CONFIG.REWARD.wishStreak7}개를 더 달아 주마.`; }
    }
    save();
    checkTodayThree();
    // 2026-12-27: 합장 뒤 할매 말 상자(첫 소원 초 안내·기도 글귀)는 뺌. 초 보상은 그대로 받음
    // 종이가 모닥불에 닿는 순간 마무리 영상(wish-ascend: 불이 솟고 하늘로 올라가 은하수 → 검게)으로 바꿈
    await sleep(450);
    const asc = ascendPlay();
    await sleep(450);
    paper.style.display = "none";
    await asc; // 마무리 영상과 이어지는 비밀이 다 끝날 때까지 뒤로 가기 잠금 유지 (중간에 나가면 다른 화면에서 잠자리로 넘어가 버림)
    const k = dueSecret("wish") || goldPending(); // 백 번째 소원, 또는 소원 보상으로 처음 금잔이 생겼을 때
    if (k) await revealSecret(k, { stay: true });
    layer.locked = false;
    enterSleep();
  }
}

// 단계별 다독임: 1단계 따뜻한 할매 · 2단계 눈빛이 바뀐 할매 · 3단계 삼신할미 본래 모습
function showComfort(c, { preview = false } = {}) {
  if (!preview) markComfort(c);
  if (c.tier === 3) return samsinComfort(c, { preview });
  return new Promise(async resolve => {
    const t2 = c.tier === 2;
    const m = modal(`<div class="halmae-mini" id="cImg"></div><div class="comfort-text" id="cText"></div><button class="btn main block" id="cOk" style="visibility:hidden">고마워요, 할매</button>`, { cls: "paper" + (t2 ? " awaken" : ""), onClose: resolve });
    const url = (await findAsset(t2 ? "halmae-awaken" : "halmae-comfort")) || (await findAsset("halmae-comfort")) || (await findAsset("halmae-idle"));
    const img = m.box.querySelector("#cImg"); if (url) img.style.backgroundImage = `url("${url}")`; else img.style.display = "none";
    if (!t2) { const hp = await findAsset("hanji-bg"); if (hp) m.box.style.backgroundImage = `url("${hp}")`; }
    const el = m.box.querySelector("#cText");
    el.classList.add("on");
    await say(el, c.text, t2 ? 42 : 38);
    const ok = m.box.querySelector("#cOk"); ok.style.visibility = "visible";
    ok.onclick = () => { el.textContent = "그래, 그래."; setTimeout(() => m.close(), 700); };
  });
}

// 3단계: 삼신할미가 본래 모습으로 (아주 힘듦 X · 위험 Z). 수집·보상 없음, 그날 광고·초 밝히기·돈봉투 모두 끔
async function samsinComfort(c, { preview = false } = {}) {
  const danger = c.type === "Z";
  if (danger) { // 2026-12-27: 위험한 말은 그림(두 손이 감싼 촛불) + 올라가는 짧은 글, 109는 처음부터 보임
    await secretScene({ img: "secret-danger", lines: POEMS.danger, danger: true });
    if (current === "scr-wish") say($("#wishSay"), "그래, 여기 있거라. 할미가 곁에 있으마. 숨을 천천히 쉬어 보자꾸나. 그리고 꼭, 믿을 만한 사람에게 이 마음을 이야기해 다오.");
    return;
  }
  const back = document.createElement("div");
  back.className = "samsin crisis";
  back.innerHTML = `<div class="samsin-halmae"></div><p class="samsin-say"></p>
    <div class="samsin-help">${danger
      ? `<a class="call109" href="tel:109">자살예방 상담전화 109 (24시간)</a><p class="small-light">지금 위험하다면 112나 119에 바로 전화하거라.</p>`
      : `<a class="help-link" href="tel:109">이야기 들어 줄 곳 · 109 (24시간)</a>`}</div>
    <button class="btn gold samsin-ok" style="visibility:hidden">${danger ? "할매 곁에 조금 더 있을게요" : "고마워요, 할매"}</button>`;
  $("#layers").appendChild(back);
  sfx("bell"); vibrate([20, 80, 20]);
  const u = await findAsset("halmae-true");
  const h = back.querySelector(".samsin-halmae");
  if (u) h.style.backgroundImage = `url("${u}")`; else h.classList.add("css-true");
  await say(back.querySelector(".samsin-say"), c.text, 44);
  const ok = back.querySelector(".samsin-ok"); ok.style.visibility = "visible";
  await new Promise(r => ok.onclick = r);
  back.classList.add("out"); await sleep(600); back.remove();
  if (danger && current === "scr-wish") say($("#wishSay"), "그래, 여기 있거라. 할미가 곁에 있으마. 숨을 천천히 쉬어 보자꾸나. 그리고 꼭, 믿을 만한 사람에게 이 마음을 이야기해 다오.");
}

// (예전 안전장치는 3단계 삼신할미(Z)로 바뀜)
function safety() { return showComfort(pickComfort("Z")); }

// =====================================================================
// ⑦ 돈봉투
// =====================================================================
function envelope() {
  const m = modal(`<p class="small" style="text-align:center">厄運奉投 · 액막이 복채</p><h2>액운을 털어놓는 봉투</h2>
    <p class="say env-say">"털어놓고 싶은 만큼 모두 털어 놓거라."</p>
    <button class="btn main block" id="ePay">복채 넣기 (카카오페이)</button>
    <p class="small" style="text-align:center;margin-top:.7em">자율 후원 · 송금 여부와 금액은 자유롭게 정할 수 있으며 운세 이용에 영향을 주지 않습니다. 액운 제거 효과를 보장하지 않습니다.</p>`, { cls: "paper" });
  findAsset("hanji-bg").then(u => { if (u) m.box.style.backgroundImage = `url("${u}")`; });
  m.box.querySelector("#ePay").onclick = () => {
    if (!CONFIG.KAKAOPAY_URL) return toast("아직 봉투 길이 열리지 않았구나 (config.js에 링크를 넣어 주세요)");
    window.open(CONFIG.KAKAOPAY_URL, "_blank", "noopener");
  };
}

// =====================================================================
// ⑧ 설정
// =====================================================================
let versionTaps = 0;
function settings() {
  const s = S();
  // 2026-12-27: 할매 대사 대신 할매 인스타그램 (동그란 얼굴 + 계정, 누르면 인스타그램으로)
  const m = modal(`<h2>설정</h2><a class="insta-card" href="https://www.instagram.com/${CONFIG.INSTAGRAM}/" target="_blank" rel="noopener"><span class="insta-face"></span><span class="insta-id">@${esc(CONFIG.INSTAGRAM)}</span></a><ul class="list">
      <li><button data-a="profile">내 정보 고치기</button>›</li>
      <li><button data-a="wishbook">소원첩 · 할매가 해 준 말</button>›</li>
      <li><button data-a="calendar">출석 달력</button>›</li>
      <li><button data-a="coach">홈 안내 다시 보기</button>›</li>
    </ul>
    <label class="toggle">소리 <input type="checkbox" data-t="sound" ${s.settings.sound ? "checked" : ""}></label>
    <label class="toggle">진동 <input type="checkbox" data-t="vibrate" ${s.settings.vibrate ? "checked" : ""}></label>
    <label class="toggle">잠자리 끄는 시간 <select id="sleepMin">${[[15, "15분"], [30, "30분"], [60, "1시간"], [0, "끄지 않기"]].map(([v, l]) => `<option value="${v}" ${Number(s.settings.sleepMin) === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
    <label class="toggle">잠자리 동안 화면 켜 두기 <input type="checkbox" data-t="keepAwake" ${s.settings.keepAwake ? "checked" : ""}></label>
    <p class="small">화면을 끄면 휴대폰에 따라(특히 아이폰) 잠자리 소리가 멈출 수 있어요.</p>
    <ul class="list">${isStandalone() ? "" : `<li><button data-a="install">바탕화면에 바로가기 걸기</button>›</li>`}<li><button data-a="about">이용 안내</button>›</li><li><button id="btnReset" class="no-callout" style="color:var(--red)">모든 기록 지우기</button></li></ul>
    ${s.settings.test ? `<div class="box"><b>테스트 모드</b>
      <div class="row2"><button class="btn" data-x="lantern">초 +1</button><button class="btn" data-x="silver">은잔 +1</button><button class="btn" data-x="gold">금잔 +1</button></div>
      <div class="row2"><button class="btn" data-x="age">초 하루 묵히기</button><button class="btn" data-x="sleep">잠자리 바로 보기</button></div>
      <div class="row2"><button class="btn" data-x="door">문 다시 열기</button><button class="btn" data-x="views">본 운세 지우기</button></div>
      <div class="row2"><button class="btn" data-x="comfort">다독임 미리 보기</button><button class="btn" data-x="secret">비밀 미리 보기</button></div>
      <div class="row2"><button class="btn" data-x="burn1">초 1개 타기</button><button class="btn" data-x="burn7">초 7개 타기</button></div>
      <div class="row2"><button class="btn" data-x="burnS">은잔 타기</button><button class="btn" data-x="burnG">금잔 타기</button></div>
      <div class="row2"><button class="btn" data-x="install">바로가기 권하기 보기</button><button class="btn" data-x="off">테스트 끄기</button></div>
      <label class="small">날짜 바꾸기 <input type="date" id="fakeDate" value="${s.settings.fakeDate || today()}"></label>
      <label class="small">시각 바꾸기 <input type="time" id="fakeTime" value="${s.settings.fakeTime || ""}"> <button class="btn small-btn" data-x="timeoff">시각 되돌리기</button></label></div>` : ""}
    <p class="small" style="text-align:center" id="ver">${CONFIG.APP_NAME} ${CONFIG.VERSION} · 앱 ${esc(CONFIG.BUILD || "")} · 화면 ${esc(getComputedStyle(document.documentElement).getPropertyValue("--build").replace(/["\s]/g, "") || "?")} · ${matchMedia("(prefers-color-scheme: dark)").matches ? "어두운 모드" : "밝은 모드"}</p>`);
  const b = m.box;
  findAsset("halmae-face").then(u => { const f = b.querySelector(".insta-face"); if (f && u) f.style.backgroundImage = `url("${u}")`; });
  b.querySelectorAll("[data-t]").forEach(i => i.onchange = () => {
    s.settings[i.dataset.t] = i.checked; save();
    if (i.dataset.t === "sound") { if (i.checked) unlockRoomVoice(); applyRoomSound(); } // 홈 영상 소리도 바로 켜고 끔
  });
  b.querySelector("#sleepMin").onchange = e => { s.settings.sleepMin = Number(e.target.value); save(); };
  b.querySelector("#ver").onclick = () => { if (++versionTaps >= 7) { versionTaps = 0; s.settings.test = true; save(); m.close(); toast("테스트 모드를 켰어요"); settings(); } };
  b.querySelectorAll("[data-a]").forEach(x => x.onclick = () => ({ profile: editProfile, wishbook, calendar, about, install: installFromSettings, coach: coachAgain })[x.dataset.a]());
  bindResetButton(b.querySelector("#btnReset"));
  b.querySelectorAll("[data-x]").forEach(x => x.onclick = async () => {
    const k = x.dataset.x;
    if (k === "lantern") { m.close(); await gainLanterns(1, "초 하나 밝혔다. (테스트)"); }
    else if (k === "silver" || k === "gold") { const ev = addItem(k, 1); toast(`${ITEM_NAME[k]} +1`); m.close(); await renderLight(); await afterConvert(ev); }
    else if (k === "age") { s.lanterns.forEach(l => { l.d = addDays(l.d, -1); }); save(); const n = pruneLanterns(); renderLight(); toast(n ? `초 ${n}개가 꺼졌어요` : "초를 하루씩 묵혔어요"); }
    else if (k === "sleep") { closeAll(); openScreen("scr-wish"); enterSleep(); }
    else if (k === "door") { s.door.date = null; save(); closeAll(); doorScreen(); }
    else if (k === "views") { s.views = {}; save(); renderRoom(); toast("오늘 본 운세를 지웠어요"); }
    else if (k === "install") { m.close(); askInstall(); }
    else if (k === "timeoff") { s.settings.fakeTime = null; save(); m.close(); toast("시각을 되돌렸어요"); }
    else if (k === "burn1" || k === "burn7" || k === "burnS" || k === "burnG") { m.close(); await burnScene(k === "burnS" ? "silver" : k === "burnG" ? "gold" : "lantern", k === "burn7" ? 7 : 1, "또 보겠다고? (테스트)"); }
    else if (k === "off") { s.settings.test = false; s.settings.fakeDate = null; save(); m.close(); toast("테스트 모드를 껐어요"); }
    else if (k === "secret") {
      const mm = modal(`<h2>할미의 비밀 미리 보기</h2><ul class="list">${SECRET_ORDER.map(c => `<li><button data-c="${c}">${SECRETS[c].title}</button>›</li>`).join("")}</ul>`);
      mm.box.querySelectorAll("[data-c]").forEach(y => y.onclick = () => { mm.close(); revealSecret(y.dataset.c, { preview: true }); });
    }
    else if (k === "comfort") {
      const keys = Object.keys(COMFORT);
      const mm = modal(`<h2>다독임 미리 보기</h2><ul class="list">${keys.map(c => `<li><button data-c="${c}">${c}. ${COMFORT[c].name} · ${({ A: 1, B: 1, C: 1, D: 1, E: 1, H: 1, F: 2, G: 2, T: 2, N: 2, X: 3, Z: 3 })[c]}단계</button>›</li>`).join("")}</ul>`);
      mm.box.querySelectorAll("[data-c]").forEach(y => y.onclick = () => { mm.close(); showComfort(pickComfort(y.dataset.c), { preview: true }); });
    }
  });
  const fd = b.querySelector("#fakeDate");
  if (fd) fd.onchange = () => { s.settings.fakeDate = fd.value || null; save(); toast(`날짜: ${today()}`); renderRoom(); };
  const ft = b.querySelector("#fakeTime");
  if (ft) ft.onchange = () => { s.settings.fakeTime = ft.value || null; save(); toast(`시각: ${nowKST().toISOString().slice(11, 16)}`); };
}
function editProfile() {
  const m = modal(`<h2>내 정보 고치기</h2>${formHtml({ values: S().profile, submit: "고치기" })}`);
  bindForm(m.box, p => { const s = S(); s.profile = p; save(); m.close(); toast("새로 적어 두었느니라"); });
}
// 보관함은 2026-12-28에 없앰: 예전에 쌓인 지난 풀이 목록은 앱을 열 때 조용히 비움 (오늘 본 운세·사주 다시 보기는 views에 따로 있어 그대로)
if (S().archive && S().archive.length) { S().archive = []; save(); }
function wishbook() {
  const s = S();
  // 할미의 비밀은 처음 하나를 겪기 전까지 탭째 숨김
  const hasSecret = SECRET_ORDER.some(k => gotSecrets()[k]);
  const m = modal(`<h2>소원첩</h2><div class="tabs"><button class="on" data-tab="w">빌었던 소원</button><button data-tab="c">할매가 해 준 말</button>${hasSecret ? `<button data-tab="s">할미의 비밀</button>` : ""}</div><div id="wbBody"></div>`);
  const body = m.box.querySelector("#wbBody");
  const draw = tab => {
    m.box.querySelectorAll("[data-tab]").forEach(x => x.classList.toggle("on", x.dataset.tab === tab));
    if (tab === "s") {
      const got = gotSecrets();
      // 겪은 비밀만 보여 줌 (아직 안 겪은 것은 이름·힌트·개수 모두 숨김)
      body.innerHTML = `<ul class="list">${SECRET_ORDER.filter(k => got[k]).map(k => `<li><button data-sec="${k}">${esc(SECRETS[k].title)}<br><span class="small">${fmtDate(got[k])}</span></button>›</li>`).join("")}
</ul>`;
      body.querySelectorAll("[data-sec]").forEach(b => b.onclick = () => revealSecret(b.dataset.sec, { preview: true }));
      return;
    }
    body.innerHTML = tab === "w"
      ? (s.wishes.length ? `<ul class="list">${s.wishes.map(w => `<li><span>${esc(w.text)}<br><span class="small">${fmtDate(w.date)}${w.returned ? (w.returned === "done" ? " · 이루었어요" : " · 아직이에요") : ""}</span></span></li>`).join("")}</ul>` : `<p class="say" style="text-align:center">아직 빈 소원이 없구나.</p>`)
      : (s.comfort.said.length ? `<ul class="list">${s.comfort.said.map(c => `<li><span>${esc(c.text)}<br><span class="small">${fmtDate(c.date)}</span></span></li>`).join("")}</ul>` : `<p class="say" style="text-align:center">아직 할미가 따로 해 준 말이 없구나.</p>`);
  };
  m.box.querySelectorAll("[data-tab]").forEach(x => x.onclick = () => draw(x.dataset.tab));
  draw("w");
}
function calendar() {
  const s = S(), t = today(), mk = monthKey(t), [y, mo] = mk.split("-").map(Number);
  const first = new Date(Date.UTC(y, mo - 1, 1)).getUTCDay(), n = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const cells = Array(first).fill("<span></span>").concat(Array.from({ length: n }, (_, i) => { const d = `${mk}-${String(i + 1).padStart(2, "0")}`; return `<span class="${s.attendance.days.includes(d) ? "on" : ""} ${(s.attendance.threeDays || []).includes(d) ? "three" : ""} ${d === t ? "today" : ""}">${i + 1}</span>`; }));
  const from = s.attendance.firstDay > mk + "-01" ? s.attendance.firstDay : mk + "-01";
  let miss = false; for (let d = from; d < t; d = addDays(d, 1)) if (!s.attendance.days.includes(d)) miss = true;
  const leftDays = n - Number(t.slice(8));
  modal(`<h2>${y}년 ${mo}월 출석</h2><div class="cal">${"일월화수목금토".split("").map(d => `<b>${d}</b>`).join("")}${cells.join("")}</div>
    <p class="small" style="text-align:center;margin-top:.5em">빨간 칸: 출석 · ★: 오늘의 세 가지를 다 한 날</p>
    <p class="small" style="text-align:center;margin-top:.3em">${miss ? "이번 달은 빠진 날이 있구나. 다음 달에 다시 해 보자꾸나." : `이달 끝까지 ${leftDays}일만 더 오면 은잔 ${CONFIG.REWARD.monthPerfect}개를 받는단다.`}</p>`);
}
function about() {
  modal(`<h2>이용 안내</h2>
    <p>복할매 점방의 운세는 십이목패와 타고난 사주를 바탕으로 한 재미와 위로를 위한 이야기예요. 중요한 결정은 스스로, 또는 전문가와 함께 내려 주세요.</p>
    <p>모든 기록(내 정보, 소원, 본 운세, 초와 잔)은 이 휴대폰의 브라우저 안에만 저장돼요. 브라우저 기록을 지우면 함께 사라져요.</p>
    <p>하루운세·궁합·친구운세는 하루 한 번, 주운세는 한 주 한 번, 월운세는 한 달 한 번, 사주는 입춘마다 한 번 볼 수 있어요.</p>
    <p>풀이 화면 맨 아래와 초 밝히기에는 디비디비딥 광고가 나와요. 광고를 누르고 상담을 신청하면 복할매 점방이 일정액의 수수료를 받아요. 광고는 나이와 성별에 맞춰 고르지만, 그 정보는 이 휴대폰 밖으로 보내지 않아요.</p>
    <p class="small">마음이 많이 힘들 때는 자살예방 상담전화 109(24시간)에서 언제든 이야기를 들어 줘요.</p>`);
}
// 모든 기록 지우기: 짧게 누르면 소원첩만, 7초 누르고 있으면(숨긴 테스트 기능) 전부 지우고 처음부터
const RESET_HOLD_MS = 7000;
function bindResetButton(btn) {
  if (!btn) return;
  // 확인 창은 click에서 띄움: pointerup에서 띄우면 휴대폰이 곧이어 보내는 click이 새 창 바깥을 눌러 바로 닫아 버림
  let timer = null, fired = false;
  btn.addEventListener("pointerdown", () => { fired = false; clearTimeout(timer); timer = setTimeout(() => { fired = true; fullReset(); }, RESET_HOLD_MS); });
  ["pointerup", "pointercancel", "pointerleave"].forEach(ev => btn.addEventListener(ev, () => clearTimeout(timer)));
  btn.addEventListener("click", e => { e.preventDefault(); if (fired) { fired = false; return; } clearRecords(); });
  btn.addEventListener("contextmenu", e => e.preventDefault()); // 길게 누를 때 휴대폰 메뉴가 뜨지 않게
}
async function clearRecords() {
  if (!(await confirmBox("소원첩을 지울까? 초와 오늘 본 운세는 그대로란다.", "지우기", "그만두기"))) return;
  const s = S();
  s.archive = []; s.wishes = [];
  if (s.comfort) s.comfort.said = [];
  save(); toast("기록을 깨끗이 지웠느니라");
}
async function fullReset() {
  if (!(await confirmBox("처음부터 다시 시작할까? 이름과 초, 모든 기록이 사라진단다.", "다 지우기", "그만두기"))) return;
  resetAll(); closeAll(); location.reload();
}

// =====================================================================
// 할매의 기도와 잠자리
// =====================================================================
let voiceEl = null;
function stopVoice() { if (voiceEl) { try { voiceEl.pause(); } catch (e) {} voiceEl = null; } }
/** "비나이다…" — 목소리 파일이 있으면 재생(끝부분을 부드럽게 줄임), 없으면 글귀가 천천히 흐려짐 */
async function chant() {
  setHalmae($("#wishHalmae"), "pray");
  const el = $("#wishSay");
  el.onclick = null;
  el.classList.add("on", "chant");
  el.textContent = CHANT[(S().wishTotal || 0) % CHANT.length];
  el.style.transition = ""; el.style.opacity = 1;
  const files = [];
  for (let i = 1; i <= CONFIG.SLEEP.VOICE_FILES; i++) { const u = await findMedia("voice-pray-" + i, ["mp3", "m4a", "ogg"]); if (u) files.push(u); }
  if (files.length && S().settings.sound) {
    const a = new Audio(files[(S().wishTotal || 0) % files.length]); voiceEl = a;
    a.addEventListener("timeupdate", () => { if (a.duration && a.duration - a.currentTime < 3) a.volume = Math.max(0, (a.duration - a.currentTime) / 3); });
    try { await a.play(); } catch (e) { /* 자동 재생이 막히면 글귀만 */ }
    await new Promise(res => { a.onended = res; a.onerror = res; a.onpause = res; setTimeout(res, 180000); });
  } else await sleep(4000);
  el.style.transition = "opacity 1.5s"; el.style.opacity = 0;
  await sleep(1500);
  el.classList.remove("on", "chant"); el.style.opacity = ""; el.style.transition = "";
}

let sleepTimer = null, wakeLock = null;
async function requestWake() {
  if (!S().settings.keepAwake || !("wakeLock" in navigator)) return;
  try { wakeLock = await navigator.wakeLock.request("screen"); } catch (e) { wakeLock = null; }
}
function releaseWake() { try { wakeLock && wakeLock.release(); } catch (e) {} wakeLock = null; }
document.addEventListener("visibilitychange", () => { if (current === "scr-sleep" && !document.hidden && !$("#scr-sleep").classList.contains("ended")) requestWake(); });

/** 잠자리: 넣어 둔 영상(sleep-1~3)을 반복 재생. 5분 뒤 배너가 10분만 보임. 끄는 시간은 설정에서 */
async function enterSleep() {
  const s = S(); s.sleptOn = today(); save();
  replaceScreen("scr-sleep", { onClose: stopSleep });
  const scr = $("#scr-sleep"), v = $("#sleepVideo"), au = $("#sleepAudio"), ctl = $("#sleepCtl");
  scr.classList.remove("ended", "lit"); ctl.classList.remove("on");
  $("#sleep109").style.display = isCrisisDay() ? "block" : "none";
  await fillSlot($("#sleepBg"), "sleep-bg", { label: "잠자리 배경", cover: true });
  // 잠자리 화면은 소원빌기의 모닥불 반복 영상을 계속 틀어 둠 (2026-12-27). 없으면 예전처럼 sleep-1~3
  const vids = [];
  if (wishVideoUrl) vids.push(wishVideoUrl);
  else for (let i = 1; i <= CONFIG.SLEEP.VIDEO_FILES; i++) { const u = await findMedia("sleep-" + i, ["mp4", "webm"]); if (u) vids.push(u); }
  scr.classList.toggle("bonfire", !!wishVideoUrl);
  if (vids.length) {
    v.src = vids[Math.floor(Math.random() * vids.length)]; v.loop = true; v.muted = !s.settings.sound; v.volume = 1;
    v.style.display = "block"; v.play().catch(() => { v.muted = true; v.play().catch(() => {}); });
  } else { v.removeAttribute("src"); v.style.display = "none"; }
  const snd = await findMedia("sleep-sound", ["mp3", "m4a", "ogg"]);
  if (snd && s.settings.sound) { au.src = snd; au.loop = true; au.volume = .7; au.play().catch(() => {}); } else au.removeAttribute("src");
  setTimeout(() => scr.classList.add("lit"), 50);
  await requestWake();
  const mins = Number(s.settings.sleepMin) || 0, B = CONFIG.SLEEP;
  let visible = 0, elapsed = 0; // 잠자리에는 광고를 띄우지 않음
  clearInterval(sleepTimer);
  sleepTimer = setInterval(() => {
    if (scr.classList.contains("ended")) return;
    elapsed++;
    if (!document.hidden) visible++;
    if (mins > 0 && elapsed >= mins * 60) endSleep();
  }, 1000);
  scr.onclick = e => {
    if (e.target.closest("a,button")) return;
    ctl.classList.add("on"); clearTimeout(scr._t); scr._t = setTimeout(() => ctl.classList.remove("on"), 3000);
  };
  $("#sleepStop").onclick = () => closeLayer();
}
/** 끄는 시간이 되면 소리와 화면이 천천히 줄어듦 */
async function endSleep() {
  const scr = $("#scr-sleep"), v = $("#sleepVideo"), au = $("#sleepAudio");
  scr.classList.add("ended");
  for (let i = 10; i >= 0; i--) { v.volume = i / 10; au.volume = .7 * i / 10; await sleep(800); }
  try { v.pause(); au.pause(); } catch (e) {}
  releaseWake();
}
function stopSleep() {
  clearInterval(sleepTimer);
  const v = $("#sleepVideo"), au = $("#sleepAudio");
  try { v.pause(); au.pause(); } catch (e) {}
  releaseWake();
  if (current === "scr-room") renderRoom();
}

// =====================================================================
// 삼신할미: 정체가 잠깐 드러나는 장면
// =====================================================================
// 기쁜 이벤트: 눈빛이 바뀐 할매(2단계 모습)로 비밀을 들려줌. 삼신할미 본래 모습은 3단계에서만
async function revealSecret(key, { preview = false, stay = false } = {}) {
  const x = SECRETS[key];
  if (!x) return;
  if (!preview) markSecret(key);
  // 보상은 기록과 함께 바로 저장 (그림을 보다 앱을 닫아도 초 3개는 받음). 알림은 그림이 끝난 뒤
  const n = CONFIG.SECRET_SCENE.REWARD, ev = preview ? [] : addLanterns(n);
  if (!stay && !preview) { closeAll(); show("scr-room"); $("#roomSay").classList.remove("on"); }
  await secretScene({ img: "secret-" + key, lines: POEMS[key], preview });
  if (preview) return;
  // 이벤트를 보면 초 3개 (config.js SECRET_SCENE.REWARD)
  await renderLight(); sfx("candle"); toast(`초 ${n}개를 받았어요`);
  if (stay) { // 소원 화면에 남는 경우(백 번째 소원): 보상으로 금잔이 생겼으면 금잔 비밀도 이어서
    const k = goldPending(); if (k) { await sleep(1200); await revealSecret(k, { stay: true }); }
    return;
  }
  setHalmae($("#halmae"), "grumpy");
  say($("#roomSay"), pickLine(BACK_TO_NORMAL));
  if (ev.length) { await sleep(2500); await afterConvert(ev); }
}

// 할미의 비밀 배경 음악 (assets/secret-music.mp3, Seed Audio 1.5 곡의 앞 100초)
// 아이폰은 audio.volume을 바꿀 수 없어서 Web Audio의 볼륨(gain)으로 천천히 올리고 내림
let musicCtx = null;
addEventListener("click", () => { // 손으로 누를 때 소리 장치를 깨워 둬야 나중에 저절로 뜨는 이벤트에서도 음악이 남
  try { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; musicCtx = musicCtx || new AC(); if (musicCtx.state === "suspended") musicCtx.resume(); } catch (e) {}
}, true);
async function musicStart() {
  const C = CONFIG.SECRET_SCENE;
  if (!S().settings.sound) return null;
  const url = await findMedia("secret-music", ["mp3", "m4a"]);
  if (!url) return null;
  const a = new Audio(url); a.preload = "auto";
  let g = null;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    musicCtx = musicCtx || new AC(); if (musicCtx.state === "suspended") await musicCtx.resume().catch(() => {});
    const src = musicCtx.createMediaElementSource(a); g = musicCtx.createGain(); src.connect(g); g.connect(musicCtx.destination);
    const t = musicCtx.currentTime; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(C.MUSIC_VOL, t + C.MUSIC_IN);
  } catch (e) { g = null; a.volume = C.MUSIC_VOL; }
  a.play().catch(() => {}); // 막히면 음악 없이 진행
  return {
    stop(sec) {
      if (g && musicCtx) { const t = musicCtx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0.0001, t + sec); }
      else { const v0 = a.volume, t0 = performance.now(); const f = () => { const p = Math.min(1, (performance.now() - t0) / (sec * 1000)); a.volume = v0 * (1 - p); if (p < 1) requestAnimationFrame(f); }; f(); }
      setTimeout(() => { a.pause(); a.removeAttribute("src"); a.load(); }, sec * 1000 + 100);
    },
  };
}
// 이벤트 동안 홈·소원 영상 소리는 잠시 끔 (닫히면 applyRoomSound로 원래대로)
function hushVideos() { secretOpen = true; document.querySelectorAll("video").forEach(v => { v.muted = true; }); }

// 그림 한 장 + 아래에서 위로 천천히 올라가는 시 (글자·말 상자·버튼 없음)
// 보통: 글이 다 올라가면 HOLD초 뒤 저절로 닫힘. 다시 보기(preview): 화면을 누르면 바로 닫힘
// danger(안전 장치): 109 전화 칸이 처음부터 보이고, 저절로 닫히지 않음(글이 끝나면 닫기 버튼)
function secretScene({ img, lines, preview = false, danger = false }) {
  const C = CONFIG.SECRET_SCENE;
  return new Promise(async resolve => {
    const el = document.createElement("div");
    el.className = "secret-scene" + (danger ? " danger" : "");
    el.innerHTML = `<div class="ss-img"></div><div class="ss-shade"></div><div class="ss-text"><div class="ss-roll">${lines.map(l => l ? `<p>${esc(l)}</p>` : `<p class="gap"></p>`).join("")}</div></div>
      ${danger ? `<div class="ss-help"><a class="call109" href="tel:109">자살예방 상담전화 109 (24시간)</a><p class="small-light">지금 위험하다면 112나 119에 바로 전화하거라.</p><button class="btn gold ss-ok" style="visibility:hidden">할매 곁에 조금 더 있을게요</button></div>` : ""}`;
    $("#layers").appendChild(el);
    // 처음부터 글 START_LINES줄이 상자 아래쪽에 보이게 출발점을 위로 당겨 둠
    const box = el.querySelector(".ss-text"), roll = el.querySelector(".ss-roll");
    const lh = parseFloat(getComputedStyle(roll.querySelector("p:not(.gap)")).lineHeight) || 30;
    const start = box.clientHeight * 0.17 + lh * (C.START_LINES || 0);
    roll.style.transform = `translateY(${-start}px)`;
    let closed = false, music = null, musicEnding = false;
    hushVideos();
    if (!danger) musicStart().then(m => { if (closed) m && m.stop(0.3); else music = m; }); // 위험한 말에는 음악 없음
    const endMusic = sec => { if (music && !musicEnding) { musicEnding = true; music.stop(sec); } };
    const close = async () => { if (closed) return; closed = true; endMusic(1.5); el.classList.add("out"); await sleep(1500); el.remove(); secretOpen = false; applyRoomSound(); resolve(); };
    if (preview && !danger) el.onclick = close;
    if (!danger) sfx("bell");
    const u = await findAsset(img), pic = el.querySelector(".ss-img");
    if (u) { pic.style.backgroundImage = `url("${u}")`; const im = new Image(); im.src = u; await Promise.race([im.decode().catch(() => {}), sleep(1500)]); }
    requestAnimationFrame(() => el.classList.add("on")); // 검은 화면에서 그림이 떠오름 (css 2초)
    await sleep(danger ? 600 : 1800);
    // 글: 상자 아래에서 출발해 마지막 줄이 상자 가운데에 멈출 때까지 일정한 속도로
    const last = roll.lastElementChild;
    const dist = box.clientHeight / 2 + last.offsetTop + last.offsetHeight / 2;
    const secs = Math.max(1, dist - start) / lh * (danger ? C.LINE_SEC_DANGER : C.LINE_SEC);
    pic.style.transition = `transform ${secs + C.HOLD + 2}s linear`; pic.style.transform = "scale(1.06)";
    const anim = roll.animate([{ transform: `translateY(${-start}px)` }, { transform: `translateY(${-dist}px)` }], { duration: secs * 1000, easing: "linear", fill: "forwards" });
    await new Promise(r => { anim.onfinish = r; el.addEventListener("click", function f() { if (closed) { el.removeEventListener("click", f); r(); } }); });
    if (closed) return;
    if (danger) { const ok = el.querySelector(".ss-ok"); ok.style.visibility = "visible"; ok.onclick = close; return; }
    endMusic(C.HOLD + 1.5); // 마지막 줄이 멈추면 닫힐 때까지 음악이 점점 작아짐
    await sleep(C.HOLD * 1000);
    close();
  });
}

// =====================================================================
// 한지 맨 끝: 돈봉투 한마디 · 내일의 한마디 · 다음 걸음
// =====================================================================

// =====================================================================
// 할매 로또 — 초 1개, 신목 패 3장(고른 순서 · 위아래)으로 5게임. 이번 회차·지난 회차로 나눠 저장
// 회차: 토요일 20시(판매 마감) 전에 받으면 그 주 토요일 추첨, 지나면 다음 주. 추첨 다음 월요일 17시에 지움
// =====================================================================
// 24속성(engine/lotto.js의 LOTTO_ATTRS 번호)마다 패를 꾸미는 말: 바로 선 패 · 거꾸로 선 패의 뜻
const LOTTO_ATTR_ADJ = { 1: "물길 순한", 2: "물길 막힌", 3: "하늘로 오르는", 4: "곤두박질친", 5: "인연 잇는", 6: "인연 끊긴",
  7: "한마음 모은", 8: "고집 센", 9: "둥글게 고른", 10: "한쪽으로 기운", 11: "새로 움트는", 12: "시들어 가는",
  13: "눈 밝은", 14: "눈 흐린", 15: "새로 도는", 16: "제자리 맴도는", 17: "굳센", 18: "흔들리는",
  19: "봉우리 오른", 20: "길 막힌", 21: "느긋한", 22: "떠도는", 23: "벼락같이 뚫는", 24: "부딪치는" };
// 순서별로 맡는 일을 할매 말로 (숫자는 화면에 쓰지 않음, 2026-12-10 결정)
// 1번째: 홀수 개수 1~5 · 2번째: 합계 구간 0~3 · 3번째: 번호 범위 [가장 작은 번호 하한, 가장 큰 번호 상한]
const LOTTO_ODD_SAY = { 1: "짝수 쪽으로 크게 기울이고", 2: "짝수 쪽으로 살짝 기울이고", 3: "홀짝을 고르게 맞추고", 4: "홀수 쪽으로 살짝 기울이고", 5: "홀수 쪽으로 크게 기울이고" };
const LOTTO_SUM_SAY = ["숫자를 낮게 눌러 두고", "숫자를 가운데 조금 아래로 모으고", "숫자를 가운데 조금 위로 모으고", "숫자를 높이 띄워 두고"];
const lottoRangeSay = ([lo, hi]) => lo > 1 && hi < 45 ? "양 끝을 막아 가운데로 모으니" : lo > 1 ? "맨 아래 숫자들을 막아 두니" : hi < 45 ? "맨 위 숫자들을 막아 두니" : "판을 끝에서 끝까지 열어 두니";
const LOTTO_TILE_NAME = { 1: "유수", 2: "승천", 3: "회연", 4: "일념", 5: "천원", 6: "화생", 7: "영사", 8: "윤회", 9: "천주", 10: "산봉", 11: "풍류", 12: "뇌광" };
const iga = w => { const c = w.charCodeAt(w.length - 1); return w + (c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? "이" : "가"); };
const kstMs = () => nowKST().getTime();
async function lottoPurge() {
  const s = S(), L = await lottoMod(), C = CONFIG.LOTTO;
  let fixed = false;
  if (!s.lotto || typeof s.lotto !== "object") { s.lotto = { entries: [] }; fixed = true; }
  if (!Array.isArray(s.lotto.entries)) { s.lotto.entries = []; fixed = true; }
  const before = s.lotto.entries.length;
  // 저장 기록을 화면에 그대로 넣기 때문에 모양이 맞는 기록만 남김: 회차·순번 양의 정수, 패 3개(1~12), 게임마다 1~45 정수 6개
  const isNum = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
  const okEntry = e => e && Number.isFinite(e.at) && isNum(e.round, 1, 1e5) && isNum(e.nth, 1, 1e4)
    && Array.isArray(e.picks) && e.picks.length === 3 && e.picks.every(x => x && isNum(x.id, 1, 12))
    && Array.isArray(e.games) && e.games.length >= 1 && e.games.every(g => Array.isArray(g) && g.length === 6 && g.every(n => isNum(n, 1, 45)));
  s.lotto.entries = s.lotto.entries.filter(e => okEntry(e) && !L.lottoExpired(e.round, kstMs(), { purgeHour: C.PURGE_HOUR }));
  if (fixed || s.lotto.entries.length !== before) save();
}
async function lottoGet() {
  const have = lanternCount();
  if (have < 1) {
    const m = modal(`<h2>할매 로또</h2><p class="say">초가 없구나. 초 하나는 켜 와야 할미가 숫자를 뽑아 주지.</p>
      ${!isCrisisDay() ? `<button class="btn main block" id="lLight">초 밝히러 가기</button>` : ""}<button class="btn block" id="lLater">다음에요</button>`);
    const ll = m.box.querySelector("#lLight");
    if (ll) ll.onclick = () => { m.close(); candleMenu(); };
    m.box.querySelector("#lLater").onclick = () => m.close();
    return;
  }
  if (!(await confirmBox(`초 하나를 태우고 신목 패 셋을 고를 테냐? 고른 순서도 숫자에 담긴단다. (지금 초 ${have}개)`, "태울게요", "그만두기"))) return;
  await burnScene("lantern", 1, "옛다, 초 하나 태웠다. 이제 마음 가는 패를 차례로 골라 보거라.");
  pickTiles("lotto", {}); // 초는 패를 펼친 뒤 번호가 나올 때 씀 (중간에 그만두면 그대로)
}
async function lottoCompute(picks) {
  const s = S(), C = CONFIG.LOTTO;
  if (lanternCount() < 1) { toast("초가 모자라는구나"); closeLayer(); return; }
  let L, res, say;
  try {
    try { L = await lottoMod(); } catch (e) { throw Error("숫자 상자를 못 열었구나. 잠시 뒤 다시 오너라"); }
    res = L.drawLotto(picks.map(p => ({ id: p.id, reversed: !!p.reversed })));
    // 앱과 엔진이 서로 다른 판(옛 캐시)으로 섞여 들어왔으면 대사를 못 만듦 → 초를 쓰기 전에 멈춤
    if (!res.plan || !Array.isArray(res.plan.attrs) || !L.LOTTO_ATTRS) throw Error("새 판을 받는 중이니 잠시 뒤 다시 오너라");
    say = lottoSay(res.plan, L);
  } catch (e) { toast("숫자를 뽑다 막혔구나: " + e.message); closeLayer(); return; }
  payCost({ kind: "lantern", n: 1 }); logEvent("lotto"); sfx("candle");
  await lottoPurge();
  const { round } = L.lottoRoundAt(kstMs(), { cutoffHour: C.CUTOFF_HOUR });
  const nth = Math.max(0, ...s.lotto.entries.filter(e => e.round === round).map(e => e.nth)) + 1; // 남은 기록 중 가장 큰 순번 + 1 (중간 기록이 지워져도 겹치지 않게)
  const entry = { round, nth, at: kstMs(), picks: picks.map(p => ({ id: p.id, reversed: !!p.reversed })), games: res.games };
  s.lotto.entries.push(entry); save();
  closeLayer(); // 패 고르기 화면 닫기
  await renderLight();
  await lottoShow(entry, say);
  lottoView(entry);
}
// 할매가 세 패를 순서대로 짚는 말: 1번째 홀짝, 2번째 합계, 3번째 범위
function lottoSay(plan, L) {
  const [a1, a2, a3] = plan.attrs, who = k => iga(`${LOTTO_ATTR_ADJ[k]} ${LOTTO_TILE_NAME[L.LOTTO_ATTRS[k].tile]}`);
  return `${who(a1)} ${LOTTO_ODD_SAY[plan.odd]}, ${who(a2)} ${LOTTO_SUM_SAY[L.LOTTO_ATTRS[a2].band]}, ${who(a3)} ${lottoRangeSay(plan.range)}, 할미가 숫자를 뽑아 주마.`;
}
// 번호 공: 저장값이 1~45 정수가 아니면 그리지 않음(저장 기록을 HTML로 해석하지 않게)
const ball = x => { const n = Number(x); if (!Number.isInteger(n) || n < 1 || n > 45) return ""; return `<i class="ball b${n <= 10 ? 1 : n <= 20 ? 2 : n <= 30 ? 3 : n <= 40 ? 4 : 5}">${n}</i>`; };
// 할매가 세 패를 짚어 주고, 번호 공이 차례로 굴러 나옴
function lottoShow(entry, say) {
  const back = document.createElement("div");
  back.className = "lotto-show";
  back.innerHTML = `<p class="ls-say">${esc(say)}</p><div class="ls-games">${entry.games.map((g, i) => `<div class="ls-row" style="--r:${i}"><b>${"ABCDE"[i]}</b>${g.map((n, j) => `<span style="--j:${i * 6 + j}">${ball(n)}</span>`).join("")}</div>`).join("")}</div>
    <p class="ls-end">숫자는 할미가 골랐어도, 복은 네 마음이 부르는 거란다.</p>`;
  $("#layers").appendChild(back);
  vibrate(20);
  return new Promise(resolve => {
    let done = false;
    const end = () => { if (done) return; done = true; back.classList.add("out"); setTimeout(() => { back.remove(); resolve(); }, 300); };
    back.onclick = end;
    setTimeout(end, 30 * 90 + 2600);
  });
}
async function lottoView(highlight) {
  try { await lottoPurge(); } catch (e) { toast("숫자 상자를 못 열었구나. 잠시 뒤 다시 오너라"); return; }
  const s = S(), L = await lottoMod(), C = CONFIG.LOTTO, now = kstMs();
  const rounds = [...new Set(s.lotto.entries.map(e => e.round))].sort((a, b) => a - b); // 지난 회차가 위, 최신 회차가 아래
  const fmt = d => { const [y, mo, dd] = d.split("-").map(Number); return `${mo}월 ${dd}일`; };
  const body = rounds.length ? rounds.map(r => {
    const closed = L.lottoClosed(r, now, { cutoffHour: C.CUTOFF_HOUR });
    const list = s.lotto.entries.filter(e => e.round === r).sort((a, b) => a.nth - b.nth);
    return `<section class="lv-round${closed ? " closed" : ""}"><h3>제${r}회 <span class="small">${fmt(L.lottoDrawDate(r))} 추첨</span><em>${closed ? "지난 회차" : "최신 회차"}</em></h3>
      ${list.map(e => `<div class="lv-set${highlight && highlight.at === e.at ? " new" : ""}"><div class="lv-head"><b>${e.nth}번째 · 5게임</b><span class="small">${e.picks.map(x => LOTTO_TILE_NAME[x.id] + (x.reversed ? "(거꾸로)" : "")).join(" · ")}</span>
        <button class="btn small-btn" data-copy="${e.at}">복사</button></div>
        ${e.games.map((g, i) => `<div class="lv-game"><b>${"ABCDE"[i]}</b>${g.map(ball).join("")}</div>`).join("")}
</div>`).join("")}</section>`;
  }).join("") : `<p class="say" style="text-align:center">아직 받은 번호가 없구나.</p>`;
  const m = modal(`<h2>받은 번호</h2><div class="lotto-view">${body}</div>
    <p class="small" style="text-align:center;margin-top:.6em">토요일 저녁 8시가 지나면 다음 회차로 담기고, 추첨 다음 월요일 오후 5시에 지난 회차는 지워진단다.<br>패의 뜻을 숫자에 담은 재미일 뿐, 당첨 확률은 그대로예요. 당첨을 약속하지 않아요. 로또 구매는 만 19세 이상.</p><button class="btn block" id="lvClose">닫기</button>`, { cls: "lotto-modal" });
  m.box.querySelector("#lvClose").onclick = () => m.close();
  m.box.querySelectorAll("[data-copy]").forEach(b => b.onclick = async () => {
    const e = s.lotto.entries.find(x => String(x.at) === b.dataset.copy); // 그린 기록을 받은 시각으로 바로 찾음
    if (!e) return;
    const r = e.round, n = e.nth;
    const text = `[복할매 로또] 제${r}회 ${n}번째\n` + e.games.map((g, i) => `${"ABCDE"[i]} ${g.join(" ")}`).join("\n");
    try { await navigator.clipboard.writeText(text); toast("번호를 복사했느니라"); } catch (err) { toast("복사가 안 되는구나. 길게 눌러 직접 옮겨 적거라"); }
  });
  const nw = m.box.querySelector(".lv-set.new");
  if (nw) setTimeout(() => nw.scrollIntoView({ block: "center", behavior: "smooth" }), 200);
}

// ---------- 파하기: 낸 것이 불타는 장면 ----------
// 움직이는 webp(또는 png·jpg): assets/burn-candle · burn-silver · burn-gold. 초를 여러 개 내면 초 그림이 그만큼 한꺼번에 탐
// 그림이 없으면 같은 이름의 영상(mp4·webm)을 찾아 씀. 세로 9:16 영상이면 화면 전체에 꽉 채움
// 초는 영상: burn-candle.mp4 — 몇 개를 내든 이 영상 하나만 보여 줌
// 은잔·금잔도 영상: burn-silver.mp4 · burn-gold.mp4 (5초, 점점 타오르다 팍 꺼짐). 같은 이름 webp를 두면 그림이 먼저 나오니 두지 않음
const BURN_NAME = { lantern: "burn-candle", silver: "burn-silver", gold: "burn-gold" };
async function burnScene(kind, n = 1, line = "") {
  const B = CONFIG.BURN || { SECONDS: 3, MAX_SECONDS: 8 };
  const name = BURN_NAME[kind] || BURN_NAME.lantern;
  let count = kind === "lantern" ? Math.max(1, Math.min(n, 7)) : 1;
  const img = await findAsset(name);
  const vid = img ? null : await findMedia(name, ["mp4", "webm"]);
  if (vid) count = 1; // 영상은 초 개수와 상관없이 하나만
  const stamp = Date.now(); // 움직이는 그림을 매번 처음부터 재생
  const one = () => img ? `<img class="burn-item" src="${img}?t=${stamp}" alt="">`
    : vid ? `<video class="burn-item vwait" src="${vid}" playsinline muted preload="auto" disablepictureinpicture disableremoteplayback></video>`
    : `<div class="burn-item burn-test ${kind}"><span>${name} 자리</span></div>`;
  const back = document.createElement("div");
  back.className = "burn-scene" + (vid ? " full" : count > 1 ? " many" : "");
  back.innerHTML = `<div class="burn-items">${Array.from({ length: count }, one).join("")}</div>${line ? `<p class="burn-say">${esc(line)}</p>` : ""}`;
  $("#layers").appendChild(back);
  return new Promise(resolve => {
    let done = false;
    const end = () => { if (done) return; done = true; back.classList.add("out"); setTimeout(() => { back.remove(); resolve(); }, 350); };
    back.onclick = end; // 누르면 건너뜀
    const vids = [...back.querySelectorAll("video")];
    if (vids.length) {
      // 첫 장면이 그려진 뒤에 보이게 (그 전에 아이폰의 재생 세모가 보이지 않게). 저전력 모드 등으로 아예 재생이 막히면 소리만 내고 넘어감
      const fallback = () => { if (done) return; sfx("burn"); setTimeout(end, 1500); };
      vids.forEach((v, i) => {
        revealOnFrame(v);
        v.muted = !(i === 0 && S().settings.sound);
        v.play().catch(() => { v.muted = true; v.play().catch(fallback); });
      });
      let left = vids.length; vids.forEach(v => v.addEventListener("ended", () => { if (--left <= 0) setTimeout(end, 200); }));
      vids.forEach(v => v.addEventListener("error", () => setTimeout(end, 300)));
      setTimeout(end, B.MAX_SECONDS * 1000);
    } else {
      // 움직이는 그림은 끝을 알 수 없으므로 정해 둔 시간(config.js BURN.SECONDS)만큼 보여 줌
      sfx("burn");
      setTimeout(end, B.SECONDS * 1000);
    }
  });
}

// ---------- 바탕화면 바로가기 ----------
let pendingInstallThanks = false;
// 설치 창에서 "설치"를 누른 경우: 보상은 한 번만 (뒤이어 오는 appinstalled 신호에서 또 주지 않게 rewarded를 먼저 적음)
function rewardInstall() {
  const i = installState();
  showInstallBar(); // 설치를 마쳤으니 홈 버튼 숨김 (보상과 상관없이 늘)
  if (i.rewarded) return;
  i.rewarded = true; i.owed = true; save(); // owed: 아직 못 준 초 (홈에 오면 줌, 새로고침해도 남음)
  pendingInstallThanks = true; installThanks();
}
async function installThanks() {
  const i = installState();
  if (!(pendingInstallThanks || i.owed) || current !== "scr-room") return;
  pendingInstallThanks = false; i.owed = false; // gainLanterns가 초와 함께 저장함
  await gainLanterns(CONFIG.INSTALL.REWARD_LANTERNS, "문 앞에 바로가기를 걸어 두었구나! 이제 언제든 바로 오너라. 고마운 마음에 초 하나 달아 주마.");
}
async function askInstall() {
  const m = modal(`<h2>할미 집 바로가기</h2><p class="say">할미 집 앞에 바로가기 하나 걸어 두련? 그럼 다음엔 헤매지 않고 문 앞까지 바로 올 수 있단다. 걸어 두면 할미가 초 하나 밝혀 주마.</p>
    <div class="row2"><button class="btn" id="iLater">다음에요</button><button class="btn main" id="iOk">걸어 둘게요</button></div>`);
  m.box.querySelector("#iLater").onclick = () => { markAsked(true); m.close(); toast("그래, 다음에 또 묻자꾸나"); };
  m.box.querySelector("#iOk").onclick = async () => {
    markAsked(false); m.close();
    const r = await doInstall();
    if (r === "accepted") rewardInstall();
    else if (r === "dismissed") toast("마음이 바뀌면 설정에서 다시 걸 수 있단다");
    else installGuide(r === "guide-ios");
  };
}
async function coachAgain() { closeAll(); await sleep(250); if (current === "scr-room" && !coachOn) showCoach(); }
async function installFromSettings() {
  closeAll(); await sleep(200);
  const r = await doInstall();
  if (r === "accepted") rewardInstall();
  else if (r !== "dismissed") installGuide(r === "guide-ios");
}
function installGuide(ios) {
  const steps = ios
    ? `<ol class="install-steps"><li>화면 아래(또는 위)의 <b>공유 버튼 <span class="ico">⬆︎</span></b>을 누르거라.</li><li>목록을 내려 <b>"홈 화면에 추가"</b>를 누르거라.</li><li>오른쪽 위 <b>"추가"</b>를 누르면 끝이란다.</li></ol><p class="small">사파리에서 열었을 때만 된단다. 다른 앱 안에서 열었다면 사파리로 다시 열어 주거라.</p>`
    : `<ol class="install-steps"><li>오른쪽 위의 <b>메뉴 버튼 <span class="ico">⋮</span></b>을 누르거라.</li><li><b>"홈 화면에 추가"</b> 또는 <b>"앱 설치"</b>를 누르거라.</li><li><b>"추가" / "설치"</b>를 누르면 끝이란다.</li></ol><p class="small">삼성 인터넷은 아래쪽 메뉴(≡) → "현재 페이지 추가" → "홈 화면"이란다.</p>`;
  const m = modal(`<h2>바로가기 거는 법</h2><p class="say">할미가 차근차근 일러 주마.</p>${steps}<button class="btn main block" id="gOk">알았어요</button>`);
  m.box.querySelector("#gOk").onclick = () => m.close();
}

// 내년 운 미리 보기: 사주 한 번(입춘 한 해)에 한 번, 초 3개. 내후년은 내년을 본 뒤 초 5개. 본 뒤로는 다시 읽기만
async function nextYear(sajuView, mode, type = "nextyear") {
  const s = S(), nv = s.views[type], cost = nextCost(type), word = type === "nextyear2" ? "내후년" : "내년";
  if (mode === "read" && nv) { skipRoomNudge = true; closeLayer(); await sleep(250); return showResult(nv, { stored: true }); }
  const have = lanternCount();
  if (have < cost) {
    const m = modal(`<h2>${word} 운 미리 보기</h2><p class="say">초가 모자라는구나. ${word} 길을 비추려면 초 ${cost}개가 있어야 한단다. (지금 ${have}개)</p>
      ${!isCrisisDay() ? `<button class="btn main block" id="mLight">초 밝히러 가기</button>` : ""}<button class="btn block" id="mLater">다음에요</button>`);
    const ml = m.box.querySelector("#mLight");
    if (ml) ml.onclick = async () => { m.close(); skipRoomNudge = true; closeLayer(); await sleep(250); candleMenu(); };
    m.box.querySelector("#mLater").onclick = () => m.close();
    return;
  }
  if (!(await confirmBox(`초 ${cost}개를 밝혀 ${word} 길을 미리 비춰 보련? 패 3장을 다 고르면 초가 탄단다. (지금 초 ${have}개)`, "밝힐게요", "다음에요"))) return;
  skipRoomNudge = true; closeLayer(); await sleep(250);
  pickTiles(type, { sajuKey: sajuView.key }); // 초는 패를 다 고르고 풀이가 나올 때 씀 (중간에 그만두면 그대로)
}
function hanjiEnd(v, fresh) {
  const s = S(), t = today(), parts = [];
  if (v.type === "saju" && v.key === viewKey("saju")) { // 지난해 사주에서는 미리 보기 버튼 없음
    const nv = s.views.nextyear, seen = nv && nv.key === v.key;
    parts.push(`<div class="next-year"><p>내년 길이 궁금하다면 촛불로 미리 비춰 보거라.</p><button class="btn main block" data-next="${seen ? "read" : "open"}" data-off="1">${seen ? "내년 운 다시 읽기" : `내년 운 미리 보기 · 초 ${NEXT_COST}개`}</button></div>`);
  }
  if (v.type === "nextyear" && v.key === viewKey("saju")) { // 내후년은 내년 풀이 맨 아래 버튼으로 (지난해 기록에서는 없음)
    const nv2 = s.views.nextyear2, seen2 = nv2 && nv2.key === v.key;
    parts.push(`<div class="next-year"><p>내후년까지 길게 비춰 보련?</p><button class="btn main block" data-next="${seen2 ? "read" : "open"}" data-off="2">${seen2 ? "내후년 운 다시 읽기" : `내후년까지 비춰 보기 · 초 ${NEXT2_COST}개`}</button></div>`);
  }
  if (v.type === "saju" && v.result.letter) { const L = v.result.letter, lines = L[sajuOpenN(v) % L.length]; parts.push(`<div class="letter"><h2>할매의 편지</h2>${lines.map(t => `<p>${esc(t)}</p>`).join("")}<p class="sign">— 복할매가</p></div>`); }
  if (canNudge()) {
    const line = nudgeLine("hanji");
    parts.push(`<div class="nudge-inline" data-key="${line.key}" data-i="${line.index}"><div class="nudge-halmae"></div><div><p>${esc(line.text)}</p>
      <div class="row2"><button class="btn small-btn" data-n="later">다음에요</button><button class="btn main small-btn" data-n="open">봉투 열어 보기</button></div></div></div>`);
  }
  if (fresh) parts.push(`<p class="tease">${esc(TOMORROW_TEASE[+t.slice(8) % TOMORROW_TEASE.length])}</p>`);
  const steps = [];
  if (s.wishReward.date !== t) steps.push(`<button class="btn" data-step="wish">오늘의 소원 빌기</button>`);
  if (!(s.views.friend && s.views.friend.key === t)) steps.push(`<button class="btn" data-step="friend">벗의 운세 봐 주기</button>`);
  if (!isCrisisDay() && (s.ads.date !== t || s.ads.count < CONFIG.AD_DAILY_LIMIT)) steps.push(`<button class="btn" data-step="light">초 밝히기</button>`);
  const stepsHtml = steps.length ? `<div class="next-steps"><p>다음 걸음</p>${steps.join("")}</div>` : `<p class="tease">오늘은 할 일을 다 했구나~ 푹 쉬거라.</p>`;
  // 다음 걸음 오른쪽: 흔들리는 액운 봉투 (누르면 돈봉투 창). 힘든 날(삼신할미)에는 돈봉투를 끄므로 없음
  const pouch = isCrisisDay() ? "" : `<button class="pouch" data-pouch aria-label="액운을 터는 봉투 열기"><span class="pouch-label">액운을 터는 봉투</span><span class="pouch-img"></span></button>`;
  parts.push(pouch ? `<div class="next-row">${stepsHtml}${pouch}</div>` : stepsHtml);
  return `<div class="hanji-end">${parts.join("")}</div>`;
}
let pouchIO = null; // 액운 봉투가 보이는지 지켜보는 것 (풀이를 새로 그릴 때마다 앞의 것은 끔)
function bindHanjiEnd(v) {
  if (pouchIO) { pouchIO.disconnect(); pouchIO = null; }
  const body = $("#resultBody");
  const nb = body.querySelector(".nudge-inline");
  if (nb) {
    const line = { key: nb.dataset.key, index: +nb.dataset.i };
    findAsset("halmae-point").then(async u => { u = u || (await findAsset("halmae-idle")); const h = nb.querySelector(".nudge-halmae"); if (u) h.style.backgroundImage = `url("${u}")`; else h.textContent = "✋"; });
    // 끝까지 내려서 실제로 보였을 때만 오늘 한 번으로 셈
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { markNudge(line); io.disconnect(); } }, { root: body, threshold: .6 });
    io.observe(nb);
    nb.querySelector('[data-n="open"]').onclick = () => { markNudge(line); envelope(); };
    nb.querySelector('[data-n="later"]').onclick = () => { markNudge(line); declineNudge(); nb.remove(); toast("그래, 다음에 보자꾸나"); };
  }
  const pb = body.querySelector("[data-pouch]");
  if (pb) {
    const im = pb.querySelector(".pouch-img");
    findAsset("pouch").then(u => { if (u) im.style.backgroundImage = `url("${u}")`; else im.textContent = "👝"; });
    // 화면에 보이는 순간부터 흔들기 시작(.live), 흔들릴 때마다 짤랑 (그 위에 열린 창이 없을 때만). 안 보이면 멈췄다가 다시 보이면 처음부터
    let seen = false;
    pouchIO = new IntersectionObserver(es => { seen = es.some(e => e.intersectionRatio >= .35); pb.classList.toggle("live", seen); }, { root: body, threshold: [0, .35] });
    pouchIO.observe(pb);
    const jingle = () => { if (seen && !document.hidden && body.contains(pb) && current === "scr-result" && !$("#layers").childElementCount) sfx("coin"); };
    im.addEventListener("animationstart", jingle);
    im.addEventListener("animationiteration", jingle);
    pb.onclick = () => { vibrate(20); envelope(); };
  }
  body.querySelectorAll("[data-next]").forEach(nx => nx.onclick = () => nextYear(v, nx.dataset.next, nx.dataset.off === "2" ? "nextyear2" : "nextyear"));
  body.querySelectorAll("[data-step]").forEach(b => b.onclick = async () => {
    skipRoomNudge = true;
    closeLayer();
    await sleep(250);
    if (b.dataset.step === "wish") wishFlow();
    else if (b.dataset.step === "friend") onSign("friend");
    else candleMenu();
  });
}

// 방에서 할매가 돈봉투를 가리킴 (풀이 뒤 · 소원빌기 뒤)
async function roomNudge(moment) {
  if (current !== "scr-room" || !canNudge()) return;
  const line = nudgeLine(moment);
  markNudge(line);
  setHalmae($("#halmae"), "point");
  $("#envelope").classList.add("beckon");
  $("#roomSay").classList.remove("on");
  const m = modal(`<p class="say">${esc(line.text)}</p><div class="row2"><button class="btn" data-n="later">다음에요</button><button class="btn main" data-n="open">봉투 열어 보기</button></div>`,
    { cls: "point-bubble", backCls: "clear", onClose: () => { setHalmae($("#halmae"), "idle"); $("#envelope").classList.remove("beckon"); } });
  m.box.querySelector('[data-n="open"]').onclick = () => { m.close(); envelope(); };
  m.box.querySelector('[data-n="later"]').onclick = () => { declineNudge(); m.close(); };
}
// 나갈 때: "가기 전에 무거운 건 다 털고 가거라~"
async function exitNudge() {
  const line = nudgeLine("exit");
  markNudge(line);
  setHalmae($("#halmae"), "point");
  $("#envelope").classList.add("beckon");
  const back = document.createElement("div");
  back.className = "modal-back clear"; back.style.zIndex = 30;
  back.innerHTML = `<div class="modal point-bubble"><p class="say">${esc(line.text)}</p><div class="row2"><button class="btn" data-n="go">그냥 갈게요</button><button class="btn main" data-n="open">털고 갈게요</button></div></div>`;
  $("#layers").appendChild(back);
  backAsking = true; // 이 창이 떠 있는 동안 또 뒤로 가면 겹쳐 띄우지 않음
  const end = () => { backAsking = false; back.remove(); setHalmae($("#halmae"), "idle"); $("#envelope").classList.remove("beckon"); };
  back.addEventListener("click", e => { if (e.target === back) { end(); guard(); } });
  back.querySelector('[data-n="open"]').onclick = () => { end(); guard(); envelope(); };
  back.querySelector('[data-n="go"]').onclick = () => { end(); declineNudge(); leave(); };
}

// 오늘의 세 가지 두루마리
function threeScroll() {
  const tasks = todayTasks();
  modal(`<h2>오늘의 세 가지</h2><ul class="list three">${tasks.map(x => `<li><span>${x.done ? "☑" : "☐"} ${x.label}</span>${x.done ? "<b>했어요</b>" : ""}</li>`).join("")}</ul>
    <p class="small" style="text-align:center">${tasks.every(x => x.done) ? "오늘 정성을 다했구나~" : `세 가지를 다 하면 초 ${CONFIG.REWARD.todayThree}개를 더 달아 준단다.`}</p>`, { cls: "paper" });
}

// ---------- 시작 ----------
// 키보드가 뜨면 화면 높이가 줄어드는 휴대폰(삼성 인터넷·카카오톡 안 브라우저 등)에서
// 무대 너비(=글자 크기)가 같이 줄지 않도록, 글 쓰는 동안은 키보드 뜨기 전 높이를 기억해 둔다 (style.css의 --full-h)
(function keepStageWidth() {
  const root = document.documentElement; let w = 0, h = 0;
  const typing = () => { const a = document.activeElement; return !!a && (a.tagName === "TEXTAREA" || a.tagName === "SELECT" || a.isContentEditable || (a.tagName === "INPUT" && !/^(checkbox|radio|button|submit|reset|range|color|file|hidden)$/.test(a.type))); };
  const upd = () => {
    const vw = innerWidth, vh = innerHeight;
    if (vw !== w || vh > h || !typing()) { w = vw; h = vh; root.style.setProperty("--full-h", h + "px"); }
  };
  upd();
  addEventListener("resize", upd);
  addEventListener("focusout", () => setTimeout(upd, 400)); // 키보드가 내려간 뒤 다시 잼
})();
initZoom(); // 화면 확대 막기 + 결과 글만 두 손가락으로 글자 크기 (js/zoom.js)
// 오프라인 저장(서비스 워커) + 새 버전 알림 (2026-12-28)
// - 앱을 다시 볼 때 30분에 한 번 새 버전이 있는지 확인
// - 새 버전이 실제로 넘겨받으면(이미 쓰던 앱일 때만) "새 버전이 왔어요 · 새로 열기"를 띄움. 저절로 새로고침하지 않음(쓰던 것이 날아가지 않게)
if ("serviceWorker" in navigator && location.protocol === "https:") {
  let hadCtl = !!navigator.serviceWorker.controller; // 처음 설치로 넘겨받을 때는 알림 없이 건너뜀
  let lastCheck = Date.now(), noted = false;
  navigator.serviceWorker.register("sw.js").then(reg => {
    document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - lastCheck > 30 * 60e3) { lastCheck = Date.now(); reg.update().catch(() => {}); } });
  }).catch(() => {});
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadCtl) { hadCtl = true; return; }
    if (noted) return;
    noted = true;
    const n = document.createElement("div");
    n.className = "update-note";
    n.innerHTML = `<span>새 버전이 왔어요</span><button>새로 열기</button>`;
    n.querySelector("button").onclick = () => location.reload();
    $("#stage").appendChild(n);
  });
}
start();
