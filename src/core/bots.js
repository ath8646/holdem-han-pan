// 규칙 기반 AI. 자기 패와 공개된 정보만 본다. 일부러 완벽하지 않게, 성향마다 다르게 둔다.
import { legal, equityVsRandom, RANKS, rankOf, suitOf } from './engine.js';
import { ORDER } from './preflop.js';

// loose: 참여 범위 배율, aggr: 올리는 정도, bluff: 블러프 빈도, sticky: 잘 안 접는 정도
export const STYLES = [
  { key: 'rock', loose: 0.72, aggr: 0.25, bluff: 0.03, sticky: 0.25 },
  { key: 'tag', loose: 0.92, aggr: 0.7, bluff: 0.12, sticky: 0.3 },
  { key: 'fox', loose: 1.25, aggr: 0.72, bluff: 0.26, sticky: 0.4 },
  { key: 'bear', loose: 1.5, aggr: 0.2, bluff: 0.03, sticky: 0.85 },
  { key: 'fire', loose: 1.6, aggr: 0.9, bluff: 0.34, sticky: 0.55 },
];

const IDX = new Map(ORDER.map((k, i) => [k, i]));
export function handKey(hole) {
  let a = rankOf(hole[0]), b = rankOf(hole[1]);
  if (a < b) { const t = a; a = b; b = t; }
  return RANKS[a - 2] + RANKS[b - 2] + (a === b ? '' : suitOf(hole[0]) === suitOf(hole[1]) ? 's' : 'o');
}
// 0(가장 약함) ~ 1(AA)
export const preflopPct = (hole) => 1 - IDX.get(handKey(hole)) / (ORDER.length - 1);

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// 다섯 칸 안에 들어오는 서로 다른 숫자가 가장 많을 때 몇 개인지 (A 는 1 로도 친다): 3 이면 두 장으로, 4 면 한 장으로 스트레이트가 된다
const span = (rs) => { const u = new Set(rs); if (u.has(14)) u.add(1); let m = 0; for (let lo = 1; lo <= 10; lo++) { let c = 0; for (let r = lo; r < lo + 5; r++) if (u.has(r)) c++; if (c > m) m = c; } return m; };
// 사람이 보드를 보는 정도의 읽기: 내 드로우(플러시·양쪽이 열린 스트레이트), 마른 보드인지, 방금 떨어진 카드가 무서운지
export function texture(hole, board) {
  const all = hole.concat(board), suitB = [0, 0, 0, 0], suitA = [0, 0, 0, 0];
  for (const c of board) suitB[suitOf(c)]++;
  for (const c of all) suitA[suitOf(c)]++;
  const open = board.length < 5;
  const fd = open && [0, 1, 2, 3].some((x) => suitA[x] === 4 && hole.some((c) => suitOf(c) === x));
  const has = new Set(all.map(rankOf)), mine = new Set(hole.map(rankOf));
  if (has.has(14)) has.add(1);
  if (mine.has(14)) mine.add(1);
  let sd = false;
  for (let lo = 1; open && lo <= 10; lo++) {
    const win = [lo, lo + 1, lo + 2, lo + 3, lo + 4], got = win.filter((r) => has.has(r));
    if (got.length !== 4 || !got.some((r) => mine.has(r))) continue;
    const miss = win.find((r) => !has.has(r));
    if ((miss === lo && lo > 1) || miss === lo + 4) sd = true; // 양쪽이 열린 스트레이트 드로우
  }
  const br = board.map(rankOf);
  const dry = Math.max(...suitB) < 2 && span(br) < 3; // 무늬가 다 다르고 이어지지도 않은 보드 (플랍)
  let scare = false;
  if (board.length >= 4) {
    const prev = board.slice(0, -1), last = board[board.length - 1], lr = rankOf(last), pr = prev.map(rankOf);
    if (lr >= 13 && lr > Math.max(...pr)) scare = true; // A·K 가 새로 떴다
    if (prev.filter((c) => suitOf(c) === suitOf(last)).length === 2) scare = true; // 같은 무늬 셋째 장: 플러시가 된다
    if ((span(pr) < 3 && span(br) >= 3) || (span(pr) < 4 && span(br) >= 4)) scare = true; // 스트레이트가 되게 이어졌다
    if (lr === Math.max(...pr)) scare = true; // 가장 높은 카드가 짝이 됐다
  }
  // 내 카드로 페어 이상을 만들었나 (보드끼리의 페어는 내 것이 아니다)
  const hr = hole.map(rankOf), made = hr[0] === hr[1] || hr.some((r) => br.includes(r));
  return { fd, sd, draw: fd || sd, dry, scare, made };
}

