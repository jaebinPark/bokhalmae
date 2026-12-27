// 삼신할매 12신목 로또 추출 엔진 V3 (docs/계획-로또V3.md, 모바일 문서 「목패 로또번호 추출 엔진 설계서 V3.0」)
// - 이용자가 고른 운명패 3개(고른 순서 · 바로/거꾸로)로 1~45 중 서로 다른 숫자 6개 × 5게임을 뽑음
// - 패 12개 × 바로/거꾸로 = 24속성. 고른 순서마다 맡는 일이 다름:
//   1번째 패 → 홀수 개수, 2번째 패 → 합계 구간, 3번째 패 → 가장 작은 번호 하한 · 가장 큰 번호 상한
// - 조건을 만족하는 조합 안에서 공평하게(균등) 무작위로 뽑음. 점수·가중치·과거 당첨번호는 쓰지 않음
// - 어떤 조건도 당첨 확률을 바꾸지 않음. 조건은 패의 뜻을 숫자에 담는 재미일 뿐

// ---------- 24속성 (설계서 5장 표 그대로. 숫자 조정은 여기서만) ----------
// odd: 홀수 개수(나머지는 짝수) · band: 합계 구간 번호(SUM_BANDS) · lo: 가장 작은 번호 ≥ lo · hi: 가장 큰 번호 ≤ hi
export const LOTTO_ATTRS = {
  1: { tile: 1, rev: false, mean: "순조로움·흐름", odd: 3, band: 1, lo: 1, hi: 45 },
  2: { tile: 1, rev: true, mean: "정체·역류", odd: 2, band: 0, lo: 4, hi: 42 },
  3: { tile: 2, rev: false, mean: "상승·도약", odd: 4, band: 3, lo: 7, hi: 45 },
  4: { tile: 2, rev: true, mean: "추락·좌절", odd: 2, band: 0, lo: 1, hi: 39 },
  5: { tile: 3, rev: false, mean: "인연·화합", odd: 3, band: 2, lo: 4, hi: 45 },
  6: { tile: 3, rev: true, mean: "단절·갈등", odd: 1, band: 1, lo: 7, hi: 42 },
  7: { tile: 4, rev: false, mean: "집중·의지", odd: 5, band: 2, lo: 7, hi: 39 },
  8: { tile: 4, rev: true, mean: "고집·집착", odd: 1, band: 0, lo: 4, hi: 39 },
  9: { tile: 5, rev: false, mean: "균형·완성", odd: 3, band: 1, lo: 1, hi: 45 },
  10: { tile: 5, rev: true, mean: "불균형·혼란", odd: 4, band: 3, lo: 1, hi: 42 },
  11: { tile: 6, rev: false, mean: "성장·탄생", odd: 4, band: 2, lo: 4, hi: 45 },
  12: { tile: 6, rev: true, mean: "소멸·쇠퇴", odd: 2, band: 0, lo: 1, hi: 39 },
  13: { tile: 7, rev: false, mean: "직관·통찰", odd: 3, band: 2, lo: 4, hi: 42 },
  14: { tile: 7, rev: true, mean: "현혹·착각", odd: 5, band: 1, lo: 1, hi: 42 },
  15: { tile: 8, rev: false, mean: "순환·시작", odd: 3, band: 1, lo: 1, hi: 45 },
  16: { tile: 8, rev: true, mean: "반복·정체", odd: 2, band: 1, lo: 4, hi: 42 },
  17: { tile: 9, rev: false, mean: "권위·강인함", odd: 4, band: 3, lo: 7, hi: 45 },
  18: { tile: 9, rev: true, mean: "붕괴·불안", odd: 2, band: 0, lo: 1, hi: 39 },
  19: { tile: 10, rev: false, mean: "성취·정상", odd: 4, band: 3, lo: 7, hi: 45 },
  20: { tile: 10, rev: true, mean: "장애·고립", odd: 3, band: 2, lo: 7, hi: 42 },
  21: { tile: 11, rev: false, mean: "자유·여유", odd: 3, band: 3, lo: 1, hi: 45 },
  22: { tile: 11, rev: true, mean: "방황·낭비", odd: 2, band: 0, lo: 4, hi: 39 },
  23: { tile: 12, rev: false, mean: "변화·돌파", odd: 4, band: 2, lo: 4, hi: 45 },
  24: { tile: 12, rev: true, mean: "충돌·격변", odd: 3, band: 3, lo: 1, hi: 42 },
};
/** 패 번호(1~12)와 방향 → 24속성 번호 */
export const attrOf = (id, reversed) => id * 2 - (reversed ? 0 : 1);
// 합계 구간: 6개 합의 이론 사분위 (설계서). 6개 합은 21~255
export const SUM_BANDS = [[21, 117], [118, 138], [139, 159], [160, 255]];
// 강제 규칙 4개 (보기 좋은 번호용, 각각 전체 조합의 0.3~0.4%만 뺌)
export const RULES = { maxRun: 3, maxPerDecade: 4, maxSameEnd: 3, minAC: 4 };
// 5게임 겹침 규칙: rep = 한 번호가 5게임에 나오는 최대 횟수, share = 두 게임이 함께 갖는 번호 최대 개수. 앞 단계부터, 안 되면 다음 단계
export const SPREAD_STEPS = [{ rep: 2, share: 2 }, { rep: 3, share: 3 }, { rep: 5, share: 5 }];
const TRIES = 4000; // 게임 하나를 단계마다 시도하는 최대 횟수

