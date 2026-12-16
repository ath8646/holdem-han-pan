// 리볼버 세트 (자수정 1,200): 카드 가운데가 총알 구멍대로 정말 뚫렸다 (예전보다 1.7배).
// 뒷면: 칠한 강철판(tools/art/revolver.py) — 구멍 테가 달아올라 숨 쉬고, 구멍에서 화약 연기가 피어오른다.
// 나눠 줄 때 총알처럼 일직선으로 날아와 탁 박히고, 뒤집으면 철컥. 접으면 카드가 총에 맞아 튕겨 나가고,
// 베팅은 칩 옆 펠트에 두 발(탄흔 · 불똥 · 연기 · 탄피), 올인은 탄창이 잔상을 남기며 돌다 멈추고 한 발, 이기면 세 발.
// 사람이 아니라 카드 · 칩 · 테이블만 쏜다. 소리는 리미터 뒤 가장 큰 총소리 (sound.js 의 bang).
import * as A from '../anim.js';
import * as FX from '../fx.js';
import { Snd } from '../sound.js';
import { ART, MOVE, CHEER, flash, sheen, faceFade, later } from '../decks.js';
import { SETS } from '../sets.js';
import { kitCss, pick, onCard, now, pathD, svgUri } from './kit.js';

const ID = 'gun', D = 'sets/gun/';
const IMG = { back: D + 'back.webp', muzzle: D + 'muzzle.webp', cyl: D + 'cyl.webp', decal: D + 'decal.webp', smoke: D + 'smoke.webp', belt: D + 'belt.webp' };
const MUZ = { n: 6, cols: 6 };
// 구멍 (카드 단위, tools/art/revolver.py 의 HOLE 과 같다)
const HOLE = [[60.11, 69.55], [56.74, 71.21], [60.46, 73.1], [56.3, 73.0], [57.81, 76.78], [55.14, 75.41], [55.15, 78.23], [53.45, 77.02], [52.29, 79.88], [50.34, 77.51], [48.66, 79.48], [48.13, 77.19], [46.03, 79.49], [45.92, 76.7], [43.31, 76.65], [44.36, 74.42], [40.73, 75.63], [43.4, 72.33], [40.53, 71.38], [42.92, 69.66], [40.49, 68.96], [42.95, 67.72], [41.03, 64.57], [44.53, 65.91], [42.2, 62.19], [45.76, 63.58], [45.83, 61.73], [48.45, 62.6], [48.97, 60.27], [50.23, 62.97], [52.04, 59.45], [52.77, 63.6], [55.46, 62.15], [54.83, 64.16], [57.56, 64.67], [56.32, 66.87], [58.58, 66.58], [57.6, 68.54]];
const SPARK = ['#FFF1C9', '#FFD25A', '#FFFFFF', '#FFB23A'], BRASS = '#D9A441';
const { rnd, P2, SP } = FX;
const UP = -Math.PI / 2;

let warm = false;
function warmUp() { if (warm || typeof document === 'undefined') return; warm = true; FX.preload([[IMG.muzzle, MUZ], [IMG.cyl], [IMG.decal], [IMG.smoke]]); }

