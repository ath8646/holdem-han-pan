// 카드 스킨. 스킨마다 앞·뒤 그림(ART)과, 나눠 줄 때·뒤집을 때의 움직임·이펙트(MOVE)가 다르다.
// 산 사람의 화면에서만 바뀐다. 테이블(table.js)과 상점 미리보기(demo)가 같은 함수를 쓴다.
// 색과 테두리는 index.html 의 .dk-* 가, 소리는 sound.js 의 Snd.card 가 맡는다.
import * as A from './anim.js';
import { Snd } from './sound.js';
import { rankOf, suitOf, rankLabel } from '../core/engine.js';
import { LG, LG_ART, LG_CSS, lgOf, raysOf } from './league-look.js';
import { NEW_ART, NEW_CSS } from './shop-look.js';

const P2 = Math.PI * 2, UP = -Math.PI / 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const rot = (n, fn) => Array.from({ length: n }, (_, i) => fn((360 / n) * i)).join('');
const svg = (body) => '<svg class="art" viewBox="0 0 100 140" aria-hidden="true">' + body + '</svg>';

/* ───────── 그림 ───────── */

// 톱니바퀴 (이 n 개, 가운데가 뚫려 있고 살 네 개)
export function gearSvg(cls, n) {
  const step = P2 / n;
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = i * step;
    for (const [r, t] of [[24.5, a - step * 0.3], [30, a - step * 0.16], [30, a + step * 0.16], [24.5, a + step * 0.3]]) d += (d ? 'L' : 'M') + (r * Math.cos(t)).toFixed(1) + ' ' + (r * Math.sin(t)).toFixed(1);
  }
  return '<svg class="orn ' + cls + '" viewBox="-32 -32 64 64" aria-hidden="true"><path fill-rule="evenodd" d="' + d + 'ZM16 0A16 16 0 10-16 0 16 16 0 1016 0Z"/><path class="sp" d="M-16 0H16M0-16V16"/><circle r="6.5"/><circle class="ax" r="2.4"/></svg>';
}
const fly = (x, y, r) => '<circle cx="' + x + '" cy="' + y + '" r="' + (r * 2.2).toFixed(1) + '" fill="#7CFFD4" fill-opacity=".2"/><circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="url(#gFly)"/><circle cx="' + x + '" cy="' + y + '" r="' + (r * 0.45).toFixed(1) + '" fill="#F2FFFB"/>';
const BOLT = 'M61 18L27 80h21l-11 44 38-66H53l16-40z';
const BLOSSOM = rot(5, (a) => '<ellipse rx="4.2" ry="5.6" cy="-6.4" transform="rotate(' + a + ')"/>');
const ORBITS = '<rect x="1" y="1" width="98" height="138" rx="10.5" stroke="url(#gHole)" stroke-width="1.6"/>'
  + '<ellipse cx="50" cy="70" rx="44" ry="15" stroke="#7A5CFF" stroke-opacity=".5" transform="rotate(-26 50 70)"/>'
  + '<ellipse cx="50" cy="70" rx="40" ry="11" stroke="#4FE3FF" stroke-opacity=".32" transform="rotate(34 50 70)"/>'
  + '<g fill="#fff"><circle cx="20" cy="102" r="1.3" fill-opacity=".8"/><circle cx="84" cy="42" r="1.5" fill-opacity=".8"/><circle cx="68" cy="120" r="1" fill-opacity=".6"/><circle cx="32" cy="28" r="1" fill-opacity=".6"/><circle cx="90" cy="98" r=".9" fill-opacity=".5"/></g>';
// 왕관 (랭킹 1등 전용): 보랏빛 비단 위의 금관, 월계수, 빛살, 반짝이는 별
export const CROWN_G = '<path d="M29 77L26 49 39 62 50 40 61 62 74 49 71 77z" fill="url(#gGold)" stroke="#8A5A00" stroke-width="1.1" stroke-linejoin="round"/>'
  + '<path d="M33 74L31.5 57 40 65.5 50 47.5 60 65.5 68.5 57 67 74z" fill="#FFF1B8" fill-opacity=".3"/>'
  + '<rect x="28" y="74" width="44" height="10" rx="2.5" fill="url(#gGold)" stroke="#8A5A00" stroke-width="1.1"/>'
  + '<circle cx="50" cy="79" r="3.2" fill="#E0303F" stroke="#7A0010" stroke-width=".8"/><circle cx="38.5" cy="79" r="2.3" fill="#3A7BFF" stroke="#0B2E80" stroke-width=".7"/><circle cx="61.5" cy="79" r="2.3" fill="#2FCB7A" stroke="#0B6B3A" stroke-width=".7"/>'
  + '<g fill="url(#gGold)" stroke="#8A5A00" stroke-width=".9"><circle cx="26" cy="48" r="2.8"/><circle cx="50" cy="39" r="3.2"/><circle cx="74" cy="48" r="2.8"/></g><g fill="#fff"><circle cx="49" cy="38" r="1"/><circle cx="25.2" cy="47.2" r=".8"/><circle cx="73.2" cy="47.2" r=".8"/><circle cx="49" cy="78" r=".9"/></g>';
const LEAF = (x, y, a) => '<ellipse cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" rx="2.1" ry="4.8" transform="rotate(' + a.toFixed(0) + ' ' + x.toFixed(1) + ' ' + y.toFixed(1) + ')"/>';
const LAUREL = (() => {
  let g = '<path d="M44 107A31 31 0 0 1 20.5 66M56 107A31 31 0 0 0 79.5 66" fill="none" stroke="#C99A2E" stroke-width="1.2"/><g fill="#E8B93A" stroke="#8A5A00" stroke-width=".5">';
  for (let i = 0; i < 7; i++) {
    const t = ((102 + i * 14) * Math.PI) / 180, x = 50 + 31 * Math.cos(t), y = 76 + 31 * Math.sin(t), a = (t * 180) / Math.PI + 65;
    g += LEAF(x, y, a) + LEAF(100 - x, y, -a);
  }
  return g + '</g>';
})();
const SPARK = (x, y, r) => '<path d="M' + x + ' ' + (y - r) + 'Q' + x + ' ' + y + ' ' + (x + r) + ' ' + y + 'Q' + x + ' ' + y + ' ' + x + ' ' + (y + r) + 'Q' + x + ' ' + y + ' ' + (x - r) + ' ' + y + 'Q' + x + ' ' + y + ' ' + x + ' ' + (y - r) + 'z"/>';
const GOLDEN = (w) => '<rect x="5" y="5" width="90" height="130" rx="7.5" stroke="url(#gGold)" stroke-width="' + w + '"/><rect x="9.5" y="9.5" width="81" height="121" rx="4.5" stroke="#E8B93A" stroke-opacity=".5"/>'
  + '<g fill="#F5C542"><path d="M14 10l3 3-3 3-3-3z"/><path d="M86 10l3 3-3 3-3-3z"/><path d="M14 124l3 3-3 3-3-3z"/><path d="M86 124l3 3-3 3-3-3z"/></g>';
const BRASS = (c, o) => '<rect x="5" y="5" width="90" height="130" rx="7.5" stroke="' + c + '" stroke-width="' + o + '"/><rect x="9.5" y="9.5" width="81" height="121" rx="4.5" stroke="' + c + '" stroke-opacity=".4"/>';

