// 리그. 올라갈수록 가장 작은 칩이 5배·2배씩 번갈아 비싸지고(10 → 50 → 100 → 500 → 1천 → 5천 → 1만 → 5만),
// 한 번에 가져갈 수 있는 칩(바이인)은 블라인드 대비로도 늘어난다. 최소 칩은 블라인드의 40배인데, 브론즈만 25배(500)라서
// 무료 골드 한 번(500)이면 바로 앉을 수 있다.
// AI 는 가장 낮은 리그에서도 보통 사람 정도로 둔다(뻔한 실수는 드물다). 리그가 올라갈수록 조금씩 단단해진다:
// 무조건 따라가는·막 지르는 성향이 줄고(w), 엉뚱하게 소극적인 수가 줄고(noise), 계산이 조금 꼼꼼해진다(iters). 프로처럼 세지지는 않는다.
// w 는 bots.js 의 STYLES 순서(rock, tag, fox, bear, fire)대로의 비중이다.
const mk = (id, name, unit, maxBB, entry, bot, minBB = 40, more) => ({
  id, name, unit, sb: unit, bb: unit * 2, minBuy: unit * 2 * minBB, maxBuy: unit * 2 * maxBB, botBuy: unit * 2 * Math.round(maxBB / 2), entry, bot, ...(more || {}),
});
// ante: 높은 리그(플래티넘~챌린저)는 판마다 모두가 가장 작은 칩 하나(스몰 블라인드만큼)를 먼저 낸다 (사용자: "상위 리그로 가면 모든 플레이어가 게임 시작 전에 의무적으로 돈 걸어야")
// gems: 그 리그에 처음 오를 때 받는 자수정 (한 사람에 한 번씩만)
// gemPer: 그 리그의 판에서 칩을 이만큼 딸 때마다 받는 자수정 1개 (WIN_GEMS 아래 설명). 높은 리그일수록 블라인드 대비로 조금씩 후하다:
//   브론즈·실버 10BB, 골드 7.5BB, 플래티넘 6BB, 다이아 5BB, 마스터 4BB, 그랜드마스터 3.5BB, 챌린저 3BB 마다 1개.
// 자수정 리그(Geode·Cathedral·Empyrean)는 2026-12-15 뺐다. 자수정은 리그에 처음 오를 때, 하루의 첫 승리(FIRST_WIN_GEMS), 판에서 칩을 딸 때(winGems) 받는다.
export const LEAGUES = [
  mk('bronze', '브론즈', 10, 100, 0, { w: [2, 2, 3, 3, 2], noise: 0.06, iters: 200 }, 25, { gems: 0, gemPer: 200 }),
  mk('silver', '실버', 50, 150, 30000, { w: [2, 3, 3, 3, 1], noise: 0.05, iters: 240 }, 40, { gems: 50, gemPer: 1000 }),
  mk('gold', '골드', 100, 200, 80000, { w: [3, 3, 3, 2, 1], noise: 0.04, iters: 280 }, 40, { gems: 80, gemPer: 1500 }),
  mk('platinum', '플래티넘', 500, 250, 300000, { w: [3, 4, 3, 1, 1], noise: 0.03, iters: 320 }, 40, { gems: 120, ante: 500, gemPer: 6000 }),
  mk('diamond', '다이아', 1000, 300, 800000, { w: [3, 5, 3, 1, 0], noise: 0.02, iters: 360 }, 40, { gems: 200, ante: 1000, gemPer: 10000 }),
  mk('master', '마스터', 5000, 400, 3000000, { w: [3, 5, 3, 1, 0], noise: 0.012, iters: 400 }, 40, { gems: 300, ante: 5000, gemPer: 40000 }),
  mk('grandmaster', '그랜드마스터', 10000, 500, 8000000, { w: [3, 6, 3, 1, 0], noise: 0.008, iters: 420 }, 40, { gems: 500, ante: 10000, gemPer: 70000 }),
  mk('challenger', '챌린저', 50000, 600, 30000000, { w: [3, 6, 4, 0, 0], noise: 0.005, iters: 440 }, 40, { gems: 800, ante: 50000, gemPer: 300000 }),
];
export const RANKS = LEAGUES.length; // 리그 수: 0~7
export const leagueAt = (i) => LEAGUES[Math.max(0, Math.min(LEAGUES.length - 1, Number(i) | 0))];
// 골드가 모이면 다음 리그가 열린다. 한 번 열린 리그는 닫히지 않는다.
export const rankFor = (gold, cur) => { let r = Math.max(0, Math.min(RANKS - 1, Number(cur) | 0)); while (r < RANKS - 1 && gold >= LEAGUES[r + 1].entry) r++; return r; };
// 리그에 처음 오를 때 받는 자수정: 이미 받은 리그(got) 다음부터 rank 까지
export const GEM_REWARDS = LEAGUES.map((l) => l.gems || 0);
export const gemsFor = (got, rank) => { let s = 0; for (let k = Math.max(0, Number(got) | 0) + 1; k <= Math.min(RANKS - 1, Number(rank) | 0); k++) s += GEM_REWARDS[k]; return s; };
// 하루(한국 시간)의 첫 승리 — 판에서 팟을 하나라도 가져가면 — 에 받는 자수정
export const FIRST_WIN_GEMS = 20;
// 출석 체크 (2026-12-17 사용자): 7일 출석부의 칸마다 보상. 하루에 한 번, 빠져도 이어서 다음 칸. 일곱 칸을 채우면 처음 칸으로.
// 보상은 자수정으로만 (같은 날 사용자: "출석 보상 자수정으로만 해줘" → 2·3·5·7·10·15·30, 한 주 72개). 칸마다 { gems } 또는 { gold } 를 적는다.
export const ATTEND = [{ gems: 2 }, { gems: 3 }, { gems: 5 }, { gems: 7 }, { gems: 10 }, { gems: 15 }, { gems: 30 }];
// 홀덤 배우기(튜토리얼)를 처음 끝까지 하면 받는 자수정 (건너뛰면 없음) — 2026-12-16 사용자: "끝까지 하면 자수정 20"
export const TUT_GEMS = 20;
// 판에서 칩을 따면 받는 자수정 (2026-12-17 사용자: "리그에서 돈 딸 때마다 리그별로 딴 돈에 비례해서 소량의 자수정").
// 이긴 판의 순이익(가져간 팟 - 내가 낸 칩)을 자리마다 모아 두었다가(acc) 리그의 gemPer 가 찰 때마다 1개씩 준다. 남은 몫은 다음 판으로 넘긴다
// (자리에서 일어나면 버린다). 진 판은 빼지 않는다. 아주 큰 팟 하나로 한꺼번에 많이 받지 않게 한 판에 WIN_GEMS_MAX 개까지.
export const WIN_GEMS_MAX = 50;
export function winGems(league, acc, net) {
  const per = leagueAt(league).gemPer, t = Math.max(0, Number(acc) || 0) + Math.max(0, Number(net) || 0);
  const n = Math.floor(t / per);
  return n > WIN_GEMS_MAX ? { n: WIN_GEMS_MAX, acc: t % per } : { n, acc: t - n * per };
}
