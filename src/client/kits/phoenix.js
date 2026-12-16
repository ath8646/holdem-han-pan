// 불사조 세트 (자수정 1,200): 불로 이루어진 불사조.
// 뒷면: 칠한 그림(tools/art/phoenix5.py) + 아래에서 일렁이는 불길 낱장 + 금테 + 피어오르는 불티.
// 나눠 줄 때 불덩이로 날아와 불이 걷히며 드러나고, 뒤집으면 불길이 카드를 훑고, 접으면 가장자리부터 타들어 가 재가 된다.
// 베팅은 칩 둘레로 불의 고리, 올인은 불기둥 위로 작은 불사조, 이기면 불길 속에서 큰 불사조가 날갯짓하며 솟는다.
// 테두리: 캐릭터 뒤로 날개를 편 불사조 + 얼굴 둘레를 도는 불 고리. 소리는 낮고 굵은 불소리 (높은 '뿅'·'삐용' 없이).
import * as A from '../anim.js';
import * as FX from '../fx.js';
import { Snd } from '../sound.js';
import { ART, MOVE, CHEER, flash, faceFade, later } from '../decks.js';
import { SETS } from '../sets.js';
import { kitCss } from './kit.js';

const ID = 'phoenix', D = 'sets/phoenix/'; // 그림 주소 (src/client/assets/sets/phoenix → dist/*/assets/sets/phoenix)
const IMG = { back: D + 'back.webp', strip: D + 'strip.webp', burn: D + 'burn.webp', edge: D + 'burnedge.webp', wingL: D + 'wingL.webp', wingR: D + 'wingR.webp', body: D + 'body.webp', avatar: D + 'avatar.webp', ring: D + 'ring.webp' };
const BURN = { n: 16, cols: 4 };
const FIRE = ['#FF6A14', '#FF8A1F', '#FFB23A', '#FF5214'], HOT = ['#FFD25A', '#FFE7A0', '#FFB23A'], EMB = ['#FFD25A', '#FFB23A', '#FFE7A0', '#FF8A1F'];
const ASH = ['#3A302C', '#55483F', '#2A2220'];
const { rnd, P2, SP } = FX;
const UP = -Math.PI / 2;
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// 그림을 미리 받는다 (불사조 카드나 테두리가 처음 보일 때)
let warm = false;
function warmUp() {
  if (warm || typeof document === 'undefined') return;
  warm = true;
  FX.preload([[IMG.burn, BURN], [IMG.edge, BURN], [IMG.wingL], [IMG.wingR], [IMG.body]]);
}

/* ───────── 그림 ───────── */
const FRAME = '<svg class="art" viewBox="0 0 100 140" aria-hidden="true"><rect x="4.5" y="4.5" width="91" height="131" rx="5" fill="none" stroke="url(#gGold)" stroke-width="1.15"/>'
  + '<rect x="6.6" y="6.6" width="86.8" height="126.8" rx="3.6" fill="none" stroke="#FFE7A0" stroke-opacity=".62" stroke-width=".32"/></svg>';
const BACK = '<i class="pxf"></i><i class="pxe e1"></i><i class="pxe e2"></i><i class="pxe e3"></i><i class="pxe e4"></i>' + FRAME;
const prev = ART[ID] || {};
ART[ID] = { get back() { warmUp(); return BACK; }, front: prev.front || '' };

