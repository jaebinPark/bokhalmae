// 십이목패 점법 엔진 — 패 + 사주팔자 + 숨은 기운을 그 자리에서 계산해 점보는 할머니 말투로 조립
// 공개 함수: greet, welcome, askRelationship, readFortune, readSaju, readCompatibility, canReadSaju, nextSajuDate, drawRandom, todayKST
import * as D0 from "./fortune-data.js";
import * as E from "./fortune-data-more.js";
import * as S from "./saju.js";
import * as SJ from "./fortune-data-saju.js";
import * as PD from "./fortune-data-period.js";
import * as CD from "./fortune-data-compat.js";
export const { computeSaju, lunarToSolar, canReadSaju, nextSajuDate, ipchunDate, sajuYearOf } = S;

const TILE = new Map(D0.TILES.map(t => [t.id, t]));
// 추가 표현을 기본 표현과 합침 (금전운·이성운)
const concatDeep = (a, b) => Array.isArray(a) ? a.concat(b || []) : a && typeof a === "object" ? Object.fromEntries(Object.keys(a).map(k => [k, b && k in b ? concatDeep(a[k], b[k]) : a[k]])) : a;
// 기본 표현(fortune-data.js)과 추가 표현(fortune-data-more.js)을 합친 표현 묶음
const D = { ...E, ...Object.fromEntries(Object.keys(D0).map(k => [k, k in E ? concatDeep(D0[k], E[k]) : D0[k]])) };
// 따뜻한 할매의 목소리(이름 끝 _2)도 같은 항목에 합침
for (const k of ["INTRO_OPENERS", "INTRO_LINES", "TILE_SUM", "TILE_VERSES", "CAREER", "HELP", "PEERS"]) if (E[k + "_2"]) D[k] = concatDeep(D[k], E[k + "_2"]);
D.GRADES = D0.GRADES.map(g => ({ ...g, lines: g.lines.concat(E.GRADE_LINES[g.key] || [], E.GRADE_LINES_2[g.key] || []) }));
// ---------- 할매 말끝: "~다."로 딱 끊기는 말을 "~단다 / ~구나 / ~지"로 다정하게 ----------
// 같은 문자열 안에서 말끝이 연달아 같지 않게 돌려 가며 고름 (패 풀이처럼 시적인 문장은 손대지 않음)
const NOUN_DA = ["때", "먼저", "관계", "띠", "동료", "친구", "무기", "줄기", "치료", "패", "차례", "기회", "편", "시기", "사주", "위해서"];
const NOUN_PLAIN = ["먼저", "띠", "패", "위해서"]; // "~로구나"가 어색한 말
const hasJong = ch => { const c = ch.charCodeAt(0) - 0xac00; return c >= 0 && c <= 11171 && c % 28 !== 0; };
const dropN = ch => String.fromCharCode(ch.charCodeAt(0) - 4); // 'ㄴ' 받침 떼기 (린→리)
function warmEnd(stem, k) {
  // stem: "다" 앞까지의 말 (예: "좋", "풀린", "편이", "맞는", "있")
  const last = stem.slice(-1), prev = stem.slice(0, -1);
  if (/(게|거|단|란|구나|니라|느니라)$/.test(stem)) return null; // 이미 할매 말끝
  if (last === "이" || stem === "아니" || stem.endsWith(" 아니")) return [stem + "란다", stem + "로구나"][k % 2].replace(/아니로구나$/, "아니구나");
  if (NOUN_DA.some(n => stem.endsWith(n))) return NOUN_PLAIN.some(n => stem.endsWith(n)) ? stem + "란다" : [stem + "란다", stem + "로구나"][k % 2];
  if (/(였|었|았|했|졌|렸|켰|웠|겼|셨)$/.test(last)) return [stem + "단다", stem + "구나"][k % 2];
  if (last === "는") return [stem + "단다", stem + "구나"][k % 2]; // 맞는다 → 맞는단다 / 맞는구나
  if (hasJong(last) && (last.charCodeAt(0) - 0xac00) % 28 === 4) return [stem + "단다", prev + dropN(last) + "는구나"][k % 2]; // 풀린다 → 풀린단다 / 풀리는구나
  if (last === "있" || last === "없") return [stem + "단다", stem + "구나", stem + "지"][k % 3];
  return [stem + "단다", stem + "구나"][k % 2]; // 좋다 → 좋단다 / 좋구나
}
function warm(text) {
  let k = (text.length * 7) % 5;
  return text.replace(/([가-힣]+)다\.(?=\s|$)/g, (m, stem) => { const w = warmEnd(stem, k++); return w ? w + "." : m; });
}
const warmDeep = v => typeof v === "string" ? warm(v) : Array.isArray(v) ? v.map(warmDeep) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, warmDeep(x)])) : v;
// 쉬운 말(PLAIN_)이 있으면 시적인 표현을 대신함 — 나무패를 풀어 주는 판 읽기·뜻풀이·패 별칭은 그대로 시적으로 둠
for (const k of Object.keys(E)) if (k.startsWith("PLAIN_")) D[k.slice(6)] = warmDeep(E[k]);
D.GRADES = D0.GRADES.map(g => ({ ...g, lines: D.GRADE_LINES[g.key] }));
D.MYCARD_TEXT = D.MYCARD; D.MYCARD = Object.fromEntries(Object.entries(D0.MYCARD).map(([k, v]) => [k, { score: v.score, text: D.MYCARD_TEXT[k] }]));
const MONEY = concatDeep(D.MONEY, D.MONEY_ADD), LOVE = { ...concatDeep(D.LOVE, D.LOVE_ADD), sign: { dohwa: {}, hap: {}, chung: {} } };
// 연애 상태를 모를 때(친구운세): "unknown"
LOVE.flow.unknown = D.LOVE_UNKNOWN.flow; LOVE.star.unknown = D.LOVE_UNKNOWN.star; LOVE.action.unknown = D.LOVE_UNKNOWN.action;
const REL_LABELS = { ...D0.RELATIONSHIP_LABELS, unknown: "모름" };
const EL = D.ELEMENTS;
const ORDER = ["木", "火", "土", "金", "水"];
const NUM = ["", "하나", "둘", "셋", "넷", "다섯", "여섯", "일곱", "여덟"];

// ---------- 한국어 조사 ----------
const JOSA = { 이: ["이", "가"], 은: ["은", "는"], 을: ["을", "를"], 과: ["과", "와"], 으로: ["으로", "로"], 이니: ["이니", "니"],
  이로: ["이로", "로"], 이고: ["이고", "고"], 이요: ["이요", "요"], 이니라: ["이니라", "니라"], 이다: ["이다", "다"], 이란다: ["이란다", "란다"], 이로구나: ["이로구나", "로구나"], 아: ["아", "야"], 의: ["의", "의"], 에: ["에", "에"] };
function lastChar(word) {
  const s = String(word).replace(/\([^)]*\)\s*$/, "").trim();
  return s.charCodeAt(s.length - 1);
}
export function josa(word, type) {
  const pair = JOSA[type];
  if (!pair) throw Error("알 수 없는 조사: " + type);
  const c = lastChar(word);
  if (c < 0xac00 || c > 0xd7a3) return word + pair[0];
  const jong = (c - 0xac00) % 28;
  if (type === "으로") return word + (jong === 0 || jong === 8 ? "로" : "으로");
  return word + (jong === 0 ? pair[1] : pair[0]);
}
export function fill(tpl, vars) {
  return tpl.replace(/\{([A-Za-z0-9]+)(?:\|([가-힣]+))?\}/g, (_, k, j) => {
    if (!(k in vars)) throw Error("템플릿 값 없음: " + k + " in " + tpl);
    return j ? josa(vars[k], j) : String(vars[k]);
  });
}
function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
const pick = (arr, key, salt) => arr[hash(key + "#" + salt) % arr.length];
/** 문장 번호: 앱이 최근 본 점괘의 번호를 recent로 넘기면 그 문장을 피해서 고름 */
const phraseId = t => hash(t).toString(36);
/**
 * 한 점괘 안에서 같은 문장을 두 번 쓰지 않고, recent에 든 문장도 되도록 피하는 고르개.
 * 같은 입력이면 늘 같은 결과(시드 고정).
 */
function makePicker(seed, recent) {
  const used = new Set(), avoid = new Set(recent || []), ids = [];
  return {
    ids,
    v(x, salt) {
      if (!Array.isArray(x)) return x;
      const n = x.length, start = hash(seed + "#" + salt) % n;
      let fallback = null;
      for (let k = 0; k < n; k++) {
        const t = x[(start + k) % n];
        if (used.has(t)) continue;
        if (avoid.has(phraseId(t))) { if (fallback === null) fallback = t; continue; }
        used.add(t); ids.push(phraseId(t)); return t;
      }
      const t = fallback !== null ? fallback : x[start];
      used.add(t); ids.push(phraseId(t)); return t;
    },
  };
}
const seasonOf = date => { const m = Number(date.slice(5, 7)); return m >= 3 && m <= 5 ? "spring" : m >= 6 && m <= 8 ? "summer" : m >= 9 && m <= 11 ? "autumn" : "winter"; };
// ---------- 행운 처방: 그 풀이에서 모자라거나 채워야 할 기운으로 ----------
function remedyFill(el, why, vars, ph, tpls) {
  const R = D.REMEDY_PARTS[el];
  const parts = { COLOR: ph.v(R.color, "rc"), PLACE: ph.v(R.place, "rp"), ITEM: ph.v(R.item, "ri"), FOOD: ph.v(R.food, "rf"), ACT: ph.v(R.act.concat(D.ACTS[el]), "ra") };
  return fill(ph.v(why, "rw"), { ...vars, EL: EL[el].name }) + " " + fill(ph.v(tpls, "rt"), parts);
}
/** 가장 무거운 패: 거꾸로 놓인 패 가운데 관계 점수가 가장 낮은 것 */
/** 지킬 일: 채울 기운과 기간에 맞춰 한 줄 */
function missionOf(el, period, ph) {
  const key = period === "sewoon" ? "yearly" : period;
  return { label: D.MISSION_LABEL[period] || D.MISSION_LABEL.daily, text: ph.v(D.MISSION[el][key], "mis") };
}
const missionLine = m => `${m.label}: ${m.text}.`;
function heaviestCard(cards, relations) {
  let best = null, low = Infinity;
  cards.forEach((c, i) => {
    if (!c.reversed) return;
    const sc = (relations[i - 1] ? relations[i - 1].score : 0) + (relations[i] ? relations[i].score : 0);
    if (sc < low) { low = sc; best = c; }
  });
  return best;
}
function overflowing(cards, gisin) {
  const n = {}; cards.forEach(c => { n[c.tile.element] = (n[c.tile.element] || 0) + 1; });
  return Object.keys(n).find(e => n[e] >= 3 || (n[e] >= 2 && e === gisin)) || null;
}
const clamp1 = v => Math.max(-1, Math.min(1, v));

// ---------- 사주 바탕 + 패 한 칸 ----------
const GRADE_STEPS = ["복", "길", "흉", "화"];
const gradeOf = (v, cuts) => (v >= cuts[0] ? "복" : v >= cuts[1] ? "길" : v > cuts[2] ? "흉" : "화");
/** 용신이면 +1, 기신이면 −1, 그 외 0 */
const yongGi = (saju, el) => (el === saju.yongsin ? 1 : saju.gisin && el === saju.gisin ? -1 : 0);
/** 패 점수 T로 기본 등급을 위아래 한 칸까지만 옮김 */
function shiftGrade(baseKey, t) {
  const i = GRADE_STEPS.indexOf(baseKey);
  const step = t >= D.TILE_SHIFT ? -1 : t <= -D.TILE_SHIFT ? 1 : 0;
  return GRADE_STEPS[Math.max(0, Math.min(3, i + step))];
}

