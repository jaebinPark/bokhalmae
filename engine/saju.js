// 사주팔자 계산 — 음력표(1900~2100, 한국 음력), 태양 황경으로 절기 판단, 시간 보정 없음(입력 시각 그대로, 한국 시간)
export const STEMS = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
export const STEMS_KO = ["갑", "을", "병", "정", "무", "기", "경", "신", "임", "계"];
export const BRANCHES = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
export const BRANCHES_KO = ["자", "축", "인", "묘", "진", "사", "오", "미", "신", "유", "술", "해"];
const STEM_EL = ["木", "木", "火", "火", "土", "土", "金", "金", "水", "水"];
const BRANCH_EL = ["水", "土", "木", "木", "土", "火", "火", "土", "金", "金", "土", "水"];
const GEN = { 木: "火", 火: "土", 土: "金", 金: "水", 水: "木" };
const CTL = { 木: "土", 土: "水", 水: "火", 火: "金", 金: "木" };

// 음력표: 연도별 (윤달 번호 << 13) | 월 길이 비트(1 = 30일). 1900년 음력 1월 1일 = 양력 1900-01-31
const LUNAR = [71378,1874,3749,46666,1611,2715,38230,1386,2905,22354,1874,56101,2853,2635,45723,2733,1386,19305,2985,64338,3474,3365,47693,2390,693,38317,1748,3497,23954,3730,52518,1319,2647,45750,2778,1748,28329,1865,63123,2707,1323,51803,2413,2922,39764,2980,2889,23187,2709,62763,1325,2733,46442,3506,3492,32073,3402,72341,2710,1366,51893,2773,1746,36517,3749,3658,27798,2715,62806,1386,2905,46930,1874,1829,38475,2635,70315,685,1387,52073,3497,3474,39717,3365,88653,2646,694,54701,1748,3497,48530,3730,3366,27222,2647,70326,2906,1748,44745,1865,1683,38183,1323,2651,21850,874,64341,2980,2889,47763,2709,1325,27229,2733,79274,1490,3493,48457,3402,2709,38189,1366,2741,21930,1746,52901,3749,3658,44182,3227,1370,27349,2921,96082,1874,2853,54859,2635,1195,42331,1389,2921,23378,3474,64805,3365,2637,46253,694,1461,28073,3529,73106,3730,3366,51798,2647,1238,34485,1749,3785,28306,1683,62763,1323,2651,46426,1386,2901,38729,2889,72339,2709,1325,51885,2741,1450,35749,3493,3402,31381,3221,62766,1366,2741,46514,1746,3749,40522,1610,68759,3243,1370,51925,2921,1874,36517,2853,1611,29847,1195];
const DAY = 864e5;
const LUNAR_BASE = Date.UTC(1900, 0, 31) / DAY;
const lunarYearDays = y => { const v = LUNAR[y - 1900], n = v >> 13 ? 13 : 12; let s = 0; for (let i = 0; i < n; i++) s += v & (1 << i) ? 30 : 29; return s; };

/** 음력 → 양력. leap: 윤달 여부. 반환 {year, month, day} */
export function lunarToSolar(year, month, day, leap = false) {
  if (year < 1900 || year > 2100) throw Error("음력은 1900~2100년만 지원");
  const v = LUNAR[year - 1900], leapM = v >> 13, n = leapM ? 13 : 12;
  if (leap && leapM !== month) throw Error(`${year}년에는 윤${month}월이 없음`);
  let days = LUNAR_BASE;
  for (let y = 1900; y < year; y++) days += lunarYearDays(y);
  for (let i = 0; i < n; i++) {
    const mNum = !leapM || i < leapM ? i + 1 : i === leapM ? leapM : i; // 윤달은 같은 번호 바로 다음 칸
    const isLeap = leapM > 0 && i === leapM;
    const len = v & (1 << i) ? 30 : 29;
    if (mNum === month && isLeap === !!leap) {
      if (day < 1 || day > len) throw Error(`음력 ${year}년 ${leap ? "윤" : ""}${month}월은 ${len}일까지`);
      const d = new Date((days + day - 1) * DAY);
      return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
    }
    days += len;
  }
  throw Error("음력 날짜 오류");
}