/* ───────── 작은 도구 ───────── */
// 카드 위 한 점(카드 단위: 가로 0~100, 세로 0~140)을 효과 레이어 좌표로
function onCard(el, u, v) {
  const s = A.st(el), a = (s.r * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a), dx = (u - 50) * s.s, dy = (v - 70) * s.s;
  return { x: s.x + dx * c - dy * n, y: s.y + dx * n + dy * c };
}
// 불꽃 혀 하나 (w: 크기 px). 위로 솟으며 작아진다. 바깥 불(보통 칠하기: 밝은 바탕에서도 보인다) + 속불(더하기: 어두운 바탕에서 빛난다)
function tongue(L, x, y, w, o) {
  const b = { sp: SP.tongue, x, y, vx: o?.vx ?? rnd(-14, 14) * (w / 40), vy: o?.vy ?? -rnd(50, 110) * (w / 40), s: w, s1: w * (o?.s1 ?? 0.25), se: 'out',
    life: o?.life ?? rnd(240, 380), delay: o?.delay, fi: 0.08, fo: 0.4, ox: 0.5, oy: 0.78, r: o?.r ?? rnd(-0.18, 0.18), flick: 0.12 }, al = o?.o ?? 1, z = o?.z ?? 2;
  FX.spawn(L, { ...b, color: o?.color || pick(FIRE), o: 0.92 * al, blend: 'source-over', z });
  return FX.spawn(L, { ...b, color: pick(HOT), s: w * 0.55, s1: w * 0.12, o: 0.9 * al, blend: 'lighter', z: z + 0.5 });
}
// 불티 하나: 흔들리며 떠오르다 꺼진다
function ember(L, x, y, k, o) {
  return FX.spawn(L, { sp: SP.dot, color: pick(EMB), x, y, vx: o?.vx ?? rnd(-30, 30) * k, vy: o?.vy ?? -rnd(40, 110) * k, ay: o?.ay ?? -20 * k, drag: 0.6, s: rnd(3.6, 6.4) * k, s1: 1.2 * k, life: o?.life ?? rnd(620, 1100), delay: o?.delay,
    fi: 0.05, fo: 0.5, wob: rnd(20, 50) * k, wf: rnd(4, 8), blend: 'source-over', z: 3, flick: 0.3 });
}
// 연기 한 덩이 (어둡게, 천천히 커지며 오른다)
function smoke(L, x, y, w, o) {
  return FX.spawn(L, { sp: SP.smoke(Math.floor(Math.random() * 3)), color: o?.color || '#5A4A44', x, y, vx: rnd(-10, 10), vy: -rnd(24, 44) * (w / 60), s: w * 0.45, s1: w * 1.1, se: 'out', life: o?.life ?? rnd(650, 900), delay: o?.delay,
    fi: 0.15, fo: 0.35, o: o?.o ?? 0.24, r: rnd(0, P2), vr: rnd(-0.6, 0.6), blend: 'source-over', z: 1 });
}
// 재 한 조각 (어두운 부스러기가 팔랑이며 떠오르다 흩어진다)
function ash(L, x, y, k, o) {
  return FX.spawn(L, { sp: SP.dot, color: pick(ASH), x, y, vx: rnd(-40, 40) * k, vy: -rnd(30, 90) * k, ay: 30 * k, drag: 1.2, s: rnd(2.5, 4.5) * k, s1: rnd(1.5, 2.5) * k, ar: rnd(0.4, 0.7),
    r: rnd(0, P2), vr: rnd(-6, 6), life: o?.life ?? rnd(700, 1100), delay: o?.delay, fi: 0.05, fo: 0.55, o: 0.9, wob: rnd(20, 40) * k, blend: 'source-over', z: 2 });
}
// 깃털 한 장 (불빛 깃털이 팔랑이며 떨어진다)
function feather(L, x, y, k, o) {
  return FX.spawn(L, { sp: SP.feather, color: pick(['#FF9A1F', '#FF7A14', '#FFB23A']), x, y, vx: o?.vx ?? rnd(-60, 60) * k, vy: o?.vy ?? -rnd(20, 80) * k, ay: 70 * k, drag: 2.2, s: rnd(7, 11) * k,
    r: rnd(0, P2), vr: rnd(-4, 4), life: o?.life ?? rnd(900, 1400), delay: o?.delay, fi: 0.08, fo: 0.6, wob: rnd(30, 60) * k, wf: rnd(3, 5), blend: 'source-over', z: 4 });
}
// 둥글게 퍼지는 불빛 (r: 반지름 px)
const glow = (L, x, y, r, color, o) => FX.spawn(L, { sp: SP.glow, color: color || '#FFB23A', x, y, s: r * (o?.s0 ?? 1), s1: r * (o?.s1 ?? 1.6), se: 'out3', o: o?.o ?? 0.85, fi: 0.03, fo: 0.25, life: o?.life ?? 420, delay: o?.delay, blend: 'lighter', z: o?.z ?? 1 });
// 바닥에 눕힌 불의 고리: 타원 위의 n 군데에서 불꽃이 솟는다 (rx·ry: px)
function fireRing(L, x, y, rx, ry, n, w, o) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * P2 + rnd(-0.1, 0.1), px = x + Math.cos(a) * rx, py = y + Math.sin(a) * ry;
    tongue(L, px, py, w * rnd(0.8, 1.15), { delay: (o?.delay || 0) + rnd(0, 60), vy: -rnd(80, 150) * (w / 40), life: rnd(320, 460) * (o?.long || 1), z: Math.sin(a) > 0 ? 3 : 1 });
  }
}
// 카드 둘레 n 군데에서 불꽃이 솟는다 (카드를 감싸는 불)
function cardFire(L, el, n, w, o) {
  for (let i = 0; i < n; i++) {
    const t = i / n, side = Math.floor(t * 4), f = (t * 4) % 1;
    const [u, v] = side === 0 ? [f * 100, 140] : side === 1 ? [100, 140 - f * 140] : side === 2 ? [100 - f * 100, 0] : [0, f * 140];
    const p = onCard(el, u, v);
    tongue(L, p.x, p.y, w * rnd(0.7, 1.1), { delay: (o?.delay || 0) + rnd(0, 80) });
  }
}