const ART = {
  // 종이학: 접은 자국이 난 종이, 뒷면에는 흰 종이학
  crane: {
    back: svg('<path d="M0 0L100 140M100 0L0 140M50 0v140M0 70h100" stroke="#fff" stroke-opacity=".13"/><rect x="6.5" y="6.5" width="87" height="127" rx="6" stroke="#fff" stroke-opacity=".55" stroke-width="1.5"/>'
      + '<g transform="translate(50 74)"><path d="M0-6L-34-20-9 7z" fill="#fff"/><path d="M0-6L34-20 9 7z" fill="#F1DFD0"/><path d="M-9 7L0-6 9 7 0 24z" fill="#FBF3EA"/><path d="M0-6L9 7 0 24z" fill="#E7D2C0"/><path d="M-3.5-5L0-34 3.5-5z" fill="#fff"/><path d="M0-34l9 4-8 3z" fill="#F1DFD0"/></g>'),
    front: svg('<path d="M0 44L100 112M100 44L0 112" stroke="#BFAF8C" stroke-opacity=".5"/><rect x="9" y="117" width="13" height="13" rx="2.5" fill="#C8372D"/><path d="M12.5 123.5h6M15.5 120.5v6" stroke="#F8F1E1" stroke-width="1.5" stroke-linecap="round"/>'),
  },
  // 눈꽃: 얼음 결정의 면, 뒷면에는 눈꽃
  frost: {
    back: svg('<path d="M0 0h44L0 60z" fill="#fff" fill-opacity=".12"/><path d="M100 140H56l44-60z" fill="#fff" fill-opacity=".12"/><path d="M100 0v40L72 0z" fill="#fff" fill-opacity=".08"/><path d="M0 140v-40l28 40z" fill="#fff" fill-opacity=".08"/>'
      + '<g transform="translate(50 70)" stroke="#fff" stroke-width="3.2" stroke-linecap="round">' + rot(6, (a) => '<path transform="rotate(' + a + ')" d="M0 0V-27M0-15l-7-7M0-15l7-7"/>') + '</g><circle cx="50" cy="70" r="4" fill="#fff"/>'
      + '<rect x="5.5" y="5.5" width="89" height="129" rx="7" stroke="#fff" stroke-opacity=".5" stroke-width="1.3"/>'),
    front: svg('<path d="M100 140H50l50-66z" fill="#7CC8EA" fill-opacity=".2"/><path d="M100 140H76l24-32z" fill="#7CC8EA" fill-opacity=".24"/><path d="M0 0h28L0 38z" fill="#7CC8EA" fill-opacity=".16"/>'
      + '<g transform="translate(80 24)" stroke="#7CC8EA" stroke-width="1.8" stroke-linecap="round">' + rot(6, (a) => '<path transform="rotate(' + a + ')" d="M0 0V-10M0-6l-3-3M0-6l3-3"/>') + '</g>'),
  },
  // 반딧불: 밤의 풀밭 위로 떠다니는 불빛
  firefly: {
    back: svg('<rect x="5.5" y="5.5" width="89" height="129" rx="7" stroke="#7CFFD4" stroke-opacity=".5" stroke-width="1.4"/>'
      + '<path d="M14 134c2-18 6-28 12-36M27 134c0-14 2-24 8-34M41 134c1-12 5-20 10-26M61 134c-1-14-5-24-12-32M75 134c-1-16-4-26-10-34M88 134c-2-16-6-24-10-30" stroke="#1F6B5A" stroke-width="2.2" stroke-linecap="round"/>'
      + fly(50, 54, 6) + fly(29, 72, 4.2) + fly(71, 78, 4.6) + fly(45, 93, 3.2) + fly(65, 36, 3) + fly(24, 38, 2.6) + fly(79, 106, 2.4)),
    front: svg('<path d="M10 135c1-11 3-17 7-23M20 135c0-9 2-15 6-20M31 135c0-7 2-11 5-15" stroke="#1F6B5A" stroke-width="1.8" stroke-linecap="round"/>' + fly(84, 20, 2.6) + fly(73, 36, 1.7) + fly(16, 104, 2.1)),
  },
  // 번개: 먹구름 위의 번개
  bolt: {
    back: svg('<rect x="5" y="5" width="90" height="130" rx="7.5" stroke="#FFD83D" stroke-width="1.6"/><rect x="9.5" y="9.5" width="81" height="121" rx="4.5" stroke="#FFD83D" stroke-opacity=".3"/><path d="' + BOLT + '" fill="#FFD83D"/>'
      + '<path d="M13 44l9 5-6 8 9 5M87 96l-9-5 6-8-9-5" stroke="#FFE98A" stroke-opacity=".7" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"/>'),
    front: svg('<path d="' + BOLT + '" fill="#FFD83D" fill-opacity=".14"/><path d="M69 18L53 58h22" stroke="#FFD83D" stroke-opacity=".55" stroke-width="1.2" stroke-linejoin="round"/>'),
  },
  // 톱니바퀴: 똑딱이며 도는 톱니
  gear: {
    back: svg(BRASS('#C9A24A', 2) + '<g fill="#C9A24A"><circle cx="14.5" cy="14.5" r="1.6"/><circle cx="85.5" cy="14.5" r="1.6"/><circle cx="14.5" cy="125.5" r="1.6"/><circle cx="85.5" cy="125.5" r="1.6"/></g>') + gearSvg('g1', 12) + gearSvg('g2', 8),
    front: svg(BRASS('#B8892E', 1.6)) + gearSvg('g1', 12),
  },
  // 자개: 검은 옻칠에 자개로 놓은 달과 꽃
  najeon: {
    back: svg('<rect x="5" y="5" width="90" height="130" rx="7.5" stroke="url(#gPearl)" stroke-width="1.6"/><g transform="translate(50 70)" fill="url(#gPearl)">' + rot(8, (a) => '<ellipse rx="5.2" ry="13" cy="-16" transform="rotate(' + a + ')"/>') + '</g>'
      + '<circle cx="50" cy="70" r="6" fill="#0D0B10" stroke="url(#gPearl)" stroke-width="2.2"/><circle cx="50" cy="70" r="35" stroke="url(#gPearl)" stroke-width="1.2" stroke-opacity=".75"/>'
      + '<g stroke="url(#gPearl)" stroke-width="1.3" stroke-linecap="round"><path d="M10 30a20 20 0 0020-20M10 22a12 12 0 0012-12"/><path d="M90 30a20 20 0 01-20-20M90 22a12 12 0 01-12-12"/><path d="M10 110a20 20 0 0120 20M10 118a12 12 0 0112 12"/><path d="M90 110a20 20 0 00-20 20M90 118a12 12 0 00-12 12"/></g>'),
    front: svg('<rect x="4.5" y="4.5" width="91" height="131" rx="8" stroke="url(#gPearl)" stroke-width="1.4" stroke-opacity=".85"/><path d="M84 14a13 13 0 100 24a10 10 0 010-24z" fill="url(#gPearl)"/>'
      + '<g transform="translate(24 112)" fill="url(#gPearl)">' + BLOSSOM + '</g><circle cx="24" cy="112" r="2.2" fill="#0D0B10"/><g transform="translate(38 127) scale(.55)" fill="url(#gPearl)">' + BLOSSOM + '</g>'
      + '<g fill="#fff"><circle cx="62" cy="14" r="1.3" fill-opacity=".7"/><circle cx="92" cy="52" r="1.1" fill-opacity=".6"/><circle cx="12" cy="92" r="1" fill-opacity=".5"/></g>'),
  },
  // 블랙홀: 가운데가 뚫려 있고, 둘레의 고리가 돈다
  hole: { back: svg(ORBITS) + '<i class="orn"></i><i class="orn o2"></i>', front: svg(ORBITS) + '<i class="orn"></i>' },
  // 왕관: 빛살 위의 금관과 월계수, 금빛이 훑고 지나가고 별이 반짝인다 (반짝임·빛은 index.html 의 .dk-crown)
  crown: {
    back: svg('<g fill="#F5C542" fill-opacity=".14">' + rot(18, (a) => '<path d="M50 62L48 -8h4z" transform="rotate(' + a + ' 50 62)"/>') + '</g>' + GOLDEN(2.2) + LAUREL + CROWN_G
      + '<g fill="#FFF6D8">' + SPARK(22, 28, 3.2) + SPARK(79, 24, 2.6) + SPARK(18, 112, 2.4) + SPARK(83, 114, 3) + SPARK(50, 121, 2.2) + '</g>') + '<i class="tw"></i><i class="tw t2"></i><i class="tw t3"></i>',
    front: svg(GOLDEN(1.6) + '<g transform="translate(80 23) scale(.4) translate(-50 -62)">' + CROWN_G + '</g>' + '<g fill="#E8B93A" fill-opacity=".9">' + SPARK(66, 16, 2) + SPARK(92, 36, 1.6) + '</g>') + '<i class="tw t4"></i>',
  },
};

// 리그 세트(league-look.js)와 자수정 새 세트(shop-look.js)의 그림과 스타일: 처음 불릴 때 한 번 붙인다
Object.assign(ART, LG_ART, NEW_ART);
if (typeof document !== 'undefined' && !document.getElementById('lgCss')) { const st = document.createElement('style'); st.id = 'lgCss'; st.textContent = LG_CSS + NEW_CSS; document.head.appendChild(st); }

// dressed = 그림이 있는 스킨 카드 (상점 버튼의 .sk 와 겹치지 않는 이름을 쓴다)
const cls = (deck) => 'card' + (ART[deck] ? ' dressed dk-' + deck : '');
const backOf = (deck) => (ART[deck] ? ART[deck].back : '');
function frontOf(deck, c) {
  const r = rankOf(c), s = suitOf(c);
  return (ART[deck] ? ART[deck].front : '') + '<b class="rk' + (r === 10 ? ' ten' : '') + '">' + rankLabel(r) + '</b><svg class="st" viewBox="0 0 24 24"><use href="#s' + s + '"/></svg><svg class="big" viewBox="0 0 24 24"><use href="#s' + s + '"/></svg>';
}
const suitCls = (c) => { const s = suitOf(c); return ' s' + s + (s === 1 || s === 2 ? ' red' : ''); };

