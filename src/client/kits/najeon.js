// 자개 세트 (자수정 600, 4단계): 검은 옻칠 위에 자개로 박은 여덟 잎 꽃 · 고리 · 모서리 무늬 (tools/art/najeon.py — 예전 그림을 다듬었다, 2026-12-16).
// 자개는 잘게 금이 간 조각마다 빛깔이 조금씩 다르다.
// 뒷면: 자개 자리에만 무지갯빛이 천천히 흐르고, 옻칠 윤기가 훑는다 (두 겹이 따로 움직인다).
// 나눠 줄 때 내려앉으면 자개 빛이 반짝이고, 뒤집을 때는 자개 꽃 한 송이가 피었다 지며 무지갯빛이 훑는다.
// 접으면 카드가 자개 꽃잎으로 흩어져 소용돌이치며 날아간다. 올인은 칩에서 자개 꽃이 연달아 피고,
// 이기면 테이블 가운데에 큰 자개 꽃이 피어나 꽃잎이 떨어져 둘레를 돈다. 소리: 가야금처럼 뜯는 현과 풍경.
import * as A from '../anim.js';
import * as FX from '../fx.js';
import { Snd } from '../sound.js';
import { ART, MOVE, CHEER, flash, sheen, faceFade, later } from '../decks.js';
import { SETS } from '../sets.js';
import { kitCss, pick, now, rgba } from './kit.js';

const ID = 'najeon', D = 'sets/najeon/';
const IMG = { back: D + 'back.webp', mask: D + 'mask.webp', petal: D + 'petal.webp', ring: D + 'ring.webp' };
const PEARL = ['#FFC2E2', '#A6ECFF', '#FFF4B8', '#CDB8FF', '#C8FFE6', '#FFFFFF'];
const { rnd, P2, SP } = FX;
let warm = false;
function warmUp() { if (warm || typeof document === 'undefined') return; warm = true; FX.preload([[IMG.petal]]); }

const BACK = '<i class="njs"></i>';
const prev = ART[ID] || {};
ART[ID] = { get back() { warmUp(); return BACK; }, front: prev.front || '' };

// 자개 꽃잎 하나 (그림 그대로, 돌며 흩날린다)
const petal = (L, x, y, k, o) => FX.spawn(L, { sp: FX.art(IMG.petal), x, y, vx: o?.vx ?? rnd(-60, 60) * k, vy: o?.vy ?? rnd(-80, 0) * k, ay: o?.ay ?? 90 * k, drag: o?.drag ?? 1.3, s: (o?.s ?? rnd(9, 14)) * k, s1: o?.s1, r: rnd(0, P2), vr: rnd(-5, 5), wob: rnd(10, 40) * k, wf: 4, life: o?.life ?? rnd(800, 1200), delay: o?.delay, fi: 0.05, fo: 0.65, o: 1, blend: 'source-over', z: o?.z ?? 6, on: o?.on });
// 자개 빛 반짝 (색 있는 별 + 흰 속)
const glint = (L, x, y, k, o) => {
  const s = (o?.s ?? rnd(10, 18)) * k, r = rnd(0, P2), life = o?.life ?? rnd(420, 700), c = pick(PEARL);
  FX.spawn(L, { sp: SP.star, color: c, x, y, vx: o?.vx ?? 0, vy: o?.vy ?? -rnd(0, 30) * k, drag: 2, s, s1: s * 0.15, r, vr: 2, life, delay: o?.delay, fi: 0.1, fo: 0.5, o: 0.9, blend: 'source-over', z: 7 });
  FX.spawn(L, { sp: SP.star, color: '#FFFFFF', x, y, vx: o?.vx ?? 0, vy: o?.vy ?? -rnd(0, 30) * k, drag: 2, s: s * 0.55, s1: s * 0.1, r, vr: 2, life, delay: o?.delay, fi: 0.1, fo: 0.5, o: 1, blend: 'lighter', z: 8 });
};
// 자개 꽃 한 송이가 피었다 진다: 뒷면처럼 여덟 잎이 가운데에서 돌며 벌어진다 (r: 꽃잎 길이 px)
function bloom(L, x, y, r, life, o) {
  const PT = FX.art(IMG.petal), rot0 = rnd(0, P2), open = o?.open ?? 0.35, hold = o?.hold ?? 0.7;
  return FX.draw(L, life, (g, u) => {
    if (!PT.ok) return;
    const e = u < open ? 1 - Math.pow(1 - u / open, 3) : 1, al = u > hold ? Math.max(0, (1 - u) / (1 - hold)) : 1, spin = rot0 + (1 - e) * 1.2 + u * (o?.spin ?? 0.4);
    const pw = r * 0.4 * (0.3 + 0.7 * e), ph = r * (0.3 + 0.7 * e);
    g.globalAlpha = al;
    for (let i = 0; i < 8; i++) { g.save(); g.translate(x, y); g.rotate(spin + (i * P2) / 8); g.drawImage(PT.cv, -pw / 2, -ph * (0.98 + 0.1 * (1 - e)), pw, ph); g.restore(); }
    const cg = g.createRadialGradient(x, y, 0, x, y, r * 0.28); cg.addColorStop(0, rgba('#FFE7A0', al)); cg.addColorStop(0.6, rgba('#F2A0B4', al * 0.9)); cg.addColorStop(1, 'rgba(242,160,180,0)');
    g.fillStyle = cg; g.beginPath(); g.arc(x, y, r * 0.28, 0, P2); g.fill();
    g.fillStyle = rgba('#FFE7A0', al); for (let i = 0; i < 9; i++) { const a = (i * P2) / 9 + spin; g.beginPath(); g.arc(x + Math.cos(a) * r * 0.2 * e, y + Math.sin(a) * r * 0.2 * e, Math.max(0.6, r * 0.03), 0, P2); g.fill(); }
    g.globalAlpha = 1;
  }, { z: o?.z ?? 6, delay: o?.delay });
}