/* ───────── 움직임 (카드 그림처럼 내 화면에서) ───────── */
MOVE[ID] = {
  // 불덩이로 날아와서, 내려앉으면 불이 걷히며 카드가 드러난다 (plain: 효과 없이 날아오기만)
  deal(el, t, c) {
    warmUp();
    if (c.plain || !c.layer) {
      A.set(el, { r: t.r - c.d * 30 });
      const p = A.fly(el, { x: t.x, y: t.y, s: t.s }, { cfg: { k: 150, c: 19 }, lift: 0.2, bounce: -0.45 * t.s });
      A.to(el, { r: t.r }, { k: 100, c: 12 });
      return p;
    }
    const L = c.layer, w = c.w, sm = c.small;
    A.set(el, { r: t.r - c.d * 40 });
    faceFade(el, 0, 0); // 날아가는 동안 카드는 불덩이 속
    let landedOk = false, px = null, py = null;
    const tick = FX.pace(12), R = w * (sm ? 0.62 : 0.5); // 불덩이 크기 (작은 카드도 알아볼 만큼)
    const stop = FX.follow(900, (ms, u, dt) => {
      if (landedOk || !el.isConnected) return;
      const s = A.st(el), n = tick(dt);
      if (px === null) { px = s.x; py = s.y; }
      for (let i = 1; i <= n; i++) {
        const f = i / n, x = px + (s.x - px) * f, y = py + (s.y - py) * f;
        FX.spawn(L, { sp: SP.glow, color: '#FF8A1F', x, y, s: R * 1.5, s1: R * 1.1, life: 120, fi: 0, fo: 0.3, o: 0.75, blend: 'source-over', z: 1 });
        FX.spawn(L, { sp: SP.glow, color: '#FFF4C8', x, y, s: R * 0.9, s1: R * 0.6, life: 70, fi: 0, fo: 0.3, o: 0.95, blend: 'lighter', z: 4 });
        tongue(L, x + rnd(-0.3, 0.3) * R, y + rnd(-0.1, 0.4) * R, R * rnd(0.8, 1.15), { life: rnd(200, 300) });
        if (Math.random() < (sm ? 0.15 : 0.35)) ember(L, x + rnd(-0.3, 0.3) * R, y, w / 100);
      }
      px = s.x; py = s.y;
    });
    const p = A.fly(el, { x: t.x, y: t.y, s: t.s }, { cfg: { k: 150, c: 19 }, lift: 0.2, bounce: -0.45 * t.s,
      onLand: () => {
        landedOk = true; stop();
        if (!sm && !c.mute) Snd.card(ID, 'land');
        faceFade(el, 1, 0);
        FX.maskRun(el, IMG.burn, { ...BURN, ms: sm ? 300 : 440, back: true, edge: sm ? null : IMG.edge });
        glow(L, t.x, t.y, w * 0.7, '#FF8A1F', { s0: 0.7, s1: 1.5, life: 380, o: 0.8 });
        cardFire(L, el, sm ? 6 : 12, w * (sm ? 0.32 : 0.36));
        if (!sm) for (let i = 0; i < 6; i++) ember(L, t.x + rnd(-0.4, 0.4) * w, t.y + rnd(-0.2, 0.5) * w, w / 100, { delay: rnd(0, 120) });
      } });
    A.to(el, { r: t.r }, { k: 100, c: 12 });
    return p;
  },
  // 앞면으로 넘어가는 동안 불길이 카드를 대각선으로 훑는다
  flip(el, c) {
    flash(el);
    A.kick(el, { s: 0.8 * c.k });
    if (!c.plain && c.layer) {
      const L = c.layer, w = c.w, sm = c.small, ms = sm ? 300 : 420;
      FX.maskRun(el, IMG.burn, { ...BURN, ms, edge: IMG.edge, edgeOnly: true });
      const tick = FX.pace(18);
      FX.follow(ms, (t, u, dt) => {
        if (!el.isConnected) return;
        for (let i = tick(dt); i > 0; i--) { // 훑는 불길 선을 따라 불꽃이 솟는다
          const d = u * 1.15 - 0.08, x = rnd(Math.max(0, 2 * d - 1), Math.min(1, 2 * d)), y = 1 - (2 * d - x);
          if (y < 0 || y > 1) continue;
          const q = onCard(el, x * 100, y * 140);
          tongue(L, q.x, q.y, w * rnd(0.26, 0.4), { life: rnd(200, 300) });
          if (!sm && Math.random() < 0.4) ember(L, q.x, q.y, w / 100);
        }
      });
      glow(L, c.x, c.y, w * 0.6, '#FF8A1F', { s0: 0.6, s1: 1.3, life: 320, o: 0.55 });
    }
    return A.to(el, { ry: 180 }, { k: 200, c: 21 });
  },
};
// 내가 이겼을 때: 이긴 카드가 튀어 오르며 불길에 휩싸였다가, 불티가 솟는다
CHEER[ID] = (el, c) => {
  flash(el);
  A.kick(el, { y: -8 * c.w, s: 1.5 * c.k });
  if (!c.layer) return;
  const L = c.layer, w = c.w;
  FX.maskRun(el, IMG.burn, { ...BURN, ms: 520, edge: IMG.edge, edgeOnly: true });
  glow(L, c.x, c.y, w * 0.8, '#FF7A1A', { s0: 0.6, s1: 1.7, life: 520, o: 0.8 });
  cardFire(L, el, 16, w * 0.42);
  later(120, () => { if (el.isConnected) cardFire(L, el, 10, w * 0.34); });
  for (let i = 0; i < 12; i++) ember(L, c.x + rnd(-0.45, 0.45) * w, c.y + rnd(-0.3, 0.6) * w, w / 100, { vy: -rnd(90, 200) * (w / 100), delay: rnd(0, 200) });
};