// 뒷면이 보이는 카드 한 장
export function cardNode(deck) {
  const n = document.createElement('div');
  n.dataset.dk = ART[deck] ? deck : 'classic';
  n.className = cls(deck);
  n.innerHTML = '<div class="cf back">' + backOf(deck) + '</div><div class="cf front"></div>';
  return n;
}
// 앞면에 카드 c 를 그린다
export function paintFace(n, c) {
  n.dataset.c = c;
  n.classList.remove('s0', 's1', 's2', 's3', 'red');
  n.className += suitCls(c);
  n.lastChild.innerHTML = frontOf(n.dataset.dk, c);
}
// 이미 만든 카드를 다른 스킨으로 바꾼다
export function redress(n, deck) {
  const keep = ['deck'].filter((k) => n.classList.contains(k)), c = n.dataset.c;
  n.dataset.dk = ART[deck] ? deck : 'classic';
  n.className = cls(deck) + (keep.length ? ' ' + keep.join(' ') : '');
  n.firstChild.innerHTML = backOf(deck);
  if (c !== undefined) paintFace(n, Number(c));
}
// 상점의 작은 그림: 뒷면 한 장 + 앞면 두 장 (A♠, K♥)
const mini = (deck, c) => '<span class="' + cls(deck) + (c == null ? ' b' : ' f' + suitCls(c)) + '">' + (c == null ? '<span class="cf back">' + backOf(deck) + '</span>' : '<span class="cf front">' + frontOf(deck, c) + '</span>') + '</span>';
export const deckPreview = (deck, chip) => '<span class="pv" aria-hidden="true">' + mini(deck, null) + mini(deck, 48) + mini(deck, 45) + (chip || '') + '</span>';

/* ───────── 이펙트 ───────── */

// 잠깐 나타났다 사라지는 조각 하나. from 에서 to 로 스프링으로 옮기고, hold 뒤에 ms 동안 흐려진다. 만든 요소를 돌려준다.
// 효과의 시간 배율: 이긴 사람의 테이블 효과는 크고 짧게 하려고 sets.win 이 잠깐 줄인다.
// later 로 미룬 효과도 같은 배율을 쓰도록, 미룰 때의 배율을 들고 가서 그동안 다시 세운다.
export const FXT = { f: 1 };
export function later(ms, fn) {
  const f = FXT.f;
  return A.wait(ms * f).then(() => { const p = FXT.f; FXT.f = f; try { fn(); } finally { FXT.f = p; } });
}
export function part(c, kind, color, from, to, o) {
  if (A.reduced || !c.layer || !c.layer.isConnected) return null;
  const tf = FXT.f;
  const n = document.createElement('i');
  n.className = 'fx fx-' + kind; // fx- 를 붙여 화면의 다른 클래스(.dot·.bar 등)와 겹치지 않게 한다
  if (color) n.style.setProperty('--c', color);
  if (o.bw) n.style.borderWidth = o.bw.toFixed(1) + 'px';
  if (o.html) n.innerHTML = o.html;
  c.layer.appendChild(n);
  A.set(n, { o: 1, ...from });
  if (to) A.to(n, to, o.cfg || { k: 120, c: 16 });
  A.wait((o.hold || 0) * tf).then(() => A.fade(n, 0, (o.ms || 320) * tf)).then(() => { A.drop(n); n.remove(); });
  return n;
}
// 퍼져 나가는(s1 > s0) 또는 빨려 드는(s1 < s0) 고리. s0·s1 은 c.w 의 몇 배인지, w 는 선 굵기(px)
export function ring(c, x, y, color, o) {
  const k = c.w / 100, go = () => part(c, 'ring', color, { x, y, s: k * o.s0, o: o.o ?? 0.95 }, { s: k * o.s1 }, { cfg: o.cfg || { k: 60, c: 15.5 }, ms: o.ms || 420, hold: o.hold ?? 40, bw: o.w / (k * (o.s0 + o.s1) * 0.5) });
  if (o.delay) later(o.delay, go); else go();
}
// 사방(또는 from 에서 arc 만큼의 부채꼴)으로 튀는 조각 n 개. d0·d1 은 날아가는 거리(c.w 의 배수), fall 은 아래로 처지는 정도
export function burst(c, x, y, n, kind, colors, o) {
  if (o.delay) { later(o.delay, () => burst(c, x, y, n, kind, colors, { ...o, delay: 0 })); return; }
  const w = c.w, base = o.from ?? Math.random() * P2;
  for (let i = 0; i < n; i++) {
    const a = base + ((o.arc ?? P2) * (i + rnd(-0.25, 0.25))) / n, d = w * rnd(o.d0, o.d1), k = (0.5 + w / 100) * (o.size || 1) * rnd(0.75, 1.2);
    part(c, kind, colors[i % colors.length],
      { x: x + Math.cos(a) * w * 0.18, y: y + Math.sin(a) * w * 0.18, s: k, r: o.rot ? rnd(0, 360) : (a * 180) / Math.PI + 90 },
      { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d + w * (o.fall || 0), ...(o.rot ? { r: rnd(-280, 280) } : {}) },
      { cfg: o.cfg, ms: o.ms || 360, hold: o.hold ?? 70 });
  }
}
// 카드가 지나간 자리에 남는 잔상
export function ghost(c, el, kind, color, ms) {
  if (!el.isConnected) return;
  const s = A.st(el);
  part(c, kind, color, { x: s.x, y: s.y, s: s.s, r: s.r, o: 0.55 }, null, { ms });
}
export const again = (el, k) => { el.classList.remove(k); void el.offsetWidth; el.classList.add(k); };
export const flash = (el) => again(el, 'fl'); //                                                                번쩍
export const sheen = (el) => { again(el, 'sh'); A.wait(820).then(() => el.classList.remove('sh')); }; //       빛이 한 번 훑고 지나간다
export const wind = (el) => { again(el, 'wind'); A.wait(760).then(() => el.classList.remove('wind')); }; //    톱니가 한 바퀴 빠르게 감긴다
// 카드를 흐리게 한다. 카드(.card)에 opacity 를 주면 브라우저가 3D 를 평면으로 그려 앞면 대신 뒷면이 보이므로, 두 면(.cf)에 따로 준다.
export function faceFade(el, o, ms) {
  const fs = [...el.children].filter((n) => n.classList.contains('cf')), from = el.__fo ?? 1;
  if (el.__ff) { el.__ff.cancel(); el.__ff = null; }
  const put = (v) => { el.__fo = v; for (const f of fs) f.style.opacity = v >= 0.999 ? '' : v.toFixed(3); };
  if (ms === 0) { put(o); return Promise.resolve(); } // 바로 바꾼다
  const fn = (p) => put(from + (o - from) * p);
  const pr = A.tween(ms ?? 180, fn);
  el.__ff = fn.tween;
  return pr;
}
const landed = (deck, c, fn) => { if (c.plain) return; if (!c.small && !c.mute) Snd.card(deck, 'land'); fn(); };
export const PEARL = ['#FFC2E2', '#A6ECFF', '#FFF4B8', '#CDB8FF'];

/* ───────── 움직임 ───────── */
// deal(el, t, c): 지금 자리에서 t{x,y,s,r} 로 날아간다.  flip(el, c): 앞면으로 뒤집는다.
// c = { layer: 이펙트를 올릴 곳, dir: 도는 방향(±1, 0 이면 기본 카드는 돌지 않는다), d: 0 이 아닌 방향, small: 작은 카드(이펙트를 줄인다),
//       mute: 소리 없음, plain: 이펙트 없음, k: 카드 배율, w: 카드 너비(px), x·y: 카드 자리 }

