// 월광 세트 (자수정 1,200, 6단계): 흰 진주빛 바탕에 은 두 줄 테 · 모서리 별 · 위아래 초승달, 가운데 잎 고리를 두른 둥근 창으로 달밤이 보인다 (tools/art/moon.py).
// 2026-12-16 사용자: "카드 가에 있는 장식들이 너무 지저분해" → 가장자리 넝쿨 뭉치를 걷어 냈다 (앞면은 테만).
// 같은 날 "월광은 카드 더 화려하게" → 가장자리는 깔끔하게 두고 가운데를: 뒷면은 창 둘레에 은 빛살과 달의 위상 여덟 고리(넋 둘이 그 고리를 따라 돈다),
// 앞면은 창 둘레에 은 빛살 · 초승달 달무리 · 반짝이는 별.
// 뒷면: 창 속으로 안개가 흐르고, 은빛 넋 둘이 창 둘레를 돌고, 진주빛이 훑는다.
// 나눠 줄 때 안개 속에서 흐릿하게 나타나 넋 하나를 데리고 오고, 뒤집으면 달빛이 비친다.
// 접으면 카드가 반투명해졌다가 은빛 연기가 되어 피어오르고 넋이 빠져나간다(사라지는 변신).
// 올인은 칩 위로 초승달이 뜨고 넋들이 솟아오르며, 이기면 테이블에 밤이 내리고 보름달이 떠올라 은빛 넋들이 테이블을 돌다가 이긴 사람에게 날아간다.
// 소리: 합창 같은 울림, 바람, 유리 하모니카. 테두리: 은 넝쿨 화환 + 둘레를 도는 넋 하나.
import * as A from '../anim.js';
import * as FX from '../fx.js';
import { Snd } from '../sound.js';
import { ART, MOVE, CHEER, flash, sheen, faceFade, later } from '../decks.js';
import { SETS } from '../sets.js';
import { kitCss, pick, now, rays, rgba } from './kit.js';

const ID = 'moon', D = 'sets/moon/';
const IMG = { back: D + 'back.webp', moon: D + 'moon.webp', spirit: D + 'spirit.webp', mist: D + 'mist.webp', ring: D + 'ring.webp' };
const SIL = ['#FFFFFF', '#E6EAF4', '#C9D0E2', '#DDE6FF'], NIGHT = '#1C2340';
const { rnd, P2, SP } = FX;
let warm = false;
function warmUp() { if (warm || typeof document === 'undefined') return; warm = true; FX.preload([[IMG.moon], [IMG.spirit], [IMG.mist]]); }

const BACK = '<i class="mnw"><b></b></i><i class="mns"><i></i><i></i></i>';
const prev = ART[ID] || {};
ART[ID] = { get back() { warmUp(); return BACK; }, front: prev.front || '' };