// ---------- 태양 황경 (VSOP87 지구 황경 주요항, Meeus 25장 고정밀법 — 절기 시각 오차 약 1분 안) ----------
function deltaT(y) { // 초
  let t;
  if (y < 1920) { t = y - 1900; return -2.79 + 1.494119 * t - 0.0598939 * t * t + 0.0061966 * t ** 3 - 0.000197 * t ** 4; }
  if (y < 1941) { t = y - 1920; return 21.2 + 0.84493 * t - 0.0761 * t * t + 0.0020936 * t ** 3; }
  if (y < 1961) { t = y - 1950; return 29.07 + 0.407 * t - t * t / 233 + t ** 3 / 2547; }
  if (y < 1986) { t = y - 1975; return 45.45 + 1.067 * t - t * t / 260 - t ** 3 / 718; }
  if (y < 2005) { t = y - 2000; return 63.86 + 0.3345 * t - 0.060374 * t * t + 0.0017275 * t ** 3 + 0.000651814 * t ** 4 + 0.00002373599 * t ** 5; }
  if (y < 2050) { t = y - 2000; return 62.92 + 0.32217 * t + 0.005589 * t * t; }
  return -20 + 32 * ((y - 1820) / 100) ** 2 - 0.5628 * (2150 - y);
}
const rad = Math.PI / 180;
// [진폭, 위상, 진동수] — L = Σ A·cos(B + C·τ), τ = 율리우스 천년
const VL = [
  [[175347046,0,0],[3341656,4.6692568,6283.07585],[34894,4.6261,12566.1517],[3497,2.7441,5753.3849],[3418,2.8289,3.5231],[3136,3.6277,77713.7715],[2676,4.4181,7860.4194],[2343,6.1352,3930.2097],[1324,0.7425,11506.7698],[1273,2.0371,529.691],[1199,1.1096,1577.3435],[990,5.233,5884.927],[902,2.045,26.298],[857,3.508,398.149],[780,1.179,5223.694],[753,2.533,5507.553],[505,4.583,18849.228],[492,4.205,775.523],[357,2.92,0.067],[317,5.849,11790.629],[284,1.899,796.298],[271,0.315,10977.079],[243,0.345,5486.778],[206,4.806,2544.314],[205,1.869,5573.143],[202,2.458,6069.777],[156,0.833,213.299],[132,3.411,2942.463],[126,1.083,20.775],[115,0.645,0.98],[103,0.636,4694.003],[102,0.976,15720.839],[102,4.267,7.114],[99,6.21,2146.17],[98,0.68,155.42],[86,5.98,161000.69],[85,1.3,6275.96],[85,3.67,71430.7],[80,1.81,17260.15],[79,3.04,12036.46],[75,1.76,5088.63],[74,3.5,3154.69],[74,4.68,801.82],[70,0.83,9437.76],[62,3.98,8827.39],[61,1.82,7084.9],[57,2.78,6286.6],[56,4.39,14143.5],[56,3.47,6279.55],[52,0.19,12139.55],[52,1.33,1748.02],[51,0.28,5856.48],[49,0.49,1194.45],[41,5.37,8429.24],[41,2.4,19651.05],[39,6.17,10447.39],[37,6.04,10213.29],[37,2.57,1059.38],[36,1.71,2352.87],[36,1.78,6812.77],[33,0.59,17789.85],[30,0.44,83996.85],[30,2.74,1349.87],[25,3.16,4690.48]],
  [[628331966747,0,0],[206059,2.678235,6283.07585],[4303,2.6351,12566.1517],[425,1.59,3.523],[119,5.796,26.298],[109,2.966,1577.344],[93,2.59,18849.23],[72,1.14,529.69],[68,1.87,398.15],[67,4.41,5507.55],[59,2.89,5223.69],[56,2.17,155.42],[45,0.4,796.3],[36,0.47,775.52],[29,2.65,7.11],[21,5.34,0.98],[19,1.85,5486.78],[19,4.97,213.3],[17,2.99,6275.96],[16,0.03,2544.31],[16,1.43,2146.17],[15,1.21,10977.08],[12,2.83,1748.02],[12,3.26,5088.63],[12,5.27,1194.45],[12,2.08,4694],[11,0.77,553.57],[10,1.3,6286.6],[10,4.24,1349.87],[9,2.7,242.73],[9,5.64,951.72],[8,5.3,2352.87],[6,2.65,9437.76],[6,4.67,4690.48]],
  [[52919,0,0],[8720,1.0721,6283.0758],[309,0.867,12566.152],[27,0.05,3.52],[16,5.19,26.3],[16,3.68,155.42],[10,0.76,18849.23],[9,2.06,77713.77],[7,0.83,775.52],[5,4.66,1577.34],[4,1.03,7.11],[4,3.44,5573.14],[3,5.14,796.3],[3,6.05,5507.55],[3,1.19,242.73],[3,6.12,529.69],[3,0.31,398.15],[3,2.28,553.57],[2,4.38,5223.69],[2,3.75,0.98]],
  [[289,5.844,6283.076],[35,0,0],[17,5.49,12566.15],[3,5.2,155.42],[1,4.72,3.52],[1,5.3,18849.23],[1,5.97,242.73]],
  [[114,3.142,0],[8,4.13,6283.08],[1,3.84,12566.15]],
  [[1,3.14,0]],
];
/** 태양의 겉보기 황경(도). ms: UTC 밀리초 */
export function sunLongitude(ms) {
  const y = new Date(ms).getUTCFullYear();
  const jde = ms / DAY + 2440587.5 + deltaT(y) / 86400;
  const tau = (jde - 2451545) / 365250, T = tau * 10;
  let L = 0;
  for (let n = VL.length - 1; n >= 0; n--) L = L * tau + VL[n].reduce((s, [a, b, c]) => s + a * Math.cos(b + c * tau), 0);
  L = L / 1e8 / rad + 180; // 지구 일심 → 태양 지심 황경(도)
  const om = (125.04452 - 1934.136261 * T) * rad, Ls = (280.4665 + 36000.7698 * T) * rad, Lm = (218.3165 + 481267.8813 * T) * rad;
  const dpsi = (-17.2 * Math.sin(om) - 1.32 * Math.sin(2 * Ls) - 0.23 * Math.sin(2 * Lm) + 0.21 * Math.sin(2 * om)) / 3600; // 장동
  L += -0.09033 / 3600 + dpsi - 20.4898 / 3600; // FK5 보정 + 장동 + 광행차
  return ((L % 360) + 360) % 360;
}
/** 특정 황경에 닿는 시각(UTC ms). approxMs 근처에서 찾음 */
export function solarTermTime(longitude, approxMs) {
  let t = approxMs;
  for (let i = 0; i < 50; i++) {
    let d = longitude - sunLongitude(t);
    d = ((d + 540) % 360) - 180;
    if (Math.abs(d) < 1e-6) break;
    t += (d / 0.98564736) * DAY;
  }
  return t;
}