// ---------- 오행 ----------
const elName = e => EL[e].name;
const generatorOf = e => ORDER.find(x => EL[x].gen === e);   // e를 살리는 오행
const controllerOf = e => ORDER.find(x => EL[x].ctl === e);  // e를 누르는 오행
function tenGod(dm, e) {
  if (e === dm) return "bigyeop";
  if (EL[dm].gen === e) return "siksang";
  if (EL[dm].ctl === e) return "jaeseong";
  if (EL[e].ctl === dm) return "gwanseong";
  return "inseong";
}
const support = (dm, e) => (!e ? 0 : e === dm || EL[e].gen === dm ? 1 : EL[e].ctl === dm ? -1 : 0);

// ---------- 입력 ----------
export function makeKey(picks) {
  return picks.map(p => String(p.id).padStart(2, "0") + (p.reversed ? "R" : "U")).join("-");
}
function normalizePicks(picks, count, label) {
  if (!Array.isArray(picks) || picks.length !== count) throw Error(`${label}는 패 ${count}개가 필요`);
  const seen = new Set();
  return picks.map(p => {
    const id = Number(p.id);
    if (!TILE.has(id) || seen.has(id)) throw Error("패 번호 오류 또는 중복: " + p.id);
    seen.add(id);
    return { tile: TILE.get(id), reversed: !!p.reversed };
  });
}
const COUNTS = { daily: 2, weekly: 3, monthly: 4, saju: 5, compat: 4 };
/** 무작위 뽑기. kind: daily | weekly | monthly | saju | compat */
export function drawRandom(kind, rng = Math.random) {
  const ids = D.TILES.map(t => t.id);
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  return ids.slice(0, COUNTS[kind]).map(id => ({ id, reversed: rng() < 0.5 }));
}
export function todayKST(now = Date.now()) {
  return new Date(now + 9 * 3600e3).toISOString().slice(0, 10);
}
function checkDate(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw Error("date는 YYYY-MM-DD");
  // 2월 30일처럼 달력에 없는 날은 거부 (다른 날의 일진으로 계산되는 것을 막음)
  const [y, m, d] = date.split("-").map(Number), t = new Date(0); t.setUTCFullYear(y, m - 1, d); // 0~99년도 그대로
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) throw Error("없는 날짜: " + date);
  return date;
}
// 같은 사람의 사주는 한 번만 계산 (대운 절기 계산이 가장 무거움)
const SAJU_CACHE = new Map();
function checkProfile(profile) {
  if (!profile || !profile.name) throw Error("이름이 필요");
  const k = JSON.stringify([profile.gender, profile.birth]);
  let v = SAJU_CACHE.get(k);
  if (!v) { v = S.computeSaju(profile.birth, profile.gender); if (SAJU_CACHE.size > 500) SAJU_CACHE.clear(); SAJU_CACHE.set(k, v); }
  return v;
}
// 사주 성격유형: 태어난 달(월지) 수식어 × 일간 → "○○를 품은 △△" (60가지, 출생 시각 없이 정해짐)
function typeOf(saju) {
  const b = SJ.TYPE_BASE[saju.pillars.day.stem], m = SJ.TYPE_MOD[SJ.TYPE_MOD_OF_BRANCH[saju.pillars.month.branch]];
  const name = m.name + " " + b.name;
  return { name, mod: m.name, base: b.name, intro: [fill(SJ.TYPE_INTRO, { T: name }), b.text, m.text].join(" ") };
}
/** sajuType(profile) — 이 사람의 사주 성격유형 { name, mod, base, intro } */
export function sajuType(profile) { return typeOf(checkProfile(profile)); }
function checkRelationship(rel) {
  if (!REL_LABELS[rel]) throw Error("relationship은 single, crush, dating, breakup, married, unknown(모름) 중 하나 (패를 뽑은 뒤 물어서 넘겨 주세요)");
  return rel;
}
function checkDoor(door) {
  if (door === null || door === undefined || door === 0) return 0; // 숨은 기운 없음 (친구운세 등)
  const d = Number(door);
  if (!D.DOOR_ELEMENTS[d]) throw Error("door는 1~5");
  return d;
}

// ---------- 할머니 인사 ----------
export function greet(seed = todayKST()) {
  return { lines: [pick(D.GREETINGS, String(seed), "g"), D.GREETING_ASK] };
}
export function welcome(name, seed = todayKST()) {
  if (!name) throw Error("이름이 필요");
  return { lines: [fill(pick(D.WELCOMES, name + seed, "w"), { N: name }), D.WELCOME_ASK] };
}
/** 패를 다 고른 뒤 묻는 말과 고를 수 있는 답 (연애 상태는 매번 새로 물음) */
export function askRelationship() {
  return { line: D.RELATIONSHIP_ASK, options: Object.entries(D.RELATIONSHIP_LABELS).map(([value, label]) => ({ value, label })) };
}

// ---------- 패끼리의 관계 ----------
function relate(a, b, counts) {
  const ea = a.tile.element, eb = b.tile.element;
  let type, A, B, img, flipped = false;
  if (ea === eb) { type = "same"; A = a; B = b; img = D.IMAGERY.same[ea]; }
  else if (EL[ea].gen === eb) { type = "gen"; A = a; B = b; }
  else if (EL[eb].gen === ea) { type = "gen"; A = b; B = a; }
  else if (EL[ea].ctl === eb) { type = "ctl"; A = a; B = b; }
  else { type = "ctl"; A = b; B = a; }
  if (type === "gen") img = D.IMAGERY.gen[A.tile.element + B.tile.element];
  if (type === "ctl") {
    if ((counts[B.tile.element] || 0) > (counts[A.tile.element] || 0)) { [A, B] = [B, A]; flipped = true; img = D.IMAGERY.rev[A.tile.element + B.tile.element]; }
    else img = D.IMAGERY.ctl[A.tile.element + B.tile.element];
  }
  const cell = D.OUTCOMES[`${type}_${A.reversed ? "R" : "U"}${B.reversed ? "R" : "U"}`];
  return { type, A, B, flipped, img, score: cell.score, outcomeTpl: cell.text };
}
const relText = (r, ph) => [r.flipped ? fill(ph.v(D.FLIP_NOTE, "flip"), { W: elName(r.A.tile.element), L: elName(r.B.tile.element) }) : null,
  fill(ph.v(r.outcomeTpl, "out"), { A: r.A.tile.name, B: r.B.tile.name })].filter(Boolean).join(" ");
