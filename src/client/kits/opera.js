// 오페라 세트 (자수정 750, 5단계): 금빛 무대 액자 안, 묶어 올린 벨벳 커튼 사이로 조명이 떨어지고 무대 위에 장미 한 송이 (tools/art/opera.py).
// 뒷면: 양쪽 커튼이 살랑이고, 조명 빛기둥이 깜빡이며 먼지가 떠오르고, 금빛이 훑는다.
// 나눠 줄 때 내려앉으면 조명이 비추고 꽃잎이 떨어진다. 뒤집으면 위에서 조명이 떨어진다.
// 접으면 양쪽에서 벨벳 커튼이 닫히며 카드를 감추고 사라진다(모양이 바뀌는 접기).
// 올인은 조명 둘이 칩 위에서 엇갈리고 장미가 날아든다. 이기면 커튼콜: 테이블 위로 큰 커튼이 닫혔다 열리고, 조명이 쓸고, 장미와 금종이가 쏟아지고 박수가 터진다.
// 소리: 현의 피치카토, 팀파니, 금관 팡파르, 박수. 테두리: 금 테 + 벨벳 + 장미.
import * as A from '../anim.js';
import * as FX from '../fx.js';
import { Snd } from '../sound.js';
import { ART, MOVE, CHEER, flash, sheen, faceFade, later } from '../decks.js';
import { SETS } from '../sets.js';
import { kitCss, pick, now, rgba } from './kit.js';

const ID = 'opera', D = 'sets/opera/';
const IMG = { back: D + 'back.webp', curtain: D + 'curtain.webp', top: D + 'top.webp', drape: D + 'drape.webp', rose: D + 'rose.webp', ring: D + 'ring.webp' };
const RED = ['#C9182F', '#E0485E', '#8E1A30', '#B0122C'], GOLD = ['#F7CF52', '#FFE9A8', '#E9C47A', '#FFF6CF'], WARM = '#FFE8B0';
const { rnd, P2, SP } = FX;
let warm = false;
function warmUp() { if (warm || typeof document === 'undefined') return; warm = true; FX.preload([[IMG.drape], [IMG.rose]]); }

const BACK = '<i class="opb"></i><i class="opc l"></i><i class="opc r"></i><i class="opt"></i>';
const prev = ART[ID] || {};
ART[ID] = { get back() { warmUp(); return BACK; }, front: prev.front || '' };