const MOVE = {
  classic: {
    deal(el, t, c) { const p = A.to(el, { x: t.x, y: t.y, s: t.s, r: t.r }, A.FLAT); A.kick(el, { r: c.dir * 260 }, A.FLAT); return p; },
    flip(el, c) { A.kick(el, { s: 0.9 * c.k }); return A.to(el, { ry: 180 }, { k: 200, c: 22 }); },
  },
  // 종이처럼 팔랑이며 내려앉는다
  crane: {
    deal(el, t, c) {
      A.set(el, { r: t.r - c.d * 150 });
      const p = A.fly(el, { x: t.x, y: t.y, s: t.s }, { cfg: { k: 150, c: 18 }, lift: 0.24, bounce: -0.5 * t.s,
        onLand: () => landed('crane', c, () => burst(c, t.x, t.y, c.small ? 2 : 4, 'tri', ['#F8F1E1', '#C8372D', '#FFFFFF'], { d0: 0.5, d1: 0.95, rot: 1, fall: 0.3, ms: 460, cfg: { k: 70, c: 12 } })) });
      A.to(el, { r: t.r }, { k: 62, c: 6.4 }); // 감쇠가 약한 회전: 좌우로 흔들리다 멎는다
      return p;
    },
    flip(el, c) {
      A.kick(el, { s: 1.1 * c.k, r: c.d * 80 });
      if (!c.plain) burst(c, c.x, c.y, 2, 'tri', ['#C8372D', '#F8F1E1'], { d0: 0.5, d1: 0.8, rot: 1, fall: 0.3, ms: 380, cfg: { k: 70, c: 12 } });
      return A.to(el, { ry: 180 }, { k: 215, c: 17 });
    },
  },
  // 얼음 위를 미끄러지듯 들어와 천천히 돌다 멎는다
  frost: {
    deal(el, t, c) {
      A.set(el, { r: t.r - c.d * 75 });
      const p = A.fly(el, { x: t.x, y: t.y, s: t.s }, { cfg: { k: 92, c: 15.5 }, lift: 0, bounce: 0,
        onLand: () => landed('frost', c, () => {
          ring(c, t.x, t.y, '#A9E6FF', { s0: 0.5, s1: c.small ? 1.3 : 1.9, w: 2 });
          if (!c.small) burst(c, t.x, t.y, 5, 'dot', ['#FFFFFF', '#CFF1FF'], { d0: 0.55, d1: 1.05, fall: 0.35, ms: 760, cfg: { k: 26, c: 9 }, size: 0.7 });
        }) });
      A.to(el, { r: t.r }, { k: 38, c: 9.5 });
      return p;
    },
    flip(el, c) {
      if (!c.plain) ring(c, c.x, c.y, '#A9E6FF', { s0: 0.6, s1: 1.4, w: 2 });
      A.kick(el, { s: 0.5 * c.k });
      return A.to(el, { ry: 180 }, { k: 150, c: 19 });
    },
  },
  // 둥실 떠서 잔상을 남기고, 내려앉으면 불빛이 날아오른다
  firefly: {
    deal(el, t, c) {
      A.set(el, { r: t.r - c.d * 36 });
      const p = A.fly(el, { x: t.x, y: t.y, s: t.s }, { cfg: { k: 104, c: 14.5 }, lift: 0.3, bounce: -0.25 * t.s,
        onLand: () => landed('firefly', c, () => {
          burst(c, t.x, t.y - c.w * 0.3, c.small ? 2 : 4, 'glow', ['#7CFFD4', '#C9FFF0'], { from: -Math.PI * 0.85, arc: Math.PI * 0.7, d0: 0.6, d1: 1.15, ms: 640, cfg: { k: 24, c: 8 }, size: 0.8 });
          A.kick(el, { y: -70 });
        }) });
      A.to(el, { r: t.r }, { k: 46, c: 8.5 });
      for (let i = 1; i <= (c.small ? 2 : 3); i++) A.wait(55 * i).then(() => ghost(c, el, 'ghost', 'rgba(124,255,212,.32)', 300));
      return p;
    },
    flip(el, c) {
      flash(el);
      if (!c.plain) burst(c, c.x, c.y - c.w * 0.3, 3, 'glow', ['#7CFFD4', '#C9FFF0'], { from: -Math.PI * 0.8, arc: Math.PI * 0.6, d0: 0.5, d1: 0.9, ms: 560, cfg: { k: 24, c: 8 }, size: 0.7 });
      return A.to(el, { ry: 180 }, { k: 128, c: 15 });
    },
  },
  // 지그재그로 번개처럼 꽂히고, 번쩍 하며 불꽃이 튄다
  bolt: {
    deal(el, t, c) {
      const s0 = A.st(el), dx = t.x - s0.x, dy = t.y - s0.y, L = Math.hypot(dx, dy) || 1, off = Math.min(46, L * 0.22) * c.d;
      A.to(el, { x: s0.x + dx * 0.5 - (dy / L) * off, y: s0.y + dy * 0.5 + (dx / L) * off, s: t.s * 1.1, r: t.r + c.d * 18 }, { k: 900, c: 48 });
      return A.wait(80).then(() => {
        if (!el.isConnected) return undefined;
        A.to(el, { r: t.r }, { k: 520, c: 21 });
        return A.fly(el, { x: t.x, y: t.y, s: t.s }, { cfg: { k: 640, c: 37 }, lift: 0, bounce: -1.5 * t.s,
          onLand: () => landed('bolt', c, () => { flash(el); burst(c, t.x, t.y, c.small ? 3 : 6, 'spark', ['#FFD83D', '#FFF3B0'], { d0: 0.6, d1: 1.05, ms: 190, hold: 30, cfg: { k: 320, c: 26 } }); }) });
      });
    },
    flip(el, c) {
      flash(el);
      A.kick(el, { s: 1.6 * c.k });
      if (!c.plain) burst(c, c.x, c.y, 3, 'spark', ['#FFD83D', '#FFF3B0'], { d0: 0.6, d1: 0.95, ms: 170, hold: 20, cfg: { k: 320, c: 26 } });
      return A.to(el, { ry: 180 }, { k: 520, c: 33 });
    },
  },
  // 딱·딱·딱 끊어서 돌며 들어와 철컥 맞물린다
  gear: {
    deal(el, t, c) {
      A.set(el, { r: t.r - c.d * 90 });
      for (let i = 1; i <= 3; i++) A.wait(62 * i).then(() => { if (el.isConnected) A.set(el, { r: t.r - c.d * 90 + c.d * 30 * i }); });
      return A.fly(el, { x: t.x, y: t.y, s: t.s }, { cfg: { k: 250, c: 25 }, lift: 0.14, bounce: -1.3 * t.s,
        onLand: () => landed('gear', c, () => { wind(el); burst(c, t.x, t.y, c.small ? 2 : 4, 'dot', ['#E3BC5A', '#B8892E'], { d0: 0.5, d1: 0.85, ms: 260, size: 0.6 }); }) });
    },
    flip(el, c) {
      wind(el);
      A.to(el, { ry: 62 }, { k: 760, c: 46 }); // 한 번 걸렸다가
      return A.wait(120).then(() => { if (!el.isConnected) return undefined; if (!c.mute) Snd.card('gear', 'tick'); A.kick(el, { s: 0.9 * c.k }); return A.to(el, { ry: 180 }, { k: 300, c: 19 }); }); // 철컥 넘어간다
    },
  },
  // 곡선을 그리며 들어와 우아하게 한 바퀴 돌고, 자개 빛이 훑고 지나간다
  najeon: {
    deal(el, t, c) {
      A.set(el, { r: t.r - c.d * 360 });
      const p = A.fly(el, { x: t.x, y: t.y, s: t.s }, { cfg: { k: 118, c: 18.5 }, lift: 0.3, bounce: -0.4 * t.s,
        onLand: () => landed('najeon', c, () => { sheen(el); burst(c, t.x, t.y, c.small ? 3 : 6, 'star', PEARL, { d0: 0.55, d1: 1.15, rot: 1, ms: 760, cfg: { k: 22, c: 8 }, size: 0.8 }); }) });
      A.to(el, { x: t.x }, { k: 200, c: 26 }); // 가로가 먼저 닿는다
      A.to(el, { r: t.r }, { k: 52, c: 12.5 });
      return p;
    },
    flip(el, c) {
      sheen(el);
      if (!c.plain) burst(c, c.x, c.y, 4, 'star', PEARL, { d0: 0.5, d1: 0.95, rot: 1, ms: 700, cfg: { k: 22, c: 8 }, size: 0.7 });
      return A.to(el, { ry: 180 }, { k: 104, c: 14.5 });
    },
  },
  // 왕관: 금빛 잔상을 끌며 미끄러져 들어와 금빛 고리와 별을 터뜨리고, 뒤집을 때는 빛살이 번쩍 핀다
  crown: {
    deal(el, t, c) {
      A.set(el, { r: t.r - c.d * 200 });
      const p = A.fly(el, { x: t.x, y: t.y, s: t.s }, { cfg: { k: 140, c: 17 }, lift: 0.3, bounce: -0.6 * t.s,
        onLand: () => landed('crown', c, () => {
          flash(el);
          ring(c, t.x, t.y, '#F5C542', { s0: 0.4, s1: c.small ? 1.4 : 2.1, w: 2.5 });
          burst(c, t.x, t.y, c.small ? 3 : 6, 'star', ['#FFF1B8', '#F5C542', '#FFFFFF'], { d0: 0.55, d1: 1.15, rot: 1, ms: 640, hold: 120, cfg: { k: 26, c: 8.5 }, size: 0.85 });
        }) });
      A.to(el, { r: t.r }, { k: 70, c: 11 });
      for (let i = 1; i <= (c.small ? 2 : 4); i++) A.wait(42 * i).then(() => ghost(c, el, 'ghost', 'rgba(245,197,66,.36)', 280));
      return p;
    },
    flip(el, c) {
      flash(el);
      A.kick(el, { s: 1.4 * c.k });
      if (!c.plain) {
        part(c, 'rays', null, { x: c.x, y: c.y, s: (c.w / 100) * 0.5, o: 0.9 }, { s: (c.w / 100) * (c.small ? 1.3 : 1.8) }, { cfg: { k: 90, c: 14 }, ms: 420, hold: 160 });
        burst(c, c.x, c.y, c.small ? 3 : 5, 'star', ['#FFF1B8', '#F5C542', '#FFFFFF'], { d0: 0.5, d1: 1, rot: 1, ms: 600, cfg: { k: 26, c: 8.5 }, size: 0.8 });
      }
      return A.to(el, { ry: 180 }, { k: 170, c: 16 });
    },
  },
  // 원반처럼 두 바퀴 돌며 날아와 고리 물결을 남기고, 뒤집을 때는 한 바퀴 반을 돈다
  hole: {
    deal(el, t, c) {
      A.set(el, { r: t.r - c.d * 720 });
      const p = A.fly(el, { x: t.x, y: t.y, s: t.s }, { cfg: { k: 290, c: 27 }, lift: 0.26, bounce: -1.1 * t.s,
        onLand: () => landed('hole', c, () => {
          ring(c, t.x, t.y, '#FF4FD8', { s0: 0.3, s1: c.small ? 1.3 : 1.7, w: 3 });
          if (!c.small) A.wait(90).then(() => ring(c, t.x, t.y, '#4FE3FF', { s0: 0.3, s1: 2.2, w: 2 }));
        }) });
      A.to(el, { r: t.r }, { k: 96, c: 15 });
      for (let i = 1; i <= (c.small ? 1 : 3); i++) A.wait(40 * i).then(() => ghost(c, el, 'hoop', i % 2 ? '#FF4FD8' : '#4FE3FF', 260));
      return p;
    },
    flip(el, c) {
      A.set(el, { ry: A.st(el).ry - 360 });
      if (!c.plain) ring(c, c.x, c.y, '#7A5CFF', { s0: 0.3, s1: 1.6, w: 3 });
      return A.to(el, { ry: 180 }, { k: 150, c: 17.5 });
    },
  },
};

