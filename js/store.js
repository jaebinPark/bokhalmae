// 저장소: 모든 기록은 이 휴대폰의 브라우저 안(localStorage)에만 저장돼요
import { CONFIG } from "../config.js";

const KEY = "bokhalmae.v1";
// 저장 형식 번호: 출시 전 시험 판에서 저장된 풀이(예전 화면 형식)는 이 번호가 다르면 지움
const DATA_VER = 2;
const blank = () => ({
  dataVer: DATA_VER,
  profile: null,
  door: { date: null, spot: null, zone: null }, // spot = 누른 자리, zone = 그 자리에 숨은 기운 번호(날마다 섞임)
  items: { silver: 0, gold: 0 },
  lanterns: [],         // 켜진 초: { d: 켠 날 } (10일 뒤 꺼짐, 7개가 되면 은잔 1개로)
  attendance: { days: [], firstDay: null, monthChecked: null },
  lastVisit: null,
  views: {},            // daily/weekly/monthly/compat/friend/saju → { key, result, at }
  archive: [],          // 지난 풀이 (최근 30개)
  ads: { date: null, count: 0 },
  wishes: [],           // { id, date, text, category, returned }
  wishReward: { date: null },
  wishStreak: { last: null, count: 0 },
  wishReturnAsked: null,
  events: { wish: [], friend: [], compat: [], reroll: [], night: [], breakup: [], grades: [] },
  mood: { value: null, date: null },
  comfort: { lastDate: null, lastByType: {}, heard: {}, said: [] },
  recent: [],           // 엔진에 넘기는 최근 문장 번호
  lotto: { entries: [] }, // 할매 로또: { round, at, n(그 회차 몇 번째), picks, games }
  settings: { sound: true, vibrate: true, test: CONFIG.TEST_MODE_DEFAULT, fakeDate: null, sleepMin: CONFIG.SLEEP.DEFAULT_MINUTES, keepAwake: true, readScale: 1 },
});

let state = load();
// 예전 규칙(9개)으로 쌓여 있던 초·은잔도 7개 규칙으로 바로 바꿈
queueMicrotask(() => { if (state.items && Array.isArray(state.lanterns) && (state.lanterns.length >= CONFIG.MERGE || state.items.silver >= CONFIG.MERGE)) { normalize(); save(); } });
// 예전에 성까지 붙여 적은 이름은 성과 이름으로 나눔 (두 글자 성: 남궁·황보·제갈·선우·독고·사공·서문)
export function splitName(full) {
  const n = String(full || "").replace(/\s+/g, "");
  if (n.length < 3) return { family: "", name: n };
  const two = ["남궁", "황보", "제갈", "선우", "독고", "사공", "서문"].includes(n.slice(0, 2)) && n.length >= 4;
  return { family: n.slice(0, two ? 2 : 1), name: n.slice(two ? 2 : 1) };
}
if (state.profile && state.profile.name && state.profile.family == null) Object.assign(state.profile, splitName(state.profile.name));
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && typeof s === "object") {
      if (s.dataVer !== DATA_VER) { // 번호가 없거나 다른 시험 판 저장본: 풀이 기록만 버리고 새로 (이름·초·잔·소원 등은 그대로)
        delete s.views; delete s.archive; delete s.sajuOpen; delete s.rerollPrev; if (s.items) delete s.items.candle;
        s.dataVer = DATA_VER; queueMicrotask(() => save());
      }
      return deepMerge(blank(), s);
    }
  } catch (e) { /* 저장소를 쓸 수 없으면 새로 시작 */ }
  return blank();
}
function deepMerge(base, add) {
  for (const k of Object.keys(add)) {
    if (base[k] && typeof base[k] === "object" && !Array.isArray(base[k]) && add[k] && typeof add[k] === "object" && !Array.isArray(add[k])) deepMerge(base[k], add[k]);
    else base[k] = add[k];
  }
  return base;
}
export const S = () => state;
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch (e) { // 용량이 넘치면 보관함을 줄이고 다시 저장
    state.archive = state.archive.slice(0, 10); state.recent = state.recent.slice(-100);
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e2) { /* 저장 불가 */ }
  }
}
export function resetAll() { state = blank(); save(); }