// 안개 뭉치 (은빛, 보통 그리기 — 밝은 바탕에서도 보인다)
const mist = (L, x, y, r, o) => FX.spawn(L, { sp: SP.smoke(Math.floor(rnd(0, 3))), color: o?.color || '#EEF2FA', x, y, vx: o?.vx ?? rnd(-20, 20), vy: o?.vy ?? rnd(-30, -6), drag: o?.drag ?? 0.8, s: r * (o?.s0 ?? 0.6), s1: r * (o?.s1 ?? 1.5), r: rnd(0, P2), vr: rnd(-0.6, 0.6), o: o?.o ?? 0.55, fi: o?.fi ?? 0.15, fo: o?.fo ?? 0.45, life: o?.life ?? rnd(700, 1100), delay: o?.delay, blend: 'source-over', z: o?.z ?? 3 });
const glow = (L, x, y, r, color, o) => FX.spawn(L, { sp: SP.glow, color, x, y, s: r * (o?.s0 ?? 0.6), s1: r * (o?.s1 ?? 1.6), se: 'out3', o: o?.o ?? 0.8, fi: 0.03, fo: o?.fo ?? 0.3, life: o?.life ?? 460, delay: o?.delay, blend: o?.blend || 'lighter', z: o?.z ?? 1 });
const spark = (L, x, y, k, o) => {
  const vx = o?.vx ?? rnd(-50, 50) * k, vy = o?.vy ?? rnd(-90, -10) * k, s = rnd(8, 14) * k, r = rnd(0, P2), life = o?.life ?? rnd(500, 800);
  FX.spawn(L, { sp: SP.star, color: '#B8C2DC', x, y, vx, vy, drag: 2.4, s, s1: s * 0.2, r, vr: 1.5, life, delay: o?.delay, fi: 0.05, fo: 0.5, o: 0.9, blend: 'source-over', z: 6 });
  FX.spawn(L, { sp: SP.star, color: '#FFFFFF', x, y, vx, vy, drag: 2.4, s: s * 0.55, s1: s * 0.1, r, vr: 1.5, life, delay: o?.delay, fi: 0.05, fo: 0.5, o: 1, blend: 'lighter', z: 7, flick: 0.3 });
};
// 은빛 넋 하나: 빛나는 머리가 path(u) → {x, y} 를 따라 날고, 지나온 자리를 따라 가늘어지는 꼬리가 흐른다 (도깨비불처럼)
function spirit(L, life, path, o) {
  const sz = o?.size || 26, hist = [];
  let last = -1e9;
  return FX.draw(L, life, (g, u) => {
    const T = u * life, p = path(u), al = (u < 0.12 ? u / 0.12 : u > 0.82 ? (1 - u) / 0.18 : 1) * (o?.o ?? 0.95);
    if (T - last >= 20) { hist.push([p.x, p.y]); last = T; if (hist.length > 14) hist.shift(); } else hist[hist.length - 1] = [p.x, p.y];
    const n = hist.length;
    if (n > 2) { // 꼬리: 지나온 길을 따라 가늘어지는 빛 띠
      const lf = [], rt = [];
      for (let i = 0; i < n; i++) {
        const a = hist[Math.max(0, i - 1)], b = hist[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], dl = Math.hypot(dx, dy) || 1, w = sz * 0.3 * Math.pow(i / (n - 1), 1.2);
        lf.push([hist[i][0] - (dy / dl) * w, hist[i][1] + (dx / dl) * w]); rt.push([hist[i][0] + (dy / dl) * w, hist[i][1] - (dx / dl) * w]);
      }
      const gr = g.createLinearGradient(hist[0][0], hist[0][1], p.x, p.y); gr.addColorStop(0, 'rgba(221,230,255,0)'); gr.addColorStop(1, rgba('#F2F5FF', al * 0.7));
      g.fillStyle = gr; g.beginPath(); g.moveTo(lf[0][0], lf[0][1]);
      for (let i = 1; i < n; i++) g.lineTo(lf[i][0], lf[i][1]);
      for (let i = n - 1; i >= 0; i--) g.lineTo(rt[i][0], rt[i][1]);
      g.closePath(); g.fill();
    }
    const R = sz * 0.55, hg = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, R); // 머리
    hg.addColorStop(0, rgba('#FFFFFF', al)); hg.addColorStop(0.32, rgba('#E8EEFF', al * 0.85)); hg.addColorStop(1, 'rgba(210,222,255,0)');
    g.fillStyle = hg; g.fillRect(p.x - R, p.y - R, 2 * R, 2 * R);
  }, { z: o?.z ?? 6, delay: o?.delay, blend: o?.blend || 'screen' });
}
// 초승달 하나 (그리기): r 반지름, 0~1 크기 e
function crescent(g, x, y, r, a) {
  g.save(); g.globalAlpha = a;
  const hg = g.createRadialGradient(x, y, 0, x, y, r * 2.4); hg.addColorStop(0, 'rgba(230,238,255,.55)'); hg.addColorStop(1, 'rgba(230,238,255,0)'); g.fillStyle = hg; g.fillRect(x - r * 2.4, y - r * 2.4, r * 4.8, r * 4.8);
  g.beginPath(); g.arc(x, y, r, 0, P2); g.moveTo(x + r * 0.45 + r * 0.84, y - r * 0.28); g.arc(x + r * 0.45, y - r * 0.28, r * 0.84, 0, P2, true);
  const cg = g.createLinearGradient(x - r, y - r, x + r, y + r); cg.addColorStop(0, '#FFFFFF'); cg.addColorStop(0.6, '#DCE2F0'); cg.addColorStop(1, '#AEB6CC');
  g.fillStyle = cg; g.fill('evenodd'); g.restore();
}