export function decide(h, seat, style, rng, opts = {}) {
  const st = style || STYLES[1];
  const p = h.players[seat], L = legal(h), bb = h.bb, U = h.unit;
  const pot = L.pot, toCall = L.toCall;
  const live = h.players.filter((q) => q.inHand && !q.folded);
  const nOpp = live.length - 1;
  const passive = () => (L.canCheck ? { type: 'check' } : { type: 'fold' });
  const call = () => (L.canCheck ? { type: 'check' } : { type: 'call' });
  const raise = (to) => {
    if (!L.canRaise) return call();
    to = Math.round(to / U) * U;
    if (to >= L.maxTo * 0.8) to = L.maxTo; // 스택 대부분이면 그냥 올인
    return { type: 'raise', to: clamp(to, L.minTo, L.maxTo) };
  };

  if (h.street === 0) {
    const pct = preflopPct(p.hole);
    const stackBB = (p.stack + p.bet) / bb;
    const inHand = h.players.filter((q) => q.inHand).length;
    const idx = (seat - h.button + h.n) % h.n; // 버튼에서 몇 칸 뒤인지(빈자리 포함) — 대략적인 자리 감각이면 충분하다
    const late = seat === h.button ? 1 : seat === h.sbSeat ? 0.6 : seat === h.bbSeat ? 0.5 : clamp(0.2 + 0.55 * ((idx - 3) / Math.max(1, h.n - 4)), 0.2, 0.75);
    // 앤티가 있으면 팟에 이미 죽은 돈이 많다: 그만큼 더 넓게 들어온다 (앤티 0.5BB × 6명 = 3BB 면 약 1.75배)
    const anteBB = h.ante ? (h.ante * inHand) / bb : 0, wide = Math.min(1.8, 1 + 0.25 * anteBB);
    const open = Math.min(0.85, (0.1 + 0.32 * late) * st.loose * (inHand <= 3 ? 1.35 : 1) * wide);
    const limpers = h.players.filter((q) => q.inHand && !q.folded && q.acted && q.bet === bb && q.seat !== h.bbSeat).length;
    const commit = toCall >= 0.4 * p.stack;

    if (h.raises === 0) {
      if (stackBB <= 12) {
        if (pct >= 1 - (0.18 + 0.25 * late) * st.loose) return raise(L.maxTo);
        return L.canCheck ? { type: 'check' } : pct >= 0.5 && toCall <= bb / 2 ? { type: 'call' } : { type: 'fold' };
      }
      if (pct >= 1 - open) {
        const pr = pct >= 1 - open * 0.35 ? Math.max(0.85, st.aggr) : 0.35 + 0.65 * st.aggr;
        if (rng() < pr) return raise(bb * (2.5 + limpers + (st.aggr > 0.8 ? 0.5 : 0)));
        return call();
      }
      if (L.canCheck) return { type: 'check' };
      const limp = Math.min(0.9, open * (1.3 + 0.9 * st.sticky));
      if (pct >= 1 - limp && toCall <= bb && rng() < 0.35 + 0.65 * st.sticky + (seat === h.sbSeat ? 0.3 : 0)) return { type: 'call' };
      return { type: 'fold' };
    }

    if (commit || h.raises >= 3) {
      // 올인에 가까운 금액을 받아야 할 때
      const odds = toCall / (pot + toCall);
      const short = clamp(1 - toCall / bb / 20, 0, 1);
      const range = clamp((0.03 + (0.5 - odds) * 0.35 + 0.06 * st.sticky + 0.2 * short) * (1 + 0.15 * anteBB), 0.02, 0.6);
      return pct >= 1 - range ? { type: 'call' } : passive();
    }

    if (h.raises === 1) {
      const sizeBB = h.currentBet / bb;
      const v3 = (0.035 + 0.035 * st.aggr) * Math.sqrt(st.loose);
      if (pct >= 1 - v3) return rng() < 0.55 + 0.45 * st.aggr ? raise(h.currentBet * 3 + bb) : call();
      if (pct >= 0.55 && pct <= 0.85 && late >= 0.5 && rng() < st.bluff * 0.25) return raise(h.currentBet * 3);
      // 레이즈를 받을 때 너무 쉽게 접지 않는다 (사용자: "AI 들이 너무 폴드를 많이 한다", 2026-12-16 친구 의견으로 한 번 더 넓힘). 빅 블라인드는 이미 낸 돈이 있어 더 넓게 지킨다.
      // 앤티 리그는 이미 wide 로 넓어져 있어 조금만 더한다 (높은 리그일수록 단단하게)
      const more = h.ante ? 1.08 : 1.25;
      let rc = (0.12 + 0.14 * late) * more * st.loose * (1 + 0.6 * st.sticky) * clamp(3 / sizeBB, 0.5, 1.15) * wide;
      if (seat === h.bbSeat) rc *= h.ante ? 1.65 : 1.8;
      return pct >= 1 - Math.min(0.85, rc) ? call() : passive();
    }

    // 3벳 이상을 받았을 때
    if (pct >= 1 - (0.022 + 0.02 * st.aggr)) return stackBB <= 40 ? raise(L.maxTo) : raise(h.currentBet * 2.3);
    if (pct >= 1 - (0.05 + 0.05 * st.sticky) * Math.sqrt(st.loose) * wide && toCall <= 0.3 * p.stack) return call();
    return passive();
  }

  // 플랍 이후: 무작위 상대 기준 승률을 구하고, 상대가 세게 나올수록 깎아서 본다.
  const eq = equityVsRandom(p.hole, h.board, nOpp, opts.iters || 220, rng);
  if (opts.out) opts.out.eq = eq;
  const river = h.street === 3;
  const tx = texture(p.hole, h.board);
  const drawing = !river && tx.draw;
  const few = nOpp === 1 ? 1 : nOpp === 2 ? 0.35 : 0.08; // 뻥카는 상대가 적을 때 한다
  // 거는 크기는 진짜 좋은 패와 뻥카가 같다 (크기로 들키지 않게): 마른 플랍은 작게, 뒤로 갈수록 크게
  const size = () => pot * (h.street === 1 ? (tx.dry ? 0.33 + 0.22 * rng() : 0.5 + 0.25 * rng()) : h.street === 2 ? 0.55 + 0.25 * rng() : 0.6 + 0.4 * rng());
  const bluff = (to, why) => { const a = raise(to); if (a.type === 'raise') a.bluff = why || true; return a; };
  if (toCall === 0) {
    if (!L.canRaise) return { type: 'check' };
    const vTh = Math.min(0.88, 0.6 + 0.07 * (nOpp - 1) + (river ? 0.06 : 0));
    const lead = h.pfAggressor === seat && h.street === 1;
    const r = rng();
    if (eq >= vTh) return r < 0.5 + 0.45 * st.aggr ? raise(size()) : { type: 'check' };
    // 페어 이상이 있는 보통 패: 가끔 작게 건다 (프리플랍에 올린 사람은 조금 더)
    if (tx.made && eq >= vTh - 0.14) return r < (0.12 + 0.3 * st.aggr) * (lead ? 1.5 : 1) ? raise(pot * (0.33 + 0.17 * rng())) : { type: 'check' };
    // 드로우: 세미 블러프 (아직 될 수 있는 패라 사람들도 자주 건다)
    if (drawing) return r < (0.12 + 0.3 * st.aggr + 0.3 * st.bluff) * few * (lead ? 1.3 : 1) ? bluff(size(), 'semi') : { type: 'check' };
    if (tx.made) return { type: 'check' }; // 약한 페어는 쇼다운까지 그냥 간다
    // 아무것도 없는 패: 사람처럼 '이야기'가 되는 자리에서만, 가끔 뻥카
    const others = live.filter((q) => q.seat !== seat);
    const checkedTo = others.length > 0 && others.every((q) => q.acted || q.allIn); // 다들 체크하고 내가 마지막
    const barrel = h.prevAggr === seat; // 지난 라운드에 내가 걸었고 상대가 따라왔다
    let story = 0;
    if (lead) story += tx.dry ? 0.55 : 0.3; // 프리플랍에 올린 사람이 플랍에 한 번 더 (가장 흔한 뻥카)
    else if (barrel) story += tx.scare ? 0.4 : 0.05; // 이어서 거는 건 무서운 카드가 떴을 때만. 아니면 대개 포기한다
    else if (tx.scare && checkedTo) story += 0.2; // 무서운 카드가 떴는데 다들 체크했다
    if (checkedTo) story += 0.15;
    if (river && h.board.length === 5 && texture(p.hole, h.board.slice(0, 4)).draw) story += 0.12; // 드로우를 놓쳤다: 쇼다운에서는 못 이긴다
    if (eq >= 0.55 - 0.1 * (nOpp - 1)) story *= 0.4; // 높은 카드로 쇼다운에서 이길 수도 있으면 대개 그냥 체크한다
    const pb = clamp(story, 0, 0.8) * (0.1 + 1.25 * st.bluff) * few * (river ? 0.85 : 1);
    return r < pb ? bluff(size(), lead ? 'cbet' : barrel ? 'barrel' : 'stab') : { type: 'check' };
  }
  const odds = toCall / (pot + toCall);
  const frac = toCall / Math.max(1, pot - toCall);
  const disc = (0.1 + 0.1 * Math.min(1.5, frac) + (river ? 0.04 : 0) + 0.05 * Math.max(0, h.raises - 1)) * (1 - 0.5 * st.sticky);
  const e = eq - disc;
  const commit = toCall >= 0.45 * p.stack;
  if (e >= 0.66 || eq >= 0.9) {
    if (L.canRaise && rng() < 0.35 + 0.6 * st.aggr) return raise(h.currentBet + (pot + toCall) * (0.55 + 0.35 * rng()));
    return call();
  }
  // 드로우가 있을 때 가끔 올려서 받는다 (체크 레이즈 세미 블러프) — 상대가 한 명이고 리버 전일 때만
  if (drawing && L.canRaise && nOpp === 1 && !commit && h.raises <= 1 && rng() < st.bluff * 0.35) return bluff(h.currentBet + (pot + toCall) * (0.6 + 0.2 * rng()), 'semi');
  if (e >= odds + (commit ? 0.06 : 0) - 0.05 * st.sticky) return call();
  // 아무것도 없는 레이즈 뻥카는 아주 드물게: 상대 한 명, 리버 전, 무서운 카드가 떴을 때
  if (L.canRaise && !river && nOpp === 1 && !commit && h.raises <= 1 && tx.scare && rng() < st.bluff * 0.1) return bluff(h.currentBet + (pot + toCall) * 0.7, 'raise');
  if (!commit && frac <= 0.4 && e >= odds - 0.1 && rng() < 0.12 + 0.25 * st.sticky) return call();
  return { type: 'fold' };
}