/* ───────── 불사조 그림 (이기기 · 올인) ───────── */
// 그림 상자 (카드 단위, tools/art/phoenix5.py 의 WING_BOX · BODY_BOX · PIVOT 와 같다)
const WB = [5, 4, 50, 73], BB = [12, 6, 88, 126], PV = [45.6, 51.5], CH = [50, 56];
const TIPS = [[15.6, 9.6], [9.4, 32], [21.8, 60.8]]; // 왼날개 끝 · 바깥 깃 끝 (불꽃을 흘리는 곳)
const TAIL = [[50, 117], [40.6, 114], [59.4, 114], [31, 108.6], [69, 108.6]];
const easeOut = (u) => 1 - (1 - u) * (1 - u);
const lerp = (a, b, u) => a + (b - a) * u;
// 날갯짓: 접어 올린 날개(+) → 힘차게 내리치고(−) → 다시 올리고 → 한 번 더 → 활짝 편 채로
const FLAP = [[0, 30], [0.17, -24], [0.34, 20], [0.52, -18], [0.7, 4], [1, 0]];
function flapAt(u, flaps) {
  const K = flaps === 1 ? [[0, 30], [0.22, -22], [0.55, 2], [1, 0]] : FLAP;
  for (let i = 1; i < K.length; i++) if (u <= K[i][0]) { const a = K[i - 1], b = K[i], v = (u - a[0]) / (b[0] - a[0]); return lerp(a[1], b[1], (1 - Math.cos(Math.PI * v)) / 2); }
  return 0;
}
// 불사조 한 마리: (x,y) 는 가슴 자리, pu 는 카드 단위 하나가 몇 px 인지. o.life ms 동안 up px 만큼 떠오르며 날갯짓하고, 끝에서 불티로 흩어진다.
// 그림이 아직 없으면(처음 한 번) false: 불길만 보인다.
function bird(L, x, y, pu, o) {
  const WL = FX.art(IMG.wingL), WR = FX.art(IMG.wingR), BD = FX.art(IMG.body);
  if (!WL.ok || !WR.ok || !BD.ok) return false;
  const life = o.life, up = o.up, flaps = o.flaps || 2;
  const pose = (u) => {
    const pop = Math.min(1, u / 0.22);
    return { cx: x, cy: y - up * easeOut(Math.min(1, u / 0.85)), sc: 0.62 + 0.38 * easeOut(pop) + 0.06 * u + (u > 0.8 ? (u - 0.8) * 0.5 : 0), a: flapAt(u, flaps), al: Math.min(1, u / 0.07) * (u > 0.8 ? Math.max(0, 1 - (u - 0.8) / 0.16) : 1) };
  };
  const drawAll = (g, p, k) => {
    // 날개 (몸 뒤) → 몸
    for (const sg of [-1, 1]) {
      const img = sg < 0 ? WL : WR, bx = sg < 0 ? WB[0] : 100 - WB[2], pvx = sg < 0 ? PV[0] : 100 - PV[0];
      g.save();
      g.translate(p.cx + (pvx - CH[0]) * k, p.cy + (PV[1] - CH[1]) * k);
      g.rotate(((sg < 0 ? 1 : -1) * p.a * Math.PI) / 180);
      g.drawImage(img.cv, (bx - pvx) * k, (WB[1] - PV[1]) * k, (WB[2] - WB[0]) * k, (WB[3] - WB[1]) * k);
      g.restore();
    }
    g.drawImage(BD.cv, p.cx + (BB[0] - CH[0]) * k, p.cy + (BB[1] - CH[1]) * k, (BB[2] - BB[0]) * k, (BB[3] - BB[1]) * k);
  };
  FX.draw(L, life, (g, u) => {
    const p = pose(u);
    if (p.al <= 0.01) return;
    const k = pu * p.sc;
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = p.al;
    drawAll(g, p, k);
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = p.al * 0.22; // 불빛이 겹쳐 번진다
    drawAll(g, p, k * 1.015);
  }, { z: 5 });
  // 날개 끝 · 꼬리 끝에서 불꽃을 흘리고, 끝에서는 온몸이 불티로 흩어진다
  const tick = FX.pace(26), ptAt = (p, sg, q) => {
    const k = pu * p.sc, a = (((sg < 0 ? 1 : -1) * p.a) * Math.PI) / 180, pvx = sg < 0 ? PV[0] : 100 - PV[0], qx = sg < 0 ? q[0] : 100 - q[0];
    const dx = (qx - pvx) * k, dy = (q[1] - PV[1]) * k, c = Math.cos(a), s = Math.sin(a);
    return { x: p.cx + (pvx - CH[0]) * k + dx * c - dy * s, y: p.cy + (PV[1] - CH[1]) * k + dx * s + dy * c };
  };
  let burst = false;
  FX.follow(life, (t, u, dt) => {
    const p = pose(u), k = pu * p.sc, n = tick(dt);
    for (let i = 0; i < n; i++) {
      for (const sg of [-1, 1]) {
        const q = ptAt(p, sg, pick(TIPS));
        tongue(L, q.x, q.y, pu * rnd(5, 8) * p.sc, { vy: rnd(-40, 30), life: rnd(220, 340), o: 0.9 * p.al, z: 4 });
      }
      const tt = pick(TAIL);
      tongue(L, p.cx + (tt[0] - CH[0]) * k, p.cy + (tt[1] - CH[1]) * k, pu * rnd(6, 9) * p.sc, { vy: rnd(10, 60), life: rnd(240, 360), o: 0.9 * p.al, z: 4 });
      if (Math.random() < 0.5) ember(L, p.cx + rnd(-30, 30) * k, p.cy + rnd(-20, 40) * k, pu / 2.2, { vy: -rnd(60, 160) * (pu / 2.2) });
    }
    if (!burst && u > 0.8) { // 흩어진다: 온몸이 확 밝아졌다가 불티로
      burst = true;
      glow(L, p.cx, p.cy - 6 * k, 40 * k, '#FFB23A', { s0: 0.7, s1: 1.5, life: 380, o: 0.85, z: 6 });
      glow(L, p.cx, p.cy - 4 * k, 18 * k, '#FFF4C8', { s0: 0.6, s1: 1.2, life: 240, o: 0.9, z: 6 });
      for (let i = 0; i < (o.small ? 14 : 34); i++) {
        const q = Math.random() < 0.6 ? ptAt(p, Math.random() < 0.5 ? -1 : 1, [rnd(12, 46), rnd(10, 66)]) : { x: p.cx + rnd(-8, 8) * k, y: p.cy + rnd(-30, 50) * k };
        ember(L, q.x, q.y, pu / 2, { vx: rnd(-60, 60) * (pu / 2), vy: -rnd(40, 160) * (pu / 2), life: rnd(700, 1200) });
      }
      if (!o.small) for (let i = 0; i < 10; i++) { const q = ptAt(p, i % 2 ? 1 : -1, [rnd(10, 40), rnd(10, 60)]); feather(L, q.x, q.y, pu / 2.4, { vx: (i % 2 ? 1 : -1) * rnd(20, 90) * (pu / 2.4) }); }
    }
  });
  return true;
}

