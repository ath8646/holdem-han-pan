// 리그. 올라갈수록 가장 작은 칩이 5배·2배씩 번갈아 비싸지고(100 → 500 → 1천 → 5천 → 1만 → 5만),
// 한 번에 가져갈 수 있는 칩(바이인)은 블라인드 대비로도 늘어난다.
// AI 는 가장 낮은 리그에서도 보통 사람 정도로 둔다(뻔한 실수는 드물다). 리그가 올라갈수록 조금씩 단단해진다:
// 무조건 따라가는·막 지르는 성향이 줄고(w), 엉뚱하게 소극적인 수가 줄고(noise), 계산이 조금 꼼꼼해진다(iters). 프로처럼 세지지는 않는다.
// w 는 bots.js 의 STYLES 순서(rock, tag, fox, bear, fire)대로의 비중이다.
const mk = (id, name, unit, maxBB, entry, bot) => ({
  id, name, unit, sb: unit, bb: unit * 2, minBuy: unit * 2 * 40, maxBuy: unit * 2 * maxBB, botBuy: unit * 2 * Math.round(maxBB / 2), entry, bot,
});
export const LEAGUES = [
  mk('bronze', '브론즈', 100, 100, 0, { w: [2, 2, 3, 3, 2], noise: 0.06, iters: 200 }),
  mk('silver', '실버', 500, 150, 300000, { w: [2, 3, 3, 3, 1], noise: 0.05, iters: 240 }),
  mk('gold', '골드', 1000, 200, 800000, { w: [3, 3, 3, 2, 1], noise: 0.04, iters: 280 }),
  mk('platinum', '플래티넘', 5000, 250, 3000000, { w: [3, 4, 3, 1, 1], noise: 0.03, iters: 320 }),
  mk('diamond', '다이아', 10000, 300, 8000000, { w: [3, 5, 3, 1, 0], noise: 0.02, iters: 360 }),
  mk('master', '마스터', 50000, 400, 30000000, { w: [3, 5, 3, 1, 0], noise: 0.012, iters: 400 }),
];
export const leagueAt = (i) => LEAGUES[Math.max(0, Math.min(LEAGUES.length - 1, Number(i) | 0))];
// 골드가 모이면 다음 리그가 열린다. 한 번 열린 리그는 닫히지 않는다.
export const rankFor = (gold, cur) => { let r = Math.max(0, Math.min(LEAGUES.length - 1, Number(cur) | 0)); while (r < LEAGUES.length - 1 && gold >= LEAGUES[r + 1].entry) r++; return r; };
