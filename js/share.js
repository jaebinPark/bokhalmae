// 공유 카드: 등급 · 패 그림 · 풀이 전체를 담은 긴 이미지(가로 1080)를 만들어 휴대폰 공유창을 엶
import { CONFIG } from "../config.js";
import { findAsset } from "./assets.js";

const loadImg = url => new Promise(res => { if (!url) return res(null); const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = url; });

// 줄 나누기: 낱말(띄어쓰기) 단위로, 한 낱말이 너무 길면 글자 단위로. 줄바꿈(\n)은 그대로
function wrap(ctx, text, maxW) {
  const lines = [];
  for (const para of String(text || "").split("\n")) {
    let line = "";
    for (const word of para.split(/(\s+)/)) {
      if (!word) continue;
      if (ctx.measureText(line + word).width <= maxW) { line += word; continue; }
      if (line.trim()) { lines.push(line.trimEnd()); line = ""; }
      if (!word.trim()) continue;
      if (ctx.measureText(word).width <= maxW) { line = word; continue; }
      for (const ch of word) { // 아주 긴 낱말
        if (ctx.measureText(line + ch).width > maxW && line) { lines.push(line); line = ch; } else line += ch;
      }
    }
    if (line.trim()) lines.push(line.trimEnd());
  }
  return lines;
}
// 풀이 글 덩어리 모양 (blocks의 k)
const BLOCK = {
  h2: { font: "700 46px", lh: 66, color: "#8f2a1e", top: 44 },
  h3: { font: "700 36px", lh: 54, color: "#5b3a22", top: 24 },
  p: { font: "400 34px", lh: 54, color: "#3b2414", top: 14 },
  why: { font: "400 30px", lh: 46, color: "#6b4a30", top: 10 },
  box: { font: "400 32px", lh: 50, color: "#3b2414", top: 18, pad: 26 },
  sign: { font: "600 32px", lh: 50, color: "#5b3a22", top: 16, right: true },
};