/* ───────── 그림 ───────── */
// 앞면: 종이가 총알에 찢겨 바깥으로 젖혀진 조각 · 그을음 · 잔금 (구멍은 마스크로 뚫린다)
const petals = (light, dark) => {
  let d = '';
  for (let i = 0; i < HOLE.length; i += 2) {
    const p0 = HOLE[(i - 1 + HOLE.length) % HOLE.length], p1 = HOLE[i], p2 = HOLE[(i + 1) % HOLE.length];
    const ox = p1[0] - 50, oy = p1[1] - 70, l = Math.hypot(ox, oy), tx = p1[0] + (ox / l) * 2.4, ty = p1[1] + (oy / l) * 2.4;
    d += 'M' + p0.join(' ') + 'L' + tx.toFixed(2) + ' ' + ty.toFixed(2) + 'L' + p2.join(' ') + 'Z';
  }
  return '<path d="' + d + '" fill="' + light + '" stroke="' + dark + '" stroke-width=".35" stroke-linejoin="round"/>';
};
const CRACKS = (() => { let d = '', s = 5; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 7; i++) { let a = (i / 7) * P2 + R() * 0.5, x = 50 + Math.cos(a) * 11, y = 70 + Math.sin(a) * 11; d += 'M' + x.toFixed(1) + ' ' + y.toFixed(1); for (let j = 0; j < 3; j++) { a += (R() - 0.5) * 0.7; x += Math.cos(a) * 2.6; y += Math.sin(a) * 2.6; d += 'L' + x.toFixed(1) + ' ' + y.toFixed(1); } }
  return '<path d="' + d + '" fill="none" stroke="#3A332B" stroke-opacity=".55" stroke-width=".35" stroke-linecap="round"/>'; })();
const FRONT = '<svg class="art" viewBox="0 0 100 140" aria-hidden="true"><rect x="4.5" y="4.5" width="91" height="131" rx="8" fill="none" stroke="#2C3138" stroke-width=".9" stroke-opacity=".75"/>'
  + '<rect x="6.8" y="6.8" width="86.4" height="126.4" rx="6.5" fill="none" stroke="url(#gBrass)" stroke-width=".6" stroke-opacity=".9"/>'
  + '<circle cx="50" cy="70" r="17" fill="url(#gBurn)"/>' + CRACKS + petals('#FFFFFF', '#B9B2A4') + '</svg>';
const BACK = '<i class="ggl"></i><i class="gsm s1"></i><i class="gsm s2"></i><i class="gsm s3"></i>';
ART[ID] = { get back() { warmUp(); return BACK; }, front: FRONT };
const MASK = svgUri('<path fill-rule="evenodd" d="M0 0H100V140H0Z' + pathD(HOLE) + '" fill="#000"/>', '0 0 100 140');