// ---------- 간지 ----------
const pillar = i => { const k = ((i % 60) + 60) % 60; return { stem: k % 10, branch: k % 12, index: k }; };
const ganji = p => ({ ...p, hanja: STEMS[p.stem] + BRANCHES[p.branch], hangul: STEMS_KO[p.stem] + BRANCHES_KO[p.branch] });
const jdn = (y, m, d) => Date.UTC(y, m - 1, d) / DAY + 2440588; // 율리우스 적일(정오 기준)
const dayPillar = (y, m, d) => ganji(pillar(jdn(y, m, d) + 49));

/** 한국 시각(KST)의 연·월·일 간지. y,m,d,h,mi = KST */
function pillarsAt(y, m, d, h, mi) {
  const ms = Date.UTC(y, m - 1, d, h - 9, mi);
  const lon = sunLongitude(ms);
  const idx = Math.floor((((lon - 315) % 360) + 360) % 360 / 30); // 0 = 寅월(입춘~경칩) … 11 = 丑월(소한~입춘)
  const sy = m <= 2 && idx >= 10 ? y - 1 : y; // 입춘 전이면 전년도
  const year = ganji(pillar(sy - 4));
  const month = ganji({ ...pillar(0), stem: ((year.stem % 5) * 2 + 2 + idx) % 10, branch: (idx + 2) % 12, index: -1 });
  return { sajuYear: sy, year, month, monthIndex: idx };
}

