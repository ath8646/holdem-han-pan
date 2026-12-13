// 리그. 올라갈수록 가장 작은 칩이 5배·2배씩 번갈아 비싸지고(10 → 50 → 100 → 500 → 1천 → 5천 → 1만 → 5만),
// 한 번에 가져갈 수 있는 칩(바이인)은 블라인드 대비로도 늘어난다. 최소 칩은 블라인드의 40배인데, 브론즈만 25배(500)라서
// 무료 골드 한 번(500)이면 바로 앉을 수 있다.
// AI 는 가장 낮은 리그에서도 보통 사람 정도로 둔다(뻔한 실수는 드물다). 리그가 올라갈수록 조금씩 단단해진다:
// 무조건 따라가는·막 지르는 성향이 줄고(w), 엉뚱하게 소극적인 수가 줄고(noise), 계산이 조금 꼼꼼해진다(iters). 프로처럼 세지지는 않는다.
// w 는 bots.js 의 STYLES 순서(rock, tag, fox, bear, fire)대로의 비중이다.
const mk = (id, name, unit, maxBB, entry, bot, minBB = 40, more) => ({
  id, name, unit, sb: unit, bb: unit * 2, minBuy: unit * 2 * minBB, maxBuy: unit * 2 * maxBB, botBuy: unit * 2 * Math.round(maxBB / 2), entry, bot, ...(more || {}),
});
// ante: 높은 리그(플래티넘~챌린저, Cathedral·Empyrean)는 판마다 모두가 가장 작은 칩 하나(스몰 블라인드만큼)를 먼저 낸다 (사용자: "상위 리그로 가면 모든 플레이어가 게임 시작 전에 의무적으로 돈 걸어야")
// gems: 그 리그에 처음 오를 때 받는 자수정 (한 사람에 한 번씩만: 처음부터 다시 해서 다시 올라도 또 받지 않는다)
export const LEAGUES = [
  mk('bronze', '브론즈', 10, 100, 0, { w: [2, 2, 3, 3, 2], noise: 0.06, iters: 200 }, 25, { gems: 0 }),
  mk('silver', '실버', 50, 150, 30000, { w: [2, 3, 3, 3, 1], noise: 0.05, iters: 240 }, 40, { gems: 50 }),
  mk('gold', '골드', 100, 200, 80000, { w: [3, 3, 3, 2, 1], noise: 0.04, iters: 280 }, 40, { gems: 80 }),
  mk('platinum', '플래티넘', 500, 250, 300000, { w: [3, 4, 3, 1, 1], noise: 0.03, iters: 320 }, 40, { gems: 120, ante: 500 }),
  mk('diamond', '다이아', 1000, 300, 800000, { w: [3, 5, 3, 1, 0], noise: 0.02, iters: 360 }, 40, { gems: 200, ante: 1000 }),
  mk('master', '마스터', 5000, 400, 3000000, { w: [3, 5, 3, 1, 0], noise: 0.012, iters: 400 }, 40, { gems: 300, ante: 5000 }),
  mk('grandmaster', '그랜드마스터', 10000, 500, 8000000, { w: [3, 6, 3, 1, 0], noise: 0.008, iters: 420 }, 40, { gems: 500, ante: 10000 }),
  mk('challenger', '챌린저', 50000, 600, 30000000, { w: [3, 6, 4, 0, 0], noise: 0.005, iters: 440 }, 40, { gems: 800, ante: 50000 }),
  // 자수정 리그: 골드 대신 자수정을 칩으로 바꿔 앉는다 (칩 1개 = 자수정 1개). 승급과는 따로이고, 그 리그의 최소 칩만큼 자수정이 있으면 앉는다.
  // Geode(원석) → Cathedral(결정의 성당) → Empyrean(가장 높은 하늘). AI 는 다이아·마스터·챌린저 리그만큼 단단하다.
  mk('geode', 'Geode', 1, 100, 0, { w: [3, 5, 3, 1, 0], noise: 0.02, iters: 360 }, 20, { gem: true }),
  mk('cathedral', 'Cathedral', 5, 150, 0, { w: [3, 6, 3, 1, 0], noise: 0.01, iters: 400 }, 30, { gem: true, ante: 5 }),
  mk('empyrean', 'Empyrean', 10, 200, 0, { w: [3, 6, 4, 0, 0], noise: 0.005, iters: 440 }, 40, { gem: true, ante: 10 }),
];
export const RANKS = LEAGUES.filter((l) => !l.gem).length; // 골드 리그 수 (승급은 여기까지): 0~7
export const GEM0 = RANKS; //                                  첫 자수정 리그의 번호: 8
export const isGem = (i) => !!(LEAGUES[Number(i) | 0] && LEAGUES[Number(i) | 0].gem);
export const leagueAt = (i) => LEAGUES[Math.max(0, Math.min(LEAGUES.length - 1, Number(i) | 0))];
// 골드가 모이면 다음 리그가 열린다. 한 번 열린 리그는 닫히지 않는다. (자수정 리그는 승급과 상관없다)
export const rankFor = (gold, cur) => { let r = Math.max(0, Math.min(RANKS - 1, Number(cur) | 0)); while (r < RANKS - 1 && gold >= LEAGUES[r + 1].entry) r++; return r; };
// 리그에 처음 오를 때 받는 자수정: 이미 받은 리그(got) 다음부터 rank 까지
export const GEM_REWARDS = LEAGUES.slice(0, RANKS).map((l) => l.gems || 0);
export const gemsFor = (got, rank) => { let s = 0; for (let k = Math.max(0, Number(got) | 0) + 1; k <= Math.min(RANKS - 1, Number(rank) | 0); k++) s += GEM_REWARDS[k]; return s; };