// ───── 자수정 새 세트 ─────
const CH = ['#E0213A', '#FF5A6E', '#FFFFFF'], SKC = ['#FF6EC7', '#A66BFF', '#5EC8FF', '#FFB3E2', '#FFFFFF'], OP = ['#C9182F', '#E0485E', '#8E1A30'];
const PH = ['#FF8A1F', '#FFB23A', '#FF5A1A', '#FFD25A'], PHF = ['#FFD25A', '#FF8A1F', '#E8420E', '#FFE7A0']; // 불사조: 불씨 · 깃털
const GUNSP = ['#FFF1C9', '#FFD25A', '#FFFFFF']; // 리볼버: 불똥
// 판화: 가는 은빛 고리가 물결처럼 차례로 퍼진다
function ripple(c, x, y, n, big, col) {
  for (let i = 0; i < n; i++) ring(c, x, y, col || '#E3E7EC', { s0: 0.3, s1: (big || 1.3) + i * 0.45, w: 1.1, delay: i * 80, o: 0.9 - i * 0.12, ms: 520 });
}
Object.assign(MOVE, {
  // 체리: 통통 튀며 들어와서 체리 두 알이 톡 튀어 오른다
  cherry: {
    deal(el, t, c) {
      A.set(el, { r: t.r - c.d * 110 });
      const p = A.fly(el, { x: t.x, y: t.y, s: t.s }, { cfg: { k: 170, c: 15 }, lift: 0.3, bounce: -1.1 * t.s,
        onLand: () => landed('cherry', c, () => {
          A.kick(el, { y: -2.2 * c.w });
          if (!c.small) burst(c, t.x, t.y - c.w * 0.3, 2, 'cherry', CH, { from: UP - 0.7, arc: 1.4, d0: 0.5, d1: 0.9, fall: 1.1, rot: 1, ms: 300, hold: 260, cfg: { k: 30, c: 7 }, size: 0.9 });
          ring(c, t.x, t.y, '#E0213A', { s0: 0.5, s1: c.small ? 1.2 : 1.6, w: 1.8 });
        }) });
      A.to(el, { r: t.r }, { k: 90, c: 9 });
      return p;
    },
    flip(el, c) {
      A.kick(el, { y: -3 * c.w, s: 1.1 * c.k });
      if (!c.plain) burst(c, c.x, c.y - c.w * 0.4, c.small ? 1 : 2, 'cherry', CH, { from: UP - 0.6, arc: 1.2, d0: 0.5, d1: 0.9, fall: 1.1, rot: 1, ms: 300, hold: 220, cfg: { k: 30, c: 7 }, size: 0.8 });
      return A.to(el, { ry: 180 }, { k: 230, c: 18 });
    },
  },
  // 판화: 반듯하게 미끄러져 와서 판을 찍듯 눌리고, 은빛 무늬가 물결처럼 퍼진다
  engrave: {
    deal(el, t, c) {
      A.set(el, { r: t.r - c.d * 30 });
      const p = A.fly(el, { x: t.x, y: t.y, s: t.s }, { cfg: { k: 190, c: 24 }, lift: 0.06, bounce: -0.35 * t.s,
        onLand: () => landed('engrave', c, () => ripple(c, t.x, t.y, c.small ? 2 : 3)) });
      A.to(el, { r: t.r }, { k: 160, c: 22 });
      return p;
    },
    flip(el, c) {
      sheen(el);
      A.kick(el, { s: 0.6 * c.k });
      if (!c.plain) ripple(c, c.x, c.y, 2, 1.1);
      return A.to(el, { ry: 180 }, { k: 190, c: 22 });
    },
  },
  // 오페라: 무대 위로 미끄러지듯 들어와 살짝 인사하듯 내려앉고, 장미 꽃잎이 날린다
  opera: {
    deal(el, t, c) {
      A.set(el, { r: t.r - c.d * 40 });
      const p = A.fly(el, { x: t.x, y: t.y, s: t.s }, { cfg: { k: 160, c: 20 }, lift: 0.14, bounce: -0.45 * t.s,
        onLand: () => landed('opera', c, () => {
          ring(c, t.x, t.y, '#E9C47A', { s0: 0.5, s1: c.small ? 1.2 : 1.6, w: 1.8 });
          if (!c.small) burst(c, t.x, t.y - c.w * 0.2, 3, 'petal', OP, { from: UP - 0.9, arc: 1.8, d0: 0.4, d1: 0.9, rot: 1, fall: 0.9, ms: 520, hold: 140, cfg: { k: 22, c: 6.5 }, size: 0.55 });
        }) });
      A.to(el, { r: t.r }, { k: 110, c: 13 });
      return p;
    },
    flip(el, c) {
      sheen(el);
      A.kick(el, { s: 0.8 * c.k });
      if (!c.plain) burst(c, c.x, c.y - c.w * 0.3, c.small ? 1 : 2, 'star', ['#FFF1C2', '#E9C47A'], { d0: 0.5, d1: 0.9, rot: 1, ms: 460, cfg: { k: 30, c: 9 }, size: 0.6 });
      return A.to(el, { ry: 180 }, { k: 200, c: 21 });
    },
  },
  // 불사조: 불씨 꼬리를 끌며 날아와, 내려앉으면 불꽃이 확 일고 불씨가 튄다
  phoenix: {
    deal(el, t, c) {
      A.set(el, { r: t.r - c.d * 30 });
      const p = A.fly(el, { x: t.x, y: t.y, s: t.s }, { cfg: { k: 150, c: 19 }, lift: 0.2, bounce: -0.5 * t.s,
        onLand: () => landed('phoenix', c, () => {
          part(c, 'flame', '#F2641A', { x: t.x, y: t.y + c.w * 0.3, s: (c.w / 40) * 0.35, o: 0.9 }, { y: t.y - c.w * 0.05, s: (c.w / 40) * (c.small ? 0.6 : 0.85) }, { cfg: { k: 120, c: 15 }, ms: 240, hold: 40 });
          if (!c.small) burst(c, t.x, t.y - c.w * 0.2, 4, 'ember', PH, { from: UP - 0.8, arc: 1.6, d0: 0.5, d1: 1, ms: 480, hold: 120, cfg: { k: 26, c: 8 }, size: 0.7 });
        }) });
      A.to(el, { r: t.r }, { k: 100, c: 12 });
      for (let i = 1; i <= (c.small ? 2 : 4); i++) A.wait(42 * i).then(() => {
        if (!el.isConnected) return;
        const s = A.st(el), k = c.w / 100;
        part(c, 'ember', PH[i % PH.length], { x: s.x + rnd(-8, 8) * k, y: s.y + rnd(-10, 10) * k, s: k * rnd(0.8, 1.2), o: 0.95 }, { y: s.y - 14 * k }, { cfg: { k: 30, c: 9 }, ms: 300, hold: 60 });
      });
      return p;
    },
    flip(el, c) {
      flash(el);
      sheen(el);
      A.kick(el, { s: 0.8 * c.k });
      if (!c.plain) burst(c, c.x, c.y - c.w * 0.3, c.small ? 1 : 3, 'feather', PHF, { from: UP - 0.9, arc: 1.8, d0: 0.5, d1: 0.95, rot: 1, fall: 0.5, ms: 520, hold: 120, cfg: { k: 24, c: 7.5 }, size: 0.6 });
      return A.to(el, { ry: 180 }, { k: 200, c: 21 });
    },
  },
  // 리볼버: 빙글 돌며 총알처럼 일직선으로 날아와 탁 멈춘다. 뒤집을 땐 철컥 빠르게
  gun: {
    deal(el, t, c) {
      A.set(el, { r: t.r - c.d * 200 });
      const p = A.fly(el, { x: t.x, y: t.y, s: t.s }, { cfg: { k: 240, c: 26 }, lift: 0.06, bounce: -0.35 * t.s,
        onLand: () => landed('gun', c, () => {
          if (!c.small) burst(c, t.x, t.y + c.w * 0.3, 3, 'spark', GUNSP, { from: UP - 0.6, arc: 1.2, d0: 0.4, d1: 0.8, ms: 200, hold: 40, cfg: { k: 300, c: 26 }, size: 0.6 });
          A.kick(el, { r: c.d * 40 });
        }) });
      A.to(el, { r: t.r }, { k: 170, c: 18 });
      for (let i = 1; i <= (c.small ? 1 : 2); i++) A.wait(28 * i).then(() => ghost(c, el, 'ghost', 'rgba(255,226,160,.22)', 160));
      return p;
    },
    flip(el, c) {
      sheen(el);
      A.kick(el, { s: 1.2 * c.k });
      if (!c.plain) burst(c, c.x, c.y - c.w * 0.3, c.small ? 1 : 3, 'spark', GUNSP, { from: UP - 0.7, arc: 1.4, d0: 0.4, d1: 0.8, ms: 180, hold: 30, cfg: { k: 300, c: 26 }, size: 0.55 });
      return A.to(el, { ry: 180 }, { k: 320, c: 26 });
    },
  },
  // 수정 해골: 빙글 돌며 무지갯빛 잔상을 끌고 와서, 내려앉으면 수정 조각이 튄다
  skull: {
    deal(el, t, c) {
      A.set(el, { r: t.r - c.d * 300 });
      const p = A.fly(el, { x: t.x, y: t.y, s: t.s }, { cfg: { k: 150, c: 18 }, lift: 0.26, bounce: -0.7 * t.s,
        onLand: () => landed('skull', c, () => {
          flash(el);
          ring(c, t.x, t.y, '#A66BFF', { s0: 0.4, s1: c.small ? 1.3 : 1.9, w: 2.2 });
          burst(c, t.x, t.y, c.small ? 3 : 6, 'shard', SKC, { d0: 0.5, d1: 1.1, rot: 1, fall: 0.4, ms: 520, hold: 90, cfg: { k: 40, c: 9 }, size: 0.8 });
        }) });
      A.to(el, { r: t.r }, { k: 84, c: 12 });
      const n = c.small ? 1 : 3;
      for (let i = 1; i <= n; i++) A.wait(40 * i).then(() => ghost(c, el, 'ghost', ['rgba(255,110,199,.4)', 'rgba(166,107,255,.4)', 'rgba(94,200,255,.4)'][i % 3], 260));
      return p;
    },
    flip(el, c) {
      flash(el);
      A.kick(el, { s: 1.2 * c.k });
      if (!c.plain) burst(c, c.x, c.y, c.small ? 2 : 4, 'shard', SKC, { d0: 0.5, d1: 1, rot: 1, fall: 0.3, ms: 460, cfg: { k: 40, c: 9 }, size: 0.7 });
      return A.to(el, { ry: 180 }, { k: 210, c: 19 });
    },
  },
});