// ---------- 분석 ----------
const DECADES = [[1, 9], [10, 19], [20, 29], [30, 39], [40, 45]];
/** AC값: 서로 다른 두 번호의 차이(15개) 중 서로 다른 값의 개수 − 5 (0~10) */
export function acValue(g) {
  const d = new Set();
  for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) d.add(Math.abs(g[j] - g[i]));
  return d.size - 5;
}
export function analyze(g) {
  const odd = g.filter(n => n % 2).length, sum = g.reduce((a, b) => a + b, 0);
  let run = 1, maxRun = 1, consec = 0;
  for (let i = 1; i < 6; i++) { if (g[i] - g[i - 1] === 1) { run++; consec++; } else run = 1; maxRun = Math.max(maxRun, run); }
  const ends = {}; g.forEach(n => { ends[n % 10] = (ends[n % 10] || 0) + 1; });
  const zone = DECADES.map(([a, b]) => g.filter(n => n >= a && n <= b).length);
  return { odd, even: 6 - odd, sum, min: g[0], max: g[5], consec, maxRun, sameEnd: Math.max(...Object.values(ends)), zone, zoneMax: Math.max(...zone), ac: acValue(g) };
}
/** 강제 규칙 통과 여부 */
export const passRules = a => a.maxRun <= RULES.maxRun && a.zoneMax <= RULES.maxPerDecade && a.sameEnd <= RULES.maxSameEnd && a.ac >= RULES.minAC;

// ---------- 난수 (치우침 없는 정수) ----------
function makeRandInt(seed) {
  if (seed == null) {
    const c = globalThis.crypto, buf = new Uint32Array(1);
    // 0~n−1: 2^32를 n으로 나눈 나머지 부분은 버리고 다시 뽑아 치우침을 없앰
    return n => { const lim = 4294967296 - (4294967296 % n); for (;;) { c.getRandomValues(buf); if (buf[0] < lim) return buf[0] % n; } };
  }
  // 시험용: 같은 seed면 같은 결과
  let s = typeof seed === "number" ? seed >>> 0 : [...String(seed)].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0, 2166136261);
  const next = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return (t ^ (t >>> 14)) >>> 0; };
  return n => { const lim = 4294967296 - (4294967296 % n); for (;;) { const u = next(); if (u < lim) return u % n; } };
}
/** arr에서 서로 다른 k개를 공평하게 (부분 섞기) */
function pickK(arr, k, randInt) { const a = arr.slice(); for (let i = 0; i < k; i++) { const j = i + randInt(a.length - i); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, k); }

/**
 * 고른 세 패로 조건을 정함. 돌려줌: { attrs, odd, sum:[lo,hi], range:[lo,hi] }
 */
export function lottoCondition(picks) {
  if (!Array.isArray(picks) || picks.length !== 3) throw Error("운명패 3개가 필요");
  // 패 번호는 1~12 정수(숫자), 방향은 true/false(없으면 바로)만 받음. true→1 같은 자동 변환을 막음
  const ids = picks.map(p => (p && typeof p.id === "number" ? p.id : NaN));
  if (new Set(ids).size !== 3 || ids.some(i => !Number.isInteger(i) || i < 1 || i > 12)) throw Error("서로 다른 운명패 1~12번 3개");
  if (picks.some(p => p.reversed !== undefined && typeof p.reversed !== "boolean")) throw Error("패 방향은 바로/거꾸로(true/false)");
  const attrs = picks.map((p, i) => attrOf(ids[i], p.reversed === true));
  const [a1, a2, a3] = attrs.map(k => LOTTO_ATTRS[k]);
  return { attrs, odd: a1.odd, sum: SUM_BANDS[a2.band].slice(), range: [a3.lo, a3.hi] };
}

// 조건 하나에 맞는 조합 하나: 범위 안 홀수에서 odd개 + 짝수에서 나머지를 공평하게 뽑고, 합계·강제 규칙에 안 맞으면 null(다시 뽑기)
// (범위·홀수 개수를 먼저 맞춰 뽑아도, 조건을 만족하는 조합 사이에서는 똑같은 확률)
function makeSampler(odd, c, randInt) {
  const pool = []; for (let n = c.range[0]; n <= c.range[1]; n++) pool.push(n);
  const odds = pool.filter(n => n % 2), evens = pool.filter(n => n % 2 === 0);
  if (odds.length < odd || evens.length < 6 - odd) return null;
  return () => {
    const g = pickK(odds, odd, randInt).concat(pickK(evens, 6 - odd, randInt)).sort((x, y) => x - y);
    const a = analyze(g);
    if (a.sum < c.sum[0] || a.sum > c.sum[1]) return null;
    if (c.rules && !passRules(a)) return null;
    return g;
  };
}
/** 시험용: 부를 때마다 겹침 규칙 없이 조건에 맞는 한 게임을 주는 함수 (공평함 시험에 씀) */
export function gameSampler(picks, opts = {}) {
  const cond = lottoCondition(picks);
  const draw = makeSampler(cond.odd, { rules: true, sum: cond.sum, range: cond.range }, makeRandInt(opts.seed));
  return () => { for (;;) { const g = draw(); if (g) return g; } };
}