// ---------- 날짜 (한국 시간) ----------
export function nowKST() {
  const d = new Date(Date.now() + 9 * 3600e3);
  if (state.settings.test && state.settings.fakeDate) {
    const [y, m, day] = state.settings.fakeDate.split("-").map(Number);
    d.setUTCFullYear(y, m - 1, day);
  }
  if (state.settings.test && state.settings.fakeTime) { const [h, mi] = state.settings.fakeTime.split(":").map(Number); d.setUTCHours(h, mi); } // 테스트: 시각 바꾸기
  return d;
}
export const today = () => nowKST().toISOString().slice(0, 10);
export const hourKST = () => nowKST().getUTCHours();
export const monthKey = (date = today()) => date.slice(0, 7);
export function weekKey(date = today()) { // 월요일 시작 주의 월요일 날짜
  const d = new Date(date + "T00:00:00Z"), wd = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - wd);
  return d.toISOString().slice(0, 10);
}
export function addDays(date, n) { const d = new Date(date + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
export function daysBetween(a, b) { return Math.round((new Date(b + "T00:00:00Z") - new Date(a + "T00:00:00Z")) / 86400e3); }

// ---------- 재화: 초 · 은잔 · 금잔 ----------
export const lanternCount = () => state.lanterns.length;
export const light = () => state.lanterns.length + state.items.silver * CONFIG.MERGE + state.items.gold * CONFIG.MERGE * CONFIG.MERGE;
export function lightStage() { const L = light(), st = CONFIG.LIGHT_STAGES; return L >= st[2] ? 3 : L >= st[1] ? 2 : 1; }
/** 켠 지 10일이 지난 초를 끔. 꺼진 개수를 돌려줌 */
export function pruneLanterns() {
  const t = today(), before = state.lanterns.length;
  state.lanterns = state.lanterns.filter(l => daysBetween(l.d, t) < CONFIG.LANTERN_DAYS);
  if (state.lanterns.length !== before) save();
  return before - state.lanterns.length;
}
/** 넘치면 저절로 바꿈: 초 7개 → 은잔 1개, 은잔 7개 → 금잔 1개. 일어난 일을 돌려줌 */
function normalize() {
  const ev = [], M = CONFIG.MERGE;
  state.lanterns.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  // 초 7개가 되면 바로 은잔 1개, 은잔 7개가 되면 바로 금잔 1개
  while (state.lanterns.length >= M) { state.lanterns.splice(0, M); state.items.silver++; ev.push("silver"); }
  while (state.items.silver >= M) { state.items.silver -= M; state.items.gold++; ev.push("gold"); }
  return ev;
}
export function addLanterns(n = 1) {
  for (let i = 0; i < n; i++) state.lanterns.push({ d: today() });
  const ev = normalize(); save(); return ev;
}
export function addItem(kind, n = 1) {
  if (kind === "lantern") return addLanterns(n);
  state.items[kind] = Math.max(0, (state.items[kind] || 0) + n);
  const ev = normalize(); save(); return ev;
}
/** 파하기에 낼 수 있는 방법: [{ kind, n, label }] 가운데 낼 수 있는 첫 번째 */
export function rerollCost(type) {
  const M = CONFIG.MERGE, s = state;
  const opts = type === "weekly" ? [{ kind: "silver", n: 1, label: "은잔 1개" }, { kind: "lantern", n: M, label: `초 ${M}개` }]
    : type === "monthly" ? [{ kind: "gold", n: 1, label: "금잔 1개" }, { kind: "silver", n: M, label: `은잔 ${M}개` }]
    : [{ kind: "lantern", n: 1, label: "초 1개" }];
  const have = o => (o.kind === "lantern" ? s.lanterns.length : s.items[o.kind]) >= o.n;
  return { first: opts[0], pay: opts.find(have) || null };
}
export function payCost(o) {
  if (o.kind === "lantern") { state.lanterns.sort((a, b) => (a.d < b.d ? -1 : 1)); state.lanterns.splice(0, o.n); }
  else state.items[o.kind] -= o.n;
  save();
}

// ---------- 발걸음 기록 (다독임 조건용) ----------
export function logEvent(type, value = today()) {
  const list = state.events[type] || (state.events[type] = []);
  list.push(value);
  if (list.length > 60) list.splice(0, list.length - 60);
  save();
}
export function countRecent(type, days, distinct = false) {
  const from = addDays(today(), -(days - 1));
  const list = (state.events[type] || []).filter(d => d >= from);
  return distinct ? new Set(list).size : list.length;
}

// 문 자리 → 숨은 기운 번호(1 木 · 2 火 · 3 土 · 4 水 · 5 金)를 날마다 섞음.
// 같은 날·같은 사람이면 늘 같은 배치 (생년월일을 섞어서 사람마다 다름). 처음 온 사람은 날짜만으로
export function doorElementOf(spot, date, profile) {
  const key = date + "|" + (profile && profile.birth ? JSON.stringify(profile.birth) : "");
  let h = 2166136261; for (const ch of key) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  const next = () => { h = (h + 0x6D2B79F5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const order = [1, 2, 3, 4, 5];
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  return order[(spot - 1) % 5];
}
