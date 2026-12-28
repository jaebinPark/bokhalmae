// =====================================================================
// 복할매 점방 설정 파일 — 이 파일만 고쳐도 앱의 많은 부분을 바꿀 수 있어요
// =====================================================================
export const CONFIG = {
  APP_NAME: "복할매 점방",
  VERSION: "1.0.0",
  // 올릴 때마다 sw.js의 VERSION과 같이 바꾸기. 그래야 휴대폰이 예전 그림 주소(예: 지난번 패 그림)를 잊고 새 그림을 찾음
  BUILD: "v94",
  SITE_URL: "https://jaebinpark.github.io/bokhalmae/", // 배포한 앱 주소 (공유할 때 글에 붙음). 비어 있으면 지금 열린 주소
  INSTAGRAM: "bok_halmae", // 설정 화면 맨 위 할매 인스타그램 계정

  // 카카오페이 송금 링크 (카카오페이 앱 → 송금 → 송금코드에서 만든 주소를 넣으세요)
  KAKAOPAY_URL: "https://qr.kakaopay.com/281006011182942471008088", // 사용자 카카오페이 송금코드 (받는 사람 이름·프로필이 보일 수 있음)

  // 이미지 파일: assets 폴더에서 이 순서대로 찾아요 (room-bg-1.webp → .png → .jpg)
  ASSET_EXT: ["webp", "png", "jpg"],

  // 보상 (초 = 촛불 창 선반에 놓이는 초)
  REWARD: {
    attendance: 1,        // 매일 출석: 초
    firstWish: 1,         // 하루 첫 소원: 초 (광고 없이)
    wishReturn: 1,        // 소원 회향 (빈 지 7일 뒤 답하기): 초
    wishStreak7: 2,       // 7일 연속 소원: 초
    ad: 1,                // 초 밝히기(광고 1편): 초
    monthPerfect: 1,      // 한 달 매일 출석: 은잔
    todayThree: 1,        // 오늘의 세 가지(문 열기·하루운세·소원빌기)를 다 했을 때: 초
  },
  LANTERN_DAYS: 10,       // 초는 켠 날부터 이 날수가 지나면 하나씩 꺼짐 (은잔·금잔은 사라지지 않음)
  LANTERN_SLOTS: 8,       // 방 왼쪽 4개 + 오른쪽 4개
  // 초가 7개가 되면 은잔 1개로, 은잔이 7개가 되면 금잔 1개로 저절로 바뀜
  // 잠자리 (소원빌기 뒤)
  SLEEP: {
    DEFAULT_MINUTES: 30,  // 끄는 시간 기본값 (설정에서 15·30·60·0(끄지 않기))
    VOICE_FILES: 5,       // voice-pray-1 ~ 5
    VIDEO_FILES: 3,       // sleep-1 ~ 3
  },
  // 할매가 돈봉투를 가리키는 순간 (하루 한 번)
  NUDGE: {
    ON: false,            // 할매가 돈봉투를 가리키며 권하는 박스(풀이 끝·홈으로 돌아올 때·나갈 때). 2026-12-27 사용자 요청으로 끔. 다시 켜려면 true
    FIRST_DAYS: 3,        // 처음 온 날부터 이 날수 동안은 가리키지 않음
    REST_DAYS: 0,         // [다음에요]·[그냥 갈게요]를 누른 뒤 더 쉴 날수 (0 = 오늘만 쉬고 내일 다시, 1 = 내일도 쉬고 모레 다시)
  },
  AD_DAILY_LIMIT: 5,      // 하루 광고 한도
  MERGE: 7,               // 초 7개 → 은잔 1개, 은잔 7개 → 금잔 1개
  WISH_MAX_LENGTH: 100,
  SECRET_SCENE: { LINE_SEC: 2.6, LINE_SEC_DANGER: 2, START_LINES: 2, HOLD: 4, REWARD: 3, MUSIC_VOL: 0.3, MUSIC_IN: 4 }, // 할미의 비밀: 한 줄이 올라가는 초, 다 끝난 뒤 닫히기까지 초, 보는 순간 주는 초 수
  WISH_ASCEND: { XFADE: 0.4, BLACK: 3 }, // 소원 마무리 영상: 겹쳐 바꾸는 초, 끝에 검게 변하는 초
  PRAY_SECONDS: 3,        // 합장 시간 (2026-12-27 7초→3초)
  WISH_RETURN_DAYS: 7,    // 소원 회향을 묻는 날

  // 방 밝기: 초 1 · 은잔 7 · 금잔 49로 셈한 합이 이 값 이상이면 그 단계
  LIGHT_STAGES: [0, 7, 49],
  // 배경 이미지를 1장만 넣었을 때 단계별 어두운 막의 진하기 (0~1)
  DARKNESS: [0.55, 0.3, 0.05],

  // 할매의 다독임 조건
  COMFORT: {
    A_wish: { days: 7, count: 6 },        // 소원을 자주 빎
    B_friend: { days: 7, count: 5 },      // 친구운세를 자주 봄 (날 수)
    C_compat: { days: 7, count: 5 },      // 궁합을 자주 봄 (파하기 포함 횟수)
    D_reroll: { days: 7, count: 6 },      // 패를 자주 파함
    E_night: { days: 7, count: 4, from: 0, to: 4 }, // 늦은 밤 (0시~4시)
    F_heavy: { streak: 4 },               // 흉·화 연속
    G_breakup: { days: 14, count: 4 },    // '이별 후' 고름
    H_return: { gapDays: 21 },            // 오랜만에 돌아옴
    REST_DAYS: 7,                         // 같은 상황의 말은 7일 쉼
    MOOD_DAYS: 7,                         // 마음 날씨를 기억하는 날
  },

  // 화면 배치 (무대는 세로 9:16, 값은 무대 너비·높이에 대한 %)
  // 문 화면의 다섯 구역 (무대에 대한 %). 문 그림을 바꾸면 여기 숫자만 고치면 됨
  // id = 구역 번호. 자리마다 숨은 기운(木火土水金)은 날마다 섞임 (app.js doorElementOf: 같은 날·같은 사람이면 같은 배치)
  // front: true인 구역은 다른 구역 위에 놓여, 겹친 자리를 누르면 그 구역만 눌림 (문고리)
  // 구역 밖(위쪽 도깨비 조각·맨 아래 문턱)은 눌러도 반응 없음
  // showZones: true면 구역이 옅은 점선과 번호로 살짝 보임 (자리 맞출 때 켜 두고, 다 맞추면 false로)
  // 운세·사주 결과 글에서 두 손가락으로 바꿀 수 있는 글자 크기 범위 (1 = 기본). 바꾼 크기는 저장돼 다음에도 그대로 (js/zoom.js)
  READ_SCALE: { MIN: 0.8, MAX: 1.8 },
  DOOR: {
    showZones: false,
    WHITE_FROM: 5.5, // 문 영상에서 이 초부터 화면 전체가 점점 밝아져 끝에서 하얗게 (문 안으로 다가가는 때)
    VIDEO_MAX_SECONDS: 9, // 문 열리는 영상(assets/door-open.mp4)을 보여 주는 최대 시간(초). 영상이 끝나면 그보다 먼저 들어감
    zones: [
      // 2026-12-27 새 대문 그림(양옆 문틀 있음, 문짝은 가로 6~93%·세로 16~95%, 문고리 가로 38~48%·51~61%)에 맞춘 자리
      { id: 1, left: 0, top: 15, width: 44, height: 81 },                        // 1 왼쪽 문
      { id: 2, left: 34, top: 45.5, width: 15.5, height: 11, front: true },      // 2 왼쪽 문고리
      { id: 3, left: 44, top: 15, width: 12, height: 81 },                       // 3 가운데 (두 문짝이 맞닿는 틈)
      { id: 4, left: 50.5, top: 45.5, width: 15.5, height: 11, front: true },    // 4 오른쪽 문고리
      { id: 5, left: 56, top: 15, width: 44, height: 81 },                       // 5 오른쪽 문
    ],
  },
  // 바탕화면 바로가기 권하기: 첫 풀이를 보고 방으로 돌아왔을 때. [다음에요]면 며칠 뒤 다시, 최대 횟수까지
  INSTALL: { RETRY_DAYS: 3, MAX_ASKS: 3, REWARD_LANTERNS: 1 },
  // 할매 로또: 토요일 CUTOFF_HOUR시(판매 마감)가 지나면 다음 회차로, 추첨 다음 월요일 PURGE_HOUR시에 지난 회차 지움
  LOTTO: { CUTOFF_HOUR: 20, PURGE_HOUR: 17 },
  // 패 고르기 (홈화면 위): 패 12장이 아래에서 4장씩 3줄로 올라옴 (밀리초)
  // RISE_MS = 한 장이 올라오는 데 걸리는 시간 · ROW_GAP_MS = 줄과 줄 사이 간격 · TILE_GAP_MS = 한 줄 안에서 옆 패와의 간격
  PICK: { RISE_MS: 550, ROW_GAP_MS: 280, TILE_GAP_MS: 70 },
  // 패 펼치기: 고른 패가 동시에 빙글 뒤집히는 시간과, 다 뒤집힌 뒤 보여 주는 시간(밀리초)
  REVEAL: { FLIP_MS: 900, HOLD_MS: 900 },
  // 파하기 장면: SECONDS = 움직이는 webp를 보여 주는 시간(그림 길이에 맞춰 고치기), MAX_SECONDS = 영상일 때 최대 시간(초)
  BURN: { SECONDS: 3, MAX_SECONDS: 8 },
  // 결과 맨 아래 배너 광고를 띄울 운세 (daily 하루 · weekly 주 · monthly 월 · compat 궁합 · saju 사주 · friend 친구 · nextyear/nextyear2 내년·내후년)
  RESULT_BANNER_TYPES: ["daily", "weekly", "monthly", "compat", "saju", "friend", "nextyear", "nextyear2"],
  // 쿠팡 파트너스 다이나믹 배너 (iframe 코드의 src 주소와 크기). src가 비어 있으면 "광고 자리" 빈칸만 보임
  COUPANG_BANNER: { src: "https://ads-partners.coupang.com/widgets.html?id=1073104&template=carousel&trackingCode=AF7749326&subId=&width=320&height=50&tsource=", w: 320, h: 50 }, // 쿠팡 파트너스 "복할매 결과 하단 띠" 배너
  LAYOUT: {
    halmae: { left: 22, top: 20, width: 56, height: 44 },
    altar: { left: 6, top: 30, width: 22, height: 18 },     // 할매 뒤 왼쪽 제사상 (은잔·금잔)
    // (예전 방 양쪽 등 자리 · 지금은 쓰지 않음)
    lanterns: [[3, 14], [3, 26], [3, 38], [3, 50], [97, 14], [97, 26], [97, 38], [97, 50]],
    candleDesk: { left: 3, top: 56, width: 16, height: 14 }, // 앞 책상 왼쪽 촛불
    envelope: { left: 80, top: 58, width: 17, height: 11 },  // 앞 책상 오른쪽 돈봉투
    signs: { left: 6, top: 70, width: 88, height: 24 },      // 팻말 6개 (2줄 × 3개)
    // (아래 LAYOUT_VIDEO 참고)
  // 제사상 위 불 자리 (제사상 상자 안에서의 %): 위 단 금잔, 가운데 단 은잔, 아래 단 초
    altarRows: { silver: 32, gold: 76 },
    altarCols: [8, 22, 36, 50, 64, 78, 92],
  },

  // 홈 영상(ROOM_VIDEOS)이 있을 때: 영상 속 그림 위에 투명한 누르는 자리를 둠 (무대에 대한 %)
  // 영상을 바꾸면 여기 숫자만 고치면 됨. 팻말 순서는 영상대로: 하루·한주·한달·사주팔자·궁합·친구
  LAYOUT_VIDEO: {
    halmae: { left: 26, top: 18, width: 48, height: 43 },      // 할매 (누르면 한마디)
    candleDesk: { left: 0, top: 45, width: 25, height: 19 },   // 책상 왼쪽 촛불 → 촛불 창
    envelope: { left: 71, top: 46, width: 28, height: 18 },    // 책상 오른쪽 주머니 → 후원 주머니
    signs: { left: 1.5, top: 64.5, width: 95, height: 23 },    // 책상 앞 팻말 6개 (한 줄)
  },
  // ① 입장 영상: 문 열고 들어올 때 한 번만 재생되고 마지막 장면에서 멈춤 (assets 폴더의 entry-1.mp4 ~)
  //    들어올 때마다 이 중 하나를 무작위로 (지난번과 같은 건 되도록 피함). 하얀 빛에서 시작해 문 영상과 이어짐
  //    signsAt = 팻말이 책상 위에 늦게 나타나는 영상이면, 팻말을 누를 수 있게 되는 때(초)
  //    새 영상을 넣으면 여기에 한 줄 추가. 빼고 싶으면 그 줄을 지우면 됨
  //    hold = 영상이 끝난 뒤 마지막 장면에서 멈춰 있는 시간(초). 이게 있으면 끝나기 전에 겹치지 않고,
  //    다 끝나서 hold초 멈춘 다음 다음 영상과 녹아들듯 바뀜 (대사가 영상 끝 가까이까지 이어지는 영상용)
  //    fit = [가로 배율, 세로 배율, 가로 이동 %, 세로 이동 %]: 영상마다 방의 크기·위치가 조금씩 달라서(특히 가로 폭이 최대 약 3%),
  //    넘어갈 때 화면이 넓어졌다 좁아졌다 하지 않게 맞추는 값. entry-1 첫 장면의 움직이지 않는 곳(천장 들보·창호·벽)을 기준으로
  //    자동 측정. 2026-12-27 다시 잼: B2·B4·entry-5는 아래쪽(책상·촛대·할매)이 최대 2% 아래로 내려가 있어서 위아래가 오르내려 보였음 →
  //    위(들보·창호)와 아래(촛대·책상) 둘 다 맞도록 세로 배율·이동을 정함. 가장자리가 비지 않게 모두 약 4.7% 확대. 새 영상을 넣으면 다시 재야 함
  //    talk: false = 할매가 말하지 않는 영상(쉬는 모습·촛불·금화). 말하는 영상 뒤에는 이런 영상이 나오게 함(ROOM_QUIET)
  //    (2026-12-27 Higgsfield Seedance로 새로 만든 영상. 프롬프트는 media/shots.md)
  ROOM_VIDEOS: [
    { file: "entry-1", hold: 0.6, fit: [1.047, 1.047, 0, 0] }, // 9초 · 대사 3.8~8.8초
    { file: "entry-2", hold: 0.6, fit: [1.0381, 1.0458, -0.34, -0.01] }, // 9초 · 대사 4.0~8.7초
    { file: "entry-3", hold: 0.6, fit: [1.0669, 1.0465, 0.52, 0.01] }, // 9초 · 대사 4.0~8.6초
    { file: "entry-4", hold: 0.3, fit: [1.0423, 1.0472, -0.47, 0.01] }, // 9초 · 대사 3.8~7.8초
    { file: "entry-5", hold: 0.6, fit: [1.0522, 1.0306, -0.26, -0.43] }, // 9초 · 대사 3.6~7.8초, 손 모음이 9초 직전에 끝남
  ],
  // ② 홈 영상: 입장 영상이 끝나면 이 영상들을 무작위 순서로 계속 이어서 재생 (소리도 계속, 같은 영상이 연달아 나오지 않게)
  //    비어 있으면 입장 영상의 마지막 장면에서 멈춰 있음. 새 영상은 assets/에 넣고 한 줄 추가
  //    자연스럽게 이어지려면: 모든 영상의 첫 장면과 마지막 장면이 같은 자세여야 함 (입장 영상의 마지막 장면과도)
  ROOM_LOOPS: [
    { file: "room-loop-a1", hold: 0.3, fit: [1.0761, 1.0471, 0.84, 0.03] }, // 12초 · 주머니 달래고 말함 · 대사 5.8~11.6초
    { file: "room-loop-a2", fit: [1.0797, 1.0466, 0.73, 0.01] },            // 12초 · 대사 4.8~10.3초
    { file: "room-loop-a3", fit: [1.0703, 1.0487, 0.79, 0] },            // 12초 · 대사 4.7~10.4초
    { file: "room-loop-a4", hold: 0, fit: [1.0439, 1.0466, -0.05, 0.01] },   // 12초 · 대사 5.1~10.4초, 손이 11.5초에 돌아옴
    { file: "room-loop-a5", fit: [1.0708, 1.0468, 0.84, 0.02] },            // 12초 · 대사 5.2~10.3초
    { file: "room-loop-b1", fit: [1.0405, 1.0458, 0.71, 0.03] },            // 12초 · 덕담 · 대사 2.4~9.0초
    { file: "room-loop-b2", fit: [1.0373, 1.018, -0.79, -0.8] },            // 12초 · 대사 2.0~8.5초
    { file: "room-loop-b3", fit: [1.0755, 1.0467, 0.68, 0.02] },            // 12초 · 대사 2.0~8.3초
    { file: "room-loop-b4", fit: [1.0559, 1.0306, -0.89, -0.54] },            // 12초 · 대사 2.5~9.3초
    { file: "room-loop-b5", fit: [1.0376, 1.0475, -0.79, 0] },            // 12초 · 대사 2.6~8.6초
    { file: "room-loop-c1", hold: 0, fit: [1.047, 1.0468, -1.15, -0.4], talk: false },   // 5초 · 눈 깜빡임 (끝 정지가 짧음)
    { file: "room-loop-c2", fit: [1.0473, 1.0468, -0.16, 0.02], talk: false },            // 5초 · 촛불 흔들림
    { file: "room-loop-c3", hold: 0, fit: [1.0763, 1.0469, 0.89, 0.06], signs: false, talk: false },   // 9초 · 금화 한 닢 (손 모음이 8.5초에 끝남)
    { file: "room-loop-c5", fit: [1.0533, 1.0466, -0.08, 0.01], talk: false },            // 8초 · 숨 한 번
  ],
  ROOM_DIP: 0.08, // 영상이 넘어갈 때 방이 살짝 더 어두워지는 정도(0=안 어두워짐, 1=까맣게). 장면 차이가 덜 보이고 눈이 편함
  ROOM_FLICKER: 0.06, // 촛불이 일렁이듯 방이 늘 아주 미세하게 어두워졌다 밝아졌다 하는 정도(0=끔). 영상이 넘어가는 것도 이 일렁임에 묻혀 자연스러움
  ROOM_QUIET: { after: 2, more: 0.35 }, // 말하는 영상 뒤에 말 없는 영상(talk: false)을 after개 넣음, 그 뒤에도 more 확률로 말 없는 영상 하나 더 (2026-12-27 1→2: 말이 많다고 하셔서)
  ROOM_SIGNS_FIXED: true, // 아래 목패 6개를 영상 대신 움직이지 않는 한 장의 그림(assets/room-signs.webp, entry-1 끝 장면)으로 고정
  //    영상 목록에서 signs: false인 영상(동전이 목패 위로 떨어지는 c3)은 그 영상 동안만 고정 그림을 빼고 영상 속 목패를 보여 줌
  ROOM_XFADE: 1.5, // 영상이 넘어갈 때 녹아들듯 겹쳐 바뀌는 시간(초). 길수록 부드럽지만 두 장면이 겹쳐 보이는 시간도 길어짐
  DARKNESS_VIDEO: [0.3, 0.15, 0], // 홈 영상일 때 방 밝기 단계별 어두운 막 (영상이 잘 보이게 그림보다 옅게)

  // 테스트 모드: 광고 대신 3초 가짜 광고, 날짜 바꾸기 (설정 → 버전을 7번 누르면 켜짐)
  TEST_MODE_DEFAULT: false,
  FAKE_AD_SECONDS: 3,
};