function findCombos(cards) {
  const out = [];
  for (let i = 0; i < cards.length; i++) for (let j = i + 1; j < cards.length; j++) {
    const ids = [cards[i].tile.id, cards[j].tile.id].sort((x, y) => x - y);
    const def = D.COMBOS.find(cb => cb.ids[0] === ids[0] && cb.ids[1] === ids[1]);
    if (!def) continue;
    const x = cards[i], y = cards[j];
    const tone = !x.reversed && !y.reversed ? "up" : x.reversed && y.reversed ? "down" : "mixed";
    out.push({ def, x, y, tone, score: tone === "up" ? 3 : tone === "down" ? -3 : 0 });
  }
  return out;
}
const comboText = (cb, ph, k) => `${fill(ph.v(D.COMBO_LEADS, "cl" + k), { X: cb.x.tile.name, Y: cb.y.tile.name, N: cb.def.name })} ${cb.def.symbol} ${fill(ph.v(D.COMBO_TONES[cb.tone], "ct" + k), { G: cb.def.good, B: cb.def.bad })}`;
const verseOf = (c, ph) => ph.v(D.TILE_VERSES[c.tile.id][c.reversed ? "R" : "U"], "verse" + c.tile.id);
const epithetOf = (c, ph) => ph.v(D.EPITHETS[c.tile.id][c.reversed ? "R" : "U"], "ep" + c.tile.id);
const splitVerse = v => { const i = v.indexOf(". "); return i < 0 ? [v, ""] : [v.slice(0, i + 1), v.slice(i + 2)]; };
const withJosa = (word, type) => josa(word, type).slice(word.length);
// 동사 어간 뒤 "니/으니": 받침 없으면 "니", 받침 있으면 "으니" (예: 누르니, 가로막으니)
const niAfter = stem => { const c = stem.charCodeAt(stem.length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0 ? "으니" : "니"; };
// 관계의 종류와 좋고 나쁨에 맞는 짧은 어구
function relStem(r, ph, salt) {
  const key = r.score === 0 ? "still" : r.flipped || r.type === "ctl" ? (r.score > 0 ? "tame" : r.flipped ? "rev" : "ctl")
    : r.type === "gen" ? (r.score > 0 ? "gen" : "drag") : (r.score > 0 ? "same" : "sink");
  return fill(ph.v(D.TILE_REL[key], salt), { A: r.A.tile.name, B: r.B.tile.name });
}
// 특별한 상: 몇 개가 나와도 한 문장
function comboSentence(combos, ph) {
  if (!combos.length) return null;
  const tail = combos.every(c => c.tone === "up") ? combos[0].def.good : combos.every(c => c.tone === "down") ? combos[0].def.bad : ph.v(D.COMBO_MIXED_TAIL, "cmt");
  if (combos.length === 1) { const cb = combos[0]; return fill(ph.v(D.COMBO_SHORT, "cs"), { X: cb.x.tile.name, Y: cb.y.tile.name, N: cb.def.name, TAIL: tail }); }
  const list = combos.map(cb => `${josa(cb.x.tile.name, "과")} ${josa(cb.y.tile.name, "은")} '${cb.def.name}'${withJosa(cb.def.name, "을")}`).join(", ");
  return `${ph.v(D.COMBO_JOIN, "cj")}${list} 이루니, ${tail}`;
}
/** 판 읽기: 패를 한 번에 펼치고, 두드러진 기운·가장 크게 돕는 관계·가장 크게 막는 관계·판의 결만 짧게 */
function tileRead(cards, relations, combos, ph, W) {
  const labels = cards.map(c => `${epithetOf(c, ph)} ${c.tile.name}`);
  const s1 = fill(ph.v(D.TILE_LIST, "tl"), { W, LIST: labels.join(", ") });
  const cnt = {}; for (const c of cards) cnt[c.tile.element] = (cnt[c.tile.element] || 0) + 1;
  const top = Math.max(...Object.values(cnt));
  const dom = top >= 2 && Object.values(cnt).filter(v => v === top).length === 1 ? Object.keys(cnt).find(e => cnt[e] === top) : null;
  const best = relations.reduce((b, r) => (r.score > 0 && (!b || r.score > b.score) ? r : b), null);
  const worst = relations.reduce((b, r) => (r.score < 0 && (!b || r.score < b.score) ? r : b), null);
  const chosen = [best, worst].filter(Boolean);
  if (!chosen.length && relations.length) chosen.push(relations[0]);
  const stems = chosen.map((r, k) => relStem(r, ph, "tr" + k));
  const relPart = stems.join("고 ");
  const s2 = !relPart ? null : dom ? `${relPart}${niAfter(relPart)}, ${fill(ph.v(D.TILE_DOM, "td"), { E: elName(dom) })}.` : relPart + ph.v(D.TILE_REL_END, "te");
  const sum = relations.reduce((a, r) => a + r.score, 0) + combos.reduce((a, c) => a + c.score, 0);
  const rc = cards.filter(c => c.reversed).length;
  const mood = sum >= 2 || (sum > 0 && rc <= cards.length / 2) ? "bright" : sum <= -2 || (sum < 0 && rc >= cards.length / 2) ? "heavy" : "mixed";
  const parts = [s1, s2, ph.v(D.TILE_SUM[mood], "ts"), comboSentence(combos, ph)].filter(Boolean);
  return { text: parts.join(" "), labels, mood };
}
/** 뜻풀이: 패마다 시구의 첫 문장, 마지막에 가장 중요한 패(keyIdx)의 당부 하나 */
function meaningOfBoard(cards, roles, ph, keyIdx) {
  const verses = cards.map(c => verseOf(c, ph));
  const lines = cards.map((c, i) => fill(ph.v(D.MEANING_LEAD, "mlead" + i), { R: roles[i], T: c.tile.name }) + splitVerse(verses[i])[0]);
  const adv = splitVerse(verses[keyIdx])[1];
  if (adv) lines.push(ph.v(D.MEANING_ADVICE, "madv") + adv);
  return { text: lines.join(" "), verses };
}
const disp = t => `${t.name}(${t.hanja})`;
const meaningOf = c => (c.reversed ? c.tile.reversed : c.tile.upright);
const adviceOf = c => (c.reversed ? c.tile.caution : c.tile.advice);
const countsOf = (cards, extra) => {
  const m = {};
  for (const c of cards) m[c.tile.element] = (m[c.tile.element] || 0) + 1;
  if (extra) m[extra] = (m[extra] || 0) + 1;
  return m;
};

// =====================================================================
// 기간 운세: daily(2) · weekly(3) · monthly(4) · yearly(5)
// =====================================================================
/**
 * readFortune(period, picks, { profile, relationship, door, date, debug })
 * period = "daily" | "weekly" | "monthly"
 * profile = { name, gender: "M"|"F", birth: {calendar, year, month, day, leap?, hour?, minute?} }
 * relationship = "single" | "crush" | "dating" | "breakup" | "married" (패를 뽑은 뒤 매번 물음)
 * door = 1~5 (결과에는 드러나지 않음), date = "YYYY-MM-DD" (기본 오늘)
 * recent = 최근 본 점괘들의 usedPhrases를 모은 배열 (선택). 그 문장들을 되도록 피해서 고름
 * profile이 없으면 패만으로 본 종합운을 돌려줌
 */
export function readFortune(period, picks, options = {}) {
  if (!["daily", "weekly", "monthly"].includes(period)) throw Error("period는 daily, weekly, monthly 중 하나 (한 해 운세는 readSaju 안에 있음)");
  return readPeriod(period, picks, options, {});
}
function readPeriod(period, picks, options, ext) {
  const P0 = D.PERIODS[period];
  // ext.word가 있으면 '올해' 대신 그 말로 (내년 미리 보기)
  const P = ext.word ? { ...P0, topic: josa(ext.word, "은"), word: ext.word } : P0;
  const PNOUN = ext.word || D.PERIOD_NOUN[period], PWORD = ext.word || D.PERIOD_WORD[period];
  const cards = normalizePicks(picks, P.count, period);
  const key = makeKey(picks);
  const date = checkDate(options.date || todayKST());
  const { profile, debug } = options;
  const saju = profile ? checkProfile(profile) : null;
  const door = saju ? checkDoor(options.door) : null;
  const rel = saju ? checkRelationship(options.relationship) : null;
  const seed = key + "|" + (saju ? profile.name + saju.text + date + rel : date);
  const ph = makePicker(seed, options.recent);
  const year = ext.year || Number(date.slice(0, 4));
  const yearP = S.yearPillarOf(year);
  const title = fill(P.title, { Y: year, G: yearP.hangul });

  // ----- 점수: 패 -----
  const counts = countsOf(cards, door ? D.DOOR_ELEMENTS[door] : null);
  const individual = cards.map(c => (c.reversed ? -2 : 2));
  const relations = cards.slice(1).map((c, i) => relate(cards[i], c, counts));
  const combos = findCombos(cards);
  let total = individual.reduce((s, v) => s + v, 0) + relations.reduce((s, r) => s + r.score, 0) + combos.reduce((s, c) => s + c.score, 0);

  // ----- 점수: 사주 -----
  // 사주가 있으면: 사주 바탕 점수(패와 무관)로 기본 등급을 정하고, 패 점수가 그 등급을 위아래 한 칸까지만 옮김
  let sj = null, gkey, avg, cuts = null, base = null, baseKey = null, tileT = null;
  if (saju) {
    const dm = saju.dayMaster.element;
    const myIdx = saju.forward ? 0 : cards.length - 1;
    const my = cards[myIdx], myGod = tenGod(dm, my.tile.element);
    const yongCards = cards.filter(c => c.tile.element === saju.yongsin);
    const giCount = saju.gisin ? cards.filter(c => c.tile.element === saju.gisin).length : 0;
    const energy = ext.energy || S.periodEnergy(period, date);
    const dw = S.currentDaewoon(saju, date);
    const dwEl = dw ? dw.element : S.STEM_ELEMENT[saju.pillars.month.stem];
    const doorEl = D.DOOR_ELEMENTS[door];
    // 문장(흐름 풀이)에 쓰는 값: 기간·문·대운이 일간을 돕는지
    const flowScore = clamp1(support(dm, energy.element) + support(dm, doorEl) + support(dm, dwEl));
    sj = { dm, myIdx, my, myGod, myScore: D.MYCARD[myGod].score, yongCards, yongScore: yongCards.length ? 1 : 0,
      giHeavy: giCount >= 2, giScore: giCount >= 2 ? -1 : 0, energy, dw, dwEl, doorEl, flowScore,
      doorScore: support(dm, doorEl) };
    // 사주 바탕: 기간 기운과 대운이 용신인지 기신인지 (패를 뽑기 전에 정해짐)
    base = D.SAJU_BASE.PERIOD * yongGi(saju, energy.element) + D.SAJU_BASE.DAEWOON * yongGi(saju, dwEl);
    baseKey = gradeOf(base, D.SAJU_CUTS);
    // 패 점수: 패끼리의 점수 + 패와 사주가 맞물리는 점수(나의 패 십신, 용신 패, 기신 패 2장, 들어온 문)
    total += sj.myScore + sj.yongScore + sj.giScore + sj.doorScore;
    const [upAt, downAt] = D.TILE_STEP[cards.length];
    tileT = clamp1(total >= 0 ? D.TILE_SHIFT * total / upAt : D.TILE_SHIFT * total / -downAt);
    gkey = shiftGrade(baseKey, tileT);
    avg = total / cards.length;
  } else {
    avg = total / cards.length;
    cuts = D.GRADE_CUTS_TILES[period];
    gkey = gradeOf(avg, cuts);
  }
  const grade = D.GRADES.find(g => g.key === gkey);

  // ----- 서두 -----
  const intro = [ph.v(D.INTRO_OPENERS.concat(D.INTRO_SEASON[seasonOf(date)]), "o"),
    saju && !ext.skipNameLine ? fill(ph.v(D.NAME_LINE, "nm"), { N: profile.name, B: D.BORN[saju.dayMaster.element] }) : null,
    ph.v(D.INTRO_LINES[period], "l")].filter(Boolean).join(" ");

  // ----- 패 풀이 (역할별) -----
  // 판 읽기(짧게) → 뜻풀이(패마다 한 문장 + 당부 하나)
  const board = tileRead(cards, relations, combos, ph, PNOUN);
  const meaning = meaningOfBoard(cards, P.shortRoles, ph, cards.length - 1);
  const paragraphs = [board.text, meaning.text];

  // ----- 종합 -----
  const sum = [fill(ph.v(grade.lines, "grade"), { T: P.topic })];
  const EDGE = 0.25, gi = GRADE_STEPS.indexOf(gkey);
  // 사주가 있으면: 패가 등급을 옮기지는 못했지만 한쪽으로 기울었을 때. 없으면: 평균이 경계 가까이일 때
  const kept = saju && gkey === baseKey;
  const nearUp = gi > 0 && (saju ? kept && tileT >= D.TILE_LEAN : (gi === 3 ? cuts[2] - avg : cuts[gi - 1] - avg) < EDGE);
  const nearDown = gi < 3 && (saju ? kept && tileT <= -D.TILE_LEAN : avg - cuts[gi] < EDGE);
  if (nearUp) sum.push(ph.v(D.GRADE_EDGE.up, "edge")); else if (nearDown) sum.push(ph.v(D.GRADE_EDGE.down, "edge"));
  if (cards.length >= 4) sum.push(ph.v(D.SUMMARY_ARC[relate(cards[0], cards[cards.length - 1], counts).type], "arc"));
  const rcount = cards.filter(c => c.reversed).length;
  sum.push(fill(ph.v(D.SUMMARY_TURNS[rcount === 0 ? "none" : rcount === cards.length ? "all" : "some"], "turn"), { N: PNOUN }));
  const overall = { text: sum.join(" ") };
  const closingLine = { text: ph.v(D.CLOSING_LINE[gkey === "복" || gkey === "길" ? "bright" : gkey === "흉" ? "steady" : "heavy"], "cline") };

  const result = {
    key, period, date, title,
    grade: { key: grade.key, hanja: grade.hanja, label: `${grade.key}(${grade.hanja})`, tagline: grade.tagline },
    cards: cards.map((c, i) => ({ id: c.tile.id, name: c.tile.name, hanja: c.tile.hanja, element: c.tile.element, reversed: c.reversed, role: P.roles[i], epithet: board.labels[i].slice(0, -c.tile.name.length - 1), verse: meaning.verses[i] })),
    intro, tileRead: { text: board.text }, meaning: { text: meaning.text }, paragraphs, combos: combos.map(c => c.def.name), overall, closingLine,
    shift: baseKey ? { base: baseKey, final: gkey } : null, // 사주 바탕 등급 → 패(마음가짐)가 옮긴 등급
  };

  if (!saju) {
    const cands = [], heavy = heaviestCard(cards, relations), last = cards[cards.length - 1], over = overflowing(cards, null);
    if (heavy) cands.push({ k: "heavy", el: controllerOf(heavy.tile.element), v: { T: heavy.tile.name } });
    if (!last.reversed) cands.push({ k: "support", el: generatorOf(last.tile.element), v: { T: last.tile.name } });
    if (over) cands.push({ k: "over", el: EL[over].gen, v: { GE: elName(over) } });
    if (!cands.length) cands.push({ k: "support", el: generatorOf(last.tile.element), v: { T: last.tile.name } });
    const pickR = cands[hash(seed + "#remedy") % cands.length];
    result.remedy = { element: pickR.el, name: EL[pickR.el].name, reason: pickR.k, text: remedyFill(pickR.el, D.REMEDY_WHY[pickR.k], pickR.v, ph, D.REMEDY_TPL), mission: missionOf(pickR.el, period, ph) };
    result.text = [intro, board.text, meaning.text, overall.text, result.remedy.text, missionLine(result.remedy.mission), closingLine.text].join("\n\n");
    result.usedPhrases = ph.ids;
    if (debug) result.debug = { individual, total, average: Math.round(avg * 100) / 100, relations: relations.map(r => r.score), combos: combos.map(c => c.score) };
    return result;
  }

  // ----- 나의 패 · 돕는 패 -----
  const dm = sj.dm, de = elName(dm);
  const myLines = [fill(ph.v(D.MYCARD_LEAD, "ml"), { T: disp(sj.my.tile) }), fill(ph.v(D.MYCARD[sj.myGod].text, "mg"), { TE: elName(sj.my.tile.element), DE: de })];
  if (sj.yongCards.length) myLines.push(fill(ph.v(D.YONGSIN_LINE, "ys"), { T: sj.yongCards[0].tile.name, YE: elName(saju.yongsin) }));
  if (sj.giHeavy) myLines.push(fill(ph.v(D.GISIN_LINE, "gs"), { GE: elName(saju.gisin) }));
  const myCard = { name: sj.my.tile.name, text: myLines.join(" ") };

  // ----- 금전운 -----
  const PN = PNOUN;
  const jaeEl = EL[dm].ctl, sikEl = EL[dm].gen;
  const jae = cards.filter(c => c.tile.element === jaeEl), sik = cards.filter(c => c.tile.element === sikEl), bi = cards.filter(c => c.tile.element === dm);
  const mScore = jae.reduce((s, c) => s + (c.reversed ? -1 : 1), 0) + sik.reduce((s, c) => s + (c.reversed ? -0.5 : 0.5), 0)
    + (bi.length >= 2 ? -1 : 0) + (sj.energy.element === jaeEl ? 1 : 0) + (sj.dwEl === jaeEl ? 0.5 : 0);
  const mTone = mScore >= 1 ? "good" : mScore <= -1 ? "care" : "even";
  const mi = MONEY.income;
  const income = jae.length ? fill(ph.v(mi[jae[0].reversed ? "jaeR" : "jaeU"], "inc"), { T: jae[0].tile.name })
    : sik.length ? fill(ph.v(mi[sik[0].reversed ? "sikR" : "sikU"], "inc"), { T: sik[0].tile.name })
    : sj.energy.element === jaeEl ? fill(ph.v(mi.energy, "inc"), { P: PWORD }) : ph.v(mi.none, "inc");
  const biR = bi.find(c => c.reversed);
  const mo = MONEY.outflow;
  const outflow = bi.length >= 2 ? ph.v(mo.biMany, "out$") : biR ? fill(ph.v(mo.biR, "out$"), { T: biR.tile.name }) : ph.v(rcount ? mo.loose : mo.calm, "out$");
  const lead2 = (t, opts, salt) => /^(다만|그|또|게다가|이럴|좋을)/.test(t) ? t : ph.v(opts, salt) + t; // 끊기지 않게 이어 주는 말
  const money = { text: [ph.v(D.MONEY_LEAD, "mlead") + fill(ph.v(MONEY.flow[mTone], "mf"), { P: PN }), income, ph.v(D.MONEY_MORE2[mTone], "mm2"),
    lead2(outflow, ["", "그리고 ", "또 "], "mcon1"), lead2(ph.v(MONEY.caution[mTone], "mc"), ["", "그러니 "], "mcon2"),
    fill(ph.v(MONEY.advice, "ma"), { YE: elName(saju.yongsin), ACT: ph.v(MONEY.act[saju.yongsin], "mact") })].join(" ") };

  // ----- 이성운 (전통식) -----
  const starEl = profile.gender === "M" ? jaeEl : controllerOf(dm);
  const star = cards.find(c => c.tile.element === starEl);
  const yb = saju.pillars.year.branch, db = saju.pillars.day.branch, eb = sj.energy.branch;
  const dohwa = S.dohwaOf(yb) === eb || S.dohwaOf(db) === eb;
  const dayRel = S.branchRelation(db, eb);
  const lScore = (star ? (star.reversed ? -1 : 1) : 0) + (sj.energy.element === starEl ? 1 : 0) + (dohwa ? 1 : 0) + (dayRel === "yukhap" ? 1 : dayRel === "chung" ? -1 : 0);
  const lTone = lScore >= 2 ? "bloom" : lScore === 1 ? "warm" : lScore === 0 ? "calm" : "rest";
  // 패(마음)의 인연 신호와 때(배우자 자리)의 신호가 엇갈리면, 두 문장을 따로 늘어놓지 않고 한 흐름으로 이어 줌
  const openSign = dohwa || dayRel === "yukhap", shakySign = dayRel === "chung";
  const bridge = !star && openSign ? "open" : star && star.reversed && openSign ? "rOpen" : star && !star.reversed && shakySign ? "shaky" : null;
  const brRel = D.LOVE_BRIDGE[bridge] ? (D.LOVE_BRIDGE[bridge][rel] ? rel : "unknown") : null;
  // 첫 문장의 분위기도 엇갈림에 맞춤: 때가 열렸으면 너무 가라앉지 않게, 때가 흔들리면 너무 들뜨지 않게
  const lt = (bridge === "open" || bridge === "rOpen") && (lTone === "calm" || lTone === "rest") ? "warm" : bridge === "shaky" && lTone === "bloom" ? "warm" : lTone;
  const loveLines = [ph.v(D.LOVE_LEAD, "llead") + fill(ph.v(LOVE.flow[rel][lt], "lf"), { P: PN }),
    bridge ? ph.v(D.LOVE_BRIDGE[bridge][brRel], "lbr")
      : star ? fill(ph.v(LOVE.star[rel][star.reversed ? "R" : "U"], "ls"), { T: star.tile.name, OP: profile.gender === "M" ? "여인" : "사내" }) : ph.v(LOVE.star[rel].none, "ls")];
  const sign = x => ph.v([LOVE.sign[x][rel]].concat(D.LOVE_SIGN[x][rel] || []).filter(Boolean), "lsg" + x);
  // 엇갈림을 이미 이어 준 경우엔 그 신호 문장을 다시 붙이지 않음 (도화는 open/rOpen에, 충은 shaky에 녹아 있음)
  if (dohwa && bridge !== "open" && bridge !== "rOpen") loveLines.push(sign("dohwa"));
  if (dayRel === "yukhap" && bridge !== "open" && bridge !== "rOpen") loveLines.push(sign("hap"));
  if (dayRel === "chung" && bridge !== "shaky") loveLines.push(sign("chung"));
  const reunion = rel === "breakup" && combos.find(cb => cb.def.ids[0] === 3 && cb.def.ids[1] === 8);
  loveLines.push(ph.v(D.LOVE_MORE2[lt === "bloom" || lt === "warm" ? "good" : "low"], "lm2"));
  if (reunion) loveLines.push(D.LOVE_REUNION[reunion.tone]); // 재회 풀이가 붙으면 그 말이 곧 조언
  else if (bridge) loveLines.push(ph.v(D.LOVE_ADVICE_LEAD, "lalead") + ph.v(D.LOVE_BRIDGE_ACT[bridge === "shaky" ? "shaky" : "open"][brRel], "la"));
  else loveLines.push(ph.v(D.LOVE_ADVICE_LEAD, "lalead") + ph.v(LOVE.action[rel][lTone === "bloom" || lTone === "warm" ? "good" : "low"], "la"));
  const love = { relationship: rel, bridge, signal: { star: star ? (star.reversed ? "R" : "U") : null, dohwa, hap: dayRel === "yukhap", chung: dayRel === "chung" }, text: loveLines.join(" ") };

  // ----- 일 · 도움 · 동료 -----
  const short = (T, T2, el, salt) => { const c = cards.find(x => x.tile.element === el), k = c ? (c.reversed ? "R" : "U") : "none";
    return { text: (c ? fill(ph.v(T[k], salt), { T: c.tile.name }) : ph.v(T.none, salt)) + " " + ph.v(T2[k], salt + "2") }; };
  const career = short(D.CAREER, D.CAREER2, controllerOf(dm), "ca"), help = short(D.HELP, D.HELP2, generatorOf(dm), "he"), peers = short(D.PEERS, D.PEERS2, dm, "pe");

  // ----- 기운의 흐름 (작은 기간은 큰 기간의 기운 위에서 읽음) -----
  const flowLines = [fill(ph.v(D.FLOW_LEAD, "fl"), { P: PWORD, E: D.ENERGY_NOUN[sj.energy.element] }), fill(ph.v(D.FLOW_REL[String(support(dm, sj.energy.element))], "fr"), { DE: de })];
  if (period === "sewoon") {
    if (sj.dw) flowLines.push(fill(ph.v(D.FLOW_BIG.daewoon, "fb"), { E: D.ENERGY_NOUN[sj.dw.element] }), ph.v(D.FLOW_BIG.rel[String(support(dm, sj.dw.element))], "fbr"));
  } else {
    const big = S.periodEnergy(P.big, date);
    flowLines.push(fill(ph.v(D.FLOW_BIG.lead, "fb"), { BW: P.bigWord, E: D.ENERGY_NOUN[big.element] }), ph.v(D.FLOW_BIG.rel[String(support(dm, big.element))], "fbr"));
  }
  flowLines.push(ph.v(D.FLOW_HIDDEN[String(sj.flowScore)], "fh"));
  if (period === "sewoon" && saju.daewoon.list.some(d => d.startYear === year)) flowLines.push(D.DAEWOON_CHANGE);
  const flow = { text: flowLines.join(" ") };

  // ----- 처방 -----
  const cands = [{ k: "yong", el: saju.yongsin, v: {} }];
  const heavyC = heaviestCard(cards, relations);
  if (heavyC) cands.push({ k: "heavy", el: controllerOf(heavyC.tile.element), v: { T: heavyC.tile.name } });
  if (!cards.some(c => c.tile.element === saju.yongsin)) cands.push({ k: "empty", el: saju.yongsin, v: {} });
  const overE = overflowing(cards, saju.gisin);
  if (overE) cands.push({ k: "over", el: EL[overE].gen, v: { GE: elName(overE) } });
  if (support(dm, sj.energy.element) === -1) cands.push({ k: "bridge", el: EL[sj.energy.element].gen, v: { P: PWORD, PE: D.ENERGY_NOUN[sj.energy.element], DE: de } });
  const pickR = cands[hash(seed + "#remedy") % cands.length];
  const remedy = { element: pickR.el, name: EL[pickR.el].name, reason: pickR.k, text: remedyFill(pickR.el, D.REMEDY_WHY[pickR.k], pickR.v, ph, D.REMEDY_TPL), mission: missionOf(pickR.el, period, ph) };

  Object.assign(result, {
    relationship: rel,
    saju: { element: saju.dayMaster.element, yongsin: saju.yongsin, gisin: saju.gisin, hasHour: saju.hasHour }, // 사주 글자는 내보내지 않음
    myCard, money, love, career, help, peers, flow, remedy,
  });

  // ----- 풀이 개편 (하루·한 주·한 달·친구): 전체(남녀) → 칸마다 사랑·돈·일·명예·건강·사람 → 맺음말 순환 -----
  if (period !== "sewoon" || ext.view) { // 세운은 내년·내후년 미리 보기에서만(ext.view)
    const G = profile.gender === "M" ? "M" : "F", PV = { P: PNOUN }, f = t => fill(t, PV);
    const first = PD.TOPIC_ORDER[G][0], tf = (k, t) => fill(k === first ? t : t.replace(/^\{P\|은\} /, ""), PV); // '오늘은'으로 칸마다 시작하지 않게 첫 칸에만
    const sn = t => SENTS(t);
    const GL = { 복: "복(福)", 길: "길(吉)", 흉: "흉(凶)", 화: "화(禍)" };
    const shiftWhy = baseKey && baseKey !== gkey ? fill(PD.SHIFT_WHY[GRADE_STEPS.indexOf(gkey) < GRADE_STEPS.indexOf(baseKey) ? "up" : "down"], { P: PNOUN, B: GL[baseKey] }) : null;
    const gwan = cards.find(c => c.tile.element === controllerOf(dm)), carC = gwan;
    const hTone = sj.giHeavy || (rcount * 2 > cards.length && (gkey === "흉" || gkey === "화")) ? "care" : rcount === 0 && (gkey === "복" || gkey === "길") ? "good" : "even";
    const honorTone = gwan ? (gwan.reversed ? "down" : "up") : gkey === "복" ? "up" : gkey === "화" ? "down" : "even";
    const ms = sn(money.text), ls = sn(love.text);
    const lead = (k, T) => (Array.isArray(T) ? T : [T]).map(t => tf(k, t)); // 다시 열 때 돌아가며 쓸 첫마디들
    const htip = saju.gisin ? fill(PD.HEALTH_TIP, { GE: elName(saju.gisin), TIP: ph.v(D.HEALTH.tip[saju.gisin], "pg-ht") }) : "";
    const parts = {
      money: [lead("money", PD.MONEY_G[mTone][G]), [ms[1], ms[ms.length - 1]].filter(Boolean).join(" ")],
      love: [lead("love", PD.LOVE_G[lt === "bloom" || lt === "warm" ? "good" : "low"][G]), ls.slice(1).join(" ")],
      work: [lead("work", PD.WORK_G[carC ? (carC.reversed ? "R" : "U") : "none"][G]), career.text],
      honor: [lead("honor", PD.HONOR_G[honorTone][G]), ""],
      health: [lead("health", PD.HEALTH_G[hTone][G]), htip],
      people: [lead("people", PD.PEOPLE_G[G]), [sn(help.text)[0], sn(peers.text)[0]].filter(Boolean).join(" ")],
    };
    const RAW = { money: PD.MONEY_G[mTone][G], love: PD.LOVE_G[lt === "bloom" || lt === "warm" ? "good" : "low"][G], work: PD.WORK_G[carC ? (carC.reversed ? "R" : "U") : "none"][G],
      honor: PD.HONOR_G[honorTone][G], health: PD.HEALTH_G[hTone][G], people: PD.PEOPLE_G[G] };
    for (const k of Object.keys(parts)) parts[k].raw = RAW[k];
    const topicLeads = {}, topicBody = {}, topics = {};
    for (const [k, [ls2, body0]] of Object.entries(parts)) {
      let body = body0;
      if (period !== "daily") body = body.replace(/오늘 할 일/g, PNOUN + " 할 일"); // 주·달 운세에 '오늘'이 섞이지 않게
      const st = Math.max(0, ls2.indexOf(tf(k, ph.v(parts[k].raw, "pg-" + k)))); // 처음 열 때의 첫마디: 최근 본 문장은 피해서
      topicLeads[k] = ls2.slice(st).concat(ls2.slice(0, st)); topicBody[k] = body;
      topics[k] = [topicLeads[k][0], body].filter(Boolean).join(" ");
    }
    const ctone = gkey === "복" || gkey === "길" ? "bright" : gkey === "흉" ? "steady" : "heavy";
    result.view = { gender: G, order: PD.TOPIC_ORDER[G], titles: PD.TOPIC_TITLE, shiftWhy,
      // 전체 3~4문장: 등급 한마디(+경계 한마디) + 남녀 한마디(앞 문장이 이미 '오늘은'으로 시작)
      overall: sum.slice(0, nearUp || nearDown ? 2 : 1).join(" ") + " " + fill(ph.v(PD.OVERALL_G[gkey][G], "pg-o").replace(/^\{P\|은\} /, ""), PV),
      topics, topicLeads, topicBody, closings: PD.CLOSE_G[ctone][G].map(f),
      intros: [intro].concat([1, 2].map(i => [ph.v(D.INTRO_OPENERS.concat(D.INTRO_SEASON[seasonOf(date)]), "o" + i), saju && !ext.skipNameLine ? fill(ph.v(D.NAME_LINE, "nm"), { N: profile.name, B: D.BORN[saju.dayMaster.element] }) : null, ph.v(D.INTRO_LINES[period], "l")].filter(Boolean).join(" "))) };
  }

  // ----- 세운 풀이 전용 -----
  if (period === "sewoon") {
    result.health = { text: saju.gisin ? fill(ph.v(D.HEALTH.intro, "hi"), { GE: elName(saju.gisin), TIP: ph.v(D.HEALTH.tip[saju.gisin], "ht") }) + " " + D.HEALTH_MORE[saju.gisin] : ph.v(D.HEALTH.none, "hi") };
    const partner = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].find(b => S.branchRelation(yb, b) === "yukhap");
    const trio = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].find(b => S.branchRelation(yb, b) === "samhap");
    result.helper = { text: [fill(ph.v(D.YEAR_HELPER, "yh"), { A: S.ANIMALS[partner], B: S.ANIMALS[trio] }), D.YEAR_HELPER_KIND[saju.yongsin], ph.v(D.YEAR_HELPER_MEET, "yhm")].join(" ") };
    const hill = cards[2]; // 넘어야 할 고개
    result.caution = { text: [S.branchRelation(yb, yearP.branch) === "chung" ? ph.v(D.YEAR_CAUTION.chung, "yc") : fill(ph.v(D.YEAR_CAUTION.tile, "yc"), { C: adviceOf(hill) }),
      saju.gisin ? D.YEAR_CAUTION_MORE[saju.gisin] : null, ph.v(D.YEAR_CAUTION_PEOPLE, "ycp")].filter(Boolean).join(" ") };
  }

  const sections = [intro, board.text, meaning.text, myCard.text, overall.text, money.text, love.text, career.text, help.text, peers.text];
  if (period === "sewoon") sections.push(result.health.text, result.helper.text, result.caution.text);
  sections.push(flow.text, remedy.text, missionLine(remedy.mission), closingLine.text);
  result.text = sections.join("\n\n");
  result.usedPhrases = ph.ids;
  if (debug) result.debug = { individual, total, average: Math.round(avg * 100) / 100, relations: relations.map(r => ({ type: r.type, flipped: r.flipped, score: r.score })),
    combos: combos.map(c => ({ name: c.def.name, score: c.score })), myCard: sj.myScore, yongsin: sj.yongScore, gisin: sj.giScore, flow: sj.flowScore,
    doorScore: sj.doorScore, base: Math.round(base * 100) / 100, baseGrade: baseKey, tile: Math.round(tileT * 100) / 100,
    door, doorElement: sj.doorEl, energyElement: sj.energy.element, daewoonElement: sj.dwEl, forward: saju.forward, moneyTone: mTone, loveTone: lTone };
  return result;
}