/* ───────── 조각 효과 ───────── */
function spark(L, x, y, k, o) { // 불똥: 속도 방향으로 길게
  return FX.spawn(L, { sp: SP.streak, color: pick(SPARK), x, y, vx: o.vx, vy: o.vy, ay: 900 * k, drag: 2.5, s: rnd(10, 16) * k, s1: 3 * k, st: 0.006, life: o.life ?? rnd(180, 320), delay: o.delay, fi: 0, fo: 0.4, blend: 'lighter', z: 5 });
}
function smoke(L, x, y, w, o) { // 화약 연기: 회색으로 크게 퍼지며 천천히 오른다
  return FX.spawn(L, { sp: FX.art(IMG.smoke), color: o?.color || '#C9CED4', x, y, vx: o?.vx ?? rnd(-14, 14), vy: o?.vy ?? -rnd(14, 34), drag: 0.8, s: w * 0.5, s1: w * (o?.grow ?? 1.6), se: 'out', life: o?.life ?? rnd(1100, 1600), delay: o?.delay,
    fi: 0.06, fo: 0.35, o: o?.o ?? 0.5, r: rnd(0, P2), vr: rnd(-0.5, 0.5), blend: 'source-over', z: 2 });
}
function dust(L, x, y, k, o) { // 펠트 부스러기 · 종이 조각
  return FX.spawn(L, { sp: SP.dot, color: o?.color || pick(['#3C4A40', '#556458', '#2A332D']), x, y, vx: rnd(-90, 90) * k, vy: -rnd(60, 180) * k, ay: 520 * k, drag: 1.2, s: rnd(2.5, 4.5) * k, ar: rnd(0.4, 0.8), r: rnd(0, P2), vr: rnd(-10, 10), life: rnd(420, 640), delay: o?.delay, fi: 0, fo: 0.6, blend: 'source-over', z: 3 });
}
const CASE = () => FX.made('gunCase', 12, 32, (g) => { const l = g.createLinearGradient(0, 0, 12, 0); l.addColorStop(0, '#7A5212'); l.addColorStop(0.35, '#FFE9A8'); l.addColorStop(0.6, '#D9A441'); l.addColorStop(1, '#6A4610'); g.fillStyle = l; g.fillRect(1, 3, 10, 28); g.fillStyle = '#B8862E'; g.fillRect(0, 28, 12, 4); g.fillStyle = '#3A2A10'; g.fillRect(2, 0, 8, 3); });
function casing(L, x, y, k, dir, o) { // 탄피가 튀어 나와 빙글 돌며 떨어지고 한 번 튄다
  const p = FX.spawn(L, { sp: CASE(), x, y, vx: dir * rnd(90, 150) * k, vy: -rnd(220, 300) * k, ay: 1300 * k, drag: 0.4, s: 6 * k, r: rnd(0, P2), vr: dir * rnd(14, 22), life: 760, delay: o?.delay, fi: 0, fo: 0.8, blend: 'source-over', z: 4,
    on: (q, u) => { if (!q.b && q.vy > 0 && q.y > y + 26 * k) { q.b = true; q.vy *= -0.38; q.vx *= 0.6; q.vr *= 0.5; } } });
  return p;
}
// 펠트에 남는 탄흔 (잠깐 남았다가 흐려진다)
const decal = (L, x, y, k, o) => FX.spawn(L, { sp: FX.art(IMG.decal), x, y, s: (o?.s ?? 32) * k, life: o?.life ?? 1900, delay: o?.delay, fi: 0.01, fo: 0.7, r: rnd(0, P2), blend: 'source-over', z: 1 });
// 한 발이 맞는 자리: 번쩍 · 충격 고리 · 불똥 · 부스러기 · 연기 · 탄흔
function impact(L, x, y, k, o) {
  const m = o?.m ?? 1, d = o?.delay ?? 0;
  FX.flash(L, x, y, 34 * k * m, '#FFF1C9', { life: 200, delay: d });
  FX.sheet(L, x, y, FX.art(IMG.muzzle, MUZ), { s: 96 * k * m, life: 170, r: rnd(0, P2), delay: d, z: 6 });
  FX.shock(L, x, y, 4 * k, 40 * k * m, '#FFE2A0', { w: 3.5 * k, life: 300, delay: d, sq: 0.55 });
  if (o?.hole !== false) decal(L, x, y, k * m, { delay: d });
  for (let i = 0; i < Math.round(18 * m); i++) { const a = UP + rnd(-1.4, 1.4); spark(L, x, y, k, { vx: Math.cos(a) * rnd(160, 380) * k, vy: Math.sin(a) * rnd(160, 380) * k, delay: d }); }
  for (let i = 0; i < Math.round(8 * m); i++) dust(L, x, y, k, { delay: d, color: o?.dust });
  for (let i = 0; i < Math.round(3 * m); i++) smoke(L, x + rnd(-6, 6) * k, y - rnd(0, 8) * k, 46 * k * m, { delay: d + 30 + i * 40, o: 0.55 });
}
// 빛줄기(예광): from 에서 to 로 번쩍 그어지고 사라진다
function tracer(L, from, to, k, o) {
  FX.draw(L, 120, (g, u) => {
    const h = Math.min(1, u * 3), t0 = Math.max(0, u * 3 - 1) / 2, x0 = from.x + (to.x - from.x) * t0, y0 = from.y + (to.y - from.y) * t0, x1 = from.x + (to.x - from.x) * h, y1 = from.y + (to.y - from.y) * h;
    const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, 'rgba(255,226,150,0)'); gr.addColorStop(1, 'rgba(255,246,210,.95)');
    g.strokeStyle = gr; g.lineWidth = 2.6 * k; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
  }, { delay: o?.delay, blend: 'lighter', z: 6 });
}
// 탄창: 잔상을 남기며 돌다가 한 칸에 딱 멈춘다 (ms 동안, turns 바퀴. size: 지름 px)
function cylinder(L, x, y, size, ms, o) {
  const CY = FX.art(IMG.cyl);
  if (!CY.ok) return false;
  const turns = o?.turns ?? 2, stop = o?.stop ?? 0.72, total = turns * P2 + (P2 / 6) * (o?.extra ?? 1);
  const ang = (u) => { const v = Math.min(1, u / stop); return total * (1 - Math.pow(1 - v, 2.6)); };
  FX.draw(L, ms, (g, u) => {
    const al = Math.min(1, u / 0.08) * (u > 0.86 ? Math.max(0, 1 - (u - 0.86) / 0.14) : 1), sc = 0.7 + 0.3 * Math.min(1, u / 0.12) + (u > stop && u < stop + 0.05 ? 0.06 : 0);
    const a = ang(u), sp = a - ang(Math.max(0, u - 0.035)), S = size * sc;
    for (let i = 4; i >= 1; i--) { // 잔상
      g.globalAlpha = al * 0.16 * (1 - i / 5) * Math.min(1, sp * 3);
      g.save(); g.translate(x, y); g.rotate(a - sp * i * 0.9); g.drawImage(CY.cv, -S / 2, -S / 2, S, S); g.restore();
    }
    g.globalAlpha = al; g.save(); g.translate(x, y); g.rotate(a); g.drawImage(CY.cv, -S / 2, -S / 2, S, S); g.restore();
  }, { z: 6 });
  return true;
}

