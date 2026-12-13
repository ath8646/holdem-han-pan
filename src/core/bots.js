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
    const open = (0.1 + 0.32 * late) * st.loose * (inHand <= 3 ? 1.35 : 1);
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
      if (pct >= 1 - limp && toCall <= bb && rng() < 0.25 + 0.75 * st.sticky + (seat === h.sbSeat ? 0.3 : 0)) return { type: 'call' };
      return { type: 'fold' };
    }

    if (commit || h.raises >= 3) {
      // 올인에 가까운 금액을 받아야 할 때
      const odds = toCall / (pot + toCall);
      const short = clamp(1 - toCall / bb / 20, 0, 1);
      const range = clamp(0.03 + (0.5 - odds) * 0.35 + 0.06 * st.sticky + 0.2 * short, 0.02, 0.5);
      return pct >= 1 - range ? { type: 'call' } : passive();
    }

    if (h.raises === 1) {
      const sizeBB = h.currentBet / bb;
      const v3 = (0.035 + 0.035 * st.aggr) * Math.sqrt(st.loose);
      if (pct >= 1 - v3) return rng() < 0.55 + 0.45 * st.aggr ? raise(h.currentBet * 3 + bb) : call();
      if (pct >= 0.55 && pct <= 0.85 && late >= 0.5 && rng() < st.bluff * 0.25) return raise(h.currentBet * 3);
      let rc = (0.1 + 0.12 * late) * st.loose * (1 + 0.6 * st.sticky) * clamp(3 / sizeBB, 0.5, 1.15);
      if (seat === h.bbSeat) rc *= 1.5;
      return pct >= 1 - Math.min(0.85, rc) ? call() : passive();
    }

    // 3벳 이상을 받았을 때
    if (pct >= 1 - (0.022 + 0.02 * st.aggr)) return stackBB <= 40 ? raise(L.maxTo) : raise(h.currentBet * 2.3);
    if (pct >= 1 - (0.05 + 0.05 * st.sticky) * Math.sqrt(st.loose) && toCall <= 0.3 * p.stack) return call();
    return passive();
  }

  // 플랍 이후: 무작위 상대 기준 승률을 구하고, 상대가 세게 나올수록 깎아서 본다.
  const eq = equityVsRandom(p.hole, h.board, nOpp, opts.iters || 220, rng);
  const river = h.street === 3;
  if (toCall === 0) {
    if (!L.canRaise) return { type: 'check' };
    const vTh = Math.min(0.88, 0.6 + 0.07 * (nOpp - 1) + (river ? 0.06 : 0));
    const lead = h.pfAggressor === seat && h.street === 1;
    const r = rng();
    if (eq >= vTh) return r < 0.5 + 0.45 * st.aggr ? raise(pot * (0.5 + 0.4 * rng())) : { type: 'check' };
    if (eq >= vTh - 0.14) return r < (0.12 + 0.3 * st.aggr) * (lead ? 1.5 : 1) ? raise(pot * (0.33 + 0.17 * rng())) : { type: 'check' };
    let pb = (st.bluff * (lead ? 1.6 : 0.7)) / Math.max(1, nOpp * nOpp * 0.6) * (river ? 0.8 : 1);
    if (lead) pb += (0.25 * st.aggr) / nOpp;
    return r < pb ? raise(pot * (0.5 + 0.2 * rng())) : { type: 'check' };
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
  if (e >= odds + (commit ? 0.06 : 0) - 0.05 * st.sticky) return call();
  if (L.canRaise && !river && nOpp === 1 && !commit && rng() < st.bluff * 0.18) return raise(h.currentBet + (pot + toCall) * 0.7);
  if (!commit && frac <= 0.4 && e >= odds - 0.1 && rng() < 0.12 + 0.25 * st.sticky) return call();
  return { type: 'fold' };
}