// 꽃잎 · 금종이 그림
const PETAL = () => FX.made('opPetal', 20, 26, (g) => { g.beginPath(); g.moveTo(10, 25); g.bezierCurveTo(-2, 16, 1, 2, 10, 1); g.bezierCurveTo(19, 2, 22, 16, 10, 25); g.closePath(); const l = g.createLinearGradient(0, 0, 20, 26); l.addColorStop(0, '#FFFFFF'); l.addColorStop(1, 'rgba(255,255,255,.55)'); g.fillStyle = l; g.fill(); });
const CONF = () => FX.made('opConf', 8, 14, (g) => { const l = g.createLinearGradient(0, 0, 8, 0); l.addColorStop(0, '#FFF6CF'); l.addColorStop(0.5, '#F7CF52'); l.addColorStop(1, '#B8860B'); g.fillStyle = l; g.fillRect(0, 0, 8, 14); });
const petal = (L, x, y, k, o) => FX.spawn(L, { sp: PETAL(), color: pick(RED), x, y, vx: o?.vx ?? rnd(-40, 40) * k, vy: o?.vy ?? rnd(-60, 10) * k, ay: 120 * k, drag: 1.4, s: rnd(8, 12) * k, r: rnd(0, P2), vr: rnd(-4, 4), wob: rnd(20, 50) * k, wf: 4, life: o?.life ?? rnd(800, 1200), delay: o?.delay, fi: 0.05, fo: 0.7, o: 0.95, blend: 'source-over', z: 6 });
const conf = (L, x, y, k, o) => FX.spawn(L, { sp: CONF(), color: pick(GOLD), x, y, vx: o?.vx ?? rnd(-60, 60) * k, vy: o?.vy ?? rnd(-40, 40) * k, ay: 160 * k, drag: 1.6, s: rnd(5, 8) * k, ar: 1.6, r: rnd(0, P2), vr: rnd(-10, 10), wob: rnd(20, 60) * k, wf: 6, life: o?.life ?? rnd(900, 1400), delay: o?.delay, fi: 0.03, fo: 0.75, o: 1, blend: 'source-over', z: 6 });
const glow = (L, x, y, r, color, o) => FX.spawn(L, { sp: SP.glow, color, x, y, s: r * (o?.s0 ?? 0.6), s1: r * (o?.s1 ?? 1.6), se: 'out3', o: o?.o ?? 0.8, fi: 0.03, fo: o?.fo ?? 0.3, life: o?.life ?? 460, delay: o?.delay, blend: o?.blend || 'lighter', z: o?.z ?? 1 });
// 조명: 위 (sx, sy) 에서 (x, y) 로 떨어지는 빛기둥 + 바닥의 빛 웅덩이. path(u) 를 주면 비추는 곳이 움직인다.
function spot(L, sx, sy, x, y, r, life, o) {
  return FX.draw(L, life, (g, u) => {
    const p = o?.path ? o.path(u) : { x, y }, al = (u < 0.15 ? u / 0.15 : u > 0.75 ? (1 - u) / 0.25 : 1) * (o?.o ?? 0.55), dx = p.x - sx, dy = p.y - sy, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
    const gr = g.createLinearGradient(sx, sy, p.x, p.y); gr.addColorStop(0, rgba(WARM, 0)); gr.addColorStop(0.5, rgba(WARM, al * 0.45)); gr.addColorStop(1, rgba(WARM, al * 0.8));
    g.fillStyle = gr; g.beginPath(); g.moveTo(sx + nx * r * 0.12, sy + ny * r * 0.12); g.lineTo(p.x + nx * r, p.y + ny * r); g.lineTo(p.x - nx * r, p.y - ny * r); g.lineTo(sx - nx * r * 0.12, sy - ny * r * 0.12); g.closePath(); g.fill();
    g.save(); g.translate(p.x, p.y); g.scale(1, 0.5); const pg = g.createRadialGradient(0, 0, 0, 0, 0, r * 1.1); pg.addColorStop(0, rgba('#FFFFFF', al)); pg.addColorStop(0.5, rgba(WARM, al * 0.6)); pg.addColorStop(1, rgba(WARM, 0)); g.fillStyle = pg; g.fillRect(-r * 1.1, -r * 1.1, r * 2.2, r * 2.2); g.restore();
  }, { z: o?.z ?? 2, delay: o?.delay, blend: 'screen' });
}
// 장미 하나가 포물선을 그리며 날아와 떨어진다
function toss(L, x0, y0, x1, y1, k, life, o) {
  const RO = FX.art(IMG.rose), sz = (o?.size || 26) * k, spin = rnd(-8, 8), h = o?.arc ?? 80 * k;
  return FX.draw(L, life, (g, u) => {
    if (!RO.ok) return;
    const e = Math.min(1, u / 0.8), x = x0 + (x1 - x0) * e, y = y0 + (y1 - y0) * e - Math.sin(Math.PI * e) * h, al = u > 0.85 ? (1 - u) / 0.15 : 1;
    g.save(); g.globalAlpha = al; g.translate(x, y); g.rotate(spin * e); g.drawImage(RO.cv, -sz / 2, -sz / 2, sz, sz); g.restore();
  }, { z: o?.z ?? 7, delay: o?.delay });
}
// 커튼 두 폭: (x,y) 가운데 · 가로 w · 세로 h 의 무대를 rot(도) 만큼 기울여, phase(u) 0(열림)~1(닫힘) 으로 그린다
function curtains(L, x, y, w, h, rot, life, phase, o) {
  const DR = FX.art(IMG.drape), r = (rot * Math.PI) / 180;
  return FX.draw(L, life, (g, u) => {
    if (!DR.ok) return;
    const ph = phase(u), al = o?.alpha ? o.alpha(u) : 1;
    if (al <= 0) return;
    g.save(); g.globalAlpha = al; g.translate(x, y); g.rotate(r);
    for (const sg of [-1, 1]) { // 닫힐수록 폭이 넓어지고 주름이 펴진다
      const pw = (w / 2) * (0.12 + 0.88 * ph) * 1.04, sway = Math.sin(u * 14 + sg) * w * 0.01 * (1 - ph);
      g.save(); g.translate(sg * (w / 2), -h / 2); if (sg > 0) g.scale(-1, 1);
      g.drawImage(DR.cv, sway, 0, pw, h);
      g.restore();
    }
    if (o?.valance) { const vh = h * 0.12; const vg = g.createLinearGradient(0, -h / 2, 0, -h / 2 + vh); vg.addColorStop(0, '#5A0716'); vg.addColorStop(1, '#8E1A30'); g.fillStyle = vg; g.fillRect(-w / 2, -h / 2, w, vh); g.fillStyle = '#E9C47A'; g.fillRect(-w / 2, -h / 2 + vh - 2, w, 2.5); }
    g.restore();
  }, { z: o?.z ?? 6, delay: o?.delay });
}