MOVE[ID] = {
  // 안개 속에서 흐릿하게 나타난다: 날아오는 동안 또렷해지고, 은빛 넋 하나가 곁을 따라오다 떠난다
  deal(el, t, c) {
    warmUp();
    const L = c.layer, w = c.w, sm = c.small, k = w / 100;
    A.set(el, { r: t.r - c.d * 120, o: 0.15 });
    A.fade(el, 1, sm ? 360 : 520);
    let done = false;
    if (L && !c.plain) {
      const tick = FX.pace(sm ? 60 : 34);
      FX.follow(700, (ms, u, dt) => { if (done || !el.isConnected) return; const s = A.st(el); for (let i = tick(dt); i > 0; i--) mist(L, s.x + rnd(-0.3, 0.3) * w, s.y + rnd(-0.3, 0.3) * w, w * 0.75, { o: 0.4, life: rnd(500, 800), vy: rnd(-20, 0) }); });
      if (!sm) {
        const ph = rnd(0, P2);
        spirit(L, 1100, (u) => { const s = el.isConnected ? A.st(el) : { x: t.x, y: t.y }, a = ph + u * 9, rr = w * (0.75 + 0.2 * u); return { x: s.x + Math.cos(a) * rr, y: s.y + Math.sin(a) * rr * 0.6 - u * u * w * 1.6 }; }, { size: 30 * k });
      }
    }
    const p = A.fly(el, { x: t.x, y: t.y, s: t.s }, { cfg: { k: 120, c: 17 }, lift: 0.2, bounce: -0.4 * t.s,
      onLand: () => {
        done = true;
        if (!sm && !c.mute) Snd.card(ID, 'land');
        if (!L || c.plain) return;
        sheen(el);
        FX.shock(L, t.x, t.y, 0.25 * w, (sm ? 1 : 1.4) * w, '#E6EAF4', { w: 2 * k, life: 520 });
        for (let i = 0; i < (sm ? 2 : 5); i++) { const a = (i / 5) * P2; mist(L, t.x + Math.cos(a) * 0.3 * w, t.y + Math.sin(a) * 0.3 * w, w * 0.8, { vx: Math.cos(a) * 40 * k, vy: Math.sin(a) * 30 * k - 10, o: 0.5, life: 800 }); }
        for (let i = 0; i < (sm ? 1 : 3); i++) spark(L, t.x + rnd(-0.4, 0.4) * w, t.y + rnd(-0.5, 0.3) * w, k);
      } });
    A.to(el, { r: t.r }, { k: 70, c: 12 });
    return p;
  },
  // 뒤집으면 달빛이 비친다 (은빛 번쩍 + 안개 한 숨 + 반짝)
  flip(el, c) {
    flash(el); sheen(el);
    A.kick(el, { s: 1.1 * c.k });
    if (!c.plain && c.layer) {
      const L = c.layer, k = c.w / 100;
      glow(L, c.x, c.y, 0.8 * c.w, '#DDE6FF', { o: 0.45, life: 420 });
      mist(L, c.x, c.y + 0.3 * c.w, c.w, { o: 0.45, life: 700 });
      for (let i = 0; i < (c.small ? 2 : 4); i++) spark(L, c.x + rnd(-0.45, 0.45) * c.w, c.y + rnd(-0.6, 0.6) * c.w, k);
    }
    return A.to(el, { ry: 180 }, { k: 190, c: 18 });
  },
};
CHEER[ID] = (el, c) => {
  flash(el); sheen(el);
  A.kick(el, { y: -9 * c.w, s: 1.9 * c.k });
  if (!c.layer) return;
  const L = c.layer, k = c.w / 100, ph = rnd(0, P2);
  FX.shock(L, c.x, c.y, 0.3 * c.w, 1.8 * c.w, '#E6EAF4', { w: 3 * k, life: 560 });
  for (let i = 0; i < 2; i++) spirit(L, 1100, (u) => { const a = ph + i * Math.PI + u * 8; return { x: c.x + Math.cos(a) * c.w * 0.9, y: c.y + Math.sin(a) * c.w * 0.55 - u * c.w * 0.8 }; }, { size: 34 * k });
  for (let i = 0; i < 8; i++) spark(L, c.x + rnd(-0.5, 0.5) * c.w, c.y + rnd(-0.6, 0.4) * c.w, k, { vy: -rnd(40, 160) * k });
};

