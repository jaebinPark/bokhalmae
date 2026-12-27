// 오늘의 세 가지 · 내일의 한마디
import { CONFIG } from "../config.js";
import { S, save, today, addDays, daysBetween, addLanterns } from "./store.js";
// 패마다 당부 (엔진 데이터를 통째로 불러오지 않으려고 따로 둠)
const ADVICE = { 1: "유연하게 방향을 바꾸는 지혜", 2: "목표를 향한 한 걸음", 3: "서로의 말을 듣는 여유", 4: "중요한 일 하나를 정하는 집중", 5: "작은 일부터 마무리하는 실천", 6: "시작할 일을 작게 정하는 용기",
  7: "느낌과 사실을 함께 확인하는 습관", 8: "배운 점을 새로운 선택에 쓰는 지혜", 9: "기초를 지키고 도움을 청하는 용기", 10: "멀리 보되 한 걸음씩 나아가는 인내", 11: "변화에 열린 자세", 12: "필요한 순간에 내리는 단호한 결정" };
import { THREE_DONE, pickLine } from "./persona.js";

/** 오늘의 세 가지: 문 열기 · 하루운세 보기 · 소원빌기 */
export function todayTasks() {
  const s = S(), t = today();
  return [
    { key: "door", label: "문 열기", done: s.door.date === t },
    { key: "daily", label: "하루운세 보기", done: !!(s.views.daily && s.views.daily.key === t) },
    { key: "wish", label: "소원빌기", done: (s.wishes[0] && s.wishes[0].date === t) || false },
  ];
}
/** 세 가지를 다 했으면 한 번만 보상. 보상했으면 할매의 말을 돌려줌 */
export function checkTodayThree() {
  const s = S(), t = today();
  if (!todayTasks().every(x => x.done)) return null;
  s.three = s.three || {};
  if (s.three.date === t) return null;
  s.three.date = t;
  addLanterns(CONFIG.REWARD.todayThree);
  s.attendance.threeDays = (s.attendance.threeDays || []).concat(t).slice(-70);
  save();
  return pickLine(THREE_DONE, { C: CONFIG.REWARD.todayThree });
}

// 내일의 한마디: 풀이에서 당부(마지막 패의 지혜)를 기억해 두었다가 다음 날 문을 열면 이어서 말함
export const TOMORROW_TEASE = ["내일 아침엔 네게 해 줄 말이 하나 더 있구나~", "내일 문을 열면 할미가 오늘 이야기를 이어서 해 주마~", "오늘 풀이에 덧붙일 말은 내일 해 주마. 꼭 들르거라~"];
const FOLLOW = [
  "어제 일러 준 '{A}', 잊지 않았지? 오늘도 그 마음으로 가거라~",
  "어제 패가 당부한 '{A}', 하루 지나 보니 어떠냐? 오늘도 품고 가거라~",
  "할미가 어제 '{A}'를 일러 주었지? 그게 오늘 너를 지켜 줄 게다~",
  "어제의 '{A}', 마음 한쪽에 잘 넣어 두었느냐? 오늘은 그걸 한 번 써 보거라~",
  "어젯밤 자기 전에 '{A}'를 떠올려 보았느냐? 오늘 그 말이 쓸 데가 있을 게다~",
];
const SEASON = {
  spring: ["봄볕이 좋구나~ 오늘은 창을 열고 바람 한 번 들이거라.", "꽃 소식이 들리는구나~ 오늘 하루도 네게 꽃 한 송이 같은 일이 있기를 빌마."],
  summer: ["날이 덥구나~ 물 자주 마시고 그늘에서 쉬어 가거라.", "여름 해가 길구나~ 서두를 것 없이 천천히 하루를 보내거라."],
  autumn: ["바람이 선선하구나~ 오늘은 무엇을 거둘지 생각해 보거라.", "하늘이 높구나~ 오늘 하루도 마음을 넓게 쓰거라."],
  winter: ["날이 차구나~ 목도리 꼭 두르고 다니거라.", "찬바람에 손 시리지? 따뜻한 차 한 잔으로 하루를 시작하거라."],
};
const seasonOf = d => { const m = +d.slice(5, 7); return m >= 3 && m <= 5 ? "spring" : m <= 8 && m >= 6 ? "summer" : m >= 9 && m <= 11 ? "autumn" : "winter"; };

/** 풀이를 본 뒤 내일 할 말을 기억 */
export function rememberForTomorrow(cards) {
  if (!cards || !cards.length) return;
  const advice = ADVICE[cards[cards.length - 1].id];
  if (!advice) return;
  const s = S(); s.tomorrow = { date: today(), advice }; save();
}
/** 문을 연 직후 할매의 한마디 (어제 기억이 있으면 이어서, 없으면 계절 인사) */
export function tomorrowLine() {
  const s = S(), t = today(), m = s.tomorrow, day = +t.replace(/-/g, "");
  if (m && m.date && daysBetween(m.date, t) === 1) {
    s.tomorrow = null; save();
    return FOLLOW[day % FOLLOW.length].replace("{A}", m.advice);
  }
  const list = SEASON[seasonOf(t)];
  return list[day % list.length];
}
