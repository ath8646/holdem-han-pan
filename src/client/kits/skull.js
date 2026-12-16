// 수정 해골 세트 (자수정 900, 5단계): 면을 깎은 다면체 크리스털 해골 (tools/art/skull.py — 해골 모양은 예전 그림, 2026-12-16 사용자 요청).
// 뒷면: 면을 따라 별빛이 반짝이고, 눈 속이 숨 쉬듯 빛나고, 무지갯빛이 훑는다. 테두리: 면을 깎은 수정 고리.
// 나눠 줄 때 무지갯빛 잔상, 뒤집으면 별빛. 접으면 금이 번진 뒤 카드가 유리 조각으로 산산이 부서진다(모양이 바뀌는 접기).
// 올인은 수정 기둥이 솟았다 부서지고, 이기면 큰 수정 해골이 나타나 빛을 쏘고 면을 따라 부서진다. 소리: 맑은 울림 위로 진짜 유리 깨지는 소리.
import * as A from '../anim.js';
import * as FX from '../fx.js';
import { Snd } from '../sound.js';
import { ART, MOVE, CHEER, flash, sheen, faceFade, later } from '../decks.js';
import { SETS } from '../sets.js';
import { kitCss, pick, onCard, now, shards, cracks, rays } from './kit.js';

const ID = 'skull', D = 'sets/skull/';
const IMG = { back: D + 'back.webp', skull: D + 'skull.webp', ring: D + 'ring.webp' };
const PAST = ['#FFB3E2', '#CDB8FF', '#A6E4FF', '#FFE1F4', '#B8F0FF'], VIV = ['#FF6EC7', '#A66BFF', '#5EC8FF', '#FF9ED8', '#7FD8FF'], GLASS = ['rgba(255,150,215,.5)', 'rgba(190,160,255,.5)', 'rgba(140,215,255,.5)'];
const { rnd, P2, SP } = FX;
const UP = -Math.PI / 2;
let warm = false;
function warmUp() { if (warm || typeof document === 'undefined') return; warm = true; FX.preload([[IMG.back], [IMG.skull]]); }

const prev = ART[ID] || {};
const BACK = '<i class="ske"></i>' + [1, 2, 3, 4, 5, 6].map((i) => '<i class="skt t' + i + '"></i>').join('');
ART[ID] = { get back() { warmUp(); return BACK; }, front: prev.front || '' };

// 별빛 한 점 · 빛 한 점
const star = (L, x, y, k, o) => FX.spawn(L, { sp: SP.star, color: o?.color || pick(PAST), x, y, vx: o?.vx ?? rnd(-60, 60) * k, vy: o?.vy ?? rnd(-90, 20) * k, drag: 2, s: (o?.s ?? rnd(10, 18)) * k, s1: 2 * k, r: rnd(0, P2), vr: rnd(-3, 3), life: o?.life ?? rnd(500, 800), delay: o?.delay, fi: 0.05, fo: 0.45, blend: 'lighter', z: 6, flick: 0.25 });
const glow = (L, x, y, r, color, o) => FX.spawn(L, { sp: SP.glow, color, x, y, s: r * (o?.s0 ?? 0.6), s1: r * (o?.s1 ?? 1.6), se: 'out3', o: o?.o ?? 0.8, fi: 0.03, fo: 0.3, life: o?.life ?? 460, delay: o?.delay, blend: 'lighter', z: o?.z ?? 1 });
// 작은 유리 조각 하나 (흰 삼각형 그림에 색)
const TRI = () => FX.made('skTri', 24, 32, (g) => { g.beginPath(); g.moveTo(12, 0); g.lineTo(24, 26); g.lineTo(2, 32); g.closePath(); const l = g.createLinearGradient(0, 0, 24, 32); l.addColorStop(0, 'rgba(255,255,255,1)'); l.addColorStop(1, 'rgba(255,255,255,.35)'); g.fillStyle = l; g.fill(); g.strokeStyle = 'rgba(255,255,255,1)'; g.lineWidth = 1.5; g.stroke(); });
const chip = (L, x, y, k, o) => {
  const vx = o?.vx ?? rnd(-120, 120) * k, vy = o?.vy ?? -rnd(80, 240) * k, s = rnd(7, 13) * k, r = rnd(0, P2), vr = rnd(-12, 12), life = o?.life ?? rnd(600, 900);
  FX.spawn(L, { sp: TRI(), color: pick(VIV), x, y, vx, vy, ay: 700 * k, drag: 0.6, s, r, vr, life, delay: o?.delay, fi: 0, fo: 0.6, blend: 'source-over', z: 5 });
  FX.spawn(L, { sp: TRI(), color: '#FFFFFF', x, y, vx, vy, ay: 700 * k, drag: 0.6, s: s * 0.55, r, vr, life, delay: o?.delay, fi: 0, fo: 0.6, o: 0.8, blend: 'lighter', z: 6 });
};