const q = (c) => c.quick || FX.FXT.f || 1;
SETS[ID] = {
  tint: '#C9D0E2',
  // 체크: 캐릭터에게서 넋 하나가 흔들흔들 피어오른다
  check(c) {
    const L = c.layer, k = c.k, x = c.at.x, y = c.at.y, ph = rnd(0, P2);
    spirit(L, 1000, (u) => ({ x: x + Math.sin(ph + u * 7) * 10 * k, y: y - 10 * k - u * 60 * k }), { size: 26 * k });
    Snd.at(0, (t, I) => { I.voice(t, 523, 0.8, 0.35, 'u'); I.chime(t + 0.1, 2093, 0.4, 0.8); });
  },
  // 걸기: 칩 둘레로 안개가 휘돌고, 칩 위에 작은 초승달이 반짝 뜬다
  bet(c, big) {
    const L = c.layer, k = c.k, b = c.bet, n = big ? 9 : 6, R0 = (big ? 46 : 36) * k;
    Snd.at(0, (t, I) => { I.whoosh(t, 0.35, 0.6, true); I.shimmer(t + 0.15, [1319, 1568, 1976], 0.8, 0.6); I.chime(t + 0.42, 2637, 0.5, 0.9); });
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * P2, sp = rnd(3, 4.4);
      FX.spawn(L, { sp: SP.smoke(i % 3), color: '#EEF2FA', x: b.x, y: b.y, s: 22 * k, s1: 34 * k, r: rnd(0, P2), vr: 1, o: 0.5, fi: 0.2, fo: 0.55, life: 760, blend: 'source-over', z: 3,
        on: (p, u) => { const a = a0 + sp * u, e = 1 - 0.55 * u; p.x = b.x + Math.cos(a) * R0 * e; p.y = b.y + Math.sin(a) * R0 * e * 0.55 - u * 8 * k; } });
    }
    FX.draw(L, 760, (g, u) => { const e = Math.min(1, Math.max(0, (u - 0.25) / 0.3)); if (e > 0) crescent(g, b.x, b.y - (16 + 10 * e) * k, (big ? 9 : 7) * k * (0.6 + 0.4 * e), Math.min(1, e) * (u > 0.75 ? (1 - u) / 0.25 : 1)); }, { z: 6, delay: 120 });
    later(420, () => spark(L, b.x + 8 * k, b.y - 30 * k, k * 0.9, { vx: 0, vy: -20 * k }));
  },
  // 접기: 카드가 반투명해지며 은빛으로 빛나다가, 은빛 연기가 되어 피어오르고 넋이 빠져나간다
  fold(c, els, d, o) {
    const L = c.layer, mine = !!o.mine;
    els.forEach((el, j) => later(j * 80, () => {
      if (!el.isConnected) return;
      const p = now(el), k = Math.max(0.6, p.w / 100), w = p.w;
      flash(el);
      A.fade(el, 0.35, 220);
      glow(L, p.x, p.y, 0.9 * w, '#E6EAF4', { o: 0.55, life: 360, z: 2 });
      later(200, () => {
        if (!el.isConnected) return;
        A.to(el, { y: p.y - 0.4 * w, s: p.s * 1.04 }, { k: 30, c: 10 });
        A.fade(el, 0, 380);
        const tick = FX.pace(mine ? 22 : 34);
        FX.follow(420, (ms, u, dt) => {
          if (!el.isConnected) return;
          const s = A.st(el);
          for (let i = tick(dt); i > 0; i--) mist(L, s.x + rnd(-0.45, 0.45) * w, s.y + rnd(-0.6, 0.6) * w, w * 0.9, { o: 0.6, vy: -rnd(30, 70) * k, life: rnd(700, 1000), s1: 1.8 });
        });
        if (j === 0) { const ph = rnd(-0.5, 0.5); spirit(L, mine ? 1100 : 900, (u) => ({ x: p.x + Math.sin(ph + u * 6) * 0.3 * w, y: p.y - u * (mine ? 2.4 : 1.8) * w }), { size: (mine ? 40 : 28) * k }); }
        for (let i = 0; i < (mine ? 4 : 2); i++) spark(L, p.x + rnd(-0.4, 0.4) * w, p.y + rnd(-0.5, 0.5) * w, k);
      });
    }));
    return 640 + (els.length - 1) * 80;
  },
  // 올인: 칩 위로 초승달이 떠오르고, 은빛 빛기둥 속으로 넋들이 감돌며 솟고, 안개가 퍼진다
  allin(c) {
    const L = c.layer, k = c.k, b = c.bet;
    warmUp();
    Snd.at(0, (t, I) => { I.voice(t, 262, 1.4, 0.7, 'a'); I.voice(t, 392, 1.4, 0.55, 'a'); I.voice(t + 0.1, 523, 1.3, 0.45, 'u'); I.whoosh(t, 0.6, 1.1, true); I.shimmer(t + 0.3, [1047, 1319, 1568, 2093], 1.2, 0.9); I.chime(t + 0.55, 2637, 0.8, 1.2); });
    FX.draw(L, 1300, (g, u) => { // 빛기둥
      const a = (u < 0.2 ? u / 0.2 : u > 0.7 ? (1 - u) / 0.3 : 1) * 0.55, w = 34 * k, h = 150 * k, gr = g.createLinearGradient(0, b.y - h, 0, b.y);
      gr.addColorStop(0, 'rgba(220,230,255,0)'); gr.addColorStop(0.6, rgba('#DDE6FF', a)); gr.addColorStop(1, rgba('#FFFFFF', a));
      g.fillStyle = gr; g.beginPath(); g.moveTo(b.x - w * 0.5, b.y); g.lineTo(b.x - w, b.y - h); g.lineTo(b.x + w, b.y - h); g.lineTo(b.x + w * 0.5, b.y); g.closePath(); g.fill();
    }, { z: 1, blend: 'screen' });
    FX.draw(L, 1300, (g, u) => { const e = 1 - Math.pow(1 - Math.min(1, u / 0.4), 3); crescent(g, b.x, b.y - (20 + 40 * e) * k, 16 * k * (0.5 + 0.5 * e), u > 0.75 ? (1 - u) / 0.25 : Math.min(1, u / 0.1)); }, { z: 6 });
    for (let i = 0; i < 4; i++) { const ph = (i / 4) * P2; spirit(L, 1200, (u) => ({ x: b.x + Math.cos(ph + u * 7) * 26 * k * (1 - 0.4 * u), y: b.y - u * 120 * k + Math.sin(ph + u * 7) * 8 * k }), { size: 26 * k, delay: i * 60 }); }
    for (let i = 0; i < 10; i++) { const a = (i / 10) * P2; mist(L, b.x + Math.cos(a) * 10 * k, b.y + Math.sin(a) * 6 * k, 40 * k, { vx: Math.cos(a) * 90 * k, vy: Math.sin(a) * 50 * k, drag: 1.6, o: 0.5, life: 1000, s1: 2 }); }
    later(500, () => { FX.shock(L, b.x, b.y, 6 * k, 70 * k, '#E6EAF4', { w: 3 * k, life: 620, sq: 0.55 }); for (let i = 0; i < 8; i++) spark(L, b.x + rnd(-20, 20) * k, b.y - rnd(20, 90) * k, k); });
  },
  // 이기면: 테이블에 밤이 내리고, 보름달이 떠오르고, 안개가 흐르고, 은빛 넋들이 테이블을 한 바퀴 돌다가 이긴 사람에게 날아든다
  win(c) {
    const L = c.layer, a = c.at, k = c.k, R = c.area || { x0: a.x - 160 * k, x1: a.x + 160 * k, y0: a.y - 220 * k, y1: a.y + 220 * k }, Q = q(c);
    warmUp();
    const W = R.x1 - R.x0, H = R.y1 - R.y0, cx = (R.x0 + R.x1) / 2, cy = (R.y0 + R.y1) / 2, life = 2600 / Q, MO = FX.art(IMG.moon), MI = FX.art(IMG.mist);
    const to = c.bet || a, mr = Math.min(W, H) * (c.mine ? 0.24 : 0.21);
    later(c.lag - 80, () => {
      FX.draw(L, life, (g, u) => { // 밤이 내린다 (펠트 가운데가 가장 어둡고 가장자리로 갈수록 옅어진다)
        const al = (u < 0.15 ? u / 0.15 : u > 0.8 ? (1 - u) / 0.2 : 1) * 0.36;
        g.save(); g.translate(cx, cy); g.scale(W * 0.5, H * 0.5);
        const ng = g.createRadialGradient(0, 0, 0, 0, 0, 1); ng.addColorStop(0, rgba(NIGHT, al)); ng.addColorStop(0.7, rgba(NIGHT, al * 0.75)); ng.addColorStop(1, rgba(NIGHT, 0));
        g.fillStyle = ng; g.fillRect(-1, -1, 2, 2); g.restore();
      }, { z: 0, blend: 'source-over' });
      FX.draw(L, life, (g, u) => { // 보름달이 떠오른다 + 달무리
        if (!MO.ok) return;
        const e = 1 - Math.pow(1 - Math.min(1, u / 0.45), 3), y = R.y1 - (R.y1 - (R.y0 + H * 0.35)) * e, al = u > 0.82 ? (1 - u) / 0.18 : Math.min(1, u / 0.1);
        const hg = g.createRadialGradient(cx, y, mr * 0.8, cx, y, mr * 2.6); hg.addColorStop(0, rgba('#DDE6FF', 0.5 * al)); hg.addColorStop(1, 'rgba(221,230,255,0)');
        g.fillStyle = hg; g.fillRect(cx - mr * 2.6, y - mr * 2.6, mr * 5.2, mr * 5.2);
        g.globalAlpha = al; g.drawImage(MO.cv, cx - mr, y - mr, 2 * mr, 2 * mr); g.globalAlpha = 1;
      }, { z: 2, blend: 'screen' });
      rays(L, cx, R.y0 + H * 0.35, mr * 3, { n: 16, colors: ['rgba(221,230,255,.4)'], life: life * 0.8, spin: 0.15, width: 0.05, delay: 500 / Q });
      FX.draw(L, life, (g, u) => { // 안개가 흐른다 (두 겹)
        if (!MI.ok) return;
        const al = (u < 0.2 ? u / 0.2 : u > 0.75 ? (1 - u) / 0.25 : 1);
        for (const [yy, sp, o, hh] of [[R.y0 + H * 0.72, 0.35, 0.55, H * 0.3], [R.y0 + H * 0.5, -0.25, 0.35, H * 0.22]]) {
          const off = ((u * sp) % 1 + 1) % 1, ww = W * 1.3;
          g.globalAlpha = al * o;
          for (let i = -1; i <= 1; i++) g.drawImage(MI.cv, R.x0 - W * 0.15 + (i + off) * ww, yy - hh / 2, ww, hh);
        }
        g.globalAlpha = 1;
      }, { z: 3, blend: 'screen' });
      // 넋들: 테이블을 한 바퀴 돌고 이긴 사람에게
      const n = c.mine ? 8 : 6, T1 = 0.68;
      for (let i = 0; i < n; i++) {
        const ph = (i / n) * P2;
        spirit(L, life * 0.9, (u) => {
          if (u < T1) { const an = ph + (u / T1) * P2 * 0.95; return { x: cx + Math.cos(an) * W * 0.4, y: cy + Math.sin(an) * H * 0.32 }; }
          const an = ph + P2 * 0.95, sx = cx + Math.cos(an) * W * 0.4, sy = cy + Math.sin(an) * H * 0.32, e = (u - T1) / (1 - T1), ee = e * e * (3 - 2 * e);
          return { x: sx + (to.x - sx) * ee, y: sy + (to.y - sy) * ee - Math.sin(Math.PI * e) * 40 * k };
        }, { size: 46 * k, delay: (200 + i * 40) / Q, o: 1 });
      }
      later(life * 0.85, () => { glow(L, to.x, to.y, 60 * k, '#DDE6FF', { o: 0.7, life: 420 }); for (let i = 0; i < (c.mine ? 14 : 9); i++) spark(L, to.x + rnd(-24, 24) * k, to.y + rnd(-20, 10) * k, k * 1.1, { vy: -rnd(60, 200) * k }); });
    });
  },
  fly: { lift: 0.22, cfg: { k: 130, c: 16 }, stagger: 26, land(c, p, i) { if (i % 2 === 0) mist(c.layer, p.x, p.y, 26 * c.k, { o: 0.4, life: 600 }); if (i % 3 === 0) spark(c.layer, p.x, p.y, c.k * 0.8, { vy: -40 * c.k }); } },
};

