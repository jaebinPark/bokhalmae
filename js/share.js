// 공유 카드: 등급 · 패 그림 · 짧은 풀이를 담은 1080×1350 이미지를 만들어 휴대폰 공유창을 엶
import { CONFIG } from "../config.js";
import { findAsset } from "./assets.js";

const loadImg = url => new Promise(res => { if (!url) return res(null); const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = url; });

function wrap(ctx, text, maxW) {
  const lines = []; let line = "";
  for (const ch of text) {
    if (ctx.measureText(line + ch).width > maxW && line) { lines.push(line); line = ch.trim() ? ch : ""; }
    else line += ch;
  }
  if (line) lines.push(line);
  return lines;
}

export async function makeCard({ title, gradeChar, gradeLabel, tagline, tiles, summary }) {
  const W = 1080, H = 1350, c = document.createElement("canvas");
  c.width = W; c.height = H;
  const x = c.getContext("2d");
  const frame = await loadImg(await findAsset("share-frame"));
  const paper = await loadImg(await findAsset("hanji-bg"));
  if (paper) x.drawImage(paper, 0, 0, W, H); else { x.fillStyle = "#efe2c4"; x.fillRect(0, 0, W, H); }
  if (frame) x.drawImage(frame, 0, 0, W, H);
  else { x.strokeStyle = "#7a2e22"; x.lineWidth = 10; x.strokeRect(40, 40, W - 80, H - 80); x.lineWidth = 2; x.strokeRect(62, 62, W - 124, H - 124); }
  const serif = '"Noto Serif KR","Nanum Myeongjo",serif';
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
  });
  x.font = `400 36px ${serif}`; x.fillStyle = "#3b2414"; x.textAlign = "left";
  wrap(x, summary, W - 220).slice(0, 4).forEach((l, i) => x.fillText(l, 110, 1030 + i * 54));
  x.textAlign = "center"; x.font = `600 34px ${serif}`; x.fillStyle = "#7a2e22";
  x.fillText(CONFIG.APP_NAME, W / 2, H - 100);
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
export function prepareShare(info, fallbackText) {
  const url = siteUrl(), text = `${fallbackText}\n할매한테 오늘 운을 물어보거라 👉 ${url}`;
  let file = null;
  const ready = makeCard(info).then(b => { file = b ? new File([b], "bokhalmae.png", { type: "image/png" }) : null; return file; }).catch(() => null);
  async function share() {
    // 그림이 아직 안 됐으면 기다리지 않고 글·주소만 바로 공유 (기다리면 누른 순간의 허락이 끝남)
    try {
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: CONFIG.APP_NAME, text }); // 그림과 함께 앱 주소도 글로
        return { res: "shared", text };
      }
      if (navigator.share) { await navigator.share({ title: CONFIG.APP_NAME, text: fallbackText, url }); return { res: "shared", text }; }
    } catch (e) {
      if (e && e.name === "AbortError") return { res: "cancel", text };
      return copyOrShow(); // 공유창이 막힌 곳(예: 다른 앱 안의 화면)
    }
    // 공유창이 아예 없는 곳(컴퓨터 등): 예전처럼 카드 그림을 내려받고 글·주소도 복사
    // 복사와 그림 기다리기를 함께 시작하고, 각각 시간제한(복사 1.5초·그림 3초)을 둠 → 무엇이 멈춰도 안내가 나옴
    const wait = ms => new Promise(r => setTimeout(() => r(false), ms));
    const copyP = Promise.race([tryCopy(text), wait(1500)]);
    const [copied] = await Promise.all([copyP, file ? null : Promise.race([ready, wait(3000)])]);
    if (file) {
      try { const u = URL.createObjectURL(file), a = document.createElement("a"); a.href = u; a.download = "bokhalmae.png"; a.click(); setTimeout(() => URL.revokeObjectURL(u), 10000); }
      catch (e3) { return { res: "manual", text, file }; }
      return copied ? { res: "saved", text } : { res: "manual", text, file };
    }
    return copied ? { res: "copied", text } : { res: "manual", text, file };
  }
  async function copyOrShow() {
    const ok = await Promise.race([tryCopy(text), new Promise(r => setTimeout(() => r(false), 1500))]);
    return ok ? { res: "copied", text } : { res: "manual", text, file };
  }
  return { share, ready };
}

export async function shareCard(info, fallbackText) { return (await prepareShare(info, fallbackText).share()).res; }