// =====================================================================
// 전체 사주 (입춘마다 한 번) — 패 5장: 지금의 나 · 올해의 바탕 · 올해를 움직이는 힘 · 넘어야 할 고개 · 다가올 길의 열쇠
// 사주 글자(연·월·일·시주, 대운 간지)와 오행 개수는 내보내지 않음: 풀이 문장만
// =====================================================================
const SAJU_ROLES = ["지금의 나", "올해의 바탕", "올해를 움직이는 힘", "넘어야 할 고개", "다가올 길의 열쇠"];
const ageBand = a => a < 13 ? "child" : a < 30 ? "young" : a < 50 ? "mid" : a < 70 ? "late" : "old";
const turnKey = (p, c) => p === c ? "same" : EL[p].gen === c ? "gen" : EL[c].gen === p ? "fed" : EL[p].ctl === c ? "ctl" : "ctld";
const harmonyTone = (card, el) => {
  const e = card.tile.element, harm = e === el || EL[e].gen === el || EL[el].gen === e;
  return !card.reversed && harm ? "bright" : card.reversed && !harm ? "heavy" : "steady";
};
/** readSaju(profile, picks, { relationship, door, date }) — 대운 나이는 패와 무관하게 늘 같고, 패는 현재·다음 대운의 결과 한 해 운세를 바꿈 */
export function readSaju(profile, picks, options = {}) {
  const saju = checkProfile(profile);
  const cards = normalizePicks(picks, 5, "전체 사주");
  const date = checkDate(options.date || todayKST());
  const door = checkDoor(options.door);
  const rel = checkRelationship(options.relationship);
  const dm = saju.dayMaster.element;
  const starGod = profile.gender === "M" ? "jaeseong" : "gwanseong";

  const strong = saju.strong;
  const ph = makePicker(makeKey(picks) + profile.name + saju.text + date, options.recent);
  // 가장 센 십성(일하는 꼴을 정함)
  const GODS = ["bigyeop", "siksang", "jaeseong", "gwanseong", "inseong"];
  const godPow = Object.fromEntries(GODS.map(g => [g, 0]));
  for (const e of ORDER) godPow[tenGod(dm, e)] += saju.power[e];
  const topGod = GODS.reduce((b, g) => (godPow[g] > godPow[b] ? g : b), GODS[0]);
  // 본질은 같되 표현은 고른 패에 따라 두 가지 중 하나
  const two = (a, b, salt) => (b ? ph.v([a, b], salt) : a);
  // 지장간까지 넣은 세기: 0.6 미만이면 '없음', 2.4 이하면 '알맞음', 그 위면 '많음'
  const lvl = x => (x < 0.6 ? "none" : x <= 2.4 ? "some" : "many");
  const jaeP = saju.power[EL[dm].ctl], sikP = saju.power[EL[dm].gen], starP = profile.gender === "M" ? jaeP : saju.power[controllerOf(dm)];
  // 그 기운이 들어오는 대운: 지금 → 다음(가까운 순) → 지난 때 → 없음
  const curDw = S.currentDaewoon(saju, date), curI = curDw ? curDw.order - 1 : -1;
  const peakOf = (T, el) => {
    const L = saju.daewoon.list;
    if (curI >= 0 && L[curI].element === el) return fill(T.now, { A: L[curI].startAge, B: L[curI].endAge });
    const nx = L.find((d, i) => i > curI && d.element === el);
    if (nx) return fill(T.next, { A: nx.startAge, B: nx.endAge });
    return L.some((d, i) => i < curI && d.element === el) ? T.past : T.none;
  };
  const jaeEl = EL[dm].ctl, gwanEl = controllerOf(dm), inEl = generatorOf(dm), starEl = profile.gender === "M" ? jaeEl : gwanEl;
  const bodyKey = jaeP > 2.4 ? (strong ? "strongMany" : "weakMany") : jaeP < 0.6 ? (strong ? "strongFew" : "weakFew") : "mid";
  const spouseGod = tenGod(dm, S.BRANCH_ELEMENT[saju.pillars.day.branch]);
  // 일 · 사업운: 가장 센 기운으로 일하는 꼴을, 채우면 좋은 기운으로 맞는 분야를, 대운으로 오르는 때를
  const workType = { gwanseong: "org", siksang: "craft", jaeseong: strong ? "biz" : "bizCare", inseong: "study", bigyeop: "indep" }[topGod];
  const workEl = { org: gwanEl, craft: EL[dm].gen, biz: jaeEl, bizCare: jaeEl, study: inEl, indep: gwanEl }[workType];
  // 몸의 힘(신강·신약)과 채우면 좋은 기운(용신)을 쉬운 말로
  const r = saju.strengthRatio, strength = { strong, ratio: r,
    text: [(k => two(D.STRENGTH[k], D.STRENGTH_2[k], "str"))(Math.abs(r - 0.5) < 0.06 ? "mid" : strong ? "strong" : "weak"), saju.johu && saju.johu === saju.yongsin ? D.JOHU[saju.johu] : null].filter(Boolean).join(" ") };

  // 대운 (간지 대신 오행 이미지)
  const cur = S.currentDaewoon(saju, date);
  const curIdx = cur ? cur.order - 1 : -1;
  const next = saju.daewoon.list[curIdx + 1] || null;
  const curEl = cur ? cur.element : S.STEM_ELEMENT[saju.pillars.month.stem];
  const nowTone = harmonyTone(cards[0], curEl), keyTone = next ? harmonyTone(cards[4], next.element) : null;
  // 패가 대운에 주는 기울기: 다음 대운에 가장 크게, 멀수록 약하게 (간지·나이는 그대로)
  const tv = (card, de) => { const te = card.tile.element, h = te === de || EL[te].gen === de ? 1 : EL[de].gen === te ? 0.5 : -1; return (h + (card.reversed ? -0.5 : 0.5)) / 1.5; };
  const tiltOf = (k, de) => {
    const near = 0.6 * tv(cards[4], de) + 0.25 * tv(cards[3], de);
    const t = k === 0 ? 0.35 * (tv(cards[1], de) + tv(cards[2], de)) + 0.1 * tv(cards[0], de)
      : k === 1 ? near + 0.15 * tv(cards[0], de) : k === 2 ? 0.5 * near + 0.1 * tv(cards[0], de) : 0.05 * tv(cards[0], de);
    return Math.round(clamp1(t) * 100) / 100;
  };
  const ASPECTS = ["work", "money", "love", "body", "mind"];
  const aspStart = hash(profile.name + saju.text + date) % 5;
  const daewoon = saju.daewoon.list.map((d, i) => {
    const god = tenGod(dm, d.element), k = i - curIdx, label = D.DAEWOON_LABEL[d.element];
    const tense = k < 0 ? "past" : k === 0 ? "current" : k === 1 ? "next" : "later";
    const name = ph.v(D.DW_NAMES[d.element].filter(n => n !== label), "dwn" + i);
    const open = fill(ph.v(D.DW_OPEN[tense], "dwo" + i), { NAME: name });
    const tilt = k >= 0 ? tiltOf(k, d.element) : null;
    let lines;
    if (k < 0) lines = [open + " " + ph.v(D.DW_PAST[god], "dwp" + i)];
    else {
      lines = [open + " " + ph.v(D.DW_GOD_AGE[god][ageBand(d.startAge)], "dwg" + i)];
      const prev = saju.daewoon.list[i - 1];
      if (prev && (k === 1 || k === 2)) lines.push(ph.v(D.DW_TURN[turnKey(prev.element, d.element)], "dwt" + i));
      const asp = ASPECTS[(aspStart + i) % 5];
      if (k <= 1) lines.push(ph.v(D.DW_ASPECT[god][asp], "dwa" + i));
      if (k !== 1) lines.push(ph.v(D.DAEWOON_GROUND[tenGod(dm, S.BRANCH_ELEMENT[d.branch])], "dgr" + i));
      if (god === starGod && k <= 2) lines.push(ph.v(D.DAEWOON_LOVE, "dl" + i));
      if (d.element === saju.yongsin) lines.push(ph.v(D.DAEWOON_YONG, "dy" + i));
      else if (d.element === saju.gisin) lines.push(ph.v(D.DAEWOON_GI, "dgi" + i));
      if (k === 1 && Math.abs(tv(cards[3], d.element)) >= 0.6) lines.push(ph.v(D.DW_TILT.hill[tv(cards[3], d.element) > 0 ? "pos" : "neg"], "dwh"));
      if (k <= 2 && Math.abs(tilt) >= 0.25) lines.push(ph.v(D.DW_TILT[k === 0 ? "now" : k === 1 ? "next" : "far"][tilt > 0 ? "pos" : "neg"], "dwx" + i));
    }
    const out = { order: d.order, label, name, element: d.element, startAge: d.startAge, endAge: d.endAge, startYear: d.startYear, startMonth: d.startMonth,
      current: i === curIdx, next: next ? i === next.order - 1 : false, tone: i === curIdx ? nowTone : next && i === next.order - 1 ? keyTone : null, text: lines.join(" ") };
    if (options.debug) out.influence = tilt;
    return out;
  });
  const nextChange = next ? { age: next.startAge, year: next.startYear, month: next.startMonth, text: fill(D.DAEWOON_NEXT, { AGE: next.startAge, Y: next.startYear, M: next.startMonth }) } : null;

  // 올해의 운세: 입춘부터 다음 입춘까지의 세운 (패 2·3·4번)
  const sy = S.sajuYearOf(date), syP = S.yearPillarOf(sy);
  const energy = { element: S.STEM_ELEMENT[syP.stem], stem: syP.stem, branch: syP.branch };
  const yearFortune = readPeriod("sewoon", picks.slice(1, 4), { profile, relationship: rel, door, date, debug: options.debug, recent: options.recent }, { energy, year: sy, skipNameLine: true });
  yearFortune.from = S.ipchunDate(sy); yearFortune.until = S.ipchunDate(sy + 1);
  const GL = { 복: "복(福)", 길: "길(吉)", 흉: "흉(凶)", 화: "화(禍)" }, sh = yearFortune.shift;
  const yearWhy = sh ? { base: sh.base, final: sh.final, text: fill(SJ.YEAR_WHY[GRADE_STEPS.indexOf(sh.final) < GRADE_STEPS.indexOf(sh.base) ? "up" : GRADE_STEPS.indexOf(sh.final) > GRADE_STEPS.indexOf(sh.base) ? "down" : "same"], { B: GL[sh.base] }) + " " + SJ.YEAR_WHY.rule } : null;

  // ===== 풀이 개편 (docs/계획-풀이개편.md): 정확한 사주 → 공감 → 고칠 것·키울 것 → 주제별 → 올해 → 할매의 편지 =====
  const G = profile.gender === "M" ? "M" : "F", nm = e => SJ.EL_NAME[e], yong = saju.yongsin, gi = saju.gisin;
  const img = SJ.STEM_IMG[saju.pillars.day.stem];
  const hello = SJ.HELLO[G].map(t => fill(t, { IMG: img }));
  // ① 다섯 기운: 겉으로 드러난 여덟(시를 모르면 여섯) 글자의 개수
  const cnt = saju.counts, maxC = Math.max(...ORDER.map(e => cnt[e]));
  const many = maxC >= 3 ? ORDER.filter(e => cnt[e] === maxC) : [], zero = ORDER.filter(e => cnt[e] === 0);
  const andList = arr => arr.map((e, i) => (i < arr.length - 1 ? josa(nm(e), "과") : nm(e))).join(" ");
  const five = { counts: { ...cnt }, chars: saju.hasHour ? 8 : 6, yongsin: yong, gisin: gi,
    text: [`${saju.hasHour ? "여덟" : "여섯"} 글자를 펼쳐 보니 ` + (many.length ? `${josa(andList(many), "이")} ${SJ.NUM_WORD[maxC]}이나 되고, ` : "")
      + (zero.length ? `${josa(andList(zero), "은")} 하나도 없구나.` : many.length ? "빠진 기운은 없구나." : "다섯 기운이 하나도 빠짐없이 놓였구나."),
      many.length ? `${josa(nm(many[0]), "이")} 이리 많으니 ${SJ.FIVE_MANY[many[0]]}` : SJ.FIVE_EVEN,
      zero.length ? "다만 " + zero.slice(0, 2).map(e => SJ.FIVE_NONE[e]).join(" ") : null].filter(Boolean).join(" "),
    yong: [fill(SJ.YONG_LEAD, { YE: nm(yong) }), SJ.YONG_WAY[yong], zero.includes(yong) ? SJ.YONG_IS_EMPTY : zero.length ? fill(SJ.YONG_DIFF, { LE: nm(zero[0]), YE: nm(yong) }) : null].filter(Boolean).join(" ") };
  // ② 타고난 나 · 지나온 길
  const nature2 = { ...SJ.NATURE2[saju.pillars.day.stem][G], strength: strength.text };
  const good = e => e === yong || EL[e].gen === yong, toneOf = e => (good(e) ? "good" : e === gi ? "hard" : "mixed");
  const pd = curIdx >= 1 ? daewoon[curIdx - 1] : null;
  const past = pd ? { name: pd.name, startAge: pd.startAge, endAge: pd.endAge, tone: toneOf(pd.element),
    text: fill(pd.endAge < 20 ? SJ.PAST.child[toneOf(pd.element)] : SJ.PAST[G][toneOf(pd.element)], { A: pd.startAge, B: pd.endAge, NAME: pd.name }) } : null;
  // ③ 키울 것(가장 센 기운) · 고칠 것(넘치는 기운) · 지금 · 앞으로 (마음가짐 = 첫 패, 마지막 패)
  const topEl = abundant(saju);
  const [growL, growT] = SJ.GROW[topEl][G], [fixL, fixT] = SJ.FIX[gi || topEl][G];
  const mood = c => (good(c.tile.element) ? "good" : c.tile.element === gi ? "bad" : "even") + (c.reversed ? "R" : "U");
  const now2 = { mood: mood(cards[0]), text: (cur ? fill(SJ.NOW_LEAD.cur, { DW: daewoon[curIdx].name }) : SJ.NOW_LEAD.before) + " " + fill(SJ.NOW2[mood(cards[0])][G], { T: cards[0].tile.name }) };
  const next2 = { mood: mood(cards[4]), text: next ? fill(SJ.NEXT_LEAD, { A: next.startAge, NAME: daewoon[next.order - 1].name }) + " " + fill(SJ.NEXT2[mood(cards[4])][G], { T: cards[4].tile.name })
    : fill(SJ.NEXT_LAST[G], { T: cards[4].tile.name }) };
  // ④ 주제별
  const topics = {
    love: { text: [SJ.LOVE2[rel === "unknown" ? "single" : rel][G], two(D.LIFE_SPOUSE[spouseGod], D.LIFE_SPOUSE_2[spouseGod], "lsp2"), peakOf(two(D.LIFE_LOVE_PEAK, D.LIFE_LOVE_PEAK_2, "llp2"), starEl)].filter(Boolean).join(" ") },
    money: { text: [SJ.MONEY_LEAD2[G], two(D.LIFE_MONEY[lvl(jaeP)], D.LIFE_MONEY_2[lvl(jaeP)], "lm0"), two(D.LIFE_MONEY_BODY[bodyKey], D.LIFE_MONEY_BODY_2[bodyKey], "lmb"), peakOf(two(D.LIFE_MONEY_PEAK, D.LIFE_MONEY_PEAK_2, "lmp"), jaeEl)].filter(Boolean).join(" ") },
    work: { text: [two(D.LIFE_WORK_TYPE[workType], D.LIFE_WORK_TYPE_2[workType], "lwt"), two(D.LIFE_WORK_FIELD[yong], D.LIFE_WORK_FIELD_2[yong], "lwf"), peakOf(two(D.LIFE_WORK_PEAK, D.LIFE_WORK_PEAK_2, "lwp"), workEl), SJ.WORK_TAIL[G]].filter(Boolean).join(" ") },
    honor: { text: SJ.HONOR2[lvl(saju.power[gwanEl])][G] },
    health: { text: (gi ? fill(SJ.HEALTH2.lead, { GE: nm(gi), TIP: ph.v(D.HEALTH.tip[gi], "h2") }) : SJ.HEALTH2.even) + " " + SJ.HEALTH2.tail[G] },
    people: { text: fill(SJ.PEOPLE2[G], { HP: SJ.HELPER[yong] }) },
  };
  // 주제별 '지금': 칸마다 맡은 패(마음가짐)로 — 사랑·돈·일은 올해 패 셋, 명예·건강·사람은 첫 패·넷째·마지막 패
  const TOPIC_CARD = { love: cards[1], money: cards[2], work: cards[3], honor: cards[0], health: cards[3], people: cards[4] };
  for (const k of Object.keys(topics)) {
    const c = TOPIC_CARD[k], m = mood(c).slice(0, -1);
    topics[k].leads = SJ.TOPIC_LEADS[k];
    topics[k].now = fill(SJ.TOPIC_NOW[k][m], { T: c.tile.name }) + (c.reversed ? " " + SJ.TOPIC_NOW.rev : "");
  }
  // ⑥ 할매의 편지 (다시 열 때마다 다음 것)
  const letter = SJ.LETTER[G].concat([SJ.LETTER3[G]]).map((lines, vi) => lines.map(t => fill(t, { IMG: img, N: profile.name, GROWL: growL,
    PASTL: pd ? fill(SJ.LETTER_PAST[G][vi % 2], { PAST: pd.name }) : cur ? SJ.LETTER_FIRST[G] : SJ.LETTER_PAST.none[G] })).filter(Boolean));
  const daewoonIntro = cur ? null : D.DAEWOON_BEFORE;
  const preface = ph.v(D.DW_PREFACE, "pre");
  const tp = topics;
  const ptype = typeOf(saju);
  const text = [ptype.intro, hello[0], five.text, five.yong, nature2.p, nature2.b, nature2.strength, past && past.text, growL + ": " + growT, fixL + ": " + fixT, now2.text, next2.text, preface, daewoonIntro,
    ...daewoon.map(d => `만 ${d.startAge}~${d.endAge}세 ${d.label}${d.current ? "(지금)" : ""}: ${d.text}`), nextChange && nextChange.text,
    "사랑: " + tp.love.text, "돈: " + tp.money.text, "일: " + tp.work.text, "명예: " + tp.honor.text, "건강: " + tp.health.text, "사람: " + tp.people.text,
    yearFortune.title, yearWhy && yearWhy.text, yearFortune.text, letter[0].join(" ")].filter(Boolean).join("\n\n");
  return {
    title: fill(D.SAJU_TITLE, { N: profile.name }), date, sajuYear: sy, nextAvailable: S.nextSajuDate(date), relationship: rel, gender: G,
    ptype, hello, five, nature2, past, grow: { element: topEl, label: growL, text: growT }, fix: { element: gi || topEl, label: fixL, text: fixT }, now2, next2, topics, yearWhy, letter,
    daewoon: { startAge: saju.daewoon.list[0].startAge, preface, before: daewoonIntro, list: daewoon },
    nextChange, yearFortune,
    cards: cards.map((c, i) => ({ id: c.tile.id, name: c.tile.name, hanja: c.tile.hanja, element: c.tile.element, reversed: c.reversed, role: SAJU_ROLES[i],
      verse: i >= 1 && i <= 3 ? yearFortune.cards[i - 1].verse : verseOf(c, ph) })),
    text, usedPhrases: ph.ids.concat(yearFortune.usedPhrases),
  };
}

