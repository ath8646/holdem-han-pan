// AI 참여도 재기: 6인 테이블에서 AI 다섯 + 사람 흉내 하나(자리 0)로 여러 판을 돌려, AI 가 얼마나 들어오고 얼마나 접는지 센다.
// node tools/sim-bots.mjs [판 수=4000] [리그=0,3,7] [사람=tag|fire|calm]
import * as E from '../src/core/engine.js';
import { decide, STYLES, preflopPct } from '../src/core/bots.js';
import { leagueAt } from '../src/core/leagues.js';
import { botAction } from '../src/core/room.js';

const N = Number(process.argv[2]) || 4000;
const LGS = (process.argv[3] || '0,3,7').split(',').map(Number);
const WHO = process.argv[4] || 'tag';
// 사람 흉내: 보통 사람(tag), 막 올리는 사람(fire), 조용한 사람(calm: 거의 콜만)
const HUMAN = { tag: STYLES[1], fire: { key: 'h-fire', loose: 1.5, aggr: 0.95, bluff: 0.35, sticky: 0.5 }, calm: { key: 'h-calm', loose: 1.3, aggr: 0.15, bluff: 0.02, sticky: 0.7 } }[WHO];

function pickStyle(w, rng) { let x = rng() * w.reduce((a, b) => a + b, 0), i = 0; while (i < w.length - 1 && (x -= w[i]) >= 0) i++; return i; }

function run(lg) {
  const rng = E.rng32(1234 + lg);
  const L = leagueAt(lg);
  const st = { hands: 0, flops: 0, flopPlayers: 0, botDec: 0, botFold: 0, vpip: 0, pfr: 0, botHands: 0, faceOpen: 0, foldOpen: 0, hOpen: 0, hOpenWin: 0, hBet: 0, hBetWin: 0, faceBetPost: 0, foldBetPost: 0, sd: 0, bySt: {} };
  let button = 0;
  for (let k = 0; k < N; k++) {
    const styles = [-1];
    for (let s = 1; s < 6; s++) styles.push(pickStyle(L.bot.w, rng));
    const seats = [];
    for (let s = 0; s < 6; s++) seats.push({ seat: s, stack: s === 0 ? L.bb * 100 : Math.round((L.botBuy * (0.7 + 0.6 * rng())) / L.unit) * L.unit });
    const started = E.startHand({ n: 6, seats, button, sb: L.sb, bb: L.bb, unit: L.unit, ante: L.ante || 0, handNo: k + 1 }, rng);
    const h = started.hand; button = h.button;
    const room = { hand: h, league: lg, seats: styles.map((x, i) => (i === 0 ? { bot: false } : { bot: true, style: x })) };
    const did = Array(6).fill(null).map(() => ({ vpip: false, pfr: false }));
    let lastHumanBet = null; // 사람이 건 직후 다른 사람들이 다 접는지
    st.hands++;
    let sawFlop = false;
    while (!h.done) {
      const seat = h.toAct, Lg = E.legal(h), street = h.street;
      let a;
      if (seat === 0) {
        a = decide(h, 0, HUMAN, rng, { iters: 200 });
      } else {
        a = botAction(room, seat, rng);
        st.botDec++;
        const facingOpen = street === 0 && h.raises === 1 && !h.players[seat].acted;
        if (facingOpen) { st.faceOpen++; if (a.type === 'fold') st.foldOpen++; }
        if (street > 0 && Lg.toCall > 0 && h.raises === 1) { st.faceBetPost++; if (a.type === 'fold') st.foldBetPost++; }
        if (a.type === 'fold' && !Lg.canCheck) st.botFold++;
        const key = STYLES[styles[seat]].key;
        st.bySt[key] = st.bySt[key] || { hands: 0, vpip: 0, pfr: 0, dec: 0, fold: 0 };
        st.bySt[key].dec++; if (a.type === 'fold' && !Lg.canCheck) st.bySt[key].fold++;
        if (street === 0 && (a.type === 'call' || a.type === 'raise') && !(Lg.canCheck)) did[seat].vpip = true;
        if (street === 0 && a.type === 'raise') { did[seat].vpip = true; did[seat].pfr = true; }
      }
      const before = h.raises;
      if (seat === 0 && a.type === 'raise') {
        if (street === 0 && before === 0) st.hOpen++;
        if (street > 0) st.hBet++;
        lastHumanBet = { street, open: street === 0 && before === 0 };
      } else if (seat !== 0 && a.type === 'raise') lastHumanBet = null;
      E.act(h, a);
      if (h.street > 0 && !sawFlop && !h.done) { sawFlop = true; }
      if (h.done && lastHumanBet) {
        const alive = h.players.filter((q) => q.inHand && !q.folded);
        if (alive.length === 1 && alive[0].seat === 0) { if (lastHumanBet.open) st.hOpenWin++; else if (lastHumanBet.street > 0) st.hBetWin++; }
      }
    }
    const flopSeen = h.board.length >= 3 && h.players.filter((q) => q.inHand && (!q.folded || q.total > 0)).length;
    if (h.board.length >= 3) {
      // 플랍을 본 사람 수: 플랍 이후 행동했거나 끝까지 남은 사람 (대략) — 접은 시점은 따로 안 남기므로 프리플랍 직후 살아 있던 수를 쓴다
      st.flops++;
    }
    for (let s = 1; s < 6; s++) {
      const key = STYLES[styles[s]].key; st.bySt[key].hands++;
      st.botHands++;
      if (did[s].vpip) { st.vpip++; st.bySt[key].vpip++; }
      if (did[s].pfr) { st.pfr++; st.bySt[key].pfr++; }
    }
    if (h.revealed || h.board.length === 5) st.sd++;
  }
  return st;
}

const pc = (a, b) => (b ? ((100 * a) / b).toFixed(1) + '%' : '-');
for (const lg of LGS) {
  const s = run(lg);
  console.log(`\n[${leagueAt(lg).name}] ${s.hands}판, 사람=${WHO}`);
  console.log(`  AI VPIP ${pc(s.vpip, s.botHands)} · PFR ${pc(s.pfr, s.botHands)} · 오픈 레이즈 받고 접기 ${pc(s.foldOpen, s.faceOpen)} · 플랍 이후 베팅 받고 접기 ${pc(s.foldBetPost, s.faceBetPost)}`);
  console.log(`  사람이 먼저 올리면 다 접음 ${pc(s.hOpenWin, s.hOpen)} (${s.hOpen}번) · 플랍 이후 사람이 걸면 다 접음 ${pc(s.hBetWin, s.hBet)} · 플랍까지 간 판 ${pc(s.flops, s.hands)}`);
  console.log('  성향별 VPIP/PFR: ' + Object.entries(s.bySt).map(([k, v]) => `${k} ${pc(v.vpip, v.hands)}/${pc(v.pfr, v.hands)}`).join(' · '));
}