MOVE[ID] = {
  // 빙글 돌며 무지갯빛 잔상을 끌고 와서, 내려앉으면 별빛이 튄다
  deal(el, t, c) {
    warmUp();
    A.set(el, { r: t.r - c.d * 300 });
    const L = c.layer, w = c.w, sm = c.small;
    let done = false, hue = 0;
    if (L && !c.plain) {
      const tick = FX.pace(22);
      FX.follow(800, (ms, u, dt) => { if (done || !el.isConnected) return; const s = A.st(el); for (let i = tick(dt); i > 0; i--) { hue = (hue + 1) % PAST.length; glow(L, s.x, s.y, w * 0.55, PAST[hue], { s0: 1, s1: 0.7, life: 220, o: 0.5 }); } });
    }
    const p = A.fly(el, { x: t.x, y: t.y, s: t.s }, { cfg: { k: 150, c: 18 }, lift: 0.26, bounce: -0.7 * t.s,
      onLand: () => {
        done = true;
        if (!sm && !c.mute) Snd.card(ID, 'land');
        if (!L || c.plain) return;
        flash(el);
        const k = w / 100;
        FX.shock(L, t.x, t.y, 0.2 * w, (sm ? 0.9 : 1.3) * w, '#D8C8FF', { w: 2 * k, life: 420 });
        for (let i = 0; i < (sm ? 3 : 7); i++) star(L, t.x + rnd(-0.4, 0.4) * w, t.y + rnd(-0.5, 0.5) * w, k);
      } });
    A.to(el, { r: t.r }, { k: 84, c: 12 });
    return p;
  },
  // 무지갯빛이 훑고 별빛이 반짝인다
  flip(el, c) {
    flash(el); sheen(el);
    A.kick(el, { s: 1.2 * c.k });
    if (!c.plain && c.layer) { const k = c.w / 100; for (let i = 0; i < (c.small ? 2 : 5); i++) star(c.layer, c.x + rnd(-0.45, 0.45) * c.w, c.y + rnd(-0.6, 0.6) * c.w, k); }
    return A.to(el, { ry: 180 }, { k: 210, c: 19 });
  },
};
CHEER[ID] = (el, c) => {
  flash(el); sheen(el);
  A.kick(el, { y: -8 * c.w, s: 1.8 * c.k });
  if (!c.layer) return;
  const k = c.w / 100;
  FX.shock(c.layer, c.x, c.y, 0.3 * c.w, 1.8 * c.w, '#FFB3E2', { w: 3 * k, life: 520 });
  for (let i = 0; i < 10; i++) star(c.layer, c.x + rnd(-0.5, 0.5) * c.w, c.y + rnd(-0.6, 0.4) * c.w, k, { vy: -rnd(60, 200) * k });
  for (let i = 0; i < 8; i++) chip(c.layer, c.x, c.y - 0.4 * c.w, k);
};