// 리그 세트의 움직임: 리그가 높을수록 더 돌며 들어오고, 잔상이 길어지고, 내려앉을 때의 효과가 커진다.
// 브론즈는 기본 카드처럼 움직이고 고리 하나만, 챌린저는 혜성처럼 꼬리를 끌고 와 오로라 고리와 별을 터뜨린다.
const glint = (c, x, y, col, s0, s1, hold) => part(c, 'glint', col, { x, y, s: (c.w / 100) * s0, o: 1, r: 0 }, { s: (c.w / 100) * s1, r: 45 }, { cfg: { k: 120, c: 14 }, ms: 260, hold: hold ?? 120 });
function lgLand(L, el, t, c) {
  const F = L.fx, sm = c.small, x = t.x, y = t.y;
  switch (L.lv) {
    case 0: if (!sm) ring(c, x, y, L.ring, { s0: 0.6, s1: 1.4, w: 1.6, o: 0.8 }); break;
    case 1:
      ring(c, x, y, L.ring, { s0: 0.5, s1: sm ? 1.2 : 1.7, w: 2 });
      if (!sm) burst(c, x, y, 2, 'star', F, { d0: 0.5, d1: 0.9, rot: 1, ms: 420, cfg: { k: 40, c: 10 }, size: 0.6 });
      break;
    case 2:
      sheen(el);
      ring(c, x, y, L.ring, { s0: 0.5, s1: sm ? 1.3 : 1.9, w: 2.2 });
      burst(c, x, y, sm ? 2 : 4, 'star', F, { d0: 0.5, d1: 1, rot: 1, ms: 520, cfg: { k: 30, c: 9 }, size: 0.7 });
      if (!sm) burst(c, x, y, 2, 'coin', ['#F7CF52'], { from: UP - 0.8, arc: 1.6, d0: 0.5, d1: 0.9, fall: 0.9, ms: 340, hold: 160, cfg: { k: 34, c: 8 }, size: 0.7 });
      break;
    case 3:
      flash(el);
      ring(c, x, y, '#FFFFFF', { s0: 0.5, s1: sm ? 1.3 : 2, w: 2.2 });
      glint(c, x + c.w * 0.3, y - c.w * 0.45, '#C5D6FF', 0.3, sm ? 0.9 : 1.4);
      if (!sm) burst(c, x, y, 5, 'spark', ['#FFFFFF', '#C5D6FF'], { d0: 0.6, d1: 1.05, ms: 200, hold: 40, cfg: { k: 300, c: 26 } });
      break;
    case 4:
      flash(el);
      ring(c, x, y, '#A6ECFF', { s0: 0.4, s1: sm ? 1.3 : 2, w: 2.4 });
      if (!sm) ring(c, x, y, '#C8B8FF', { s0: 0.4, s1: 2.5, w: 1.8, delay: 80 });
      burst(c, x, y, sm ? 3 : 7, 'tri', F, { d0: 0.5, d1: 1.15, rot: 1, fall: 0.4, ms: 520, hold: 90, cfg: { k: 40, c: 9 }, size: 0.85 });
      break;
    case 5:
      flash(el);
      part(c, 'rays', null, { x, y, s: (c.w / 100) * 0.4, o: 0.85 }, { s: (c.w / 100) * (sm ? 1.2 : 1.7) }, { cfg: { k: 90, c: 14 }, ms: 380, hold: 140 });
      ring(c, x, y, L.ring, { s0: 0.4, s1: sm ? 1.4 : 2.1, w: 2.5 });
      burst(c, x, y, sm ? 3 : 6, 'star', F, { d0: 0.55, d1: 1.15, rot: 1, ms: 620, hold: 120, cfg: { k: 26, c: 8.5 }, size: 0.85 });
      break;
    case 6:
      flash(el);
      ring(c, x, y, '#FF9DB0', { s0: 0.4, s1: sm ? 1.4 : 2.1, w: 2.6 });
      if (!sm) ring(c, x, y, '#FFE6DC', { s0: 0.4, s1: 2.6, w: 1.6, delay: 90 });
      burst(c, x, y - c.w * 0.2, sm ? 3 : 7, 'ember', ['#FF7A7A', '#FF9DB0', '#FFB36B'], { from: UP - 1, arc: 2, d0: 0.7, d1: 1.6, ms: 760, hold: 220, cfg: { k: 14, c: 6 }, size: 0.9 });
      break;
    default:
      flash(el);
      ring(c, x, y, '#7CF2FF', { s0: 0.3, s1: sm ? 1.5 : 2.3, w: 2.6 });
      ring(c, x, y, '#B9A6FF', { s0: 0.3, s1: sm ? 1.9 : 2.9, w: 2, delay: 90 });
      if (!sm) ring(c, x, y, '#FFFFFF', { s0: 0.6, s1: 3.6, w: 1, delay: 40, o: 0.7 });
      burst(c, x, y, sm ? 4 : 9, 'star', F, { d0: 0.6, d1: 1.35, rot: 1, ms: 700, hold: 160, cfg: { k: 24, c: 8 }, size: 0.9 });
      if (!sm) glint(c, x - c.w * 0.32, y - c.w * 0.5, '#B9F8FF', 0.3, 1.5);
  }
}
function lgMove(L) {
  const lv = L.lv, SPIN = [0, 120, 150, 200, 300, 240, 330, 540][lv], TRAIL = [0, 0, 1, 2, 3, 3, 3, 4][lv];
  const ghostCol = (i) => (lv === 7 ? (i % 2 ? 'rgba(124,242,255,.42)' : 'rgba(185,166,255,.42)') : lv === 6 ? 'rgba(255,140,160,.36)' : lv === 4 ? ['rgba(166,236,255,.4)', 'rgba(216,200,255,.4)', 'rgba(255,194,226,.4)'][i % 3] : lv === 3 ? 'rgba(232,238,248,.5)' : 'rgba(245,197,66,.36)');
  return {
    deal(el, t, c) {
      if (lv === 0) { // 브론즈: 기본 카드처럼 날아와 고리 하나
        const p = A.fly(el, { x: t.x, y: t.y, s: t.s }, { cfg: A.FLAT, lift: 0.1, bounce: 0, onLand: () => landed(L.id, c, () => lgLand(L, el, t, c)) });
        A.to(el, { r: t.r }, A.FLAT); A.kick(el, { r: c.dir * 260 }, A.FLAT);
        return p;
      }
      A.set(el, { r: t.r - c.d * SPIN });
      const p = A.fly(el, { x: t.x, y: t.y, s: t.s }, { cfg: { k: 140 + lv * 12, c: 17 + lv * 0.6 }, lift: 0.14 + lv * 0.025, bounce: -(0.3 + lv * 0.12) * t.s,
        onLand: () => landed(L.id, c, () => lgLand(L, el, t, c)) });
      A.to(el, { r: t.r }, { k: 64 + lv * 8, c: 11 + lv * 0.5 });
      const n = c.small ? Math.ceil(TRAIL / 2) : TRAIL;
      for (let i = 1; i <= n; i++) A.wait((lv === 7 ? 34 : 44) * i).then(() => ghost(c, el, 'ghost', ghostCol(i), 260));
      if (lv >= 6 && !c.small) for (let i = 1; i <= 4; i++) A.wait(38 * i).then(() => { // 불씨 · 별가루 꼬리
        if (!el.isConnected) return;
        const q = A.st(el);
        part(c, lv === 7 ? 'star' : 'ember', L.fx[i % L.fx.length], { x: q.x + rnd(-8, 8) * (c.w / 100), y: q.y + rnd(-8, 8) * (c.w / 100), s: (c.w / 100) * rnd(0.5, 0.9), o: 0.95, r: rnd(0, 90) }, { y: q.y + c.w * 0.25 }, { cfg: { k: 20, c: 7 }, ms: 320, hold: 80 });
      });
      return p;
    },
    flip(el, c) {
      const x = c.x, y = c.y, F = L.fx;
      if (lv === 0) { A.kick(el, { s: 0.9 * c.k }); return A.to(el, { ry: 180 }, { k: 200, c: 22 }); }
      if (lv >= 3) flash(el); else if (lv === 2) sheen(el);
      A.kick(el, { s: (0.9 + lv * 0.12) * c.k });
      if (!c.plain) {
        if (lv === 1) ring(c, x, y, L.ring, { s0: 0.6, s1: 1.4, w: 1.8 });
        else if (lv === 2) { ring(c, x, y, L.ring, { s0: 0.6, s1: 1.5, w: 2 }); burst(c, x, y, 2, 'star', F, { d0: 0.5, d1: 0.8, rot: 1, ms: 460, cfg: { k: 30, c: 9 }, size: 0.6 }); }
        else if (lv === 3) glint(c, x + c.w * 0.28, y - c.w * 0.42, '#C5D6FF', 0.3, 1.2, 80);
        else if (lv === 4) { ring(c, x, y, '#A6ECFF', { s0: 0.5, s1: 1.5, w: 2 }); burst(c, x, y, 4, 'tri', F, { d0: 0.5, d1: 0.95, rot: 1, fall: 0.3, ms: 460, cfg: { k: 40, c: 9 }, size: 0.7 }); }
        else if (lv === 5) { part(c, 'rays', null, { x, y, s: (c.w / 100) * 0.4, o: 0.85 }, { s: (c.w / 100) * (c.small ? 1.2 : 1.6) }, { cfg: { k: 90, c: 14 }, ms: 360, hold: 120 }); burst(c, x, y, c.small ? 3 : 4, 'star', F, { d0: 0.5, d1: 1, rot: 1, ms: 560, cfg: { k: 26, c: 8.5 }, size: 0.75 }); }
        else if (lv === 6) { ring(c, x, y, '#FF9DB0', { s0: 0.5, s1: 1.6, w: 2.2 }); burst(c, x - c.w * 0.4, y, 3, 'ember', F, { from: UP - 0.9, arc: 0.8, d0: 0.5, d1: 1, ms: 520, cfg: { k: 18, c: 7 }, size: 0.75 }); burst(c, x + c.w * 0.4, y, 3, 'ember', F, { from: UP + 0.1, arc: 0.8, d0: 0.5, d1: 1, ms: 520, cfg: { k: 18, c: 7 }, size: 0.75 }); }
        else { ring(c, x, y, '#7CF2FF', { s0: 0.4, s1: 1.7, w: 2.2 }); ring(c, x, y, '#B9A6FF', { s0: 0.4, s1: 2.1, w: 1.6, delay: 70 }); burst(c, x, y, c.small ? 3 : 6, 'star', F, { d0: 0.5, d1: 1.1, rot: 1, ms: 600, cfg: { k: 26, c: 8.5 }, size: 0.75 }); glint(c, x - c.w * 0.3, y - c.w * 0.45, '#B9F8FF', 0.3, 1.2, 80); }
      }
      return A.to(el, { ry: 180 }, { k: 220 - lv * 10, c: 20 - lv * 0.5 });
    },
  };
}
for (const L of LG) MOVE[L.id] = lgMove(L);