Snd.skin(ID, {
  deal: (t, I) => { I.whoosh(t, 0.4, 0.4, true); I.hiss(t, 1600, 600, 0.5, 0.03, 0.4, 0.15, 'lowpass'); }, // 바람
  land: (t, I) => { I.chime(t, 1568, 0.55, 1.1); I.chime(t + 0.04, 2349, 0.35, 0.9); I.tone(t, 131, 110, 0.05, 0.3, 'triangle'); },
  flip: (t, I) => { I.shimmer(t, [1319, 1760, 2093], 0.7, 0.7); I.chime(t + 0.05, 2637, 0.4, 0.8); },
  fold: (t, I) => { I.whoosh(t + 0.1, 0.5, 0.7, true); I.voice(t + 0.15, 659, 0.7, 0.3, 'u'); I.shimmer(t + 0.2, [1568, 1319, 1047], 0.8, 0.6); }, // 연기가 되어 흩어진다
  win: (t, I) => {
    t += 0.1;
    I.whoosh(t, 0.7, 1.4, true); I.hiss(t, 900, 400, 0.6, 0.05, 2.2, 0.6, 'lowpass'); // 밤바람
    [[262, 'a', 0.8], [330, 'a', 0.65], [392, 'a', 0.6], [523, 'u', 0.5]].forEach(([f, v, a], i) => I.voice(t + 0.15 + i * 0.05, f, 2.1, a, v)); // 합창
    I.shimmer(t + 0.3, [1047, 1319, 1568, 2093], 2, 1); // 유리 하모니카
    [1568, 2093, 2637, 3136].forEach((f, i) => I.chime(t + 0.6 + i * 0.16, f, 0.7, 1.4));
    I.rumble(t + 0.2, 0.5, 1.6);
  },
});