// =====================================================================
// 궁합 — 패 4장: 나의 마음 · 상대의 마음 · 지금의 인연 · 두 사람의 앞날
// =====================================================================
const WEIGHTS = { lover: { dm: 1, day: 1.5, animal: 0.5, fill: 1, star: 1 }, friend: { dm: 1.5, day: 0.5, animal: 1.5, fill: 1, star: 0 }, work: { dm: 1, day: 0.5, animal: 0.5, fill: 2, star: 0 }, ex: { dm: 1, day: 1.5, animal: 0.5, fill: 1, star: 1 } };
const MAXS = { dm: 2, day: 2, animal: 1, fill: 2, star: 2 };
const abundant = s => ORDER.reduce((b, e) => (s.power[e] > s.power[b] ? e : b), ORDER[0]);
/** readCompatibility(picks, { me, partner, relation: "lover"|"friend"|"work"|"ex"(헤어진 사이), door, date }) — 점수는 돌려주지 않음(debug 제외) */
export function readCompatibility(picks, options = {}) {
  const { me, partner, relation, debug } = options;
  if (!WEIGHTS[relation]) throw Error("relation은 lover, friend, work, ex 중 하나");
  const isEx = relation === "ex";
  const A = checkProfile(me), B = checkProfile(partner);
  if (!partner.name) throw Error("상대 이름이 필요");
  const door = checkDoor(options.door);
  const date = checkDate(options.date || todayKST());
  const cards = normalizePicks(picks, 4, "궁합");
  const key = makeKey(picks);
  const seed = key + "|" + me.name + A.text + partner.name + B.text + relation + date;
  const PN = partner.name, ea = A.dayMaster.element, eb = B.dayMaster.element;
  const ph = makePicker(seed, options.recent);
  const sameSex = me.gender === partner.gender;
  const useStar = (relation === "lover" || isEx) && !sameSex;

  // ----- 타고난 궁합 -----
  const as = A.pillars.day.stem, bs = B.pillars.day.stem;
  let dmK, dmS;
  if (S.stemHap(as, bs)) { dmK = "hap"; dmS = 2; }
  else if (ea === eb) { dmK = "same"; dmS = 1; }
  else if (EL[ea].gen === eb) { dmK = "genMe"; dmS = 1; }
  else if (EL[eb].gen === ea) { dmK = "genYou"; dmS = 1; }
  else if (EL[ea].ctl === eb) { dmK = "ctlMe"; dmS = -1; }
  else { dmK = "ctlYou"; dmS = -1; }
  const dayK = S.branchRelation(A.pillars.day.branch, B.pillars.day.branch) || "none";
  const dayS = { yukhap: 2, samhap: 1, same: 1, chung: -2, wonjin: -1, none: 0 }[dayK];
  const ay = A.pillars.year.branch, by = B.pillars.year.branch;
  const anR = S.branchRelation(ay, by);
  const anK = anR === "yukhap" || anR === "samhap" ? "good" : anR || "none";
  const anS = { good: 1, same: 1, chung: -1, wonjin: -1, none: 0 }[anK];
  const youFill = abundant(B) === A.yongsin, meFill = abundant(A) === B.yongsin, over = A.gisin && A.gisin === B.gisin;
  const fillK = youFill && meFill ? "both" : youFill ? "you" : meFill ? "me" : over ? "over" : null;
  const fillS = { both: 2, you: 1, me: 1, over: -1 }[fillK] || 0;
  let starN = 0;
  if (useStar) {
    const starFor = (g, dmEl) => (g === "M" ? EL[dmEl].ctl : controllerOf(dmEl));
    starN = (eb === starFor(me.gender, ea) ? 1 : 0) + (ea === starFor(partner.gender, eb) ? 1 : 0);
  }
  const w = WEIGHTS[relation];
  const parts = { dm: dmS, day: dayS, animal: anS, fill: fillS, star: starN };
  let num = 0, den = 0;
  for (const k of Object.keys(parts)) { if (k === "star" && !useStar) continue; num += w[k] * parts[k]; den += w[k] * MAXS[k]; }
  const natal = num / den;

  // ----- 지금의 궁합 (패) -----
  const counts = countsOf(cards, D.DOOR_ELEMENTS[door]);
  const hearts = relate(cards[0], cards[1], counts), flowR = relate(cards[2], cards[3], counts);
  const combos = findCombos(cards);
  const tileTotal = cards.reduce((s, c) => s + (c.reversed ? -2 : 2), 0) + hearts.score + flowR.score + combos.reduce((s, c) => s + c.score, 0);
  const tileN = clamp1(tileTotal >= 0 ? D.TILE_SHIFT * tileTotal / D.COMPAT_TILE_STEP[0] : D.TILE_SHIFT * tileTotal / -D.COMPAT_TILE_STEP[1]);
  const energy = S.periodEnergy("daily", date);
  const flowScore = clamp1(support(ea, energy.element) + support(ea, D.DOOR_ELEMENTS[door]));
  // 바탕: 타고난 궁합 + 그날 흐름으로 기본 등급 → 패 점수가 위아래 한 칸까지만 옮김
  const base = 0.6 * natal + 0.05 * flowScore;
  const cuts = D.COMPAT_BASE_CUTS[(relation === "lover" || isEx) && sameSex ? relation + "Same" : relation];
  const baseKey = gradeOf(base, cuts);
  const gkey = shiftGrade(baseKey, tileN);
  const grade = (isEx ? D.EX_GRADES : D.COMPAT_GRADES).find(g => g.key === gkey);

  // ----- 문장 -----
  const intro = [fill(isEx ? ph.v(D.EX_INTRO, "exi") : D.COMPAT_INTRO, { N: me.name, PN }), fill(ea === eb ? D.COMPAT_NATURES_SAME : D.COMPAT_NATURES, { B1: D.BORN[ea], B2: D.BORN[eb], PN })].join(" ");
  const natalTexts = [
    { topic: "본래 기운", text: fill(D.COMPAT_DM[dmK], { EA: elName(ea), EB: elName(eb), PN }) },
    { topic: "마음 자리", text: (isEx ? D.EX_DAYBRANCH : D.COMPAT_DAYBRANCH)[dayK] },
    { topic: "띠", text: fill(D.COMPAT_ANIMAL[anK], { A: S.ANIMALS[ay], B: S.ANIMALS[by] }) },
  ];
  if (fillK) natalTexts.push({ topic: "서로 채우는 기운", text: fill(D.COMPAT_FILL[fillK], { PN, YE: elName(fillK === "you" ? A.yongsin : B.yongsin), GE: elName(A.gisin || ea) }) });
  if (useStar && starN) natalTexts.push({ topic: "배우자의 별", text: (isEx ? D.EX_STAR : D.COMPAT_STAR)[starN === 2 ? "both" : "one"] });
  if (relation === "work") natalTexts.push({ topic: "일의 자리", text: fill(D.COMPAT_WORK[tenGod(ea, eb)], { PN }) });

  const [c1, c2, c3, c4] = cards;
  // 판 읽기: 네 자리를 한 문장에 펼치고, 두 마음의 관계와 앞날의 흐름을 한 문장으로
  const L = cards.map(c => `${epithetOf(c, ph)} ${c.tile.name}`);
  const boardText = [fill(ph.v(isEx ? D.EX_LIST : D.COMPAT_LIST, "clist"), { L1: L[0], L2: L[1], L3: L[2], L4: L[3], PN }),
    `${relStem(hearts, ph, "chr")}고 ${relStem(flowR, ph, "cfr")}${ph.v(D.TILE_REL_END, "cte")}`, comboSentence(combos, ph)].filter(Boolean).join(" ");
  const cmeaning = meaningOfBoard(cards, isEx ? ["남아 있는 네 마음", `${PN}에게 남은 마음`, "끊어진 자리", "다시 이어질 길"] : ["네 마음", `${PN}의 마음`, "지금의 인연", "두 사람의 앞날"], ph, 3);

  let money = null;
  if (relation === "lover") {
    const jaeA = EL[ea].ctl, jaeB = EL[eb].ctl;
    const you = eb === jaeA || EL[eb].gen === jaeA, mine = ea === jaeB || EL[ea].gen === jaeB;
    money = { text: fill(D.COMPAT_MONEY[you && mine ? "both" : you ? "you" : mine ? "me" : ea === eb ? "same" : "none"], { PN }) };
  }
  const tone3 = gkey === "복" || gkey === "길" ? "good" : gkey === "흉" ? "mid" : "low";
  const advice = { text: ph.v((isEx ? D.EX_ADVICE : D.COMPAT_ADVICE[relation])[tone3], "ad") };
  const again = isEx ? { text: ph.v(D.EX_AGAIN[tone3], "ag") } : null; // 헤어진 사이: 재물 궁합 대신 '다시 만난다면'
  const gline = grade.lines ? ph.v(grade.lines, "gl") : ph.v([grade.line].concat(D.COMPAT_GRADE_LINES[gkey] || []), "gl");
  const closingLine = { text: ph.v((isEx ? D.EX_CLOSING : D.COMPAT_CLOSING)[tone3], "cline") };
  const ya = A.yongsin, yb = B.yongsin;
  const rc = [];
  if (!isEx && ya === yb) rc.push({ k: "both", el: ya, v: {} });
  const hv = heaviestCard(cards, [hearts, null, flowR]);
  if (hv) rc.push({ k: "heavy", el: controllerOf(hv.tile.element), v: { T: hv.tile.name } });
  rc.push({ k: "mine", el: ya, v: {} });
  const rp = isEx ? rc.find(x => x.k === "mine") : rc[hash(seed + "#remedy") % rc.length];
  const remedy = { element: rp.el, name: EL[rp.el].name, reason: rp.k,
    text: isEx ? remedyFill(rp.el, D.REMEDY_WHY.yong, {}, ph, D.EX_REMEDY_TPL) : remedyFill(rp.el, D.COMPAT_REMEDY_WHY[rp.k], rp.v, ph, D.COMPAT_REMEDY_TPL),
    mission: isEx ? missionOf(rp.el, "daily", ph) : { label: "함께 지킬 일", text: ph.v(D.COMPAT_MISSION[rp.el], "mis") } };

  const result = {
    key, relation, relationLabel: isEx ? "헤어진 사이" : D.COMPAT_RELATIONS[relation], date,
    grade: { key: grade.key, label: grade.label },
    cards: cards.map((c, i) => ({ id: c.tile.id, name: c.tile.name, hanja: c.tile.hanja, element: c.tile.element, reversed: c.reversed, role: (isEx ? D.EX_ROLES : D.COMPAT_ROLES)[i], epithet: L[i].slice(0, -c.tile.name.length - 1), verse: cmeaning.verses[i] })),
    people: { me: { name: me.name, element: ea }, partner: { name: PN, element: eb } },
    intro, natal: natalTexts, tileRead: { text: boardText }, meaning: { text: cmeaning.text }, combos: combos.map(c => c.def.name), money, again, advice,
    summary: { text: gline }, remedy, closingLine,
  };
  result.text = [intro, ...natalTexts.map(n => n.text), boardText, cmeaning.text, money && money.text, again && again.text, advice.text, gline, remedy.text, missionLine(remedy.mission), closingLine.text].filter(Boolean).join("\n\n");

  // ----- 풀이 개편 화면: 전체(보는 사람 남녀) → 맞물리는 법 → 판 읽기 → 다섯 칸 → 함께 할 일 → 맺음말 -----
  {
    const G = me.gender === "F" ? "F" : "M", rk = isEx ? "ex" : relation, V = { N: me.name, PN };
    const f = t => fill(t, V);
    const rot = (k, arr) => { // 처음 열 때 첫마디는 최근 본 문장을 피해서, 다시 열면 다음 것
      const ls = arr.map(f), st = Math.max(0, ls.indexOf(f(ph.v(arr, "cv-" + k))));
      return ls.slice(st).concat(ls.slice(0, st));
    };
    const dayG = ["yukhap", "samhap", "same"].includes(dayK) ? "good" : dayK === "chung" || dayK === "wonjin" ? "hard" : "plain";
    const dmG = dmK === "same" ? "same" : dmK === "ctlMe" || dmK === "ctlYou" ? "clash" : "soft";
    const nt = k => (natalTexts.find(x => x.topic === k) || {}).text;
    const care = fillK ? fill(D.COMPAT_FILL[fillK], { PN, YE: elName(fillK === "you" ? A.yongsin : B.yongsin), GE: elName(A.gisin || ea) })
      : ya && yb ? fill(ya === yb ? CD.C_CARE_YONG_SAME : CD.C_CARE_YONG, { PN, YA: elName(ya), YB: elName(yb) }) : "";
    const leads = {
      heart: rot("h", isEx ? CD.EX_HEART[dayG] : CD.C_HEART[dayG][G]),
      talk: rot("t", isEx ? CD.EX_TALK[dmG] : CD.C_TALK[dmG][G]),
      life: rot("l", isEx ? CD.EX_LIFE[tone3] : CD.C_LIFE[rk][tone3]),
      future: rot("f", isEx ? CD.EX_FUTURE[tone3] : CD.C_FUTURE[tone3][G]),
      care: rot("c", isEx ? CD.EX_CARE[G] : CD.C_CARE[G]),
    };
    const body = {
      heart: [nt("마음 자리"), nt("배우자의 별"), nt("일의 자리")].filter(Boolean).join(" "),
      talk: (isEx ? CD.EX_TALK_TIP : CD.C_TALK_TIP)[dmG],
      life: isEx ? again.text : relation === "lover" ? money.text : CD.C_LIFE_BODY[relation][tone3],
      future: [nt("띠"), advice.text].filter(Boolean).join(" "),
      care: isEx ? "" : care,
    };
    const topics = {};
    for (const k of CD.C_ORDER) topics[k] = [leads[k][0], body[k]].filter(Boolean).join(" ");
    const gl = (isEx ? D.EX_GRADES : D.COMPAT_GRADES);
    const baseLabel = (gl.find(g => g.key === baseKey) || grade).label;
    const ov = (isEx ? CD.EX_OVERALL : CD.C_OVERALL)[tone3][G];
    result.view = {
      gender: G, order: CD.C_ORDER, titles: CD.C_TITLE[rk],
      intros: rot("i", isEx ? CD.EX_INTRO2 : CD.C_INTRO),
      overall: gline + " " + f(ph.v(ov, "cv-o")),
      shiftWhy: baseKey === gkey ? null : fill(CD.C_SHIFT[GRADE_ORDER.indexOf(gkey) > GRADE_ORDER.indexOf(baseKey) ? "up" : "down"], { B: baseLabel }),
      mesh: [fill(ea === eb ? D.COMPAT_NATURES_SAME : D.COMPAT_NATURES, { B1: D.BORN[ea], B2: D.BORN[eb], PN }), nt("본래 기운")].join(" "),
      topics, topicLeads: leads, topicBody: body,
      closings: rot("cl", isEx ? D.EX_CLOSING[tone3].concat(CD.EX_CLOSE_MORE[tone3]) : D.COMPAT_CLOSING[tone3]).slice(0, 3),
    };
  }
  result.usedPhrases = ph.ids;
  if (debug) result.debug = { natal: Math.round(natal * 1000) / 1000, parts, sameSex, useStar, tileTotal, tile: tileN, flow: flowScore, base: Math.round(base * 1000) / 1000, baseGrade: baseKey, door, doorElement: D.DOOR_ELEMENTS[door] };
  return result;
}