MOVE[ID] = {
  // 날아와 내려앉으면 자개 빛이 반짝인다
  deal(el, t, c) {
    warmUp();
    A.set(el, { r: t.r - c.d * 240 });
    const L = c.layer, w = c.w, sm = c.small;
    const p = A.fly(el, { x: t.x, y: t.y, s: t.s }, { cfg: { k: 150, c: 18 }, lift: 0.22, bounce: -0.6 * t.s,
      onLand: () => {
        if (!sm && !c.mute) Snd.card(ID, 'land');
        if (!L || c.plain) return;
        sheen(el);
        const k = w / 100;
        for (let i = 0; i < (sm ? 2 : 5); i++) glint(L, t.x + rnd(-0.45, 0.45) * w, t.y + rnd(-0.6, 0.6) * w, k, { delay: i * 40 });
      } });
    A.to(el, { r: t.r }, { k: 84, c: 13 });
    return p;
  },
  // 뒤집기: 카드 위로 자개 꽃 한 송이가 피었다 지고 무지갯빛이 훑는다
  flip(el, c) {
    flash(el); sheen(el);
    A.kick(el, { s: 1.2 * c.k });
    if (!c.plain && c.layer) {
      const L = c.layer, k = c.w / 100;
      bloom(L, c.x, c.y, 0.42 * c.w, 620, { open: 0.3, hold: 0.55 });
      for (let i = 0; i < (c.small ? 2 : 5); i++) glint(L, c.x + rnd(-0.5, 0.5) * c.w, c.y + rnd(-0.6, 0.6) * c.w, k, { delay: 120 + i * 30 });
    }
    return A.to(el, { ry: 180 }, { k: 200, c: 19 });
  },
};
CHEER[ID] = (el, c) => {
  flash(el); sheen(el);
  A.kick(el, { y: -8 * c.w, s: 1.7 * c.k });
  if (!c.layer) return;
  const L = c.layer, k = c.w / 100;
  bloom(L, c.x, c.y - 0.2 * c.w, 0.55 * c.w, 900, { open: 0.3, hold: 0.6 });
  for (let i = 0; i < 8; i++) petal(L, c.x + rnd(-0.4, 0.4) * c.w, c.y - rnd(0.2, 0.6) * c.w, k, { vy: -rnd(40, 160) * k });
};

