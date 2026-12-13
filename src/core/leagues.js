// 리그. 올라갈수록 가장 작은 칩이 5배·2배씩 번갈아 비싸지고(10 → 50 → 100 → 500 → 1천 → 5천 → 1만 → 5만),
// 한 번에 가져갈 수 있는 칩(바이인)은 블라인드 대비로도 늘어난다. 최소 칩은 블라인드의 40배인데, 브론즈만 25배(500)라서
// 무료 골드 한 번(500)이면 바로 앉을 수 있다.
// AI 는 가장 낮은 리그에서도 보통 사람 정도로 둔다(뻔한 실수는 드물다). 리그가 올라갈수록 조금씩 단단해진다:
// 무조건 따라가는·막 지르는 성향이 줄고(w), 엉뚱하게 소극적인 수가 줄고(noise), 계산이 조금 꼼꼼해진다(iters). 프로처럼 세지지는 않는다.
// w 는 bots.js 의 STYLES 순서(rock, tag, fox, bear, fire)대로의 비중이다.
const mk = (id, name, unit, maxBB, entry, bot, minBB = 40) => ({
  id, name, unit, sb: unit, bb: unit * 2, minBuy: unit * 2 * minBB, maxBuy: unit * 2 * maxBB, botBuy: unit * 2 * Math.round(maxBB / 2), entry, bot,
});
export const LEAGUES = [
  mk('bronze', '브론즈', 10, 100, 0, { w: [2, 2, 3, 3, 2], noise: 0.06, iters: 200 }, 25),
  mk('silver', '실버', 50, 150, 30000, { w: [2, 3, 3, 3, 1], noise: 0.05, iters: 240 }),
  mk('gold', '골드', 100, 200, 80000, { w: [3, 3, 3, 2, 1], noise: 0.04, iters: 280 }),
  mk('platinum', '플래티넘', 500, 250, 300000, { w: [3, 4, 3, 1, 1], noise: 0.03, iters: 320 }),
  mk('diamond', '다이아', 1000, 300, 800000, { w: [3, 5, 3, 1, 0], noise: 0.02, iters: 360 }),
  mk('master', '마스터', 5000, 400, 3000000, { w: [3, 5, 3, 1, 0], noise: 0.012, iters: 400 }),
  mk('grandmaster', '그랜드마스터', 10000, 500, 8000000, { w: [3, 6, 3, 1, 0], noise: 0.008, iters: 420 }),
  mk('challenger', '챌린저', 50000, 600, 30000000, { w: [3, 6, 4, 0, 0], noise: 0.005, iters: 440 }),
];
export const leagueAt = (i) => LEAGUES[Math.max(0, Math.min(LEAGUES.length - 1, Number(i) | 0))];
// 골드가 모이면 다음 리그가 열린다. 한 번 열린 리그는 닫히지 않는다.
export const rankFor = (gold, cur) => { let r = Math.max(0, Math.min(LEAGUES.length - 1, Number(cur) | 0)); while (r < LEAGUES.length - 1 && gold >= LEAGUES[r + 1].entry) r++; return r; };