const moveOf = (deck) => MOVE[deck] || MOVE.classic;
const ctx = (c, s) => ({ layer: c.layer || null, dir: c.dir ?? 1, d: c.dir || 1, small: !!c.small, mute: !!c.mute, plain: !!c.plain, k: s, w: 100 * s });

// 카드 한 장을 t 로 나눠 준다 (스킨의 움직임 + 소리)
export function deal(deck, el, t, c) {
  const x = ctx(c || {}, t.s), to = { r: 0, ...t };
  if (!x.mute && !Snd.card(deck, 'deal')) Snd.deal();
  if (A.reduced) return A.to(el, { x: to.x, y: to.y, s: to.s, r: to.r });
  return moveOf(deck).deal(el, to, x);
}
// 카드 한 장을 앞면으로 뒤집는다
export function flip(deck, el, c) {
  const st = A.st(el), x = ctx(c || {}, st.t.s ?? st.s);
  x.x = st.t.x ?? st.x; x.y = st.t.y ?? st.y;
  if (!x.mute && !Snd.card(deck, 'flip')) Snd.flip();
  if (A.reduced) return A.to(el, { ry: 180 });
  return moveOf(deck).flip(el, x);
}

// 내가 이겼을 때: 이긴 카드들이 왼쪽부터 차례로 튀어 오르며 스킨대로 반짝인다 (카드 그림처럼 내 화면에서만)
const CHEER = {
  classic(el, c) { A.kick(el, { y: -8 * c.w, s: 1.6 * c.k }); },
  crane(el, c) {
    A.kick(el, { y: -9 * c.w, r: c.d * 80 });
    burst(c, c.x, c.y - c.w * 0.3, 4, 'tri', ['#C8372D', '#F8F1E1', '#FFFFFF'], { from: -Math.PI * 0.95, arc: Math.PI * 0.9, d0: 0.6, d1: 1.15, rot: 1, fall: 0.6, ms: 560, hold: 120, cfg: { k: 46, c: 10 } });
  },
  frost(el, c) {
    A.kick(el, { y: -7 * c.w });
    ring(c, c.x, c.y, '#A9E6FF', { s0: 0.7, s1: 1.9, w: 2.5 });
    burst(c, c.x, c.y, 5, 'flake', ['#FFFFFF', '#CFF1FF'], { d0: 0.55, d1: 1.1, rot: 1, ms: 620, hold: 140, cfg: { k: 30, c: 9 }, size: 0.55 });
  },
  firefly(el, c) {
    flash(el);
    A.kick(el, { y: -6.5 * c.w });
    burst(c, c.x, c.y - c.w * 0.3, 5, 'glow', ['#7CFFD4', '#C9FFF0', '#F2FFFB'], { from: -Math.PI * 0.85, arc: Math.PI * 0.7, d0: 0.7, d1: 1.5, ms: 700, hold: 220, cfg: { k: 18, c: 7 }, size: 0.85 });
  },
  bolt(el, c) {
    flash(el);
    A.kick(el, { y: -10 * c.w, s: 2.4 * c.k });
    burst(c, c.x, c.y, 6, 'spark', ['#FFD83D', '#FFF3B0', '#FFFFFF'], { d0: 0.6, d1: 1.15, ms: 200, hold: 40, cfg: { k: 320, c: 26 } });
  },
  gear(el, c) {
    wind(el);
    for (let i = 1; i <= 2; i++) A.wait(i * 70).then(() => { if (el.isConnected) A.kick(el, { r: c.d * 160, y: -4 * c.w }, { k: 900, c: 42 }); });
    burst(c, c.x, c.y, 5, 'dot', ['#E3BC5A', '#B8892E', '#FFF1C2'], { d0: 0.55, d1: 1, ms: 320, size: 0.65, delay: 140 });
  },
  najeon(el, c) {
    sheen(el);
    A.kick(el, { y: -7 * c.w });
    burst(c, c.x, c.y, 5, 'star', PEARL, { d0: 0.6, d1: 1.2, rot: 1, ms: 820, hold: 160, cfg: { k: 22, c: 8 }, size: 0.85 });
  },
  crown(el, c) {
    flash(el);
    A.kick(el, { y: -11 * c.w, s: 2.6 * c.k });
    part(c, 'rays', null, { x: c.x, y: c.y, s: (c.w / 100) * 0.6, o: 0.95 }, { s: (c.w / 100) * 2.2 }, { cfg: { k: 60, c: 12 }, ms: 520, hold: 260 });
    burst(c, c.x, c.y - c.w * 0.3, 6, 'star', ['#FFF1B8', '#F5C542', '#FFFFFF'], { from: -Math.PI * 0.95, arc: Math.PI * 0.9, d0: 0.7, d1: 1.5, rot: 1, ms: 760, hold: 200, cfg: { k: 22, c: 8 }, size: 0.95 });
  },
  hole(el, c) {
    A.set(el, { ry: A.st(el).ry - 360 }); // 앞면 그대로 한 바퀴 돈다
    A.to(el, { ry: 180 }, { k: 150, c: 17.5 });
    ring(c, c.x, c.y, '#FF4FD8', { s0: 0.3, s1: 1.8, w: 3 });
    A.wait(90).then(() => ring(c, c.x, c.y, '#4FE3FF', { s0: 0.3, s1: 2.3, w: 2 }));
  },
};
// 자수정 새 세트의 이긴 카드
Object.assign(CHEER, {
  cherry(el, c) {
    A.kick(el, { y: -10 * c.w, r: c.d * 40 });
    burst(c, c.x, c.y - c.w * 0.3, 3, 'cherry', CH, { from: UP - 1, arc: 2, d0: 0.6, d1: 1.2, fall: 1.2, rot: 1, ms: 360, hold: 320, cfg: { k: 26, c: 6.5 } });
  },
  engrave(el, c) {
    sheen(el);
    A.kick(el, { y: -6 * c.w, s: 1.3 * c.k });
    ripple(c, c.x, c.y, 3, 1.4);
  },
  opera(el, c) {
    sheen(el);
    A.kick(el, { y: -8 * c.w, s: 1.5 * c.k });
    burst(c, c.x, c.y - c.w * 0.3, 4, 'petal', OP, { from: UP - 1.3, arc: 2.6, d0: 0.6, d1: 1.2, rot: 1, fall: 1, ms: 620, hold: 160, cfg: { k: 22, c: 6.5 }, size: 0.7 });
  },
  phoenix(el, c) {
    sheen(el);
    A.kick(el, { y: -8 * c.w, s: 1.5 * c.k });
    part(c, 'flame', '#F2641A', { x: c.x, y: c.y + c.w * 0.5, s: (c.w / 40) * 0.4, o: 0.9 }, { y: c.y + c.w * 0.2, s: (c.w / 40) * 1.05 }, { cfg: { k: 90, c: 14 }, ms: 300, hold: 80 });
    burst(c, c.x, c.y - c.w * 0.3, 4, 'feather', PHF, { from: UP - 1.2, arc: 2.4, d0: 0.6, d1: 1.2, rot: 1, fall: 0.6, ms: 600, hold: 160, cfg: { k: 22, c: 6.5 }, size: 0.75 });
    burst(c, c.x, c.y - c.w * 0.2, 4, 'ember', PH, { from: UP - 0.8, arc: 1.6, d0: 0.6, d1: 1.3, ms: 520, hold: 160, cfg: { k: 20, c: 7 }, size: 0.8 });
  },
  gun(el, c) {
    sheen(el);
    A.kick(el, { y: -8 * c.w, s: 1.5 * c.k });
    part(c, 'boom', null, { x: c.x, y: c.y - c.w * 0.55, s: 0.4 * c.k, r: rnd(0, 36), o: 1 }, { s: 1.4 * c.k }, { cfg: { k: 300, c: 24 }, ms: 160, hold: 30 });
    burst(c, c.x, c.y - c.w * 0.5, 5, 'spark', GUNSP, { from: UP - 1, arc: 2, d0: 0.5, d1: 1.1, ms: 220, hold: 40, cfg: { k: 280, c: 25 }, size: 0.7 });
    burst(c, c.x, c.y - c.w * 0.5, 2, 'smoke', ['#C8CDD4'], { from: UP - 0.4, arc: 0.8, d0: 0.3, d1: 0.7, ms: 520, hold: 120, cfg: { k: 14, c: 6 }, size: 1 });
  },
  skull(el, c) {
    flash(el);
    A.kick(el, { y: -8 * c.w, s: 1.8 * c.k });
    ring(c, c.x, c.y, '#FF6EC7', { s0: 0.5, s1: 2, w: 2.4 });
    burst(c, c.x, c.y - c.w * 0.3, 6, 'shard', SKC, { from: UP - 1.4, arc: 2.8, d0: 0.6, d1: 1.3, rot: 1, fall: 0.6, ms: 620, hold: 140, cfg: { k: 26, c: 8 } });
  },
});
// 리그 세트의 이긴 카드: 리그가 높을수록 높이 튀고 효과가 크다
for (const L of LG) CHEER[L.id] = (el, c) => {
  const lv = L.lv, F = L.fx;
  if (lv >= 3) flash(el); else if (lv === 2) sheen(el);
  A.kick(el, { y: -(7 + lv * 0.6) * c.w, s: (1.6 + lv * 0.15) * c.k });
  if (lv === 0) { ring(c, c.x, c.y, L.ring, { s0: 0.6, s1: 1.6, w: 2 }); return; }
  ring(c, c.x, c.y, L.ring, { s0: 0.5, s1: 1.8 + lv * 0.08, w: 2.4 });
  if (lv >= 5) part(c, raysOf(lv), null, { x: c.x, y: c.y, s: (c.w / 100) * 0.5, o: 0.9 }, { s: (c.w / 100) * (1.6 + lv * 0.08) }, { cfg: { k: 60, c: 12 }, ms: 480, hold: 220 });
  burst(c, c.x, c.y - c.w * 0.3, 2 + lv, lv === 4 ? 'tri' : lv === 6 ? 'ember' : 'star', F, { from: UP - 1.4, arc: 2.8, d0: 0.6, d1: 1.2 + lv * 0.05, rot: 1, fall: lv === 4 ? 0.5 : 0, ms: 600 + lv * 30, hold: 140, cfg: { k: 24, c: 8 }, size: 0.8 });
  if (lv >= 7) glint(c, c.x, c.y - c.w * 0.5, '#B9F8FF', 0.3, 1.8, 160);
};
// els: 이긴 카드 요소들 (왼쪽부터), c: { layer }
export function cheer(deck, els, c) {
  if (A.reduced) return;
  const f = CHEER[deck] || CHEER.classic;
  els.forEach((el, i) => A.wait(i * 70).then(() => {
    if (!el.isConnected) return;
    const s = A.st(el), x = ctx(c || {}, s.t.s ?? s.s);
    x.x = s.t.x ?? s.x; x.y = s.t.y ?? s.y; x.d = i % 2 ? 1 : -1;
    f(el, x);
  }));
}

