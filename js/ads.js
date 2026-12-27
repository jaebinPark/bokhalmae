// 보상형 광고 연결 자리
// 실제 광고를 붙일 때는 realRewardedAd()만 고치면 됩니다. 끝까지 보면 true, 중간에 닫으면 false를 돌려주세요.
import { CONFIG } from "../config.js";

async function realRewardedAd() {
  // 예) Google Ad Manager 웹 보상형 광고, 앱으로 감쌌다면 AdMob 등
  // return await window.myAdSdk.showRewarded();
  return null; // 아직 연결 안 됨
}

/** 결과 화면(하루운세 · 궁합 · 친구운세) 맨 아래 배너 (한 번 채우면 저절로 바꾸지 않음)
 *  실제 배너 광고 코드는 여기에 넣으세요. 예) el.innerHTML = '<ins class="adsbygoogle" ...></ins>'; (window.adsbygoogle||[]).push({}); */
export function showBanner(el) {
  if (!el || el.classList.contains("on")) return;
  if (!el.dataset.filled) {
    const c = CONFIG.COUPANG_BANNER || {}, ok = /^https:\/\/ads-partners\.coupang\.com\//.test(c.src || ""); // 쿠팡 광고 주소만 받음
    el.innerHTML = ok
      ? `<div class="banner-note"><b class="ad-tag">광고</b>쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다</div><iframe class="banner-frame" src="${c.src.replace(/"/g, "&quot;")}" width="${+c.w || 320}" height="${+c.h || 50}" style="--bw:${+c.w || 320};--bh:${+c.h || 50}" frameborder="0" scrolling="no" referrerpolicy="unsafe-url" title="쿠팡 광고"></iframe>`
      : `<div class="banner-placeholder">광고 자리 (배너)</div>`;
    el.dataset.filled = "1";
  }
  el.classList.add("on");
}
export function hideBanner(el) { if (el) el.classList.remove("on"); }

/** 광고를 보여 주고 끝까지 봤는지 돌려줌 */
export async function showRewardedAd(testMode) {
  if (!testMode) {
    const r = await realRewardedAd();
    if (r !== null) return r;
  }
  return fakeAd(testMode);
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