// 기존 fortune-loader.js와 같은 사용법
export class FortuneLibrary {
  async get(period, picks, options) {
    const r = readFortune(period, picks, options);
    return { ...r, individual: r.paragraphs, interactions: [], summary: r.overall.text };
  }
}

// =====================================================================
// 내년 운 미리 보기 — 패 3장, 다음 입춘부터의 한 해를 예고편처럼 (행운 처방 없음)
// =====================================================================
const SENTS = t => String(t).split(/(?<=[.?!])\s+/).map(x => x.trim()).filter(Boolean);
/** readNextYear(profile, picks(3장), { relationship, date, recent }) */
export function readNextYear(profile, picks, options = {}) {
  const saju = checkProfile(profile);
  const date = checkDate(options.date || todayKST());
  const off = options.offset === 2 ? 2 : 1, W = off === 2 ? "내후년" : "내년"; // 2면 내후년 미리 보기 (초 5개)
  const sy = S.sajuYearOf(date) + off, syP = S.yearPillarOf(sy), from = S.ipchunDate(sy);
  const energy = { element: S.STEM_ELEMENT[syP.stem], stem: syP.stem, branch: syP.branch };
  const r = readPeriod("sewoon", picks, { profile, relationship: checkRelationship(options.relationship), door: null, date: from, recent: options.recent, debug: options.debug }, { energy, year: sy, skipNameLine: true, word: W, view: true });
  const ph = makePicker(makeKey(picks) + profile.name + saju.text + date + "next" + off, options.recent);
  const ny1 = t => String(t || "").replace(/올해는/g, "내년은").replace(/올해가/g, "내년이").replace(/올해를/g, "내년을").replace(/올해/g, "내년").replace(/내년 (너를|힘들|막힐|막히는|가장|건강)/g, "내년에 $1");
  const ny = t => (off === 2 ? ny1(t).replace(/내년/g, "내후년").replace(/초 세 개/g, "초 다섯 개") : ny1(t));
  const first = (t, n) => SENTS(ny(t)).slice(0, n).join(" ");
  const lead = (k, t) => ny(ph.v(D.NEXT_LEAD[k], "nl" + k)) + " " + t;
  const intro = fill(ny(ph.v(D.NEXT_INTRO, "ni")), { N: profile.name });
  const flow1 = SENTS(ny(r.flow.text));
  const overall = { text: lead("overall", [first(r.overall.text, 2), flow1[0], flow1.find(x => /대운이 바뀌는/.test(x))].filter(Boolean).join(" ")) };
  const money = { text: lead("money", first(r.money.text, 2)) };
  const love = { text: lead("love", first(String(r.love.text).replace(/^[^,.]{0,12}(보면|보니), /, ""), 2)) };
  const work = { text: lead("work", [first(r.career.text, 1), first(r.help.text, 1)].join(" ")) };
  const helper = { text: first(r.helper.text, 2) }, caution = { text: first(r.caution.text, 1) };
  const closing = ny(ph.v(D.NEXT_CLOSING, "nc"));
  const title = `${sy}년 ${syP.hangul}년 미리 보기`;
  const text = [intro, overall.text, money.text, love.text, work.text, helper.text, caution.text, closing].join("\n\n");
  // ----- 풀이 개편: 큰 흐름(남녀) → 판 읽기 → 칸마다(성별 순서, 짧게) → 넘어야 할 고개 → 맺음말 (다시 열 때 순환) -----
  const rotA = (k, arr) => { const nf = t => fill(ny(t), { N: profile.name }), ls = arr.map(nf), st = Math.max(0, ls.indexOf(nf(ph.v(arr, "nv-" + k)))); return ls.slice(st).concat(ls.slice(0, st)); }; // 이름은 바꾼 뒤에 넣음 (이름이 '올해'여도 그대로)
  const w0 = r.view, dwLine = flow1.find(x => /대운이 바뀌는/.test(x));
  const body1 = (k, t) => k === "people" ? first(r.helper.text, 1) : SENTS(ny(t)).slice(0, 1).join(" "); // 예고편이라 칸마다 한 문장만 (사람 칸은 그해 귀인)
  const view = { gender: w0.gender, order: w0.order, titles: w0.titles, shiftWhy: w0.shiftWhy ? ny(w0.shiftWhy) : null,
    overall: [ny(w0.overall), dwLine].filter(Boolean).join(" "),
    topicLeads: Object.fromEntries(w0.order.map(k => [k, w0.topicLeads[k].map(ny)])),
    topicBody: Object.fromEntries(w0.order.map(k => [k, body1(k, w0.topicBody[k])])),
    caution: caution.text, tileRead: ny(r.tileRead.text), meaning: ny(r.meaning.text),
    intros: rotA("i", D.NEXT_INTRO), closings: rotA("c", D.NEXT_CLOSING).slice(0, 3) };
  view.topics = Object.fromEntries(w0.order.map(k => [k, [view.topicLeads[k][0], view.topicBody[k]].filter(Boolean).join(" ")]));
  return { ...(options.debug ? { debug: r.debug } : {}), view, title, year: sy, from, until: S.ipchunDate(sy + 1), date, relationship: r.relationship, grade: r.grade, intro, overall, money, love, work, helper, caution, closing,
    offset: off, cards: r.cards.map(c => ({ ...c, role: [W + "의 바탕", W + "을 움직이는 힘", "넘어야 할 고개"][r.cards.indexOf(c)] })), text, usedPhrases: r.usedPhrases.concat(ph.ids) };
}