MOVE[ID] = {
  // 날아와 내려앉으면 위에서 조명이 비추고 꽃잎이 떨어진다
  deal(el, t, c) {
    warmUp();
    A.set(el, { r: t.r - c.d * 200 });
    const L = c.layer, w = c.w, sm = c.small;
    const p = A.fly(el, { x: t.x, y: t.y, s: t.s }, { cfg: { k: 140, c: 18 }, lift: 0.22, bounce: -0.6 * t.s,
      onLand: () => {
        if (!sm && !c.mute) Snd.card(ID, 'land');
        if (!L || c.plain) return;
        const k = w / 100;
        sheen(el);
        glow(L, t.x, t.y, 0.9 * w, WARM, { o: 0.55, life: 420 });
        for (let i = 0; i < (sm ? 1 : 3); i++) petal(L, t.x + rnd(-0.5, 0.5) * w, t.y - rnd(0.6, 1) * w, k, { vy: rnd(-10, 30) * k, life: 900 });
      } });
    A.to(el, { r: t.r }, { k: 80, c: 13 });
    return p;
  },
  // 위에서 조명이 떨어지며 뒤집힌다
  flip(el, c) {
    sheen(el); flash(el);
    A.kick(el, { s: 1.2 * c.k });
    if (!c.plain && c.layer) {
      const L = c.layer, k = c.w / 100;
      spot(L, c.x + 0.2 * c.w, c.y - 2.2 * c.w, c.x, c.y + 0.2 * c.w, 0.6 * c.w, 620, { o: 0.6 });
      for (let i = 0; i < (c.small ? 1 : 3); i++) petal(L, c.x + rnd(-0.5, 0.5) * c.w, c.y - 0.8 * c.w, k);
    }
    return A.to(el, { ry: 180 }, { k: 200, c: 19 });
  },
};
CHEER[ID] = (el, c) => {
  sheen(el); flash(el);
  A.kick(el, { y: -8 * c.w, s: 1.6 * c.k });
  if (!c.layer) return;
  const L = c.layer, k = c.w / 100;
  spot(L, c.x - 0.6 * c.w, c.y - 3 * c.w, c.x, c.y + 0.2 * c.w, 0.75 * c.w, 900, { o: 0.65 });
  toss(L, c.x - 1.6 * c.w, c.y - 1.2 * c.w, c.x + rnd(-0.2, 0.2) * c.w, c.y + 0.3 * c.w, k, 700, { size: 30, arc: 60 * k });
  for (let i = 0; i < 8; i++) petal(L, c.x + rnd(-0.6, 0.6) * c.w, c.y - rnd(0.6, 1.2) * c.w, k);
};