/* ───────── 움직임 (내 화면) ───────── */
MOVE[ID] = {
  // 빙글 돌며 총알처럼 일직선으로 날아와 탁 박힌다: 지나간 자리에 빛줄기, 박히면 불똥과 먼지
  deal(el, t, c) {
    warmUp();
    A.set(el, { r: t.r - c.d * 220 });
    const L = c.layer, w = c.w, sm = c.small, s0 = A.st(el), from = { x: s0.x, y: s0.y };
    if (L && !c.plain) tracer(L, from, t, sm ? 0.6 : 1, { delay: 40 });
    const p = A.fly(el, { x: t.x, y: t.y, s: t.s }, { cfg: { k: 260, c: 27 }, lift: 0.05, bounce: -0.3 * t.s,
      onLand: () => {
        if (!sm && !c.mute) Snd.card(ID, 'land');
        A.kick(el, { r: c.d * 46 });
        if (!L || c.plain) return;
        const k = w / 100;
        for (let i = 0; i < (sm ? 4 : 8); i++) { const a = UP + rnd(-1.2, 1.2); spark(L, t.x, t.y + 0.35 * w, k, { vx: Math.cos(a) * rnd(120, 260) * k, vy: Math.sin(a) * rnd(120, 260) * k }); }
        if (!sm) smoke(L, t.x, t.y + 0.3 * w, w * 0.7, { o: 0.32, life: 800 });
      } });
    A.to(el, { r: t.r }, { k: 170, c: 18 });
    if (L && !c.plain) for (let i = 1; i <= (sm ? 1 : 2); i++) A.wait(26 * i).then(() => { if (el.isConnected) { const s = A.st(el); FX.spawn(L, { sp: SP.glow, color: '#FFE2A0', x: s.x, y: s.y, s: w * 0.6, s1: w * 0.3, life: 140, o: 0.3, blend: 'lighter', z: 1 }); } });
    return p;
  },
  // 철컥: 강철 빛이 훑고 짧은 불똥
  flip(el, c) {
    sheen(el);
    A.kick(el, { s: 1.2 * c.k });
    if (!c.plain && c.layer) { const k = c.w / 100; for (let i = 0; i < (c.small ? 2 : 5); i++) { const a = UP + rnd(-0.8, 0.8); spark(c.layer, c.x, c.y - 0.3 * c.w, k, { vx: Math.cos(a) * rnd(100, 220) * k, vy: Math.sin(a) * rnd(100, 220) * k }); } }
    return A.to(el, { ry: 180 }, { k: 320, c: 26 });
  },
};
// 내가 이겼을 때: 이긴 카드마다 옆에 한 발씩 박히며 카드가 튀어 오른다
CHEER[ID] = (el, c) => {
  sheen(el);
  A.kick(el, { y: -8 * c.w, s: 1.5 * c.k });
  if (c.layer) impact(c.layer, c.x + (c.d || 1) * 0.55 * c.w, c.y - 0.35 * c.w, c.w / 100, { m: 0.8, hole: false });
};