/**
 * drawLotto(picks, { seed })
 * picks: 고른 순서대로 [{ id: 1~12, reversed: true/false }, …] 서로 다른 3개
 * 돌려줌: { games: [[6개 오름차순]×5], plan: { attrs, odd, sum, range, step, relaxed }, stats }
 * - step: 5게임 겹침 규칙을 몇 단계(1~3)까지 풀었는지
 * - relaxed: 안전장치를 쓴 경우만 기록 ("rules" 강제 규칙 해제 · "sum±5" · "range±3"). V3 표에서는 쓰이지 않아야 함
 */
export function drawLotto(picks, opts = {}) {
  const cond = lottoCondition(picks);
  const randInt = makeRandInt(opts.seed);
  const tries = opts.tries || TRIES;
  // 안전장치 단계: 0 그대로 → 1 강제 규칙 해제 → 2 합계 ±5 → 3 범위 ±3 (홀짝은 안 바꿈)
  const levelCond = lv => ({
    rules: lv < 1, sum: lv >= 2 ? [cond.sum[0] - 5, cond.sum[1] + 5] : cond.sum,
    range: lv >= 3 ? [Math.max(1, cond.range[0] - 3), Math.min(45, cond.range[1] + 3)] : cond.range,
  });
  const sampler = c => makeSampler(cond.odd, c, randInt);
  const games = [], cnt = {};
  let step = 0, level = 0;
  let draw = sampler(levelCond(0));
  const overlap = (x, y) => x.filter(n => y.includes(n)).length;
  while (games.length < 5) {
    const { rep, share } = SPREAD_STEPS[step];
    let got = null;
    for (let t = 0; draw && t < tries && !got; t++) {
      const g = draw();
      if (!g) continue;
      if (g.some(n => (cnt[n] || 0) >= rep)) continue;
      if (games.some(x => overlap(x, g) > share)) continue;
      if (games.some(x => x.join() === g.join())) continue;
      got = g;
    }
    if (got) { games.push(got); got.forEach(n => { cnt[n] = (cnt[n] || 0) + 1; }); continue; }
    if (step < SPREAD_STEPS.length - 1) { step++; continue; } // 겹침 규칙을 한 단계 풂
    if (level < 3) { level++; draw = sampler(levelCond(level)); continue; } // 안전장치
    throw Error("번호를 다 뽑지 못했구나");
  }
  const relaxed = ["rules", "sum±5", "range±3"].slice(0, level);
  return { games, plan: { ...cond, step: step + 1, relaxed }, stats: games.map(analyze) };
}

// ---------- 회차 (한국 시간) ----------
// kstMs: 한국 시간 기준 시각을 UTC 필드로 담은 밀리초 (예: Date.now() + 9시간)
// 토요일 cutoffHour(기본 20시, 판매 마감) 전이면 그 주 토요일 추첨, 지나면 다음 주 토요일 추첨
const ROUND1 = Date.UTC(2002, 11, 7); // 제1회 2002-12-07 (토)
export function lottoRoundAt(kstMs, { cutoffHour = 20 } = {}) {
  const d = new Date(kstMs), day = d.getUTCDay(); // 0 일 ~ 6 토
  let add = (6 - day + 7) % 7;
  if (add === 0 && d.getUTCHours() >= cutoffHour) add = 7;
  const sat = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + add);
  const round = Math.round((sat - ROUND1) / (7 * 86400000)) + 1;
  return { round, drawDate: new Date(sat).toISOString().slice(0, 10) };
}
export const lottoDrawDate = round => new Date(ROUND1 + (round - 1) * 7 * 86400000).toISOString().slice(0, 10);
/** 그 회차가 판매 마감됐는지(지난 회차) */
export function lottoClosed(round, kstMs, { cutoffHour = 20 } = {}) {
  const sat = ROUND1 + (round - 1) * 7 * 86400000;
  return kstMs >= sat + cutoffHour * 3600000;
}
/** 추첨 다음 월요일 purgeHour(기본 17시)가 지나면 지움 */
export function lottoExpired(round, kstMs, { purgeHour = 17 } = {}) {
  const sat = ROUND1 + (round - 1) * 7 * 86400000;
  return kstMs >= sat + 2 * 86400000 + purgeHour * 3600000;
}