const q = (c) => c.quick || FX.FXT.f || 1;
SETS[ID] = {
  tint: '#C9182F',
  // 체크: 캐릭터 위로 조명이 한 번 비춘다
  check(c) {
    const L = c.layer, k = c.k;
    spot(L, c.at.x + 20 * k, c.at.y - 120 * k, c.at.x, c.at.y + 6 * k, 26 * k, 700, { o: 0.5 });
    Snd.at(0, (t, I) => { I.tone(t, 392, 392, 0.05, 0.18, 'triangle'); I.tone(t + 0.12, 523, 523, 0.04, 0.22, 'triangle'); });
  },
  // 걸기: 칩 위로 붉은 꽃잎이 흩날리고 금빛이 반짝
  bet(c, big) {
    const L = c.layer, k = c.k, b = c.bet;
    Snd.at(0, (t, I) => { [523, 659, 784].forEach((f, i) => I.tone(t + i * 0.07, f, f, 0.05, 0.16, 'triangle')); if (big) I.tone(t + 0.22, 98, 70, 0.14, 0.4); });
    for (let i = 0; i < (big ? 9 : 5); i++) petal(L, b.x + rnd(-22, 22) * k, b.y - rnd(30, 60) * k, k, { vy: rnd(0, 40) * k, delay: i * 30 });
    for (let i = 0; i < (big ? 6 : 3); i++) conf(L, b.x + rnd(-14, 14) * k, b.y - rnd(10, 30) * k, k, { vy: -rnd(60, 160) * k, delay: 80 + i * 25 });
    glow(L, b.x, b.y, 22 * k, WARM, { o: 0.5, life: 360, delay: 60 });
  },
  // 접기: 양쪽에서 벨벳 커튼이 닫히며 카드를 감추고, 닫힌 커튼이 오그라들며 사라진다
  fold(c, els, d, o) {
    const L = c.layer, mine = !!o.mine;
    warmUp();
    els.forEach((el, j) => later(j * 70, () => {
      if (!el.isConnected) return;
      const p = now(el), w = p.w * 1.08, h = p.w * 1.45, life = mine ? 820 : 700, shut = 0.42;
      A.to(el, { y: p.y - 4 * (w / 100) }, { k: 60, c: 12 });
      curtains(L, p.x, p.y, w, h, p.r, life, (u) => Math.min(1, u / shut) ** 1.4, { valance: true, z: 6, alpha: (u) => (u < 0.62 ? 1 : 1 - (u - 0.62) / 0.38) });
      FX.draw(L, life, (g, u) => { // 닫힌 뒤: 커튼 사이로 새는 조명 한 줄
        const e = u < shut ? 0 : u < 0.62 ? (u - shut) / (0.62 - shut) : 1 - (u - 0.62) / 0.38;
        if (e <= 0) return;
        g.save(); g.translate(p.x, p.y); g.rotate((p.r * Math.PI) / 180); const gr = g.createLinearGradient(-w * 0.06, 0, w * 0.06, 0); gr.addColorStop(0, rgba(WARM, 0)); gr.addColorStop(0.5, rgba(WARM, 0.8 * e)); gr.addColorStop(1, rgba(WARM, 0)); g.fillStyle = gr; g.fillRect(-w * 0.06, -h * 0.38, w * 0.12, h * 0.86); g.restore();
      }, { z: 7, blend: 'screen' });
      later(life * shut, () => { if (el.isConnected) { faceFade(el, 0, 0); A.set(el, { o: 0 }); } for (let i = 0; i < (mine ? 4 : 2); i++) petal(L, p.x + rnd(-0.4, 0.4) * w, p.y + rnd(-0.3, 0.3) * h, w / 100, { vy: rnd(10, 50) }); });
    }));
    return 340 + (els.length - 1) * 70;
  },
  // 올인: 조명 둘이 칩 위에서 엇갈리고, 장미가 날아들고, 금종이가 터진다
  allin(c) {
    const L = c.layer, k = c.k, b = c.bet, cw = L ? L.clientWidth : 400;
    warmUp();
    Snd.at(0, (t, I) => { for (let i = 0; i < 9; i++) I.tone(t + i * 0.045, 82, 70, 0.1, 0.09); [392, 494, 587, 784].forEach((f) => I.brass(t + 0.42, f, 0.9, 0.85)); I.tone(t + 0.42, 65, 49, 0.22, 0.6); I.hiss(t + 0.42, 8000, 3000, 0.7, 0.06, 1.1, 0.01, 'highpass'); });
    spot(L, b.x - 140 * k, b.y - 220 * k, b.x, b.y, 34 * k, 1300, { o: 0.6 });
    spot(L, b.x + 140 * k, b.y - 220 * k, b.x, b.y, 34 * k, 1300, { o: 0.6, delay: 80 });
    for (let i = 0; i < 4; i++) { const sx = i % 2 ? cw + 20 : -20; toss(L, sx, b.y - rnd(80, 160) * k, b.x + rnd(-20, 20) * k, b.y + rnd(-8, 8) * k, k, 760, { size: 28, arc: rnd(60, 110) * k, delay: 160 + i * 90 }); }
    later(420, () => { glow(L, b.x, b.y, 50 * k, WARM, { o: 0.7, life: 500 }); for (let i = 0; i < 18; i++) conf(L, b.x, b.y - 10 * k, k, { vx: rnd(-180, 180) * k, vy: -rnd(120, 320) * k }); for (let i = 0; i < 8; i++) petal(L, b.x + rnd(-30, 30) * k, b.y - rnd(40, 90) * k, k); });
  },
  // 이기면 커튼콜: 테이블 위로 큰 커튼이 닫혔다가 열리고, 조명 셋이 무대를 쓸고, 장미와 금종이가 쏟아지고, 박수가 터진다
  win(c) {
    const L = c.layer, a = c.at, k = c.k, R = c.area || { x0: a.x - 160 * k, x1: a.x + 160 * k, y0: a.y - 220 * k, y1: a.y + 220 * k }, Q = q(c);
    warmUp();
    const W = R.x1 - R.x0, H = R.y1 - R.y0, cx = (R.x0 + R.x1) / 2, cy = (R.y0 + R.y1) / 2, life = 2300 / Q, to = c.bet || a;
    later(c.lag - 80, () => {
      // 커튼: 0~0.22 닫히고, 0.3~0.6 열리며 양옆에 걸린다
      curtains(L, cx, cy, W * 1.02, H * 1.0, 0, life, (u) => (u < 0.22 ? (u / 0.22) ** 1.3 : u < 0.3 ? 1 : u < 0.6 ? 1 - ((u - 0.3) / 0.3) ** 0.8 * 0.86 : 0.14), { valance: true, z: 5, alpha: (u) => (u > 0.82 ? (1 - u) / 0.18 : 1) });
      // 조명 셋: 위에서 무대를 쓸다가 이긴 사람에게 모인다
      for (let i = 0; i < 3; i++) {
        const sx = R.x0 + W * (0.2 + 0.3 * i), ph = i * 2.1;
        spot(L, sx, R.y0 - 40 * k, 0, 0, Math.min(W, H) * 0.13, life * 0.75, { o: 0.6, delay: life * 0.3, z: 6, path: (u) => { const e = Math.min(1, Math.max(0, (u - 0.45) / 0.4)); const wx = cx + Math.sin(ph + u * 7) * W * 0.3, wy = cy + Math.cos(ph + u * 5) * H * 0.18; return { x: wx + (to.x - wx) * e, y: wy + (to.y - wy) * e }; } });
      }
      // 장미: 양옆에서 이긴 사람 쪽으로 던져진다
      const n = c.mine ? 10 : 7;
      for (let i = 0; i < n; i++) { const sg = i % 2 ? 1 : -1; toss(L, cx + sg * W * 0.62, R.y0 + H * rnd(0.1, 0.6), to.x + rnd(-40, 40) * k, to.y + rnd(-30, 20) * k, k, 820 / Q, { size: 34, arc: rnd(80, 160) * k, delay: life * 0.42 + i * 70 }); }
      // 금종이 · 꽃잎 비
      later(life * 0.38, () => { for (let i = 0; i < (c.mine ? 46 : 32); i++) conf(L, R.x0 + rnd(0.05, 0.95) * W, R.y0 + rnd(0, 0.15) * H, k * 1.2, { vx: rnd(-40, 40) * k, vy: rnd(40, 140) * k, life: rnd(1200, 1700), delay: rnd(0, 300) }); for (let i = 0; i < (c.mine ? 18 : 12); i++) petal(L, R.x0 + rnd(0.05, 0.95) * W, R.y0 + rnd(0, 0.2) * H, k * 1.2, { vy: rnd(40, 120) * k, life: rnd(1200, 1700), delay: rnd(0, 300) }); });
    });
  },
  fly: { lift: 0.22, cfg: { k: 140, c: 17 }, stagger: 26, land(c, p, i) { if (i % 2 === 0) petal(c.layer, p.x, p.y - 10 * c.k, c.k * 0.8, { vy: 20 * c.k, life: 600 }); } },
};