// 수정 기둥이 솟는다 (n 개, 높이 h px) — 다 솟으면 at 뒤에 부서진다
function spikes(L, x, y, h, k, life) {
  const list = Array.from({ length: 7 }, (_, i) => ({ a: (i - 3) * 0.22 + rnd(-0.06, 0.06), l: h * (1 - Math.abs(i - 3) * 0.17) * rnd(0.85, 1.05), w: rnd(7, 11) * k, c: PAST[i % PAST.length], d: Math.abs(i - 3) * 40 }));
  FX.draw(L, life, (g, u) => {
    const T = u * life, al = u > 0.62 ? 0 : 1;
    if (!al) return;
    for (const s of list) {
      const e = Math.min(1, Math.max(0, T - s.d) / 220), grow = 1 - Math.pow(1 - e, 3), L2 = s.l * grow;
      if (L2 < 1) continue;
      const ax = Math.sin(s.a), ay = -Math.cos(s.a), nx = -ay, ny = ax, tx = x + ax * L2, ty = y + ay * L2;
      const gr = g.createLinearGradient(x, y, tx, ty); gr.addColorStop(0, s.c); gr.addColorStop(1, 'rgba(255,255,255,.95)');
      g.fillStyle = gr; g.globalAlpha = 0.85;
      g.beginPath(); g.moveTo(x + nx * s.w, y + ny * s.w); g.lineTo(tx, ty); g.lineTo(x - nx * s.w, y - ny * s.w); g.closePath(); g.fill();
      g.globalAlpha = 1; g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.2; g.stroke();
      g.beginPath(); g.moveTo(x, y); g.lineTo(tx, ty); g.strokeStyle = 'rgba(255,255,255,.6)'; g.stroke();
    }
  }, { z: 5 });
  return list;
}

