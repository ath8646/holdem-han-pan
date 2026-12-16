// 톱니바퀴 세트 (자수정 300, 3단계): 놋쇠 판 위에서 맞물린 톱니바퀴 셋이 돌고, 관에서 김이 오른다 (tools/art/gear.py).
// 톱니는 이 수에 맞춰 맞물려 돈다 (큰 바퀴가 천천히, 작은 바퀴가 빠르게, 맞닿은 바퀴끼리 반대로).
// 나눠 줄 때 카드가 톱니처럼 딸깍딸깍 끊어 돌며 날아오고(고유 나눠 주기), 내려앉으면 작은 톱니가 돌고 김이 난다.
// 뒤집으면 태엽이 감기듯 톱니가 돈다. 접으면 양옆에서 톱니 둘이 맞물려 돌며 카드를 사이로 끌어당겨 삼킨다.
// 올인은 칩 위로 톱니 셋이 맞물려 돌며 김을 뿜고, 이기면 테이블 가운데에서 큰 태엽 장치가 돌며 김과 불꽃을 뿜는다.
import * as A from '../anim.js';
import * as FX from '../fx.js';
import { Snd } from '../sound.js';
import { ART, MOVE, CHEER, flash, faceFade, later } from '../decks.js';
import { SETS } from '../sets.js';
import { kitCss, pick, now, rgba } from './kit.js';

const ID = 'gear', D = 'sets/gear/';
const IMG = { back: D + 'back.webp', a: D + 'cog_a.webp', b: D + 'cog_b.webp', c: D + 'cog_c.webp', ring: D + 'ring.webp' };
const TEETH = { a: 16, b: 10, c: 24 }, BR = ['#E3BC5A', '#FFE7A0', '#B8892E', '#FFFFFF'];
const { rnd, P2, SP } = FX;
let warm = false;
function warmUp() { if (warm || typeof document === 'undefined') return; warm = true; FX.preload([[IMG.a], [IMG.b], [IMG.c]]); }

const BACK = '<i class="gco a"></i><i class="gco c"></i><i class="gco b"></i><i class="gst"></i><i class="gst s2"></i><i class="gst s3"></i>';
const prev = ART[ID] || {};
ART[ID] = { get back() { warmUp(); return BACK; }, front: prev.front || '' };

// 김 한 뭉치 (흰 연기, 보통 그리기)
const steam = (L, x, y, r, o) => FX.spawn(L, { sp: SP.smoke(Math.floor(rnd(0, 3))), color: '#F2EEE8', x, y, vx: o?.vx ?? rnd(-20, 20), vy: o?.vy ?? -rnd(40, 90), drag: 1.1, s: r * 0.5, s1: r * 1.6, r: rnd(0, P2), vr: rnd(-0.8, 0.8), o: o?.o ?? 0.6, fi: 0.1, fo: 0.4, life: o?.life ?? rnd(600, 900), delay: o?.delay, blend: 'source-over', z: o?.z ?? 4 });
const spark = (L, x, y, k, o) => FX.spawn(L, { sp: SP.streak, color: pick(['#FFD25A', '#FFB23A', '#FFF3B0']), x, y, vx: o?.vx ?? rnd(-200, 200) * k, vy: o?.vy ?? rnd(-260, 0) * k, ay: 700 * k, drag: 1, s: rnd(9, 15) * k, s1: 2, st: 0.012, life: rnd(260, 460), delay: o?.delay, fi: 0, fo: 0.5, o: 1, blend: 'lighter', z: 7 });
// 톱니 하나를 (x,y) 에 지름 d 로, 0~1 동안 turns 바퀴 돌리며 그린다 (딸깍 끊어 돌기: steps)
function cog(L, key, x, y, d, life, turns, o) {
  const G = FX.art(IMG[key]), steps = o?.steps || 0, a0 = o?.a0 ?? 0;
  return FX.draw(L, life, (g, u) => {
    if (!G.ok) return;
    let t = o?.ease ? o.ease(u) : u;
    if (steps) t = Math.floor(t * steps) / steps + (1 / steps) * Math.min(1, ((t * steps) % 1) * 3.5);
    const al = (u < 0.12 ? u / 0.12 : u > 0.8 ? (1 - u) / 0.2 : 1) * (o?.o ?? 1), sc = o?.pop ? 0.7 + 0.3 * Math.min(1, u / 0.15) : 1;
    g.save(); g.globalAlpha = al; g.translate(x, y); g.rotate(a0 + turns * P2 * t); g.scale(sc, sc); g.drawImage(G.cv, -d / 2, -d / 2, d, d); g.restore();
  }, { z: o?.z ?? 5, delay: o?.delay });
}
// 맞물린 두 톱니: 기준 톱니가 turns 바퀴 돌면 다른 톱니는 이 수 비율로 반대로 돈다
const ratio = (k1, k2) => TEETH[k1] / TEETH[k2];