// 박수: 짧은 손뼉 소리가 많이 모여 '와' 하고 일었다 잦아든다
function applause(I, t, dur, n, v) {
  for (let i = 0; i < n; i++) {
    const u = Math.pow(Math.random(), 0.8), d = u * dur, env = Math.sin(Math.PI * Math.min(1, (d / dur) * 1.25)) * (v ?? 1);
    I.hiss(t + d, 1100 + Math.random() * 2400, 0, 1.3, (0.06 + Math.random() * 0.06) * env, 0.012 + Math.random() * 0.01, 0.0008);
  }
}
Snd.skin(ID, {
  deal: (t, I) => { I.hiss(t, 900, 2000, 0.6, 0.03, 0.14, 0.03); I.tone(t, 392, 440, 0.016, 0.2, 'triangle'); },
  land: (t, I) => { I.tone(t, 98, 80, 0.12, 0.26); I.tone(t, 196, 194, 0.026, 0.32, 'triangle'); },
  flip: (t, I) => { I.tone(t, 784, 784, 0.03, 0.3, 'triangle'); I.tone(t + 0.05, 988, 988, 0.022, 0.32, 'triangle'); I.hiss(t, 5000, 0, 1, 0.03, 0.04, 0.002, 'highpass'); },
  fold: (t, I) => { I.hiss(t, 400, 1400, 0.5, 0.08, 0.32, 0.1, 'lowpass'); I.tone(t + 0.3, 98, 65, 0.12, 0.35); [523, 392].forEach((f, i) => I.tone(t + 0.3 + i * 0.1, f, f, 0.03, 0.3, 'triangle')); }, // 커튼이 닫히고 '둥'
  win: (t, I) => {
    t += 0.1;
    I.hiss(t, 300, 1200, 0.5, 0.09, 0.5, 0.15, 'lowpass'); // 커튼
    for (let i = 0; i < 10; i++) I.tone(t + i * 0.05, 82, 70, 0.11, 0.1); // 팀파니
    const f = t + 0.55;
    [[0, 392, 0.14], [0.16, 523, 0.14], [0.32, 659, 0.5]].forEach(([d, fr, dur]) => I.brass(f + d, fr, dur, 1)); [523, 659, 784, 1047].forEach((fr) => I.brass(f + 0.52, fr, 1, 0.8));
    I.voice(f + 0.5, 523, 1.4, 0.4, 'a'); I.tone(f + 0.52, 65, 49, 0.22, 0.6); I.hiss(f + 0.52, 8000, 3000, 0.7, 0.06, 1.2, 0.01, 'highpass');
    applause(I, f + 0.3, 1.8, 90, 1);
  },
});