const q = (c) => c.quick || FX.FXT.f || 1;
SETS[ID] = {
  tint: '#A66BFF',
  check(c) {
    const L = c.layer, k = c.k;
    for (let i = 0; i < 8; i++) { const a = (i / 8) * P2; star(L, c.at.x + Math.cos(a) * 26 * k, c.at.y + Math.sin(a) * 26 * k, k, { vx: 0, vy: -20 * k, delay: i * 30, s: 12 }); }
  },
  // 걸기: 칩 둘레로 수정 조각이 솟았다 떨어지고 별빛이 돈다
  bet(c, big) {
    const L = c.layer, k = c.k, b = c.bet;
    Snd.at(200, (t, I) => [1760, 2093, 2637].forEach((f, i) => I.chime(t + i * 0.05, f, 0.9, 0.8)));
    later(200, () => {
      glow(L, b.x, b.y, 30 * k, '#CDB8FF', { o: 0.7 });
      FX.shock(L, b.x, b.y + 2 * k, 6 * k, (big ? 44 : 34) * k, '#E8D8FF', { w: 2.6 * k, life: 480, sq: 0.5 });
      for (let i = 0; i < (big ? 12 : 7); i++) { const a = UP + rnd(-1.1, 1.1); chip(L, b.x, b.y, k, { vx: Math.cos(a) * rnd(60, 160) * k, vy: Math.sin(a) * rnd(160, 300) * k }); }
      for (let i = 0; i < 8; i++) star(L, b.x + rnd(-22, 22) * k, b.y + rnd(-14, 6) * k, k, { delay: rnd(0, 200) });
    });
  },
  // 접기: 금이 쩍 번지고, 카드가 유리 조각으로 산산이 부서져 흩어진다 (뒷면이 보이는 카드는 조각마다 뒷면 그림이 붙어 있다)
  fold(c, els, d, o) {
    const L = c.layer;
    els.forEach((el, j) => later(j * 90, () => {
      if (!el.isConnected) return;
      const p = now(el), k = p.w / 100, back = A.st(el).ry < 90, at = { x: rnd(-18, 18) * k, y: rnd(-24, 10) * k };
      cracks(L, p.x, p.y, p.w, p.w * 1.4, { r: p.r, at, n: 10, life: 200, w: 1.4 * Math.max(0.6, k) });
      later(170, () => {
        if (!el.isConnected) return;
        faceFade(el, 0, 0); if (!o.mine) A.set(el, { o: 0 });
        shards(L, p.x, p.y, p.w, p.w * 1.4, { r: p.r, at, n: o.mine ? [4, 6] : [3, 3], img: back ? FX.art(IMG.back) : null, tint: GLASS, edge: 'rgba(255,236,250,.95)', k: Math.max(0.6, k), v: 240, life: o.mine ? 1000 : 820, spread: 50 });
        glow(L, p.x + at.x, p.y + at.y, 0.6 * p.w, '#F3E6FF', { life: 260, o: 0.9 });
        for (let i = 0; i < (o.mine ? 10 : 5); i++) star(L, p.x + rnd(-0.5, 0.5) * p.w, p.y + rnd(-0.7, 0.7) * p.w, k);
      });
    }));
    return (o.mine ? 1150 : 980) + (els.length - 1) * 90;
  },
  // 올인: 칩 더미에서 수정 기둥이 솟아 빛을 뿜다가 와장창 부서진다
  allin(c) {
    const L = c.layer, k = c.k, b = c.bet, h = 104 * k;
    Snd.at(0, (t, I) => { [220, 262, 330].forEach((f) => I.tone(t, f, f, 0.05, 1.0, 'triangle')); [1760, 2093, 2637, 3520].forEach((f, i) => I.chime(t + 0.1 + i * 0.06, f, 0.9, 1)); I.shatter(t + 0.62, 34, 1.1, 0.9); });
    glow(L, b.x, b.y, 40 * k, '#CDB8FF', { o: 0.8, life: 700 });
    spikes(L, b.x, b.y, h, k, 1000);
    rays(L, b.x, b.y - h * 0.4, 120 * k, { n: 16, colors: ['rgba(255,190,235,.55)', 'rgba(200,180,255,.55)', 'rgba(170,230,255,.55)'], life: 800 });
    later(620, () => {
      FX.flash(L, b.x, b.y - h * 0.5, 40 * k, '#F3E6FF', { life: 260 });
      shards(L, b.x, b.y - h * 0.5, 50 * k, h, { n: [3, 6], tint: GLASS, k, v: 300, life: 900, spread: 40 });
      FX.shock(L, b.x, b.y, 8 * k, 80 * k, '#FFB3E2', { w: 4 * k, life: 600, sq: 0.5 });
      for (let i = 0; i < 16; i++) star(L, b.x + rnd(-30, 30) * k, b.y - rnd(0, h), k, { vy: -rnd(40, 160) * k });
    });
  },
  // 이기면: 테이블 가운데에 큰 수정 해골이 떠올라 눈에서 빛이 일고 빛살을 쏘다가, 면을 따라 와장창 부서진다
  win(c) {
    const L = c.layer, a = c.at, M = c.M, k = c.k, R = c.area, Q = q(c);
    warmUp();
    const SK = FX.art(IMG.skull), hgt = R ? Math.min((R.y1 - R.y0) * 0.62, (R.x1 - R.x0) * 0.72) : 150 * k * M, wid = hgt / 1.2, boom = 760 / Q;
    later(c.lag - 80, () => {
      glow(L, a.x, a.y, hgt * 0.6, '#B48CFF', { o: 0.75, life: 900 });
      rays(L, a.x, a.y - hgt * 0.05, hgt * 0.95, { n: 18, colors: ['rgba(255,190,235,.6)', 'rgba(200,180,255,.6)', 'rgba(170,230,255,.6)'], life: boom + 200, spin: 0.4 });
      if (SK.ok) FX.draw(L, boom, (g, u) => {
        const e = 1 - Math.pow(1 - Math.min(1, u / 0.35), 3), s = 0.7 + 0.3 * e + 0.04 * Math.sin(u * 20) * (u > 0.75 ? 1 : 0), W2 = wid * s, H2 = hgt * s;
        g.globalAlpha = Math.min(1, u / 0.15);
        g.drawImage(SK.cv, a.x - W2 / 2, a.y - H2 / 2 - hgt * 0.05 * e, W2, H2);
        const eye = Math.min(1, Math.max(0, (u - 0.35) / 0.3));
        if (eye > 0) { g.globalCompositeOperation = 'lighter'; for (const ex of [-1 / 6, 1 / 6]) { const x = a.x + ex * W2, y = a.y + H2 * 0.056 - hgt * 0.05 * e, gr = g.createRadialGradient(x, y, 0, x, y, W2 * 0.12); gr.addColorStop(0, 'rgba(255,240,255,' + eye + ')'); gr.addColorStop(1, 'rgba(180,120,255,0)'); g.fillStyle = gr; g.fillRect(x - W2 * 0.12, y - W2 * 0.12, W2 * 0.24, W2 * 0.24); } }
      }, { z: 5 });
      later(boom - 40, () => {
        FX.flash(L, a.x, a.y, hgt * 0.5, '#F7EEFF', { life: 320 });
        if (SK.ok) shards(L, a.x, a.y - hgt * 0.05, wid, hgt, { n: [6, 7], img: SK, k: hgt / 150, v: 420, g: 700, life: 1100, spread: 30, at: { x: rnd(-8, 8), y: -hgt * 0.1 } });
        FX.shock(L, a.x, a.y, 10 * k, hgt * 1.2, '#FFB3E2', { w: 5 * k, life: 700 });
        FX.shock(L, a.x, a.y, 10 * k, hgt * 0.9, '#A6E4FF', { w: 3.5 * k, life: 600, delay: 80 });
        for (let i = 0; i < (c.mine ? 30 : 20); i++) star(L, a.x + rnd(-0.5, 0.5) * wid, a.y + rnd(-0.5, 0.5) * hgt, k * 1.2, { vx: rnd(-200, 200) * k, vy: rnd(-260, 60) * k });
        for (let i = 0; i < 16; i++) chip(L, a.x, a.y, k * 1.3, { vx: rnd(-260, 260) * k, vy: -rnd(100, 360) * k });
      });
    });
  },
  fly: { lift: 0.26, cfg: { k: 140, c: 16 }, stagger: 24, land(c, p, i) { if (i % 2 === 0) star(c.layer, p.x, p.y, c.k * 0.8, { vy: -40 * c.k }); } },
};