MOVE[ID] = {
  // 톱니처럼 딸깍딸깍 끊어 돌며 날아오고, 내려앉으면 작은 톱니가 돌고 김이 난다
  deal(el, t, c) {
    warmUp();
    const L = c.layer, w = c.w, sm = c.small, r0 = t.r - c.d * 270;
    A.set(el, { r: r0 });
    let step = 0;
    const timer = FX.follow(420, (ms) => { const s = Math.min(6, Math.floor(ms / 70)); if (s > step && el.isConnected) { step = s; A.set(el, { r: r0 + (s / 6) * (t.r - r0) }); } });
    const p = A.fly(el, { x: t.x, y: t.y, s: t.s }, { cfg: { k: 150, c: 19 }, lift: 0.18, bounce: -0.5 * t.s,
      onLand: () => {
        if (timer) timer();
        A.to(el, { r: t.r }, { k: 300, c: 26 });
        if (!sm && !c.mute) Snd.card(ID, 'land');
        if (!L || c.plain) return;
        const k = w / 100;
        if (!sm) cog(L, 'b', t.x + 0.55 * w, t.y - 0.55 * w, 0.42 * w, 520, 0.25, { steps: 4, pop: true });
        steam(L, t.x - 0.3 * w, t.y + 0.4 * w, 0.6 * w, { o: 0.45, life: 600 });
        for (let i = 0; i < (sm ? 2 : 4); i++) spark(L, t.x + rnd(-0.3, 0.3) * w, t.y + 0.5 * w, k, { vy: -rnd(60, 200) * k });
      } });
    return p;
  },
  // 태엽이 감기듯 카드 뒤에서 톱니가 딸깍 돌고 뒤집힌다
  flip(el, c) {
    A.kick(el, { s: 0.9 * c.k });
    if (!c.plain && c.layer) cog(c.layer, 'a', c.x, c.y, 1.2 * c.w, 460, -0.25, { steps: 4, z: 1, o: 0.8 });
    return A.wait(110).then(() => { if (!el.isConnected) return undefined; if (!c.mute) Snd.card(ID, 'tick'); A.kick(el, { s: 0.9 * c.k }); return A.to(el, { ry: 180 }, { k: 300, c: 19 }); });
  },
};
CHEER[ID] = (el, c) => {
  flash(el);
  A.kick(el, { y: -8 * c.w, s: 1.6 * c.k });
  if (!c.layer) return;
  const L = c.layer, k = c.w / 100;
  cog(L, 'c', c.x - 0.6 * c.w, c.y - 0.2 * c.w, 0.9 * c.w, 900, 0.5, { z: 1, pop: true });
  cog(L, 'b', c.x + 0.35 * c.w, c.y - 0.75 * c.w, 0.4 * c.w, 900, -0.5 * ratio('c', 'b'), { z: 1, pop: true });
  for (let i = 0; i < 3; i++) steam(L, c.x + rnd(-0.4, 0.4) * c.w, c.y + 0.3 * c.w, 0.7 * c.w, { delay: i * 80 });
  for (let i = 0; i < 8; i++) spark(L, c.x, c.y, k);
};