/* ───────── 세트 효과 (테이블의 모두에게) ───────── */
const now = (el) => { const s = A.st(el); return { x: s.x, y: s.y, s: s.s, r: s.r, w: 100 * s.s }; };
SETS[ID] = {
  tint: '#FF7A1A',
  // 체크: 자리에서 작은 불꽃이 일렁이고 불티 몇 개
  check(c) {
    const L = c.layer, k = c.k, x = c.at.x, y = c.at.y - 4 * k;
    glow(L, x, y, 20 * k, '#FF8A1F', { life: 300, o: 0.5 });
    for (let i = 0; i < 4; i++) tongue(L, x + rnd(-10, 10) * k, y + 6 * k, rnd(12, 16) * k, { delay: i * 40 });
    for (let i = 0; i < 3; i++) ember(L, x + rnd(-8, 8) * k, y, k * 0.7, { delay: rnd(0, 120) });
  },
  // 걸기: 칩이 닿을 즈음 칩 둘레로 불의 고리가 확 일고 불티가 솟는다
  bet(c, big) {
    const L = c.layer, k = c.k, x = c.bet.x, y = c.bet.y;
    later(200, () => {
      Snd.at(0, (t, I) => { I.ignite(t, 0.5, 0.32); });
      glow(L, x, y, 36 * k, '#FF7A1A', { s0: 0.5, s1: 1.7, life: 460, o: 0.85 });
      FX.shock(L, x, y + 2 * k, 8 * k, (big ? 54 : 40) * k, '#FF6A14', { w: 5 * k, life: 560, sq: 0.5 });
      FX.shock(L, x, y + 2 * k, 8 * k, (big ? 38 : 30) * k, '#FFD25A', { w: 3.2 * k, life: 480, sq: 0.5, delay: 70 });
      fireRing(L, x, y + 2 * k, (big ? 30 : 22) * k, (big ? 13 : 10) * k, big ? 18 : 12, 22 * k, { long: 1.3 });
      for (let i = 0; i < 7; i++) tongue(L, x + rnd(-9, 9) * k, y, rnd(22, 32) * k, { vy: -rnd(170, 260) * k, life: rnd(360, 480), delay: rnd(0, 110) });
      for (let i = 0; i < (big ? 12 : 6); i++) ember(L, x + rnd(-16, 16) * k, y + rnd(-4, 6) * k, k * 0.9, { vy: -rnd(70, 160) * k, delay: rnd(40, 240) });
    });
  },
  // 접기: 아래 모서리부터 타들어 가며 빛나는 불의 선이 지나가고, 재와 연기가 오른다
  fold(c, els, d, o) {
    const mine = !!o.mine, ms = mine ? 900 : 720, L = c.layer;
    els.forEach((el, j) => {
      const p = now(el), w = p.w, sm = !mine;
      A.to(el, { y: p.y - 6 * c.k, r: p.r + (j ? 4 : -4), s: p.s * 0.97 }, { k: 40, c: 11 });
      later(j * 60, () => {
        if (!el.isConnected) return;
        FX.maskRun(el, IMG.burn, { ...BURN, ms, edge: IMG.edge, keep: true });
        glow(L, p.x, p.y + 0.4 * w, w * 0.5, '#FF6A14', { s0: 0.5, s1: 1.3, life: 300, o: 0.6 });
        const tick = FX.pace(sm ? 30 : 20);
        FX.follow(ms, (t, u, dt) => {
          if (!el.isConnected) return;
          for (let i = tick(dt); i > 0; i--) { // 타는 선을 따라
            const dd = u * 1.15 - 0.08, x = rnd(Math.max(0, 2 * dd - 1), Math.min(1, 2 * dd)), y = 1 - (2 * dd - x);
            if (y < 0 || y > 1) continue;
            const q = onCard(el, x * 100, y * 140);
            tongue(L, q.x, q.y, w * rnd(0.26, 0.42), { life: rnd(240, 360) });
            if (Math.random() < 0.55) ember(L, q.x, q.y, w / 90);
            if (Math.random() < 0.35) ash(L, q.x, q.y, w / 90);
            if (Math.random() < 0.07) smoke(L, q.x, q.y - 0.1 * w, w * 0.8);
          }
        });
        later(ms * 0.85, () => { for (let i = 0; i < (sm ? 3 : 6); i++) ash(L, p.x + rnd(-0.4, 0.4) * w, p.y + rnd(-0.6, 0.2) * w, w / 90, { delay: rnd(0, 120) }); });
      });
    });
    return ms + 80 + (els.length - 1) * 60;
  },
  // 올인: 불기둥이 치솟고 불의 고리가 퍼지며, 그 위로 작은 불사조가 날갯짓하고 흩어진다
  allin(c) {
    const L = c.layer, k = c.k, b = c.bet, x = b.x, y = b.y;
    warmUp();
    glow(L, x, y, 40 * k, '#FFB23A', { s0: 0.4, s1: 1.6, life: 420, o: 0.9 });
    FX.shock(L, x, y + 2 * k, 8 * k, 64 * k, '#FF7A1A', { w: 5 * k, life: 620, sq: 0.5 });
    FX.shock(L, x, y + 2 * k, 8 * k, 44 * k, '#FFD25A', { w: 3 * k, life: 520, sq: 0.5, delay: 90 });
    fireRing(L, x, y + 2 * k, 26 * k, 11 * k, 14, 17 * k, { long: 1.2 });
    const tick = FX.pace(14);
    FX.follow(900, (t, u, dt) => { // 불기둥
      for (let i = tick(dt); i > 0; i--) {
        const f = 1 - u * 0.6;
        tongue(L, x + rnd(-9, 9) * k * f, y, rnd(22, 34) * k * f, { vy: -rnd(260, 420) * k, vx: rnd(-20, 20) * k, life: rnd(380, 560), s1: 0.4, o: 0.95 });
        if (Math.random() < 0.6) tongue(L, x + rnd(-5, 5) * k, y - rnd(10, 40) * k, rnd(14, 20) * k * f, { color: pick(HOT), vy: -rnd(300, 460) * k, life: rnd(300, 440) });
        if (Math.random() < 0.5) ember(L, x + rnd(-12, 12) * k, y - rnd(0, 60) * k, k, { vy: -rnd(140, 300) * k, life: rnd(700, 1100) });
      }
    });
    later(260, () => bird(L, x, y - 58 * k, 0.72 * k, { life: 1000, up: 26 * k, flaps: 1, small: true }));
  },
  // 이기면: 테이블 가운데에서 불길이 터지고, 그 속에서 큰 불사조가 날개를 펼치며 솟아올라 두 번 날갯짓하고 불티로 흩어진다
  win(c) {
    const L = c.layer, a = c.at, M = c.M, k = c.k, R = c.area;
    warmUp();
    const pu = R ? Math.min(((R.x1 - R.x0) * 0.9) / 84, ((R.y1 - R.y0) * 1.1) / 112, 4.2 * k) : 1.5 * k * M;
    later(c.lag - 80, () => {
      glow(L, a.x, a.y, 30 * pu, '#FFB23A', { s0: 0.3, s1: 1.3, life: 520, o: 0.9 });
      FX.flash(L, a.x, a.y, 18 * pu, '#FFF2C0', { life: 360 });
      FX.shock(L, a.x, a.y + 8 * pu, 4 * pu, 46 * pu, '#FF7A1A', { w: 6 * k, life: 700, sq: 0.42 });
      FX.shock(L, a.x, a.y + 8 * pu, 4 * pu, 32 * pu, '#FFD25A', { w: 4 * k, life: 600, sq: 0.42, delay: 110 });
      fireRing(L, a.x, a.y + 8 * pu, 22 * pu, 9 * pu, 22, 7.5 * pu, { long: 1.4 });
      // 불사조가 솟기 전에 불길이 먼저 크게 일어난다
      for (let i = 0; i < 26; i++) tongue(L, a.x + rnd(-14, 14) * pu, a.y + rnd(0, 12) * pu, rnd(10, 16) * pu, { vy: -rnd(160, 320) * (pu / 2), life: rnd(380, 560), delay: rnd(0, 160) });
      if (!bird(L, a.x, a.y + 6 * pu, pu, { life: 1700, up: 26 * pu, flaps: 2 })) { // 그림이 아직이면 불기둥으로 대신
        for (let i = 0; i < 30; i++) tongue(L, a.x + rnd(-8, 8) * pu, a.y, rnd(10, 18) * pu, { vy: -rnd(240, 420) * (pu / 2), life: rnd(500, 700), delay: rnd(0, 500) });
      }
      for (let i = 0; i < (c.mine ? 26 : 18); i++) ember(L, a.x + rnd(-20, 20) * pu, a.y + rnd(-6, 10) * pu, pu / 2, { vy: -rnd(80, 220) * (pu / 2), delay: rnd(0, 500) });
    });
  },
  // 팟에서 칩이 날아갈 때: 칩마다 불티 한두 점
  fly: { lift: 0.24, cfg: { k: 140, c: 17 }, stagger: 24, land(c, p, i) { if (i % 2 === 0) { ember(c.layer, p.x, p.y, c.k * 0.8); if (i % 4 === 0) tongue(c.layer, p.x, p.y, 12 * c.k, { life: 220 }); } } },
};

