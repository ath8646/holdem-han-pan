// 팟에 칩이 모일 때(여러 자리의 베팅이 조금씩 늦게 차례로 날아올 때) 칩이 모두 제 칸에 앉는지 본다.
// 예전에는 늦게 출발하는 칩이 처음에 잰 칸으로 날아가, 그사이 다른 칩이 들어와 더미 모양이 바뀌면 엉뚱한 곳에 앉아
// 팟 칩이 두 줄로 겹쳐 흩어져 보였다 (2026-12-16 사용자: "팟에 쌓여 있는 칩들이 이상해").
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { writeFileSync } from 'node:fs';

const root = new URL('..', import.meta.url).pathname;
writeFileSync(root + 'test/.chips-entry.mjs', "export * as C from '../src/client/chips.js';\nexport * as A from '../src/client/anim.js';\n");
const quiet = { name: 'quiet', setup(b) {
  b.onResolve({ filter: /sound\.js$/ }, () => ({ path: 'sound', namespace: 'quiet' }));
  b.onLoad({ filter: /.*/, namespace: 'quiet' }, () => ({ contents: 'export const Snd = { on: false, chip() {}, buzz() {} };' }));
} };
const out = await build({ entryPoints: [root + 'test/.chips-entry.mjs'], bundle: true, format: 'esm', write: false, plugins: [quiet], logLevel: 'silent' });
writeFileSync(root + 'test/.chips.bundle.mjs', out.outputFiles[0].text);

// 칩 코드가 쓰는 만큼만 흉내 낸 DOM
class El {
  constructor() {
    this.className = ''; this.style = {}; this.parentNode = null; this.kids = [];
    const me = this;
    this.classList = {
      toggle(c, on) { const s = new Set(me.className.split(' ').filter(Boolean)); if (on === undefined ? !s.has(c) : on) s.add(c); else s.delete(c); me.className = [...s].join(' '); },
      contains: (c) => me.className.split(' ').includes(c),
      add(c) { this.toggle(c, true); },
      remove(c) { this.toggle(c, false); },
    };
  }
  appendChild(e) { if (e.parentNode) e.remove(); e.parentNode = this; this.kids.push(e); return e; }
  remove() { if (this.parentNode) { const k = this.parentNode.kids; k.splice(k.indexOf(this), 1); this.parentNode = null; } }
}
globalThis.document = { createElement: () => new El() };
const { C, A } = await import(root + 'test/.chips.bundle.mjs');
A.useManual();

// 더미의 모든 칩이 지금 더미 모양의 제 칸에(위치·겹침 순서) 있는지
function misplaced(pile) {
  const sl = pile.slots();
  return pile.chips.filter((c) => {
    const s = A.st(c.el), t = sl.get(c);
    return Math.hypot(s.x - t.x, s.y - t.y) > 0.5 || Math.abs(s.s - t.s) > 0.01 || Number(c.el.style.zIndex) !== t.z;
  }).length;
}
const seats = [[60, 380], [60, 150], [200, 60], [340, 150], [340, 380]];
function table() {
  const layer = new El();
  const pot = new C.Pile({ layer, at: () => ({ x: 200, y: 300 }), size: () => 22, rows: 7, z: 500 });
  const bets = seats.map(([x, y], i) => new C.Pile({ layer, at: () => ({ x, y }), size: () => 20, rows: 5, z: 100, ck: i % 2 ? 'crane' : 'classic' }));
  return { layer, pot, bets };
}
// table.js 의 collect 와 같은 모양: 자리마다 45ms 씩 늦게, 칩마다 14ms 씩 늦게 팟으로 보낸다
function collect(t, amounts) {
  t.bets.forEach((b, i) => C.fill(b, amounts[i]));
  t.bets.forEach((b, i) => C.moveAll(b, t.pot, { delay: i * 45, stagger: 14, vel: 0.5, lift: 0.12 }));
}

// 1) 화면 그대로: 다섯 자리가 20 · 20 · 20 · 10 · 20 을 내 팟 90 (10 칩 아홉 개라 tidy 가 바꾸지 않는다)
{
  const t = table();
  collect(t, [20, 20, 20, 10, 20]);
  await A.advance(520);
  C.tidy(t.pot);
  await A.advance(1500);
  assert.equal(t.pot.total(), 90);
  assert.equal(misplaced(t.pot), 0, '팟 90: 칩이 모두 제 칸에 앉는다');
}
// 2) 여러 판 · 여러 금액: 모일 때마다 모든 칩이 제 칸에 있고, 금액이 맞고, 베팅 더미는 비어 있다
{
  let rnd = 7;
  const rand = (n) => { rnd = (rnd * 1103515245 + 12345) % 2147483648; return rnd % n; };
  for (let round = 0; round < 20; round++) {
    const t = table();
    let sum = 0;
    for (let street = 0; street < 3; street++) {
      const amounts = seats.map(() => 10 * (1 + rand(30)));
      sum += amounts.reduce((a, b) => a + b, 0);
      collect(t, amounts);
      await A.advance(100 + rand(500));
      if (rand(2)) C.tidy(t.pot);
      await A.advance(1600);
      assert.equal(t.pot.total(), sum);
      assert.ok(t.bets.every((b) => b.chips.length === 0));
      assert.equal(misplaced(t.pot), 0, `판 ${round} · ${street + 1}번째 모음: 칩이 모두 제 칸에 앉는다`);
    }
    // 판이 끝나 팟을 내 칩 더미(고정 열)로 가져온다
    const mine = new C.Pile({ layer: t.layer, at: () => ({ x: 200, y: 460 }), size: () => 36, rows: 5, z: 50, colAt: (v) => ({ x: 120 + C.tierOf(v) * 40, y: 460 }), own: true, ck: 'frost' });
    C.move(t.pot, mine, sum, { stagger: 24 });
    await A.advance(1500 + 24 * mine.chips.length); // 칩마다 24ms 씩 늦게 떠난다
    assert.equal(mine.total(), sum);
    assert.equal(t.pot.chips.length, 0);
    assert.equal(misplaced(mine), 0, `판 ${round}: 가져온 칩도 제 칸에 앉는다`);
    assert.ok(mine.chips.every((c) => c.ck === 'frost'), '내 더미에 들어온 칩은 내 스킨이 된다');
  }
}
// 3) 아직 출발하지 않은 칩을 다른 더미로 옮기면(출발 전에 판이 끝났다) 예전 목적지로 날아가지 않는다
{
  const t = table();
  collect(t, [50, 50, 50, 50, 50]);
  await A.advance(30);
  const other = new C.Pile({ layer: t.layer, at: () => ({ x: 40, y: 40 }), size: () => 22, rows: 7, z: 700 });
  C.moveAll(t.pot, other, { stagger: 0 });
  await A.advance(2000);
  assert.equal(other.total(), 250);
  assert.equal(t.pot.chips.length, 0);
  assert.equal(misplaced(other), 0, '옮겨 간 더미에서도 제 칸에 앉는다');
}
console.log('칩 시험 통과: 팟에 모이는 칩 · 가져오는 칩이 모두 제 칸에 앉는다');
process.exit(0); // 시험용 시계(MessageChannel)가 남아 있어도 끝낸다