/* ───────── 세트 효과 (테이블의 모두에게) ───────── */
const q = (c) => c.quick || FX.FXT.f || 1; // 테이블 효과는 시간 배율로 짧아지므로 소리와 맞추려면 미룰 때 나눈다
SETS[ID] = {
  tint: '#E0B85A',
  // 체크: 조준경이 캐릭터 둘레로 좁혀 든다
  check(c) {
    const L = c.layer, k = c.k, x = c.at.x, y = c.at.y;
    Snd.at(0, (t, I) => I.click(t, 2600, 0.7));
    FX.draw(L, 420, (g, u) => {
      const e = 1 - Math.pow(1 - Math.min(1, u / 0.5), 3), r = (42 - 18 * e) * k, al = u > 0.7 ? (1 - u) / 0.3 : 1;
      g.globalAlpha = al; g.strokeStyle = '#E0B85A'; g.lineWidth = 1.6 * k;
      g.beginPath(); g.arc(x, y, r, 0, P2); g.stroke();
      g.beginPath(); for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2 + (1 - e) * 0.8; g.moveTo(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6); g.lineTo(x + Math.cos(a) * r * 1.25, y + Math.sin(a) * r * 1.25); } g.stroke();
    }, { z: 6 });
  },
  // 걸기: 칩이 닿을 즈음 칩 옆 펠트에 탕·탕 두 발. 거는 사람 쪽에서 탄피가 튄다
  bet(c, big) {
    const L = c.layer, k = c.k, b = c.bet, a = c.at, dir = a.x < b.x ? 1 : -1;
    const n = big ? 2 : 1, spots = [[-1, -0.4], [1, 0.3]];
    Snd.at(200, (t, I) => { I.bang(t, 0.9, 1.05, 0.7); if (n > 1) I.bang(t + 0.13, 0.85, 1.1, 0.6); I.casing(t + 0.42, 0.7); I.puff(t + 0.25, 0.8, 0.7); });
    for (let i = 0; i < n; i++) {
      const [sx, sy] = spots[i], x = b.x + sx * 22 * k, y = b.y + sy * 12 * k;
      later(200 + i * 130, () => { tracer(L, { x: a.x, y: a.y }, { x, y }, k); impact(L, x, y, k, { delay: 40, m: 0.85 }); casing(L, a.x + dir * 14 * k, a.y - 6 * k, k, dir); });
    }
  },
  // 접기: 총알이 카드를 꿰뚫어 번쩍하고, 맞은 카드가 빙글 튕겨 나가며 종잇조각과 연기 속에 사라진다
  fold(c, els, d, o) {
    const L = c.layer;
    els.forEach((el, j) => later(j * 110, () => {
      if (!el.isConnected) return;
      const p = now(el), k = p.w / 100, x = p.x + rnd(-10, 10) * k, y = p.y + rnd(-14, 6) * k;
      impact(L, x, y, Math.max(0.55, k), { m: o.mine ? 1 : 0.7, hole: false, dust: '#F3EEE2' });
      for (let i = 0; i < (o.mine ? 10 : 6); i++) FX.spawn(L, { sp: SP.dot, color: pick(['#FFFFFF', '#ECE8DF', '#D2CBBB']), x, y, vx: rnd(-160, 160) * k, vy: -rnd(40, 200) * k, ay: 600 * k, drag: 1.4, s: rnd(4, 7) * k, ar: rnd(0.3, 0.6), r: rnd(0, P2), vr: rnd(-12, 12), life: rnd(500, 760), fi: 0, fo: 0.6, blend: 'source-over', z: 3 });
      A.kick(el, { r: (j ? 1 : -1) * 380, y: -160 });
      A.to(el, { y: p.y + 16 * c.k, s: p.s * 0.85 }, { k: 60, c: 12 });
      if (o.mine) faceFade(el, 0, 420); else A.fade(el, 0, 360);
    }));
    return (o.mine ? 560 : 480) + (els.length - 1) * 110;
  },
  // 올인: 칩 더미 위로 탄창이 나타나 잔상을 남기며 돌다 철컥 멈추고, 칩 더미에 큰 한 발이 터진다
  allin(c) {
    const L = c.layer, k = c.k, b = c.bet, y = b.y - 70 * k;
    warmUp();
    Snd.at(0, (t, I) => I.spinAt(t, [0.08, 0.15, 0.21, 0.26, 0.3, 0.34, 0.38, 0.42, 0.47, 0.53, 0.6], 1));
    Snd.at(0, (t, I) => { I.cock(t + 0.64, 1); I.bang(t + 0.76, 1.35, 0.82, 1.2); I.puff(t + 0.85, 1.2, 1.1); I.casing(t + 1.05, 0.9); });
    cylinder(L, b.x, y, 74 * k, 1150, { turns: 2, stop: 0.6 });
    later(760, () => {
      tracer(L, { x: b.x, y: y + 30 * k }, b, k);
      impact(L, b.x, b.y, k, { m: 1.6, delay: 40 });
      FX.shock(L, b.x, b.y, 6 * k, 90 * k, '#E0B85A', { w: 5 * k, life: 640, sq: 0.5, delay: 60 });
      for (let i = 0; i < 5; i++) smoke(L, b.x + rnd(-24, 24) * k, b.y - rnd(0, 20) * k, 70 * k, { delay: 80 + i * 60, o: 0.5, life: rnd(1400, 1900) });
      casing(L, b.x + 18 * k, y + 20 * k, k, 1);
    });
  },
  // 이기면: 이긴 사람 쪽에서 테이블 가운데로 세 발이 연달아 박히고(탄흔 · 불똥 · 연기 · 탄피), 마지막에 탄창이 돌며 철컥
  win(c) {
    const L = c.layer, a = c.at, M = c.M, k = c.k, Q = q(c), src = c.bet || a, R = 34 * k * M;
    warmUp();
    const spots = [[-0.9, -0.3], [0.85, -0.5], [0.1, 0.55]];
    spots.forEach(([dx, dy], i) => later((80 + i * 180) / Q, () => {
      const to = { x: a.x + dx * R, y: a.y + dy * R * 0.8 };
      tracer(L, { x: src.x, y: src.y }, to, k * M);
      impact(L, to.x, to.y, k, { m: 1.3 * Math.min(1.4, M), delay: 30 });
      casing(L, src.x, src.y - 10 * k, k, i % 2 ? 1 : -1);
    }));
    later(640 / Q, () => {
      FX.shock(L, a.x, a.y, 10 * k, 120 * k * M, '#E0B85A', { w: 5 * k, life: 700, sq: 0.55 });
      for (let i = 0; i < 6; i++) smoke(L, a.x + rnd(-1, 1) * R, a.y + rnd(-0.6, 0.6) * R, 90 * k, { delay: i * 50, o: 0.45, life: rnd(1500, 2100) });
    });
    later(760 / Q, () => cylinder(L, a.x, a.y, 70 * k * Math.min(1.5, M), 900 / Q, { turns: 1, stop: 0.55 }));
  },
  fly: { lift: 0.18, cfg: { k: 170, c: 19 }, stagger: 22, land(c, p, i) { if (i % 3 === 0) for (let j = 0; j < 2; j++) { const a = UP + rnd(-0.6, 0.6); spark(c.layer, p.x, p.y, c.k * 0.8, { vx: Math.cos(a) * rnd(80, 160) * c.k, vy: Math.sin(a) * rnd(80, 160) * c.k }); } } },
};