const q = (c) => c.quick || FX.FXT.f || 1;
SETS[ID] = {
  tint: '#C9A24A',
  // 체크: 캐릭터 옆에서 작은 톱니가 딸깍 돈다
  check(c) {
    cog(c.layer, 'b', c.at.x + 24 * c.k, c.at.y - 22 * c.k, 20 * c.k, 560, 0.3, { steps: 3, pop: true });
    Snd.at(0, (t, I) => [0, 0.12, 0.24].forEach((d) => I.click(t + d, 3000 * (1.1), 0.7)));
  },
  // 걸기: 칩 둘레에서 톱니가 딸깍 돌고 김이 한 번 난다
  bet(c, big) {
    const L = c.layer, k = c.k, b = c.bet;
    Snd.at(0, (t, I) => { [0, 0.09, 0.18].forEach((d) => I.click(t + d, 3000 * (1), 0.8)); I.hiss(t + 0.24, 3000, 900, 0.6, 0.06, 0.4, 0.05); });
    cog(L, 'a', b.x - 18 * k, b.y - 14 * k, (big ? 34 : 26) * k, 640, 0.25, { steps: 4, pop: true });
    if (big) cog(L, 'b', b.x + 8 * k, b.y - 30 * k, 18 * k, 640, -0.25 * ratio('a', 'b'), { steps: 4, pop: true });
    steam(L, b.x + 10 * k, b.y - 6 * k, 26 * k, { delay: 240, o: 0.5 });
  },
  // 접기: 양옆에서 톱니 둘이 맞물려 돌며 카드를 사이로 끌어당겨 삼킨다
  fold(c, els, d, o) {
    const L = c.layer, mine = !!o.mine, life = mine ? 820 : 700;
    warmUp();
    els.forEach((el, j) => later(j * 80, () => {
      if (!el.isConnected) return;
      const p = now(el), w = p.w, k = Math.max(0.6, w / 100), gx = p.x, gy = p.y + 0.35 * w, gd = 0.95 * w;
      cog(L, 'c', gx - gd * 0.47, gy, gd, life, 0.6, { z: 7, pop: true });
      cog(L, 'c', gx + gd * 0.47, gy, gd, life, -0.6, { z: 7, pop: true, a0: Math.PI / TEETH.c });
      later(160, () => { if (!el.isConnected) return; A.to(el, { x: gx, y: gy + 0.1 * w, s: p.s * 0.2, r: Math.round(p.r / 90) * 90 }, { k: 70, c: 14 }); A.fade(el, 0, 380); });
      later(360, () => { for (let i = 0; i < (mine ? 10 : 5); i++) spark(L, gx, gy, k); steam(L, gx, gy - 0.2 * w, 0.8 * w, { o: 0.5 }); });
    }));
    return 560 + (els.length - 1) * 80;
  },
  // 올인: 칩 위로 톱니 셋이 맞물려 돌며 김을 뿜는다
  allin(c) {
    const L = c.layer, k = c.k, b = c.bet;
    warmUp();
    Snd.at(0, (t, I) => { for (let i = 0; i < 10; i++) I.click(t + i * 0.07, 3000 * (1 + i * 0.03), 0.9); I.hiss(t + 0.7, 4000, 800, 0.6, 0.14, 0.8, 0.03); I.tone(t + 0.7, 196, 196, 0.05, 0.8, 'triangle'); I.chime(t + 0.72, 1568, 0.6, 1); });
    const T = 1300, base = 0.7;
    cog(L, 'c', b.x, b.y - 30 * k, 64 * k, T, base, { pop: true, z: 4 });
    cog(L, 'a', b.x - 48 * k, b.y - 62 * k, 44 * k, T, -base * ratio('c', 'a'), { pop: true, z: 4, delay: 60 });
    cog(L, 'b', b.x + 42 * k, b.y - 62 * k, 28 * k, T, -base * ratio('c', 'b'), { pop: true, z: 4, delay: 100 });
    later(700, () => { for (let i = 0; i < 6; i++) steam(L, b.x + rnd(-40, 40) * k, b.y - rnd(30, 70) * k, 44 * k, { vy: -rnd(80, 150), delay: i * 40 }); for (let i = 0; i < 12; i++) spark(L, b.x, b.y - 30 * k, k); });
  },
  // 이기면: 테이블 가운데에서 큰 태엽 장치(톱니 넷)가 맞물려 돌고, 양옆 관에서 김을 뿜고 불꽃이 튄다
  win(c) {
    const L = c.layer, a = c.at, k = c.k, R = c.area || { x0: a.x - 160 * k, x1: a.x + 160 * k, y0: a.y - 220 * k, y1: a.y + 220 * k }, Q = q(c);
    warmUp();
    const W = R.x1 - R.x0, H = R.y1 - R.y0, D0 = Math.min(W, H) * (c.mine ? 0.5 : 0.44), life = 1600 / Q, base = 0.9;
    later(c.lag - 80, () => {
      const ease = (u) => (u < 0.75 ? u / 0.75 : 1) * 0.9 + 0.1 * Math.min(1, u / 0.75); // 끝에서 멈춘다
      cog(L, 'c', a.x, a.y, D0, life, base, { pop: true, z: 4, ease });
      const ra = D0 * 0.47 + D0 * (16 / 24) * 0.47;
      cog(L, 'a', a.x - ra * 0.82, a.y - ra * 0.57, D0 * 16 / 24, life, -base * ratio('c', 'a'), { pop: true, z: 4, ease, delay: 60 / Q });
      cog(L, 'a', a.x + ra * 0.86, a.y + ra * 0.5, D0 * 16 / 24, life, -base * ratio('c', 'a'), { pop: true, z: 4, ease, delay: 120 / Q, a0: 0.2 });
      const rb = D0 * (16 / 24) * 0.47 + D0 * (10 / 24) * 0.47;
      cog(L, 'b', a.x - ra * 0.82 + rb * 0.3, a.y - ra * 0.57 - rb * 0.95, D0 * 10 / 24, life, base * ratio('c', 'b'), { pop: true, z: 4, ease, delay: 180 / Q });
      for (let i = 0; i < 4; i++) later((300 + i * 150) / Q, () => { for (let j = 0; j < 3; j++) { const sg = i % 2 ? 1 : -1; steam(L, a.x + sg * D0 * 0.6, a.y + rnd(-0.2, 0.2) * D0, D0 * 0.35, { vx: sg * rnd(60, 140), vy: -rnd(40, 110), o: 0.55 }); } });
      later(life * 0.75, () => { FX.shock(L, a.x, a.y, D0 * 0.3, D0 * 0.9, '#E3BC5A', { w: 3 * k, life: 420 }); for (let i = 0; i < (c.mine ? 24 : 16); i++) spark(L, a.x + rnd(-0.3, 0.3) * D0, a.y + rnd(-0.3, 0.3) * D0, k * 1.2); });
    });
  },
  fly: { lift: 0.2, cfg: { k: 150, c: 18 }, stagger: 24, land(c, p, i) { if (i % 2 === 0) spark(c.layer, p.x, p.y, c.k * 0.7, { vy: -rnd(60, 140) * c.k }); } },
};