Snd.skin(ID, {
  deal: (t, I) => { I.hiss(t, 3000, 8000, 1, 0.05, 0.14, 0.01, 'highpass'); I.tone(t, 110, 98, 0.05, 0.2); },
  land: (t, I) => { I.chime(t, 2349, 0.9, 0.7); I.chime(t + 0.03, 3520, 0.5, 0.5); I.tone(t, 147, 120, 0.07, 0.2); },
  flip: (t, I) => { I.chime(t, 1865, 0.8, 0.6); I.chime(t + 0.04, 2794, 0.6, 0.6); I.hiss(t, 7000, 0, 1, 0.04, 0.03, 0.001, 'highpass'); },
  fold: (t, I) => { I.hiss(t, 5200, 0, 1.4, 0.06, 0.05, 0.001, 'highpass'); I.ping(t + 0.04, 3200, 0.05, 0.1); I.shatter(t + 0.17, 30, 1, 0.8); }, // 쩍 금 가고 와장창
  win: (t, I) => { t += 0.1; [220, 262, 330, 440].forEach((f) => I.tone(t, f, f, 0.04, 1.3, 'triangle')); I.shimmer(t + 0.1, [1319, 1568, 1976, 2637], 1.2, 1); [1319, 1568, 1976, 2637, 3136].forEach((f, i) => I.chime(t + 0.15 + i * 0.08, f, 0.9, 1)); I.shatter(t + 0.62, 56, 1.3, 1.2); I.rumble(t + 0.62, 0.6, 0.5); },
});

