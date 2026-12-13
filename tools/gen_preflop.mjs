// 프리플랍 169가지 패의 강한 순서를 한 번 계산해 src/core/preflop.js 로 저장한다.
import { writeFileSync } from 'node:fs';
import { equityVsRandom, rng32, RANKS } from '../src/core/engine.js';

const rng = rng32(20261213);
const rows = [];
for (let hi = 14; hi >= 2; hi--) {
  for (let lo = hi; lo >= 2; lo--) {
    const a = (hi - 2) * 4, b = (lo - 2) * 4;
    const variants = hi === lo ? [['', [a, b + 1]]] : [['s', [a, b]], ['o', [a, b + 1]]];
    for (const [tag, hole] of variants) {
      const e1 = equityVsRandom(hole, [], 1, 6000, rng);
      const e3 = equityVsRandom(hole, [], 3, 6000, rng);
      rows.push({ key: RANKS[hi - 2] + RANKS[lo - 2] + tag, v: e1 + 1.6 * e3 });
    }
  }
}
rows.sort((x, y) => y.v - x.v);
const order = rows.map((r) => r.key);
writeFileSync(new URL('../src/core/preflop.js', import.meta.url),
  `// tools/gen_preflop.mjs 가 만든 파일. 프리플랍 패 169가지를 강한 순서로 나열했다.\nexport const ORDER = '${order.join(' ')}'.split(' ');\n`);
console.log(order.slice(0, 20).join(' '), '…', order.slice(-8).join(' '), order.length);