/* ───────── 소리: 낮고 굵은 불소리 ───────── */
Snd.skin(ID, {
  deal: (t, I) => { I.hiss(t, 260, 1100, 0.7, 0.07, 0.26, 0.05, 'lowpass'); I.crackle(t + 0.06, 2, 0.16, 0.5); }, //  불덩이가 '후웅'
  land: (t, I) => { I.ignite(t, 0.75, 0.34); I.tone(t, 110, 70, 0.07, 0.16); }, //                              불이 '훅' 일었다 걷힌다
  flip: (t, I) => { I.ignite(t, 0.9, 0.24); I.tone(t, 96, 62, 0.08, 0.12); }, //                                  짧고 굵게 '확'
  allin: (t, I) => { I.rumble(t, 0.9, 0.9); I.roar(t + 0.02, 1.1, 1.0); I.whoosh(t + 0.24, 0.9, 0.5, true); I.ignite(t + 0.3, 0.8, 0.5); }, // 불기둥
  fold: (t, I) => { I.ignite(t, 0.7, 0.4); I.roar(t + 0.08, 0.9, 0.85); I.crackle(t + 0.1, 9, 0.7, 0.9); I.hiss(t + 0.72, 700, 240, 0.6, 0.05, 0.45, 0.1, 'lowpass'); }, // 확 붙어 타닥타닥 타들어 가고 재가 흩어진다
  win: (t, I) => {
    t += 0.04;
    I.rumble(t, 1, 1.2); I.ignite(t, 1.2, 0.6); I.roar(t + 0.05, 1.2, 1.4); // 불길이 크게 일고
    for (const d of [0.32, 0.62]) { I.hiss(t + d, 140, 700, 0.8, 0.16, 0.22, 0.03, 'lowpass'); I.tone(t + d, 70, 44, 0.14, 0.18); } // 날갯짓 '훠억' 두 번
    I.whoosh(t + 0.9, 0.7, 0.6); I.crackle(t + 1.0, 10, 0.8, 0.8); // 흩어지는 불티
  },
});