// 상점 미리보기: stage 안에서 카드 석 장을 실제 움직임 그대로 나눠 주고 뒤집어 보인다
export function demo(stage, deck) {
  const run = String((Number(stage.dataset.run) || 0) + 1);
  stage.dataset.run = run;
  // 앞의 카드·칩은 바로 지우지 않고 잠깐 흐려지며 사라진다 (빈 화면이 한 번 번쩍이지 않게). 카드는 3D 라서 두 면을 따로 흐린다.
  for (const n of [...stage.querySelectorAll('.card,.fx,.chip')]) {
    if (n.dataset.gone) continue;
    n.dataset.gone = '1';
    if (n.classList.contains('card')) faceFade(n, 0, 140); else A.fade(n, 0, 140);
    A.wait(150).then(() => { A.drop(n); n.remove(); });
  }
  const lc = stage.firstElementChild, lf = stage.lastElementChild, W = stage.clientWidth, H = stage.clientHeight;
  if (!W || !H) return;
  const s = Math.min(0.56, (H - 26) / 140), y = H / 2, alive = () => stage.dataset.run === run && stage.isConnected;
  const mk = (z) => { const n = cardNode(deck); n.style.zIndex = z; lc.appendChild(n); A.st(n).flip = true; return n; };
  const from = { x: W * 0.11, y, s: s * 0.9 };
  const pile = mk(1);
  pile.classList.add('deck');
  A.set(pile, { ...from, o: 0 }); A.fade(pile, 1);
  [48, 45, 30].forEach((c, i) => A.wait(160 + i * 140).then(() => {
    if (!alive()) return;
    const n = mk(5 + i);
    A.set(n, { ...from, r: 0, ry: 0 });
    deal(deck, n, { x: W * (0.33 + 0.17 * i), y, s, r: 0 }, { layer: lf, dir: 1 });
    A.wait(700 + i * 60).then(() => { if (alive() && n.isConnected) { paintFace(n, c); flip(deck, n, { layer: lf, dir: 1 }); } });
  }));
}