/**
 * 사주팔자
 * birth: {calendar: "solar"|"lunar", year, month, day, leap?, hour?: 0~23|null, minute?}
 * 23시대는 다음 날의 자시(子時)로 봄
 */
// ---------- 시간 보정 ----------
// 한국 표준시(동경 135도)와 서울의 실제 해 시각(약 127도)의 차이만큼 30분을 빼서 시주·일주를 정함.
// 1954-03-21 ~ 1961-08-09에는 표준시가 동경 127.5도(UTC+8:30)여서 보정하지 않음.
// 서머타임을 쓰던 해에는 1시간을 더 뺌.
const DST = [ // [시작, 끝) 한국 시각
  ["1948-06-01", "1948-09-13"], ["1949-04-03", "1949-09-11"], ["1950-04-01", "1950-09-10"], ["1951-05-06", "1951-09-09"],
  ["1955-05-05", "1955-09-09"], ["1956-05-20", "1956-09-30"], ["1957-05-05", "1957-09-22"], ["1958-05-04", "1958-09-21"],
  ["1959-05-03", "1959-09-20"], ["1960-05-01", "1960-09-18"], ["1987-05-10", "1987-10-11"], ["1988-05-08", "1988-10-09"],
];
export function timeCorrection(year, month, day) {
  const d = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  // 시계가 이미 동경 127.5도(UTC+8:30) 근처였던 때는 0분: 1908-04-01 이전(서울 지방시 약 UTC+8:28), 1908-04-01~1911-12-31, 1954-03-21~1961-08-09
  let min = d < "1912-01-01" || (d >= "1954-03-21" && d < "1961-08-10") ? 0 : -30;
  if (DST.some(([a, b]) => d >= a && d < b)) min -= 60;
  return min;
}
// ---------- 지장간: 지지 속에 숨은 기운 (여기·중기·본기를 날수 비율로) ----------
const HIDDEN = [
  { 水: 1 },                                  // 子
  { 水: 0.3, 金: 0.1, 土: 0.6 },              // 丑
  { 土: 0.23, 火: 0.23, 木: 0.54 },           // 寅
  { 木: 1 },                                  // 卯
  { 木: 0.3, 水: 0.1, 土: 0.6 },              // 辰
  { 土: 0.23, 金: 0.23, 火: 0.54 },           // 巳
  { 火: 0.7, 土: 0.3 },                       // 午
  { 火: 0.3, 木: 0.1, 土: 0.6 },              // 未
  { 土: 0.23, 水: 0.23, 金: 0.54 },           // 申
  { 金: 1 },                                  // 酉
  { 金: 0.3, 火: 0.1, 土: 0.6 },              // 戌
  { 土: 0.23, 木: 0.23, 水: 0.54 },           // 亥
];
export const HIDDEN_STEMS = HIDDEN;
const MONTH_WEIGHT = 2; // 태어난 달(월지)의 기운은 두 배로 셈
/**
 * birth: {calendar: "solar"|"lunar", year, month, day, leap?, hour?: 0~23|null, minute?}
 * 반환: 사주 + counts(겉 글자 수) + power(지장간·월지 가중 세기) + strong(신강) + yongsin(억부·조후) + gisin
 */
