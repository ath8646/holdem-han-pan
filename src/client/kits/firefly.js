// 반딧불 세트 (자수정 120, 2단계): 달빛 비치는 밤 숲, 풀숲 위로 반딧불이 깜빡인다 (tools/art/firefly.py).
// 뒷면: 반딧불 몇 마리가 천천히 떠돌며 깜빡인다. 나눠 줄 때 반딧불이 따라오고, 내려앉으면 날아오른다.
// 접으면 카드가 반딧불 떼로 흩어져 날아가고, 올인은 칩에서 반딧불 떼가 소용돌이치며 솟는다.
// 이기면 테이블 둘레에서 반딧불 백여 마리가 모여들어 가운데에서 소용돌이치다 흩어진다. 소리: 풀벌레, 맑은 방울 소리.
import * as A from '../anim.js';
import * as FX from '../fx.js';
import { Snd } from '../sound.js';
import { ART, MOVE, CHEER, flash, faceFade, later } from '../decks.js';
import { SETS } from '../sets.js';
import { kitCss, pick, now } from './kit.js';

const ID = 'firefly', D = 'sets/firefly/';
const IMG = { back: D + 'back.webp', ring: D + 'ring.webp' };
const GL = ['#C8FF72', '#E6FF9A', '#9CFF8A', '#FFF59A'];
const { rnd, P2, SP } = FX;

const BACK = [1, 2, 3, 4, 5, 6].map((i) => '<i class="ffy f' + i + '"></i>').join('');
const prev = ART[ID] || {};
ART[ID] = { back: BACK, front: prev.front || '' };

// 반딧불 하나: 번진 빛 + 밝은 몸 (깜빡이며 흔들린다). on 을 주면 길을 따라 난다.
function fly(L, x, y, k, o) {
  const s = (o?.s ?? rnd(14, 22)) * k, life = o?.life ?? rnd(900, 1400), c = pick(GL), base = { x, y, vx: o?.vx ?? rnd(-30, 30) * k, vy: o?.vy ?? -rnd(10, 50) * k, drag: o?.drag ?? 0.8, wob: o?.wob ?? rnd(30, 70) * k, wf: rnd(2, 4), life, delay: o?.delay, fi: 0.12, fo: 0.7, on: o?.on };
  FX.spawn(L, { ...base, sp: SP.glow, color: c, s, s1: s * 0.8, o: 0.55, blend: 'lighter', z: 5, flick: 0.5 });
  FX.spawn(L, { ...base, sp: SP.dot, color: '#F4FFD0', s: s * 0.28, s1: s * 0.22, o: 1, blend: 'lighter', z: 6, flick: 0.35 });
}

MOVE[ID] = {
  // 반딧불이 따라오고, 내려앉으면 날아오른다
  deal(el, t, c) {
    A.set(el, { r: t.r - c.d * 220 });
    const L = c.layer, w = c.w, sm = c.small;
    let done = false;
    if (L && !c.plain) {
      const tick = FX.pace(sm ? 90 : 45);
      FX.follow(700, (ms, u, dt) => { if (done || !el.isConnected) return; const s = A.st(el); for (let i = tick(dt); i > 0; i--) fly(L, s.x + rnd(-0.3, 0.3) * w, s.y + rnd(-0.3, 0.3) * w, w / 100, { life: 600, s: 14 }); });
    }
    const p = A.fly(el, { x: t.x, y: t.y, s: t.s }, { cfg: { k: 140, c: 17 }, lift: 0.22, bounce: -0.6 * t.s,
      onLand: () => {
        done = true;
        if (!sm && !c.mute) Snd.card(ID, 'land');
        if (!L || c.plain) return;
        for (let i = 0; i < (sm ? 2 : 5); i++) fly(L, t.x + rnd(-0.4, 0.4) * w, t.y + rnd(-0.4, 0.4) * w, w / 100, { vy: -rnd(40, 90) * (w / 100), delay: i * 40 });
      } });
    A.to(el, { r: t.r }, { k: 80, c: 12 });
    return p;
  },
  flip(el, c) {
    flash(el);
    A.kick(el, { s: 1.1 * c.k });
    if (!c.plain && c.layer) for (let i = 0; i < (c.small ? 2 : 4); i++) fly(c.layer, c.x + rnd(-0.4, 0.4) * c.w, c.y + rnd(-0.5, 0.5) * c.w, c.w / 100, { delay: i * 50 });
    return A.to(el, { ry: 180 }, { k: 200, c: 19 });
  },
};
CHEER[ID] = (el, c) => {
  flash(el);
  A.kick(el, { y: -8 * c.w, s: 1.6 * c.k });
  if (!c.layer) return;
  for (let i = 0; i < 12; i++) fly(c.layer, c.x + rnd(-0.5, 0.5) * c.w, c.y + rnd(-0.5, 0.5) * c.w, c.w / 100, { vy: -rnd(40, 120) * (c.w / 100), delay: i * 30 });
};