/* ───────── 모양 ───────── */
kitCss(ID, (u) =>
  // 뒷면: 칠한 그림 · 아래 불길 낱장(카드 너비 한 장, 여덟 칸) · 피어오르는 불티 · 가슴께가 숨 쉬듯 밝아진다
  '.card.dk-phoenix{--cb:url("' + u(IMG.back) + '") center/100% 100% no-repeat #2A0503}'
  + '.card.dk-phoenix .cf.back::after{content:"";position:absolute;inset:0;background:radial-gradient(ellipse 30% 22% at 50% 40%,rgba(255,214,140,.34),transparent 72%);animation:pxGlow 2.8s ease-in-out infinite;pointer-events:none}'
  + '.card.dk-phoenix .pxf{position:absolute;left:0;right:0;bottom:0;height:17.3%;pointer-events:none;mix-blend-mode:screen;background:url("' + u(IMG.strip) + '") 0 0/800% 100% no-repeat;animation:pxFl .72s step-end infinite}'
  + '.card.dk-phoenix .pxe{position:absolute;bottom:13%;width:2.4px;height:2.4px;border-radius:50%;background:#FFE7A0;box-shadow:0 0 3px 1.2px rgba(255,140,40,.85);opacity:0;animation:pxEm 2.6s linear infinite;pointer-events:none}'
  + '.card.dk-phoenix .pxe.e1{left:21%}.card.dk-phoenix .pxe.e2{left:58%;animation-delay:-.8s}.card.dk-phoenix .pxe.e3{left:79%;animation-delay:-1.5s;animation-duration:3.1s}.card.dk-phoenix .pxe.e4{left:38%;animation-delay:-2.1s;animation-duration:2.2s}'
  + '@keyframes pxFl{' + [0, 1, 2, 3, 4, 5, 6, 7].map((i) => i * 12.5 + '%{background-position:' + ((i * 100) / 7).toFixed(3) + '% 0}').join('') + '}'
  + '@keyframes pxEm{0%{transform:translate(0,0);opacity:0}12%{opacity:1}100%{transform:translate(7px,-78px) scale(.4);opacity:0}}'
  + '@keyframes pxGlow{0%,100%{opacity:.55}50%{opacity:1}}'
  + '.card.dk-phoenix.fl .cf::before{background:#FFB45A}'
  + '.card.dk-phoenix .cf.back{box-shadow:0 0 0 1.5px var(--cbe),0 0 12px 2px rgba(255,106,26,.5)}.card.dk-phoenix .cf.front{box-shadow:0 0 0 1.5px var(--ce),0 0 9px 1px rgba(255,138,31,.38)}'
  + '.card.dk-phoenix.deck .back{box-shadow:0 0 0 1.5px var(--cbe),0 5px 0 0 var(--cbs),0 5px 0 1.5px var(--cbe),0 0 14px 2px rgba(255,106,26,.5)}'
  // 테두리: 날개를 편 불사조(얼굴 자리는 비었다)가 천천히 숨 쉬고, 얼굴 둘레로 불 고리가 돈다
  + '.avf[data-set=phoenix]{--fw:0px;box-shadow:none}'
  + '.avf[data-set=phoenix]::before{inset:-28.6%;border-radius:0;background:url("' + u(IMG.avatar) + '") center/100% 100% no-repeat;-webkit-mask:none;mask:none;animation:pxAv 3.2s ease-in-out infinite}'
  + '.avf[data-set=phoenix] b{inset:-28.6%;background:url("' + u(IMG.ring) + '") center/100% 100% no-repeat;animation:avfSpin 7s linear infinite}'
  + '@keyframes pxAv{0%,100%{transform:scale(1)}50%{transform:scale(1.035)}}');