export function computeSaju(birth, gender) {
  if (gender !== "M" && gender !== "F") throw Error("성별은 M 또는 F");
  let { year, month, day } = birth;
  if (birth.calendar === "lunar") ({ year, month, day } = lunarToSolar(year, month, day, !!birth.leap));
  const t = new Date(Date.UTC(year, month - 1, day));
  if (t.getUTCMonth() !== month - 1 || t.getUTCDate() !== day || year < 1900 || year > 2100) throw Error("생년월일 오류 (1900~2100년)");
  const hasHour = birth.hour !== null && birth.hour !== undefined && birth.hour !== "";
  const h = hasHour ? Number(birth.hour) : 12, mi = hasHour ? (birth.minute === undefined || birth.minute === null || birth.minute === "" ? 0 : Number(birth.minute)) : 0;
  if (hasHour && !(Number.isInteger(h) && h >= 0 && h <= 23)) throw Error("시간은 0~23");
  // 연주·월주는 실제 시각(절기)으로, 일주·시주는 보정한 해 시각으로
  if (hasHour && !(Number.isInteger(mi) && mi >= 0 && mi <= 59)) throw Error("분은 0~59");
  const corr = hasHour ? timeCorrection(year, month, day) : 0;
  // 연·월주와 대운은 실제 순간(UTC)으로: 그때의 표준시(UTC+9, 1954~61년은 UTC+8:30)와 서머타임을 반영.
  // timeCorrection = 시계 시각 → 동경 127.5도 기준 시각이므로, UTC = 시계 + corr − 8시간 30분. pillarsAt은 h−9로 읽으니 corr+30분만큼 옮겨 넘김
  const shift = hasHour ? corr + 30 : 0;
  const p = pillarsAt(year, month, day, h, mi + shift);
  const ct = new Date(Date.UTC(year, month - 1, day, h, mi + corr));
  const ch = ct.getUTCHours();
  const dd = new Date(Date.UTC(ct.getUTCFullYear(), ct.getUTCMonth(), ct.getUTCDate() + (hasHour && ch === 23 ? 1 : 0)));
  const dayP = dayPillar(dd.getUTCFullYear(), dd.getUTCMonth() + 1, dd.getUTCDate());
  let hourP = null;
  if (hasHour) {
    const b = Math.floor((ch + 1) / 2) % 12;
    hourP = ganji({ stem: ((dayP.stem % 5) * 2 + b) % 10, branch: b, index: -1 });
  }
  const pillars = [p.year, p.month, dayP, hourP].filter(Boolean);
  const counts = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
  for (const q of pillars) { counts[STEM_EL[q.stem]]++; counts[BRANCH_EL[q.branch]]++; }
  // 세기: 천간은 1, 지지는 지장간 비율로 나누어 1 (월지는 2)
  const power = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
  for (const q of pillars) {
    power[STEM_EL[q.stem]] += 1;
    const w = q === p.month ? MONTH_WEIGHT : 1;
    for (const [e, v] of Object.entries(HIDDEN[q.branch])) power[e] += v * w;
  }
  for (const e in power) power[e] = Math.round(power[e] * 100) / 100;
  const dm = STEM_EL[dayP.stem];
  const genOf = e => Object.keys(GEN).find(x => GEN[x] === e); // e를 살리는 오행
  const ctlOf = e => Object.keys(CTL).find(x => CTL[x] === e); // e를 누르는 오행
  const total = Object.values(power).reduce((a, b) => a + b, 0);
  const help = power[dm] + power[genOf(dm)];
  // 신강·신약: 나와 같은 기운 + 나를 살리는 기운의 몫 (월지가 나를 도우면 득령)
  const monthMain = Object.entries(HIDDEN[p.month.branch]).sort((a, b) => b[1] - a[1])[0][0];
  const deukryeong = monthMain === dm || monthMain === genOf(dm);
  const ratio = help / total;
  const strong = ratio + (deukryeong ? 0.05 : -0.05) >= 0.5;
  // 억부 용신: 강하면 덜어 내는 기운(식상·재성·관성) 중 가장 약한 것, 약하면 돕는 기운(인성·비겁) 중 가장 약한 것
  const cands = strong ? [GEN[dm], CTL[dm], ctlOf(dm)] : [genOf(dm), dm];
  let yongsin = cands.reduce((a, b) => (power[b] < power[a] ? b : a));
  // 조후: 한겨울(亥子丑) 생은 불, 한여름(巳午未) 생은 물이 아주 모자라면 그것을 먼저
  const mb = p.month.branch;
  const season = [11, 0, 1].includes(mb) ? "winter" : [5, 6, 7].includes(mb) ? "summer" : null;
  const johu = season === "winter" ? "火" : season === "summer" ? "水" : null;
  if (johu && power[johu] < 0.8) yongsin = johu;
  // 기신: 강하면 돕는 기운 중 센 것, 약하면 덜어 내는 기운 중 센 것
  const gcands = strong ? [dm, genOf(dm)] : [GEN[dm], CTL[dm], ctlOf(dm)];
  let gisin = gcands.reduce((a, b) => (power[b] > power[a] ? b : a));
  if (gisin === yongsin) gisin = null;
  const yearYang = p.year.stem % 2 === 0;
  const forward = (yearYang && gender === "M") || (!yearYang && gender === "F");
  const birthMs = Date.UTC(year, month - 1, day, h - 9, mi + shift);
  return {
    birthMs, daewoon: daewoonOf(birthMs, p.month, forward, { year, month, day }),
    solar: { year, month, day }, hasHour, correction: corr,
    pillars: { year: p.year, month: p.month, day: dayP, hour: hourP },
    text: pillars.map(q => q.hanja).join(" "),
    dayMaster: { stem: STEMS[dayP.stem], element: dm },
    counts, power, strong, strengthRatio: Math.round(ratio * 100) / 100, johu: johu && power[johu] < 0.8 ? johu : null,
    yongsin, gisin,
    forward, // 양남음녀 순행
  };
}