const q = (c) => c.quick || FX.FXT.f || 1;
SETS[ID] = {
  tint: '#7CFFD4',
  // 체크: 반딧불 셋이 캐릭터 둘레를 한 바퀴 돈다
  check(c) {
    const L = c.layer, k = c.k, x = c.at.x, y = c.at.y;
    for (let i = 0; i < 3; i++) { const a0 = (i / 3) * P2; fly(L, x, y, k, { life: 900, wob: 0, on: (p, u) => { const a = a0 + u * 5; p.x = x + Math.cos(a) * 32 * k; p.y = y + Math.sin(a) * 24 * k - u * 10 * k; } }); }
    Snd.at(0, (t, I) => { for (let i = 0; i < 6; i++) I.tone(t + i * 0.05, 4600, 4500, 0.012, 0.025); });
  },
  // 걸기: 칩 둘레로 반딧불이 맴돌다 날아간다
  bet(c, big) {
    const L = c.layer, k = c.k, b = c.bet, n = big ? 10 : 6;
    Snd.at(0, (t, I) => { for (let i = 0; i < 8; i++) I.tone(t + i * 0.045, 4800, 4700, 0.012, 0.025); I.chime(t + 0.1, 2349, 0.35, 0.7); });
    for (let i = 0; i < n; i++) { const a0 = (i / n) * P2, sp = rnd(3, 5); fly(L, b.x, b.y, k, { life: 1000, wob: 0, on: (p, u) => { const a = a0 + sp * u, rr = (20 + 40 * u) * k; p.x = b.x + Math.cos(a) * rr; p.y = b.y + Math.sin(a) * rr * 0.6 - u * 40 * k; } }); }
  },
  // 접기: 카드가 반딧불 떼로 흩어져 날아간다
  fold(c, els, d, o) {
    const L = c.layer, mine = !!o.mine;
    els.forEach((el, j) => later(j * 70, () => {
      if (!el.isConnected) return;
      const p = now(el), w = p.w, k = Math.max(0.6, w / 100), n = mine ? 26 : 13;
      flash(el); A.fade(el, 0, 260); A.to(el, { y: p.y - 0.2 * w }, { k: 40, c: 12 });
      for (let i = 0; i < n; i++) fly(L, p.x + rnd(-0.45, 0.45) * w, p.y + rnd(-0.65, 0.65) * w, k, { vx: rnd(-80, 80) * k, vy: -rnd(40, 140) * k, delay: rnd(0, 220), life: rnd(900, 1400) });
      later(260, () => { if (el.isConnected) faceFade(el, 0, 0); });
    }));
    return 300 + (els.length - 1) * 70;
  },
  // 올인: 칩에서 반딧불 떼가 소용돌이치며 솟는다
  allin(c) {
    const L = c.layer, k = c.k, b = c.bet;
    Snd.at(0, (t, I) => { for (let i = 0; i < 18; i++) I.tone(t + i * 0.04, 4700, 4600, 0.014, 0.025); I.shimmer(t + 0.2, [1568, 2093, 2637, 3136], 1, 0.8); });
    for (let i = 0; i < 32; i++) { const a0 = rnd(0, P2), sp = rnd(4, 7); fly(L, b.x, b.y, k, { life: rnd(1100, 1500), wob: 0, delay: i * 18, on: (p, u) => { const a = a0 + sp * u, rr = (14 + 30 * u) * k; p.x = b.x + Math.cos(a) * rr; p.y = b.y + Math.sin(a) * rr * 0.5 - u * 120 * k; } }); }
  },
  // 이기면: 둘레에서 반딧불 백여 마리가 모여 가운데에서 소용돌이치다 흩어진다
  win(c) {
    const L = c.layer, a = c.at, k = c.k, R = c.area || { x0: a.x - 160 * k, x1: a.x + 160 * k, y0: a.y - 220 * k, y1: a.y + 220 * k }, Q = q(c);
    const W = R.x1 - R.x0, H = R.y1 - R.y0, n = c.mine ? 120 : 90, life = 1500 / Q;
    later(c.lag - 80, () => {
      FX.spawn(L, { sp: SP.glow, color: '#C8FF72', x: a.x, y: a.y, s: Math.min(W, H) * 0.3, s1: Math.min(W, H) * 0.7, o: 0.25, fi: 0.3, fo: 0.6, life: life, blend: 'lighter', z: 1 });
      for (let i = 0; i < n; i++) {
        const an = rnd(0, P2), r0 = rnd(0.45, 0.6) * Math.min(W, H), sp = rnd(3, 5), x0 = a.x + Math.cos(an) * r0, y0 = a.y + Math.sin(an) * r0 * (H / W);
        fly(L, x0, y0, k * 1.1, { life: life, wob: 0, delay: rnd(0, 200), on: (p, u) => {
          if (u < 0.6) { const e = u / 0.6, rr = r0 * (1 - e * 0.75), a1 = an + sp * e * 1.6; p.x = a.x + Math.cos(a1) * rr; p.y = a.y + Math.sin(a1) * rr * 0.7; }
          else { const e = (u - 0.6) / 0.4, rr = r0 * 0.25 * (1 + e * 3), a1 = an + sp * 1.6 + e * 2; p.x = a.x + Math.cos(a1) * rr; p.y = a.y + Math.sin(a1) * rr * 0.7 - e * 60 * k; }
        } });
      }
    });
  },
  fly: { lift: 0.24, cfg: { k: 140, c: 17 }, stagger: 26, land(c, p, i) { if (i % 2 === 0) fly(c.layer, p.x, p.y, c.k * 0.8, { life: 600 }); } },
};