kitCss(ID, (u) =>
  '.card.dk-opera{--cb:url("' + u(IMG.back) + '") center/100% 100% no-repeat #2A0408}'
  + '.card.dk-opera .opc{position:absolute;inset:0;background:url("' + u(IMG.curtain) + '") center/100% 100% no-repeat;transform-origin:50% 0;animation:opSway 5.5s ease-in-out infinite;pointer-events:none}'
  + '.card.dk-opera .opc.r{animation-name:opSwayR;animation-delay:-2.7s}'
  + '.card.dk-opera .opt{position:absolute;inset:0;background:url("' + u(IMG.top) + '") center/100% 100% no-repeat;pointer-events:none;z-index:1}'
  // 조명 빛기둥이 깜빡이고, 먼지가 천천히 떠오른다
  + '.card.dk-opera .opb{position:absolute;left:30%;top:4%;width:40%;height:80%;clip-path:polygon(38% 0,62% 0,100% 100%,0 100%);background:linear-gradient(rgba(255,232,176,.05),rgba(255,232,176,.22));mix-blend-mode:screen;animation:opBeam 3.4s ease-in-out infinite;pointer-events:none}'
  + '.card.dk-opera .opb::after{content:"";position:absolute;inset:0;background-image:radial-gradient(circle,rgba(255,244,214,.9) 0 .6px,transparent 1.2px),radial-gradient(circle,rgba(255,244,214,.7) 0 .5px,transparent 1px);background-size:9px 13px,13px 17px;background-position:0 0,4px 6px;animation:opDust 9s linear infinite;opacity:.8}'
  + '.card.dk-opera .cf.back::after{content:"";position:absolute;inset:-10% -70%;background:linear-gradient(105deg,transparent 44%,rgba(255,233,168,.24) 50%,transparent 56%);transform:translateX(-62%);animation:sheen 5.4s ease-in-out infinite;pointer-events:none;z-index:2}'
  + '.card.dk-opera.sh .cf::after{content:"";position:absolute;inset:-10% -70%;background:linear-gradient(105deg,transparent 44%,rgba(255,233,168,.45) 50%,transparent 56%);animation:sheen1 .75s ease-out 1;pointer-events:none;z-index:2}'
  + '.card.dk-opera.fl .cf::before{background:#FFE9A8}'
  + '.card.dk-opera .cf.back{box-shadow:0 0 0 1.5px #E9C47A,0 0 10px 2px rgba(247,207,82,.35)}'
  + '@keyframes opSway{0%,100%{transform:skewX(0deg)}50%{transform:skewX(1deg)}}@keyframes opSwayR{0%,100%{transform:skewX(0deg) scaleX(-1)}50%{transform:skewX(-1deg) scaleX(-1)}}'
  + '@keyframes opBeam{0%,100%{opacity:.75}45%{opacity:1}55%{opacity:.85}}@keyframes opDust{to{background-position:0 -130px,4px -100px}}'
  // 테두리: 금 테 + 벨벳 + 장미 (천천히 돈다)
  + '.avf[data-set=opera]{--fw:0px;box-shadow:none}'
  + '.avf[data-set=opera]::before{inset:-27%;border-radius:0;background:url("' + u(IMG.ring) + '") center/100% 100% no-repeat;-webkit-mask:none;mask:none;animation:none;filter:drop-shadow(0 0 calc(4px*var(--k)) rgba(233,196,122,.55))}'
  + '.avf[data-set=opera] b,.avf[data-set=opera]::after{display:none}');
