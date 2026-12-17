// AI 의 테이블 기억 재기: 6인 테이블(사람 흉내 하나 + AI 다섯)에서 사람이 같은 수를 되풀이할 때 AI 가 판이 거듭될수록 어떻게 달라지는지 센다.
// node tools/sim-memory.mjs [테이블 수=600] [리그=0,3,7]
//   올인만: 판마다 첫 차례에 올인한다 (어떤 패든)
//   좋은 패만 올인: 상위 5% 패만 올인하고 나머지는 접는다 (기억이 엉뚱하게 넓히지 않는지)
//   여섯 번 뒤 조용히: 여섯 판 올인한 뒤로는 보통 사람처럼 둔다 (기억이 옅어지는지)
//   보통 사람: 기억이 평소 판을 바꾸지 않는지 (AI 가 기억으로 달리 둔 결정의 비율)
import * as E from '../src/core/engine.js';
import * as R from '../src/core/room.js';
import { decide, STYLES, preflopPct } from '../src/core/bots.js';

const N = Number(process.argv[2]) || 600;
const LGS = (process.argv[3] || '0,3,7').split(',').map(Number);
const HANDS = 12;
const pc = (a, b) => (b ? ((100 * a) / b).toFixed(1).padStart(5) + '%' : '    –');

const PLAY = {
  shove: (h, seat, L) => (h.street === 0 && L.canRaise ? { type: 'raise', to: L.maxTo } : L.canCheck ? { type: 'check' } : { type: 'call' }),
  nuts: (h, seat, L) => (h.street === 0 && preflopPct(h.players[seat].hole) >= 0.95 ? (L.canRaise ? { type: 'raise', to: L.maxTo } : { type: 'call' }) : L.canCheck ? { type: 'check' } : { type: 'fold' }),
  normal: (h, seat, L, rng) => decide(h, seat, STYLES[1], rng, { iters: 60 }),
};

function table(lg, rng) {
  const room = R.createRoom('mem', { league: lg });
  R.join(room, { uid: 'h', name: 'h', stack: room.bb * 100 });
  R.maintain(room, { rng, name: () => 'b' });
  if (!room.seats.every(Boolean)) throw new Error('자리가 다 차지 않았다');
  return room;
}

// 한 테이블에서 HANDS 판. play(k) 가 k 번째 판에서 사람이 두는 방식을 돌려준다. memory 가 false 면 기억 없이 둔다.
function run(lg, seed, play, memory) {
  const rng = E.rng32(seed);
  const by = Array.from({ length: HANDS }, () => ({ n: 0, called: 0, callers: 0, net: 0, shoved: 0 }));
  const st = {}, tot = { dec: 0, adapt: 0, fold: 0, face: 0 };
  for (let t = 0; t < N; t++) {
    const room = table(lg, rng);
    const hs = R.seatOf(room, 'h');
    for (let k = 0; k < HANDS; k++) {
      room.seats.forEach((x) => { x.stack = room.bb * 100; });
      room.hand = null;
      R.begin(room, rng);
      let shoved = false, callers = 0;
      while (R.active(room)) {
        const seat = R.toAct(room), h = room.hand, L = E.legal(h);
        let a;
        if (seat === hs) {
          a = play(k)(h, seat, L, rng);
          if (a.type === 'raise' && a.to >= L.maxTo && h.street === 0) shoved = true;
        } else {
          const out = {};
          a = R.botAction(room, seat, rng, memory ? { iters: 60, out } : { iters: 60, out, read: null });
          tot.dec++; if (out.adapt > 0) tot.adapt++;
          if (L.toCall > 0) { tot.face++; if (a.type === 'fold') tot.fold++; }
          if (shoved && h.street === 0 && h.aggr === hs) {
            const key = STYLES[room.seats[seat].style ?? 1].key;
            const s = (st[key] = st[key] || Array.from({ length: HANDS }, () => ({ n: 0, c: 0 })));
            s[k].n++; if (a.type === 'call' || a.type === 'raise') { s[k].c++; callers++; }
          }
        }
        R.action(room, seat, a);
      }
      const b = by[k];
      b.n++; b.net += (room.seats[hs].stack - room.bb * 100) / room.bb;
      if (shoved) { b.shoved++; if (callers) b.called++; b.callers += callers; }
    }
  }
  return { by, st, tot };
}

function show(title, lg, play) {
  const on = run(lg, 9000 + lg, play, true), off = run(lg, 9000 + lg, play, false);
  console.log(`\n■ ${title} · 리그 ${lg} · 테이블 ${N}개 × ${HANDS}판`);
  console.log('  판   올인한 판 중 누가 받은 비율      사람이 판마다 딴 칩(BB)');
  console.log('        기억 있음   기억 없음           기억 있음   기억 없음');
  for (let k = 0; k < HANDS; k++) {
    const a = on.by[k], b = off.by[k];
    console.log(`  ${String(k + 1).padStart(2)}     ${pc(a.called, a.shoved)}     ${pc(b.called, b.shoved)}            ${(a.net / a.n).toFixed(2).padStart(6)}     ${(b.net / b.n).toFixed(2).padStart(6)}`);
  }
  const keys = STYLES.map((s) => s.key).filter((k) => on.st[k]);
  if (keys.length) {
    console.log('  성향별로 올인을 받은 비율 (기억 있음): 판 1 · 2 · 3 · 4 · 6 · 8 · 12');
    for (const key of keys) console.log(`    ${key.padEnd(5)} ${[0, 1, 2, 3, 5, 7, 11].map((k) => pc(on.st[key][k].c, on.st[key][k].n)).join(' ')}`);
    console.log('  (기억 없음)');
    for (const key of keys) if (off.st[key]) console.log(`    ${key.padEnd(5)} ${[0, 1, 2, 3, 5, 7, 11].map((k) => pc(off.st[key][k].c, off.st[key][k].n)).join(' ')}`);
  }
  console.log(`  AI 의 결정 중 기억으로 달리 본 비율: ${pc(on.tot.adapt, on.tot.dec)} · 걸린 판에서 접은 비율: 기억 있음 ${pc(on.tot.fold, on.tot.face)} / 없음 ${pc(off.tot.fold, off.tot.face)}`);
  return { on, off };
}

for (const lg of LGS) {
  show('올인만 하는 사람', lg, () => PLAY.shove);
  show('좋은 패(상위 5%)만 올인하는 사람', lg, () => PLAY.nuts);
  show('여섯 판 올인한 뒤 보통으로 두는 사람', lg, (k) => (k < 6 ? PLAY.shove : PLAY.normal));
  show('보통 사람', lg, () => PLAY.normal);
}