/** 기간의 기운: daily=일진, weekly=그 주 월요일 일진, monthly=월건, yearly=세운 */
export function periodEnergy(period, date) {
  const [y, m, d] = date.split("-").map(Number);
  let p;
  if (period === "daily") p = dayPillar(y, m, d);
  else if (period === "weekly") {
    const t = new Date(Date.UTC(y, m - 1, d)); const back = (t.getUTCDay() + 6) % 7;
    t.setUTCDate(t.getUTCDate() - back);
    p = dayPillar(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
  } else if (period === "monthly") p = pillarsAt(y, m, d, 12, 0).month;
  else p = ganji(pillar(y - 4)); // yearly: 달력 연도의 세운
  return { ganji: p.hanja, hangul: p.hangul, element: STEM_EL[p.stem], stem: p.stem, branch: p.branch };
}



export const STEM_ELEMENT = STEM_EL, BRANCH_ELEMENT = BRANCH_EL;
export { GEN, CTL, dayPillar };

// ---------- 지장간 정기, 십신, 지지 관계 ----------
export const BRANCH_MAIN_STEM = [9, 5, 0, 1, 4, 2, 3, 5, 6, 7, 4, 8]; // 子癸 丑己 寅甲 卯乙 辰戊 巳丙 午丁 未己 申庚 酉辛 戌戊 亥壬
export const ANIMALS = ["쥐", "소", "호랑이", "토끼", "용", "뱀", "말", "양", "원숭이", "닭", "개", "돼지"];
/** 일간(천간 번호) 기준 다른 천간의 십신 이름 */
export function tenGodName(dmStem, stem) {
  const a = STEM_EL[dmStem], b = STEM_EL[stem], same = dmStem % 2 === stem % 2;
  if (a === b) return same ? "비견" : "겁재";
  if (GEN[a] === b) return same ? "식신" : "상관";
  if (CTL[a] === b) return same ? "편재" : "정재";
  if (CTL[b] === a) return same ? "편관" : "정관";
  return same ? "편인" : "정인";
}
const YUKHAP = [[0, 1], [2, 11], [3, 10], [4, 9], [5, 8], [6, 7]];
const WONJIN = [[0, 7], [1, 6], [2, 9], [3, 8], [4, 11], [5, 10]];
const SAMHAP = [[8, 0, 4], [2, 6, 10], [5, 9, 1], [11, 3, 7]];
const DOHWA = { 8: 9, 0: 9, 4: 9, 2: 3, 6: 3, 10: 3, 5: 6, 9: 6, 1: 6, 11: 0, 3: 0, 7: 0 };
const has = (list, a, b) => list.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
/** 두 지지의 관계: "yukhap" | "samhap" | "chung" | "wonjin" | "same" | null */
export function branchRelation(a, b) {
  if (a === b) return "same";
  if (has(YUKHAP, a, b)) return "yukhap";
  if (Math.abs(a - b) === 6) return "chung";
  if (has(WONJIN, a, b)) return "wonjin";
  if (SAMHAP.some(g => g.includes(a) && g.includes(b))) return "samhap";
  return null;
}
export const stemHap = (a, b) => Math.abs(a - b) === 5; // 甲己 乙庚 丙辛 丁壬 戊癸
export const dohwaOf = branch => DOHWA[branch];

// ---------- 대운 ----------
const index60 = (stem, branch) => { for (let i = 0; i < 60; i++) if (i % 10 === stem && i % 12 === branch) return i; return 0; };
/** 대운: 순행은 다음 절기, 역행은 지난 절기까지의 날수 ÷ 3 = 시작 나이(1일 = 4개월). 나이는 만 나이 */
function daewoonOf(birthMs, monthP, forward, birth) {
  const lon = sunLongitude(birthMs);
  const k = Math.floor((((lon - 315) % 360) + 360) % 360 / 30);
  const prevLon = (315 + 30 * k) % 360, nextLon = (prevLon + 30) % 360;
  const back = ((lon - prevLon) % 360 + 360) % 360, ahead = ((nextLon - lon) % 360 + 360) % 360;
  const prevT = solarTermTime(prevLon, birthMs - back / 0.9856 * DAY);
  const nextT = solarTermTime(nextLon, birthMs + ahead / 0.9856 * DAY);
  const days = forward ? (nextT - birthMs) / DAY : (birthMs - prevT) / DAY;
  const months = Math.round(days * 4); // 3일 = 1년 → 1일 = 4개월
  const m60 = index60(monthP.stem, monthP.branch);
  const list = [];
  for (let i = 1; i <= 8; i++) {
    const total = months + (i - 1) * 120;
    const sy = birth.year + Math.floor((birth.month - 1 + total) / 12), sm = ((birth.month - 1 + total) % 12) + 1;
    const g = ganji(pillar(m60 + (forward ? i : -i)));
    list.push({ order: i, ganji: g.hanja, hangul: g.hangul, stem: g.stem, branch: g.branch, element: STEM_EL[g.stem],
      startAge: Math.floor(total / 12), endAge: Math.floor(total / 12) + 9, startYear: sy, startMonth: sm });
  }
  return { days: Math.round(days * 100) / 100, startMonths: months, list };
}
/** 날짜(YYYY-MM-DD) 기준 현재 대운. 첫 대운 전이면 null */
export function currentDaewoon(saju, date) {
  const [y, m] = date.split("-").map(Number);
  const now = y * 12 + (m - 1);
  let cur = null;
  for (const d of saju.daewoon.list) if (d.startYear * 12 + (d.startMonth - 1) <= now) cur = d;
  return cur;
}

// ---------- 입춘과 사주 연도 ----------
/** 그해 입춘 날짜(한국 날짜 YYYY-MM-DD) */
export function ipchunDate(year) {
  const t = solarTermTime(315, Date.UTC(year, 1, 4));
  return new Date(t + 9 * 3600e3).toISOString().slice(0, 10);
}
/** 사주 연도: 입춘 날부터 새해 */
export function sajuYearOf(date) {
  const y = Number(date.slice(0, 4));
  return date >= ipchunDate(y) ? y : y - 1;
}
/** 전체 사주는 입춘마다 한 번: 마지막으로 본 날 기준 다음에 볼 수 있는 날 */
export function nextSajuDate(lastViewedDate) { return ipchunDate(sajuYearOf(lastViewedDate) + 1); }
export function canReadSaju(lastViewedDate, today) {
  if (!lastViewedDate) return true;
  return sajuYearOf(today) > sajuYearOf(lastViewedDate);
}
/** 달력 연도 Y의 세운(그해 입춘부터의 간지) */
export function yearPillarOf(y) { return ganji(pillar(y - 4)); }