kitCss(ID, (u) =>
  '.card.dk-skull{--cb:url("' + u(IMG.back) + '") center/100% 100% no-repeat #140B2E}'
  + '.card.dk-skull .cf.back::after{content:"";position:absolute;inset:-10% -70%;background:linear-gradient(105deg,transparent 40%,rgba(255,179,226,.26) 46%,rgba(210,176,255,.34) 50%,rgba(166,226,255,.26) 54%,transparent 60%);transform:translateX(-62%);animation:sheen 4.2s ease-in-out infinite;pointer-events:none}'
  + '.card.dk-skull .ske{position:absolute;left:31.5%;top:42.2%;width:37%;height:12%;background:radial-gradient(closest-side at 26% 50%,rgba(220,180,255,.55),transparent),radial-gradient(closest-side at 74% 50%,rgba(220,180,255,.55),transparent);mix-blend-mode:screen;animation:skEye 2.4s ease-in-out infinite;pointer-events:none}'
  + '.card.dk-skull .skt{position:absolute;width:7px;height:7px;margin:-3.5px;background:#fff;clip-path:polygon(50% 0,58% 42%,100% 50%,58% 58%,50% 100%,42% 58%,0 50%,42% 42%);animation:skTw 2.2s ease-in-out infinite;opacity:0;pointer-events:none}'
  // 반짝임은 예전 다면체 해골의 꼭짓점 (tools/art/skull.py: 설계 좌표 → 카드 x = 50 + (x-50)·0.74, y = 64 + (y-49.2)·0.74)
  + [[38.2, 40.9, 0], [61.8, 40.9, 0.5], [70.7, 61.6, 1.1], [30.8, 49.8, 1.5], [50, 57.2, 0.8], [36.7, 76.4, 1.8]].map(([x, y, d], i) => '.card.dk-skull .skt.t' + (i + 1) + '{left:' + x + '%;top:' + (y / 1.4).toFixed(1) + '%;animation-delay:-' + d + 's}').join('')
  + '@keyframes skEye{0%,100%{opacity:.35}50%{opacity:1}}@keyframes skTw{0%,100%{opacity:0;transform:scale(.3) rotate(0)}50%{opacity:1;transform:scale(1.2) rotate(45deg)}}'
  + '.card.dk-skull .cf.back{box-shadow:0 0 0 1.5px var(--cbe),0 0 12px 2px rgba(166,107,255,.5)}.card.dk-skull .cf.front{box-shadow:0 0 0 1.5px var(--ce),0 0 9px 1px rgba(166,107,255,.4)}'
  + '.card.dk-skull.deck .back{box-shadow:0 0 0 1.5px var(--cbe),0 5px 0 0 var(--cbs),0 5px 0 1.5px var(--cbe),0 0 14px 2px rgba(166,107,255,.5)}'
  + '.card.dk-skull.fl .cf::before{background:#F3E6FF}'
  + '.avf[data-set=skull]{--fw:0px;box-shadow:none}'
  + '.avf[data-set=skull]::before{inset:-27%;border-radius:0;background:url("' + u(IMG.ring) + '") center/100% 100% no-repeat;-webkit-mask:none;mask:none;animation:avfSpin 14s linear infinite}'
  + '.avf[data-set=skull]::after{left:84%;top:8%;width:calc(11px*var(--k));height:calc(11px*var(--k));transform:translate(-50%,-50%);background:radial-gradient(circle,#FFFFFF 20%,#FFB3E2);clip-path:polygon(50% 0,58% 42%,100% 50%,58% 58%,50% 100%,42% 58%,0 50%,42% 42%);animation:avfTw 2.2s ease-in-out infinite}');