Snd.skin(ID, {
  deal: (t, I) => { [0, 0.07, 0.14].forEach((d) => I.click(t + d, 3000 * (1.2), 0.6)); },
  land: (t, I) => { I.tone(t, 330, 300, 0.06, 0.12, 'square'); I.tone(t, 120, 90, 0.1, 0.12); I.hiss(t + 0.05, 3000, 900, 0.6, 0.04, 0.3, 0.05); }, // 철컥 + 김
  tick: (t, I) => { I.click(t, 3000 * (1.3), 0.8); },
  flip: (t, I) => { [0, 0.06].forEach((d) => I.click(t + d, 3000 * (1.2), 0.7)); },
  fold: (t, I) => { for (let i = 0; i < 6; i++) I.click(t + 0.05 + i * 0.06, 3000 * (0.9 + i * 0.04), 0.8); I.tone(t + 0.36, 140, 80, 0.14, 0.2); I.hiss(t + 0.36, 3500, 900, 0.6, 0.08, 0.5, 0.03); }, // 맞물려 삼킨다
  win: (t, I) => {
    t += 0.08;
    for (let i = 0; i < 16; i++) I.click(t + i * 0.065, 3000 * (0.9 + (i % 4) * 0.08), 0.9); // 태엽이 돈다
    I.hiss(t + 0.3, 4000, 800, 0.6, 0.12, 1.2, 0.05); I.hiss(t + 0.6, 3000, 700, 0.6, 0.1, 1, 0.05); // 김
    I.tone(t + 1.05, 196, 196, 0.06, 1.2, 'triangle'); I.chime(t + 1.05, 1568, 0.8, 1.4); I.chime(t + 1.1, 2093, 0.6, 1.2); // 종
    I.tone(t + 1.05, 110, 70, 0.16, 0.3);
  },
});