const q = (c) => c.quick || FX.FXT.f || 1;
SETS[ID] = {
  tint: '#CDB8FF',
  // 체크: 캐릭터 옆에 작은 자개 꽃이 피었다 진다
  check(c) {
    bloom(c.layer, c.at.x + 24 * c.k, c.at.y - 24 * c.k, 14 * c.k, 760, { open: 0.3, hold: 0.6 });
    Snd.at(0, (t, I) => { I.tone(t, 659 * 1.02, 659, 0.06, 0.5, 'triangle'); I.chime(t + 0.05, 2637, 0.35, 0.8); });
  },
  // 걸기: 칩 둘레로 자개 꽃잎이 흩날리고 빛이 반짝인다
  bet(c, big) {
    const L = c.layer, k = c.k, b = c.bet;
    Snd.at(0, (t, I) => { [523, 659, 784].forEach((f, i) => I.tone(t + i * 0.06, f * 1.02, f, 0.05, 0.42, 'triangle')); I.chime(t + 0.2, 2093, 0.4, 0.7); });
    for (let i = 0; i < (big ? 9 : 5); i++) { const a = rnd(0, P2); petal(L, b.x + Math.cos(a) * 10 * k, b.y + Math.sin(a) * 6 * k, k, { vx: Math.cos(a) * rnd(40, 110) * k, vy: -rnd(60, 160) * k, delay: i * 25 }); }
    for (let i = 0; i < (big ? 5 : 3); i++) glint(L, b.x + rnd(-18, 18) * k, b.y - rnd(4, 26) * k, k, { delay: 60 + i * 50 });
  },
  // 접기: 카드가 자개 꽃잎으로 흩어져 소용돌이치며 날아간다
  fold(c, els, d, o) {
    const L = c.layer, mine = !!o.mine;
    warmUp();
    els.forEach((el, j) => later(j * 70, () => {
      if (!el.isConnected) return;
      const p = now(el), w = p.w, k = Math.max(0.6, w / 100), n = mine ? 20 : 11, ph = rnd(0, P2), dir = j ? 1 : -1;
      flash(el); A.kick(el, { s: 0.6 * (w / 100) });
      later(120, () => {
        if (!el.isConnected) return;
        faceFade(el, 0, 0); A.set(el, { o: 0 });
        for (let i = 0; i < n; i++) {
          const x0 = p.x + rnd(-0.45, 0.45) * w, y0 = p.y + rnd(-0.65, 0.65) * w, a0 = ph + (i / n) * P2, rr = rnd(0.2, 0.5) * w, sp = dir * rnd(4, 7);
          petal(L, x0, y0, k, { s: rnd(12, 18), life: rnd(900, 1300), ay: 0, drag: 0, on: (q, u) => { const e = u * u; q.x = x0 + Math.cos(a0 + sp * u) * rr * (1 + 2 * e) - rr * Math.cos(a0); q.y = y0 + Math.sin(a0 + sp * u) * rr * (1 + 2 * e) * 0.7 - rr * Math.sin(a0) * 0.7 - e * w * 1.4; } });
        }
        for (let i = 0; i < (mine ? 6 : 3); i++) glint(L, p.x + rnd(-0.4, 0.4) * w, p.y + rnd(-0.5, 0.5) * w, k, { delay: i * 40 });
      });
    }));
    return 160 + (els.length - 1) * 70;
  },
  // 올인: 칩에서 자개 꽃이 연달아 피어오르고 꽃잎이 솟는다
  allin(c) {
    const L = c.layer, k = c.k, b = c.bet;
    warmUp();
    Snd.at(0, (t, I) => { [392, 523, 659, 784, 1047].forEach((f, i) => I.tone(t + i * 0.08, f * 1.02, f, 0.06, 0.7, 'triangle')); I.shimmer(t + 0.35, [1568, 2093, 2637], 0.9, 0.8); I.tone(t + 0.35, 98, 82, 0.1, 0.5); });
    [[0, 0, 26, 0], [-26, -30, 18, 160], [26, -34, 18, 300], [0, -60, 15, 440]].forEach(([dx, dy, r, d]) => bloom(L, b.x + dx * k, b.y + dy * k, r * k, 1000, { delay: d, open: 0.3, hold: 0.65 }));
    later(300, () => { for (let i = 0; i < 16; i++) petal(L, b.x + rnd(-10, 10) * k, b.y, k, { vx: rnd(-120, 120) * k, vy: -rnd(160, 320) * k, delay: i * 20 }); for (let i = 0; i < 6; i++) glint(L, b.x + rnd(-30, 30) * k, b.y - rnd(10, 70) * k, k, { delay: i * 60 }); });
  },
  // 이기면: 테이블 가운데에 큰 자개 꽃이 피어나고, 꽃잎이 떨어져 둘레를 돌다 흩어진다
  win(c) {
    const L = c.layer, a = c.at, k = c.k, R = c.area || { x0: a.x - 160 * k, x1: a.x + 160 * k, y0: a.y - 220 * k, y1: a.y + 220 * k }, Q = q(c);
    warmUp();
    const W = R.x1 - R.x0, H = R.y1 - R.y0, r = Math.min(W, H) * (c.mine ? 0.3 : 0.26), life = 1900 / Q;
    later(c.lag - 80, () => {
      bloom(L, a.x, a.y, r, life, { open: 0.3, hold: 0.62, spin: 0.6, z: 5 });
      for (let i = 0; i < 10; i++) later(life * 0.08 + i * 45, () => glint(L, a.x + rnd(-0.6, 0.6) * r, a.y + rnd(-0.6, 0.6) * r, k * 1.3));
      later(life * 0.6, () => { // 꽃잎이 떨어져 둘레를 돈다
        const n = c.mine ? 28 : 20;
        for (let i = 0; i < n; i++) {
          const a0 = (i / n) * P2, r0 = r * rnd(0.4, 0.9), sp = rnd(3, 4.5);
          petal(L, a.x, a.y, k * 1.3, { s: rnd(12, 18), life: rnd(1000, 1400), ay: 0, drag: 0, z: 6, on: (q2, u) => { const rr = r0 * (1 + u * 1.6), an = a0 + sp * u; q2.x = a.x + Math.cos(an) * rr; q2.y = a.y + Math.sin(an) * rr * 0.75 + u * u * 40 * k; } });
        }
      });
    });
  },
  fly: { lift: 0.24, cfg: { k: 140, c: 17 }, stagger: 26, land(c, p, i) { if (i % 2 === 0) glint(c.layer, p.x, p.y, c.k * 0.8); } },
};