kitCss(ID, (u) =>
  '.card.dk-moon{--cb:url("' + u(IMG.back) + '") center/100% 100% no-repeat #EEF0F6}'
  // 창 속 안개: 둥근 창 자리에 맞춘 상자 안에서 이어진 안개 그림이 천천히 흐른다
  + '.card.dk-moon .mnw{position:absolute;left:29.4%;top:35.3%;width:41.2%;aspect-ratio:1;border-radius:50%;overflow:hidden;pointer-events:none}'
  + '.card.dk-moon .mnw b{position:absolute;left:0;top:34%;width:300%;height:60%;background:url("' + u(IMG.mist) + '") 0 0/33.3333% 100% repeat-x;opacity:.6;animation:mnMist 16s linear infinite}'
  + '.card.dk-moon .mnw::after{content:"";position:absolute;inset:0;background:radial-gradient(circle at 63% 34%,rgba(230,238,255,.55),rgba(230,238,255,0) 34%);animation:mnGlow 4s ease-in-out infinite}'
  // 은빛 넋 둘: 창 둘레를 돈다 (상자가 돌면 넋도 가는 쪽을 본다)
  + '.card.dk-moon .mns{position:absolute;left:50%;top:50%;width:0;height:0;animation:mnOrb 11s linear infinite;pointer-events:none;z-index:1}'
  + '.card.dk-moon .mns i{position:absolute;left:0;top:0;transform:translateY(-31px)}.card.dk-moon .mns i+i{transform:rotate(180deg) translateY(-31px)}'
  + '.card.dk-moon .mns i::before{content:"";position:absolute;left:-5px;top:-11px;width:10px;height:20px;background:url("' + u(IMG.spirit) + '") center/100% 100% no-repeat;transform:rotate(90deg);animation:mnFlick 2.6s ease-in-out infinite;filter:drop-shadow(0 0 1.5px rgba(90,110,170,.95)) drop-shadow(0 0 3px rgba(150,170,230,.8))}'
  + '.card.dk-moon .mns i+i::before{animation-delay:-1.3s}'
  // 진주빛이 훑고 지나간다
  + '.card.dk-moon .cf.back::after{content:"";position:absolute;inset:-10% -70%;background:linear-gradient(110deg,transparent 38%,rgba(255,214,240,.32) 45%,rgba(210,232,255,.4) 50%,rgba(214,255,240,.3) 55%,transparent 62%);transform:translateX(-62%);animation:sheen 5.6s ease-in-out infinite;pointer-events:none;z-index:2}'
  + '.card.dk-moon .cf.back{box-shadow:0 0 0 1.5px #AEB6CC,0 0 12px 2px rgba(200,212,240,.55)}.card.dk-moon .cf.front{box-shadow:0 0 0 1.5px var(--ce),0 0 8px 1px rgba(200,212,240,.45)}'
  + '.card.dk-moon.deck .back{box-shadow:0 0 0 1.5px #AEB6CC,0 5px 0 0 var(--cbs),0 5px 0 1.5px #AEB6CC,0 0 14px 2px rgba(200,212,240,.55)}'
  + '.card.dk-moon.fl .cf::before{background:#F4F6FF}'
  + '@keyframes mnMist{to{transform:translateX(-33.3333%)}}@keyframes mnOrb{to{transform:rotate(360deg)}}'
  + '@keyframes mnFlick{0%,100%{opacity:.55}50%{opacity:1}}@keyframes mnGlow{0%,100%{opacity:.6}50%{opacity:1}}'
  // 테두리: 은 넝쿨 화환이 천천히 돌고, 넋 하나가 둘레를 돈다
  + '.avf[data-set=moon]{--fw:0px;box-shadow:none}'
  + '.avf[data-set=moon]::before{inset:-27%;border-radius:0;background:url("' + u(IMG.ring) + '") center/100% 100% no-repeat;-webkit-mask:none;mask:none;animation:avfSpin 40s linear infinite;filter:drop-shadow(0 0 calc(4px*var(--k)) rgba(200,212,240,.8))}'
  + '.avf[data-set=moon] b{inset:calc(-9px*var(--k));animation:avfSpin 6s linear infinite}'
  + '.avf[data-set=moon] b::after{display:none}'
  + '.avf[data-set=moon] b::before{left:50%;top:0;width:calc(8px*var(--k));height:calc(16px*var(--k));transform:translate(-50%,-50%) rotate(90deg);background:url("' + u(IMG.spirit) + '") center/100% 100% no-repeat;filter:drop-shadow(0 0 2px #fff)}'
  + '.avf[data-set=moon]::after{display:none}');