Snd.skin(ID, {
  deal: (t, I) => { I.hiss(t, 900, 1800, 0.6, 0.02, 0.18, 0.05); },
  land: (t, I) => { I.chime(t, 2093, 0.35, 0.6); for (let i = 0; i < 3; i++) I.tone(t + 0.05 + i * 0.04, 4600, 4500, 0.01, 0.025); },
  flip: (t, I) => { I.chime(t, 2637, 0.3, 0.5); },
  fold: (t, I) => { I.hiss(t, 1200, 3000, 0.6, 0.03, 0.5, 0.1); [2637, 3136, 2349, 2794].forEach((f, i) => I.chime(t + 0.05 + i * 0.07, f, 0.3, 0.6)); },
  win: (t, I) => {
    t += 0.08;
    for (let i = 0; i < 30; i++) I.tone(t + i * 0.035, 4600 + (i % 3) * 120, 4500, 0.013, 0.025); // 풀벌레
    I.shimmer(t + 0.2, [1047, 1319, 1568, 2093], 1.4, 0.9); [2093, 2637, 3136, 3520, 2637].forEach((f, i) => I.chime(t + 0.3 + i * 0.12, f, 0.45, 1));
    I.hiss(t, 500, 300, 0.5, 0.03, 1.4, 0.3, 'lowpass'); // 밤바람
  },
});

// 뒷면 반딧불 여섯: 자리 · 크기 · 떠도는 길 · 깜빡임 박자가 저마다 다르다
const SPOTS = [[24, 72, 5, 7.1, 0], [62, 60, 4, 8.3, 1.3], [78, 84, 6, 6.2, 2.1], [38, 96, 5, 9, 0.7], [70, 108, 4, 7.6, 3.2], [16, 112, 5, 8.8, 1.9]];
kitCss(ID, (u) =>
  '.card.dk-firefly{--cb:url("' + u(IMG.back) + '") center/100% 100% no-repeat #0B1A20}'
  + '.card.dk-firefly .ffy{position:absolute;border-radius:50%;background:radial-gradient(circle,#F4FFD0 0 18%,rgba(200,255,114,.75) 30%,rgba(200,255,114,0) 70%);pointer-events:none;animation:ffDrift 8s ease-in-out infinite,ffBlink 2.6s ease-in-out infinite}'
  + SPOTS.map(([x, y, s, dur, d], i) => '.card.dk-firefly .ffy.f' + (i + 1) + '{left:' + x + '%;top:' + (y / 1.4).toFixed(1) + '%;width:' + s + 'px;height:' + s + 'px;animation-duration:' + dur + 's,' + (2 + (i % 3) * 0.7).toFixed(1) + 's;animation-delay:-' + d + 's,-' + (d * 0.7).toFixed(1) + 's}').join('')
  + '@keyframes ffDrift{0%,100%{transform:translate(0,0)}25%{transform:translate(6px,-5px)}50%{transform:translate(-3px,-9px)}75%{transform:translate(-6px,-3px)}}@keyframes ffBlink{0%,100%{opacity:.25}50%{opacity:1}}'
  + '.card.dk-firefly .cf.back{box-shadow:0 0 0 1.5px rgba(124,255,212,.7),0 0 10px 1px rgba(124,255,212,.3)}'
  // 테두리: 밤빛 고리에 풀잎 + 반딧불
  + '.avf[data-set=firefly]{--fw:0px;box-shadow:none}'
  + '.avf[data-set=firefly]::before{inset:-27%;border-radius:0;background:url("' + u(IMG.ring) + '") center/100% 100% no-repeat;-webkit-mask:none;mask:none;animation:avfSpin 40s linear infinite}'
  + '.avf[data-set=firefly]::after{left:88%;top:14%;width:calc(8px*var(--k));height:calc(8px*var(--k));transform:translate(-50%,-50%);border-radius:50%;background:radial-gradient(circle,#F4FFD0 0 25%,rgba(200,255,114,.8) 40%,rgba(200,255,114,0) 72%);animation:ffBlink 2.2s ease-in-out infinite}'
  + '.avf[data-set=firefly] b{display:none}');