kitCss(ID, (u) =>
  '.card.dk-gear{--cf:#F6EEDB;--ci:#2A1D14;--cr:#B3261E;--ce:#B8892E;--cb:url("' + u(IMG.back) + '") center/100% 100% no-repeat #22160E;--cbe:#C9A24A;--cbs:#120B06;--gc:#C9A24A}'
  // 맞물린 톱니 셋: 이 수에 맞춰 큰 바퀴가 느리고 작은 바퀴가 빠르다 (c 24 · a 16 · b 10)
  + '.card.dk-gear .gco{position:absolute;aspect-ratio:1;pointer-events:none;background:center/100% 100% no-repeat}'
  + '.card.dk-gear .gco.a{left:7%;top:20.7%;width:46%;background-image:url("' + u(IMG.a) + '");animation:turn 16s linear infinite reverse}'
  + '.card.dk-gear .gco.c{left:33%;top:40.7%;width:58%;background-image:url("' + u(IMG.c) + '");animation:turn 24s linear infinite}'
  + '.card.dk-gear .gco.b{left:3%;top:49.3%;width:26%;background-image:url("' + u(IMG.b) + '");animation:turn 10s linear infinite}'
  + '.card.dk-gear .front .gco{display:none}'
  // 관 입에서 김이 피어오른다
  + '.card.dk-gear .gst{position:absolute;left:28%;top:70%;width:14%;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle,rgba(242,238,232,.7),rgba(242,238,232,0) 70%);opacity:0;animation:geSteam 2.8s ease-out infinite;pointer-events:none}'
  + '.card.dk-gear .gst.s2{animation-delay:-.95s}.card.dk-gear .gst.s3{animation-delay:-1.9s}'
  + '@keyframes geSteam{0%{transform:translate(0,0) scale(.4);opacity:0}15%{opacity:.85}100%{transform:translate(40%,-150%) scale(1.8);opacity:0}}'
  + '.card.dk-gear .cf.back{box-shadow:0 0 0 1.5px #C9A24A,0 0 8px 1px rgba(201,162,74,.3)}'
  + '.card.dk-gear.fl .cf::before{background:#FFE7A0}'
  // 테두리: 놋쇠 톱니 고리 (천천히 돈다)
  + '.avf[data-set=gear]{--fw:0px;box-shadow:none}'
  + '.avf[data-set=gear]::before{inset:-27%;border-radius:0;background:url("' + u(IMG.ring) + '") center/100% 100% no-repeat;-webkit-mask:none;mask:none;animation:avfSpin 20s steps(56) infinite}'
  + '.avf[data-set=gear] b,.avf[data-set=gear]::after{display:none}');