// =====================================================================
// 파하고 다시 봤을 때 할매의 말씀 (할매의 한 줄 대신)
// =====================================================================
const GRADE_ORDER = ["화", "흉", "길", "복"];
/** rerollWords(앞 등급, 새 등급, 이름, 몇 번째 풀이인지(2부터), 씨앗) → { category, one, two, again, three, text } */
export function rerollWords(prevKey, nextKey, name, nth = 2, seed = "") {
  const a = GRADE_ORDER.indexOf(prevKey), b = GRADE_ORDER.indexOf(nextKey);
  if (a < 0 || b < 0) throw Error("등급은 화·흉·길·복 중 하나");
  const d = b - a;
  // 흉→화처럼 앞서도 그늘이었는데 더 기운 때는 따로 (볕을 기억하라는 말이 맞지 않으므로)
  const category = d >= 2 ? "bigUp" : d === 1 ? "up" : d === 0 ? (b >= 2 ? "sameGood" : "sameBad") : d === -1 ? (a <= 1 ? "downDark" : "down") : "bigDown";
  const ph = makePicker("reroll|" + seed + "|" + prevKey + nextKey + "|" + nth + "|" + name);
  const one = ph.v(D.REROLL_ONE, "r1"), two = ph.v(D.REROLL_TWO, "r2");
  const again = nth >= 3 ? ph.v(D.REROLL_AGAIN, "r0") : null;
  const three = fill(ph.v(D.REROLL_THREE[category], "r3"), { N: name });
  return { category, one, two, again, three, text: [one, two, again, three].filter(Boolean).join(" ") };
}