// blocks가 있으면 풀이 전체를 담은 긴 그림 (높이는 글 길이만큼), 없으면 예전처럼 요약만 담은 1080×1350
export async function makeCard({ title, gradeChar, gradeLabel, tagline, tiles, summary, blocks }) {
  const serif = '"Noto Serif KR","Nanum Myeongjo",serif';
  const W = 1080, PADX = 110, TW = W - PADX * 2, BODY_TOP = tiles.some(t => t.role) ? 1040 : 990; // 패 역할 글 자리만큼 아래로
  // 1) 자리 재기: 글 덩어리마다 줄을 나눠 높이를 셈
  const meas = document.createElement("canvas").getContext("2d");
  const list = (blocks && blocks.length ? blocks : [{ k: "p", t: summary || "" }]).filter(b => b && b.t && BLOCK[b.k]);
  let y = BODY_TOP;
  const laid = list.map(b => {
    const st = BLOCK[b.k], pad = st.pad || 0;
    meas.font = `${st.font} ${serif}`;
    const lines = wrap(meas, b.t, TW - pad * 2);
    y += st.top; const top = y;
    y += lines.length * st.lh + pad * 2;
    return { st, lines, top, pad };
  });
  const H = Math.max(1350, y + 190);
  // 휴대폰 그림 한계(가로×세로 약 1600만 화소)를 넘으면 통째로 줄여 그림
  const s = Math.min(1, Math.sqrt(16e6 / (W * H)));
  const c = document.createElement("canvas");
  c.width = Math.floor(W * s); c.height = Math.floor(H * s);
  const x = c.getContext("2d");
  x.scale(s, s);
  const frame = H <= 1350 ? await loadImg(await findAsset("share-frame")) : null; // 테두리 그림은 1080×1350 전용
  const paper = await loadImg(await findAsset("hanji-bg"));
  if (paper) for (let py = 0; py < H; py += 1350) x.drawImage(paper, 0, py, W, 1350); else { x.fillStyle = "#efe2c4"; x.fillRect(0, 0, W, H); }
  if (frame) x.drawImage(frame, 0, 0, W, H);
  else { x.strokeStyle = "#7a2e22"; x.lineWidth = 10; x.strokeRect(40, 40, W - 80, H - 80); x.lineWidth = 2; x.strokeRect(62, 62, W - 124, H - 124); }
  x.textAlign = "center"; x.fillStyle = "#5b3a22";
  x.font = `600 40px ${serif}`; x.fillText(title, W / 2, 150);
  if (gradeChar) {
    x.strokeStyle = "#a3271d"; x.lineWidth = 8; x.strokeRect(W / 2 - 90, 190, 180, 180);
    x.fillStyle = "#a3271d"; x.font = `700 130px ${serif}`; x.fillText(gradeChar, W / 2, 330);
    x.fillStyle = "#3b2414"; x.font = `700 52px ${serif}`; x.fillText(gradeLabel, W / 2, 440);
    x.font = `400 34px ${serif}`; x.fillStyle = "#6b4a30"; x.fillText(tagline || "", W / 2, 495);
  }
  const imgs = await Promise.all(tiles.map(async t => loadImg(await findAsset("tile-" + String(t.id).padStart(2, "0")))));
  const tw = 165, th = 330, gap = 26, total = tiles.length * tw + (tiles.length - 1) * gap;
  tiles.forEach((t, i) => {
    const px = (W - total) / 2 + i * (tw + gap), py = 550;
    x.save();
    if (t.reversed) { x.translate(px + tw / 2, py + th / 2); x.rotate(Math.PI); x.translate(-(px + tw / 2), -(py + th / 2)); }
    if (imgs[i]) x.drawImage(imgs[i], px, py, tw, th); else { x.fillStyle = "#c9a878"; x.fillRect(px, py, tw, th); }
    x.restore();
    x.fillStyle = "#3b2414"; x.font = `600 32px ${serif}`; x.fillText(t.name, px + tw / 2, py + th + 46);
    if (t.role) { x.fillStyle = "#6b4a30"; x.font = `400 24px ${serif}`; wrap(x, t.role, tw + gap - 6).slice(0, 2).forEach((l, j) => x.fillText(l, px + tw / 2, py + th + 82 + j * 30)); }
  });
  // 2) 풀이 글
  x.textBaseline = "alphabetic";
  for (const { st, lines, top, pad } of laid) {
    if (pad) { x.fillStyle = "rgba(143,42,30,.07)"; x.fillRect(PADX, top, TW, lines.length * st.lh + pad * 2); x.strokeStyle = "rgba(143,42,30,.35)"; x.lineWidth = 2; x.strokeRect(PADX, top, TW, lines.length * st.lh + pad * 2); }
    x.font = `${st.font} ${serif}`; x.fillStyle = st.color; x.textAlign = st.right ? "right" : "left";
    lines.forEach((l, i) => x.fillText(l, st.right ? PADX + TW : PADX + pad, top + pad + st.lh * (i + 1) - st.lh * 0.28));
  }
  x.textAlign = "center"; x.font = `600 34px ${serif}`; x.fillStyle = "#7a2e22";
  x.fillText(CONFIG.APP_NAME, W / 2, H - 112);
  // 사진만 전해지는 앱(카톡 등)에서도 찾아올 수 있게 주소를 그림에 적음
  x.font = `400 28px ${serif}`; x.fillStyle = "#6b4a30";
  x.fillText(siteUrl().replace(/^https?:\/\//, "").replace(/\/$/, ""), W / 2, H - 70);
  return new Promise(res => c.toBlob(b => res(b), "image/png"));
}

// 앱 주소: config.js SITE_URL(배포 뒤 넣음), 없으면 지금 주소(쿼리·# 뺌)
export const siteUrl = () => CONFIG.SITE_URL || (location.origin + location.pathname).replace(/index\.html$/, "");

// 공유는 "누른 그 순간"에 공유창을 열어야 함(특히 아이폰 사파리). 카드 그림을 누른 뒤에 그리면 그사이 허락이 끝나 아무 일도 안 일어남
// → 결과 화면이 열릴 때 prepareShare로 그림을 미리 그려 두고, 누르면 바로 공유창을 엶
// 복사: 실패·없음·바로 오류 모두 false (어떤 휴대폰에서도 멈추지 않게)
function tryCopy(text) {
  try { return navigator.clipboard && navigator.clipboard.writeText ? Promise.resolve(navigator.clipboard.writeText(text)).then(() => true, () => false) : Promise.resolve(false); }
  catch (e) { return Promise.resolve(false); }
}
// opts.title: 공유창 제목(친구·궁합은 그 사람 이름), opts.fileName: 그림 파일 이름
export function prepareShare(info, fallbackText, opts = {}) {
  const url = siteUrl(), text = `${fallbackText}\n할매한테 오늘 운을 물어보거라 👉 ${url}`;
  const shareTitle = opts.title || CONFIG.APP_NAME, fileName = (opts.fileName || "bokhalmae").replace(/[\\/:*?"<>|]/g, "") + ".png";
  let file = null;
  const ready = makeCard(info).then(b => { file = b ? new File([b], fileName, { type: "image/png" }) : null; return file; }).catch(() => null);
  async function share() {
    // 그림이 아직 안 됐으면 기다리지 않고 글·주소만 바로 공유 (기다리면 누른 순간의 허락이 끝남)
    let copyP = null; // 사진 공유 전에 시작한 복사 (취소해도 실제로 복사됐으면 알려 줌)
    const copiedSoon = () => copyP ? Promise.race([copyP, new Promise(r => setTimeout(() => r(false), 300))]) : Promise.resolve(false);
    try {
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        // 사진과 함께 글도 보내지만 카톡 등 많은 앱이 글을 버림 → 글·주소를 미리 복사해 두고(기다리지 않음) 바로 공유창
        copyP = tryCopy(text);
        await navigator.share({ files: [file], title: shareTitle, text });
        return { res: (await copiedSoon()) ? "shared-copied" : "shared", text, withFile: true };
      }
      if (navigator.share) { await navigator.share({ title: shareTitle, text: fallbackText, url }); return { res: "shared", text }; }
    } catch (e) {
      if (e && e.name === "AbortError") return { res: (await copiedSoon()) ? "cancel-copied" : "cancel", text };
      return copyOrShow(); // 공유창이 막힌 곳(예: 다른 앱 안의 화면)
    }
    // 공유창이 아예 없는 곳(컴퓨터 등): 예전처럼 카드 그림을 내려받고 글·주소도 복사
    // 복사와 그림 기다리기를 함께 시작하고, 각각 시간제한(복사 1.5초·그림 3초)을 둠 → 무엇이 멈춰도 안내가 나옴
    const wait = ms => new Promise(r => setTimeout(() => r(false), ms));
    const copyP2 = Promise.race([tryCopy(text), wait(1500)]);
    const [copied] = await Promise.all([copyP2, file ? null : Promise.race([ready, wait(3000)])]);
    if (file) {
      try { const u = URL.createObjectURL(file), a = document.createElement("a"); a.href = u; a.download = fileName; a.click(); setTimeout(() => URL.revokeObjectURL(u), 10000); }
      catch (e3) { return { res: "manual", text, file }; }
      return copied ? { res: "saved", text } : { res: "manual", text, file };
    }
    return copied ? { res: "copied", text } : { res: "manual", text, file };
  }
  async function copyOrShow() {
    const ok = await Promise.race([tryCopy(text), new Promise(r => setTimeout(() => r(false), 1500))]);
    return ok ? { res: "copied", text } : { res: "manual", text, file };
  }
  // 링크만 따로 보내기 (사진을 보낸 뒤 "링크도 보내기" 단추에서. 카톡은 사진과 함께 보낸 글을 버리므로)
  async function shareLink() {
    try {
      if (navigator.share) { await navigator.share({ title: shareTitle, text: `${fallbackText}\n할매한테 오늘 운을 물어보거라 👉`, url }); return { res: "shared", text }; }
    } catch (e) {
      if (e && e.name === "AbortError") return { res: "cancel", text };
    }
    return copyOrShow();
  }
  return { share, shareLink, ready };
}

export async function shareCard(info, fallbackText) { return (await prepareShare(info, fallbackText).share()).res; }
