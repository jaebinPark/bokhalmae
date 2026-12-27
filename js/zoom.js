// 화면 확대·축소 막기 + 운세·사주 결과 글에서만 두 손가락으로 글자 크기 바꾸기 (크기는 저장돼 다음에도 그대로)
// - 화면 전체 확대: 막음 (아이폰은 viewport의 user-scalable=no를 무시하므로 gesture 이벤트·두 손가락 움직임을 직접 막음)
// - 결과 글(#resultBody): 두 손가락을 벌리거나 오므리면 글자만 커지고 작아짐 → S().settings.readScale에 저장
// - 범위는 config.js의 READ_SCALE (MIN·MAX)
import { CONFIG } from "../config.js";
import { S, save } from "./store.js";

const R = () => CONFIG.READ_SCALE || { MIN: 0.8, MAX: 1.8 };
const clamp = v => Math.min(R().MAX, Math.max(R().MIN, v));

export function applyReadScale(body = document.getElementById("resultBody")) {
  if (!body) return;
  const v = clamp(+(S().settings.readScale) || 1);
  body.style.setProperty("--read-scale", v.toFixed(3));
}

export function initZoom() {
  const body = document.getElementById("resultBody");
  applyReadScale(body);
  const inBody = e => !!body && body.contains(e.target);

  // 아이폰 사파리의 화면 확대 제스처 막기
  for (const t of ["gesturestart", "gesturechange", "gestureend"]) document.addEventListener(t, e => e.preventDefault(), { passive: false });

  // 결과 글 위의 두 손가락: 글자 크기만 바꿈
  let pinch = null, raf = 0, pending = null;
  const dist = ts => Math.hypot(ts[0].clientX - ts[1].clientX, ts[0].clientY - ts[1].clientY);
  const setScale = v => {
    pending = v;
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      // 글자가 바뀌어도 읽던 자리가 그대로 보이도록 스크롤 비율을 지킴
      const ratio = body.scrollHeight > body.clientHeight ? body.scrollTop / (body.scrollHeight - body.clientHeight) : 0;
      body.style.setProperty("--read-scale", pending.toFixed(3));
      if (body.scrollHeight > body.clientHeight) body.scrollTop = ratio * (body.scrollHeight - body.clientHeight);
    });
  };
  const finish = () => {
    if (!pinch) return;
    pinch = null;
    const v = parseFloat(body.style.getPropertyValue("--read-scale")) || 1;
    S().settings.readScale = +v.toFixed(3); save();
  };
  document.addEventListener("touchstart", e => {
    if (e.touches.length === 2 && inBody(e)) pinch = { d0: dist(e.touches), s0: clamp(+(S().settings.readScale) || 1) };
  }, { passive: true });
  document.addEventListener("touchmove", e => {
    if (e.touches.length < 2) return;
    e.preventDefault(); // 두 손가락이면 어디서든 화면 확대는 막음
    if (pinch && pinch.d0 > 0) setScale(clamp(pinch.s0 * dist(e.touches) / pinch.d0));
  }, { passive: false });
  document.addEventListener("touchend", e => { if (e.touches.length < 2) finish(); }, { passive: true });
  document.addEventListener("touchcancel", finish, { passive: true });

  // 컴퓨터: Ctrl(⌘)+휠·트랙패드 오므리기 = 결과 글에서는 글자 크기, 다른 곳에서는 막음
  let wheelTimer = 0;
  document.addEventListener("wheel", e => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    if (!inBody(e)) return;
    const cur = parseFloat(body.style.getPropertyValue("--read-scale")) || 1;
    setScale(clamp(cur * Math.exp(-e.deltaY * 0.01)));
    pinch = pinch || {}; clearTimeout(wheelTimer); wheelTimer = setTimeout(finish, 300);
  }, { passive: false });

  // 가로로 돌리면 막을 수 있는 휴대폰은 세로로 고정 (안 되는 곳은 css의 "세로로 돌려 주세요" 안내가 덮음)
  try { screen.orientation && screen.orientation.lock && screen.orientation.lock("portrait").catch(() => {}); } catch (_) {}
  // "세로로 돌려 주세요" 안내: 휴대폰 자체의 방향으로만 판단 (키보드가 올라와 화면이 낮아져도 뜨지 않게)
  // 터치 화면인지는 매번 다시 봄 (미리보기 창처럼 휴대폰 흉내를 켰다 끄면 바뀜)
  const coarse = matchMedia("(pointer: coarse)");
  const checkTurn = () => {
    const t = screen.orientation && screen.orientation.type;
    const land = t ? t.startsWith("landscape") : Math.abs(window.orientation || 0) === 90;
    document.documentElement.classList.toggle("is-landscape", coarse.matches && land);
  };
  checkTurn();
  if (coarse.addEventListener) coarse.addEventListener("change", checkTurn);
  if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener("change", checkTurn);
  window.addEventListener("orientationchange", () => setTimeout(checkTurn, 50));
}