/* ───────── 소리 ───────── */
Snd.skin(ID, {
  deal: (t, I) => { I.hiss(t, 1800, 3600, 0.8, 0.06, 0.07, 0.006); I.click(t + 0.05, 3400, 0.6); },
  land: (t, I) => { I.thud(t, 0.55); I.click(t, 2600, 0.7); },
  flip: (t, I) => I.cock(t, 0.9),
  fold: (t, I) => { I.bang(t, 0.85, 1.1, 0.6); I.thud(t + 0.03, 0.8); I.casing(t + 0.32, 0.55); },
  win: (t, I) => { [0.08, 0.26, 0.44].forEach((d, i) => I.bang(t + d, 1.05, 0.95 + i * 0.04, 0.9)); I.casing(t + 0.62, 0.8); I.casing(t + 0.78, 0.55); I.puff(t + 0.6, 1, 1.2); I.spinAt(t + 0.78, [0.02, 0.06, 0.1, 0.15, 0.2, 0.26], 0.8); I.cock(t + 1.1, 0.8); },
});

/* ───────── 모양 ───────── */
kitCss(ID, (u) =>
  // 카드 앞뒤가 구멍 모양대로 정말 뚫린다 (쌓아 둔 덱은 그대로)
  '.card.dk-gun:not(.deck) .cf{-webkit-mask:' + MASK + ' center/100% 100% no-repeat;mask:' + MASK + ' center/100% 100% no-repeat}'
  + '.card.dk-gun{--cb:url("' + u(IMG.back) + '") center/100% 100% no-repeat #1A1E23}'
  // 구멍 테가 달아올라 숨 쉬고, 화약 연기가 구멍에서 피어오른다
  + '.card.dk-gun .ggl{position:absolute;left:28%;top:34%;width:44%;height:32%;border-radius:50%;background:radial-gradient(closest-side,rgba(255,150,60,.42),rgba(255,110,40,.18) 55%,transparent);animation:gGl 2.2s ease-in-out infinite;pointer-events:none}'
  + '.card.dk-gun .gsm{position:absolute;left:30%;top:30%;width:40%;height:29%;background:url("' + u(IMG.smoke) + '") center/contain no-repeat;opacity:0;animation:gSm 3.6s ease-out infinite;pointer-events:none}'
  + '.card.dk-gun .gsm.s2{animation-delay:-1.2s;left:34%}.card.dk-gun .gsm.s3{animation-delay:-2.4s;left:26%}'
  + '@keyframes gGl{0%,100%{opacity:.55}50%{opacity:1}}'
  + '@keyframes gSm{0%{transform:translate(0,4%) scale(.45);opacity:0}15%{opacity:.34}100%{transform:translate(10%,-95%) scale(1.5) rotate(40deg);opacity:0}}'
  + '.card.dk-gun .cf.back::after{content:"";position:absolute;inset:-10% -70%;background:linear-gradient(105deg,transparent 44%,rgba(232,238,244,.16) 50%,transparent 56%);transform:translateX(-62%);animation:sheen 5s ease-in-out infinite;pointer-events:none}'
  + '.card.dk-gun .cf.back{box-shadow:0 0 0 1px rgba(224,184,90,.55)}'
  // 테두리: 놋쇠 총알을 꽂은 가죽 탄띠가 찰칵찰칵 한 칸씩 돈다. 오른쪽 아래에 탄흔 하나
  + '.avf[data-set=gun]{--fw:0px;box-shadow:none}'
  + '.avf[data-set=gun]::before{inset:-27%;border-radius:0;background:url("' + u(IMG.belt) + '") center/100% 100% no-repeat;-webkit-mask:none;mask:none;animation:avfSpin 9s steps(18) infinite}'
  + '.avf[data-set=gun]::after{left:88%;top:86%;width:calc(16px*var(--k));height:calc(16px*var(--k));transform:translate(-50%,-50%);background:url("' + u(IMG.decal) + '") center/contain no-repeat}');