Snd.skin(ID, {
  deal: (t, I) => { I.hiss(t, 900, 2400, 0.6, 0.03, 0.14, 0.03); },
  land: (t, I) => { I.tone(t, 784 * 1.02, 784, 0.05, 0.45, 'triangle'); I.chime(t + 0.02, 2637, 0.35, 0.6); }, // 현을 뜯는 소리
  flip: (t, I) => { I.tone(t, 988 * 1.02, 988, 0.04, 0.4, 'triangle'); I.shimmer(t + 0.03, [1976, 2637], 0.5, 0.6); },
  fold: (t, I) => { I.hiss(t + 0.1, 1200, 4000, 0.6, 0.05, 0.6, 0.15); [1319, 1047, 784].forEach((f, i) => I.tone(t + 0.1 + i * 0.08, f * 1.02, f, 0.035, 0.4, 'triangle')); },
  win: (t, I) => {
    t += 0.12;
    [392, 440, 523, 587, 659, 784, 880].forEach((f, i) => I.tone(t + i * 0.07, f * 1.03, f, 0.06, 0.9, 'triangle')); // 가야금 훑기
    I.shimmer(t + 0.4, [1568, 2093, 2349, 2637], 1.4, 1); [2637, 3136, 3520, 2349].forEach((f, i) => I.chime(t + 0.5 + i * 0.13, f, 0.6, 1.2)); // 풍경
    I.tone(t + 0.45, 98, 82, 0.12, 0.8); I.voice(t + 0.5, 392, 1.2, 0.3, 'a');
  },
});

kitCss(ID, (u) =>
  '.card.dk-najeon{--cf:#0D0B10;--ci:#F4EEFA;--cr:#FF8A9E;--ce:rgba(214,196,255,.6);--cb:url("' + u(IMG.back) + '") center/100% 100% no-repeat #0D0B10;--cbe:rgba(214,196,255,.6);--cbs:#1C1822}'
  // 자개 자리에만 무지갯빛 띠가 천천히 흐른다
  + '.card.dk-najeon .njs{position:absolute;inset:0;-webkit-mask:url("' + u(IMG.mask) + '") center/100% 100% no-repeat;mask:url("' + u(IMG.mask) + '") center/100% 100% no-repeat;background:linear-gradient(115deg,rgba(255,194,226,0) 30%,rgba(255,170,215,.55) 38%,rgba(166,236,255,.6) 44%,rgba(200,255,230,.55) 50%,rgba(255,244,184,.55) 56%,rgba(205,184,255,.6) 62%,rgba(255,194,226,0) 70%) 0 0/300% 300%;animation:njShift 7s linear infinite;pointer-events:none}'
  + '@keyframes njShift{from{background-position:100% 100%}to{background-position:0 0}}'
  // 옻칠 윤기가 훑는다
  + '.card.dk-najeon .cf::after{content:"";position:absolute;inset:-10% -70%;background:linear-gradient(105deg,transparent 43%,rgba(255,255,255,.18) 50%,transparent 57%);transform:translateX(-62%);animation:sheen 5.6s ease-in-out infinite;pointer-events:none;z-index:1}'
  + '.card.dk-najeon.sh .cf::after{animation:sheen1 .75s ease-out 1}'
  + '.card.dk-najeon .cf.back{box-shadow:0 0 0 1.5px rgba(214,196,255,.7),0 0 10px 1px rgba(205,184,255,.35)}'
  // 테두리: 옻칠 고리에 가는 자개 띠 (천천히 돈다)
  + '.avf[data-set=najeon]{--fw:0px;box-shadow:none}'
  + '.avf[data-set=najeon]::before{inset:-27%;border-radius:0;background:url("' + u(IMG.ring) + '") center/100% 100% no-repeat;-webkit-mask:none;mask:none;animation:avfSpin 30s linear infinite}'
  + '.avf[data-set=najeon] b,.avf[data-set=najeon]::after{display:none}');
