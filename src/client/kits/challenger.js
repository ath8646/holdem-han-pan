// 챌린저 리그 세트 (리그 7단계, 가장 높은 리그): 별이 가득한 성운, 가운데에서 비스듬히 누운 은하가 천천히 돈다 (tools/art/challenger.py).
// 나눠 줄 때 혜성이 되어 날아오고, 뒤집으면 별빛이 피고, 체크하면 별자리가 그려진다.
// 걸면 별가루가 소용돌이치며 칩으로 빨려 들고, 접으면 카드가 빛의 점이 되어 혜성처럼 날아가 버린다.
// 올인은 초신성 폭발, 이기면 테이블 위로 오로라 커튼이 일렁이고 유성우가 쏟아지며 팟에서 은하가 돌다가 별로 흩어진다.
// 테두리: 별이 박힌 성운 고리가 돌고, 작은 별 하나가 둘레를 돈다. 소리: 넓게 울리는 우주의 화음과 유성 소리.
import * as A from '../anim.js';
import * as FX from '../fx.js';
import { Snd } from '../sound.js';
import { ART, MOVE, CHEER, flash, sheen, faceFade, later } from '../decks.js';
import { SETS } from '../sets.js';
import { MARKS } from '../themes.js';
import { kitCss, pick, now, comet, rays, rgba } from './kit.js';

const ID = 'lg_challenger', D = 'sets/lg_challenger/';
const IMG = { back: D + 'back.webp', galaxy: D + 'galaxy.webp', aurora: D + 'aurora.webp', ring: D + 'ring.webp' };
const CY = '#7CF2FF', VI = '#B9A6FF', MT = '#7CFFD4', PK = '#FFB3EE', COL = [CY, VI, MT, PK, CY, VI];
const { rnd, P2, SP } = FX;
let warm = false;
function warmUp() { if (warm || typeof document === 'undefined') return; warm = true; FX.preload([[IMG.galaxy], [IMG.aurora]]); }

// 뒷면: 은하(돈다) + 가운데 메달(리그 문양) + 유성 + 반짝이는 별
const MEDAL = '<svg class="art" viewBox="0 0 100 140" aria-hidden="true"><circle cx="50" cy="69" r="17" fill="#0B1233" fill-opacity=".62" stroke="url(#gAur)" stroke-width="1.6"/>'
  + '<circle cx="50" cy="69" r="14.2" fill="none" stroke="#9FB3FF" stroke-opacity=".45" stroke-width=".5"/>'
  + '<g transform="translate(50 70) scale(.47) translate(-32 -32)" fill="none" stroke-linejoin="round" stroke-linecap="round">'
  + '<g stroke="#7CF2FF" stroke-opacity=".35" stroke-width="7">' + MARKS[7] + '</g><g stroke="#EAF8FF" stroke-width="3.2">' + MARKS[7] + '</g></g></svg>';
const BACK = '<i class="cgx"></i>' + MEDAL + '<i class="ss"></i>' + [1, 2, 3].map((i) => '<i class="tw t' + i + '"></i>').join('');
const prev = ART[ID] || {};
ART[ID] = { get back() { warmUp(); return BACK; }, front: prev.front || '' };

// 작은 별: 색 있는 별(보통 그리기) + 흰 속(더하기). 밝은 바탕에서도 색이 남는다.
function star(L, x, y, k, o) {
  const vx = o?.vx ?? rnd(-80, 80) * k, vy = o?.vy ?? rnd(-100, 40) * k, s = (o?.s ?? rnd(9, 16)) * k, life = o?.life ?? rnd(500, 850), r = rnd(0, P2), vr = rnd(-2, 2), col = o?.color || pick(COL);
  FX.spawn(L, { sp: SP.star, color: col, x, y, vx, vy, drag: o?.drag ?? 2.2, ay: o?.ay ?? 0, s, s1: s * 0.2, r, vr, life, delay: o?.delay, fi: 0.05, fo: 0.5, o: 0.95, blend: 'source-over', z: 6 });
  FX.spawn(L, { sp: SP.star, color: '#FFFFFF', x, y, vx, vy, drag: o?.drag ?? 2.2, ay: o?.ay ?? 0, s: s * 0.55, s1: s * 0.1, r, vr, life, delay: o?.delay, fi: 0.05, fo: 0.5, o: 0.9, blend: 'lighter', z: 7, flick: 0.3 });
}
const dust = (L, x, y, k, o) => FX.spawn(L, { sp: SP.dot, color: o?.color || pick(COL), x: x + rnd(-3, 3) * k, y: y + rnd(-3, 3) * k, vx: rnd(-20, 20) * k, vy: rnd(-30, 10) * k, drag: 1.5, s: rnd(2.5, 5) * k, s1: 0.5 * k, life: rnd(380, 700), delay: o?.delay, fi: 0.05, fo: 0.4, o: 0.95, blend: 'lighter', z: 5, flick: 0.4 });
const glow = (L, x, y, r, color, o) => FX.spawn(L, { sp: SP.glow, color, x, y, s: r * (o?.s0 ?? 0.6), s1: r * (o?.s1 ?? 1.6), se: 'out3', o: o?.o ?? 0.8, fi: 0.03, fo: o?.fo ?? 0.3, life: o?.life ?? 460, delay: o?.delay, blend: o?.blend || 'lighter', z: o?.z ?? 1 });
// 네 갈래 빛 별 하나 (그리기)
function spike(g, x, y, R, col, a) {
  g.globalAlpha = a;
  for (const [ang, l] of [[0, 1], [Math.PI / 2, 1], [Math.PI / 4, 0.45], [-Math.PI / 4, 0.45]]) {
    const dx = Math.cos(ang) * R * l, dy = Math.sin(ang) * R * l, gr = g.createLinearGradient(x - dx, y - dy, x + dx, y + dy);
    gr.addColorStop(0, rgba(col, 0)); gr.addColorStop(0.5, '#FFFFFF'); gr.addColorStop(1, rgba(col, 0));
    g.strokeStyle = gr; g.lineWidth = Math.max(1, R * 0.09); g.beginPath(); g.moveTo(x - dx, y - dy); g.lineTo(x + dx, y + dy); g.stroke();
  }
  const rg = g.createRadialGradient(x, y, 0, x, y, R * 0.4); rg.addColorStop(0, '#FFFFFF'); rg.addColorStop(0.4, rgba(col, 0.8)); rg.addColorStop(1, rgba(col, 0));
  g.fillStyle = rg; g.fillRect(x - R * 0.4, y - R * 0.4, R * 0.8, R * 0.8);
  g.globalAlpha = 1;
}

MOVE[ID] = {
  // 혜성이 되어 날아온다: 머리 빛 + 긴 꼬리 + 떨어지는 별가루, 내려앉으면 별빛이 핀다
  deal(el, t, c) {
    warmUp();
    A.set(el, { r: t.r - c.d * 420 });
    const L = c.layer, w = c.w, sm = c.small;
    let done = false;
    if (L && !c.plain) {
      const tick = FX.pace(sm ? 30 : 16), tail = [];
      const it = FX.draw(L, 900, (g) => { // 지나온 길을 따라 꼬리
        if (tail.length < 2) return;
        g.lineCap = 'round';
        for (let i = 1; i < tail.length; i++) {
          const a = i / tail.length, p0 = tail[i - 1], p1 = tail[i];
          g.strokeStyle = rgba(i % 2 ? CY : VI, 0.55 * a * (done ? 0.5 : 1)); g.lineWidth = w * 0.06 + w * 0.22 * a; g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); g.stroke();
        }
      }, { z: 2, blend: 'source-over' });
      FX.follow(900, (ms, u, dt) => {
        if (!el.isConnected) return;
        const s = A.st(el);
        if (!done) { tail.push([s.x, s.y]); if (tail.length > 9) tail.shift(); } else if (tail.length) tail.shift();
        if (done) return;
        for (let i = tick(dt); i > 0; i--) dust(L, s.x, s.y, w / 100);
      });
      void it;
    }
    const p = A.fly(el, { x: t.x, y: t.y, s: t.s }, { cfg: { k: 150, c: 19 }, lift: 0.3, bounce: -0.9 * t.s,
      onLand: () => {
        done = true;
        if (!sm && !c.mute) Snd.card(ID, 'land');
        if (!L || c.plain) return;
        flash(el);
        const k = w / 100;
        FX.shock(L, t.x, t.y, 0.2 * w, (sm ? 1 : 1.5) * w, CY, { w: 2.2 * k, life: 440 });
        FX.shock(L, t.x, t.y, 0.2 * w, (sm ? 0.8 : 1.2) * w, VI, { w: 1.6 * k, life: 400, delay: 60 });
        for (let i = 0; i < (sm ? 3 : 8); i++) star(L, t.x + rnd(-0.4, 0.4) * w, t.y + rnd(-0.5, 0.5) * w, k);
      } });
    A.to(el, { r: t.r }, { k: 120, c: 14 });
    return p;
  },
  // 뒤집으면 별빛이 핀다 (빛살 + 별)
  flip(el, c) {
    flash(el); sheen(el);
    A.kick(el, { s: 1.6 * c.k });
    if (!c.plain && c.layer) {
      const L = c.layer, k = c.w / 100;
      glow(L, c.x, c.y, 0.7 * c.w, CY, { o: 0.5, life: 380 });
      FX.draw(L, 520, (g, u) => spike(g, c.x - 0.32 * c.w, c.y - 0.48 * c.w, c.w * 0.45 * Math.sin(Math.PI * u), CY, 1), { z: 7, blend: 'lighter' });
      for (let i = 0; i < (c.small ? 3 : 6); i++) star(L, c.x + rnd(-0.45, 0.45) * c.w, c.y + rnd(-0.6, 0.6) * c.w, k);
    }
    return A.to(el, { ry: 180 }, { k: 200, c: 17 });
  },
};
CHEER[ID] = (el, c) => {
  flash(el); sheen(el);
  A.kick(el, { y: -10 * c.w, s: 2.2 * c.k });
  if (!c.layer) return;
  const L = c.layer, k = c.w / 100;
  FX.shock(L, c.x, c.y, 0.3 * c.w, 2 * c.w, CY, { w: 3 * k, life: 560 });
  FX.shock(L, c.x, c.y, 0.3 * c.w, 1.6 * c.w, VI, { w: 2 * k, life: 500, delay: 80 });
  rays(L, c.x, c.y, 1.3 * c.w, { n: 12, colors: [rgba(CY, 0.6), rgba(VI, 0.6)], life: 620 });
  for (let i = 0; i < 12; i++) star(L, c.x + rnd(-0.5, 0.5) * c.w, c.y + rnd(-0.6, 0.4) * c.w, k, { vy: -rnd(60, 220) * k });
};

// 별자리: 점 다섯이 차례로 켜지고 선으로 이어진다
const W5 = [[-34, -4], [-17, 8], [0, -6], [17, 6], [34, -10]];
function constellation(L, x, y, k, life) {
  const P = W5.map(([a, b]) => [x + a * k, y + b * k]);
  return FX.draw(L, life, (g, u) => {
    const T = u * life, al = u > 0.7 ? (1 - u) / 0.3 : 1;
    g.lineCap = 'round';
    for (let i = 0; i < P.length; i++) {
      const on = Math.min(1, Math.max(0, (T - i * 70) / 90));
      if (on <= 0) break;
      if (i > 0) { const [x0, y0] = P[i - 1], [x1, y1] = P[i], e = Math.min(1, Math.max(0, (T - i * 70) / 70)); g.strokeStyle = rgba('#DDF8FF', 0.8 * al); g.lineWidth = 1.2 * k; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + (x1 - x0) * e, y0 + (y1 - y0) * e); g.stroke(); }
      spike(g, P[i][0], P[i][1], (i === 2 ? 13 : 9) * k * on, i % 2 ? VI : CY, al);
    }
  }, { z: 6, blend: 'source-over' });
}
// 은하: (x,y) 에 비스듬히 누운 은하가 돌며 나타난다 (r: 반지름 px)
function galaxyAt(L, x, y, r, life, o) {
  const G = FX.art(IMG.galaxy);
  return FX.draw(L, life, (g, u) => {
    if (!G.ok) return;
    const e = 1 - Math.pow(1 - Math.min(1, u / 0.35), 3), out = o?.burst ? Math.max(0, (u - o.burst) / (1 - o.burst)) : 0, a = Math.min(1, u / 0.12) * (1 - out), R = r * (0.4 + 0.6 * e) * (1 + 0.5 * out);
    if (a <= 0) return;
    g.save(); g.globalAlpha = a; g.translate(x, y); g.scale(1, o?.tilt ?? 0.46); g.rotate(-u * (o?.turn ?? 5));
    g.drawImage(G.cv, -R, -R, 2 * R, 2 * R); g.restore();
  }, { z: o?.z ?? 3, delay: o?.delay, blend: 'screen' });
}
// 오로라 커튼: 그림을 세로 띠로 나눠 띠마다 물결치게 그린다
function auroraAt(L, x, y, w, h, life, o) {
  const AU = FX.art(IMG.aurora), N = 28, ph = rnd(0, P2), sp = o?.speed ?? 2.4;
  return FX.draw(L, life, (g, u) => {
    if (!AU.ok) return;
    const a = (u < 0.18 ? u / 0.18 : u > 0.72 ? (1 - u) / 0.28 : 1) * (o?.o ?? 0.9), iw = AU.cv.width, ih = AU.cv.height, sw = iw / N, dw = w / N;
    if (a <= 0) return;
    g.globalAlpha = a;
    for (let i = 0; i < N; i++) {
      const t = u * life * 0.001 * sp, dy = Math.sin(ph + i * 0.42 + t * 2.1) * h * 0.06 + Math.sin(i * 0.17 + t * 1.3) * h * 0.04, sx = Math.sin(ph * 2 + i * 0.3 + t) * dw * 0.4;
      g.drawImage(AU.cv, i * sw, 0, sw + 0.6, ih, x - w / 2 + i * dw + sx, y - h + dy, dw + 1, h);
    }
    g.globalAlpha = 1;
  }, { z: o?.z ?? 0, delay: o?.delay, blend: 'screen' });
}

const q = (c) => c.quick || FX.FXT.f || 1;
SETS[ID] = {
  tint: CY,
  // 체크: 캐릭터 위로 별자리가 그려진다
  check(c) {
    constellation(c.layer, c.at.x, c.at.y - 30 * c.k, c.k, 900);
    Snd.at(0, (t, I) => [2093, 2637, 3136, 3520, 4186].forEach((f, i) => I.chime(t + i * 0.07, f, 0.5, 0.5)));
  },
  // 걸기: 별가루가 소용돌이치며 칩으로 빨려 들고, 칩 위에서 별이 반짝 터진다
  bet(c, big) {
    const L = c.layer, k = c.k, b = c.bet, n = big ? 30 : 20, R0 = (big ? 84 : 66) * k, ms = 540;
    Snd.at(0, (t, I) => { I.whoosh(t, 0.5, 0.5, true); I.shimmer(t + 0.05, [1568, 2093, 2637], 0.6, 0.7); I.chime(t + 0.52, 3136, 0.9, 0.7); I.chime(t + 0.55, 2349, 0.7, 0.8); });
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * P2 + rnd(-0.2, 0.2), r0 = R0 * rnd(0.7, 1.15), spin = rnd(4, 6), col = COL[i % COL.length], s = rnd(13, 21) * k, d = rnd(0, 80), r = rnd(0, P2);
      const on = (p, u) => { const e = Math.pow(1 - u, 1.4), a = a0 + spin * u; p.x = b.x + Math.cos(a) * r0 * e; p.y = b.y + Math.sin(a) * r0 * e * 0.62; };
      FX.spawn(L, { sp: SP.star, color: col, x: b.x, y: b.y, s, s1: s * 0.4, r, vr: 3, life: ms, delay: d, fi: 0.15, fo: 0.85, o: 0.95, blend: 'source-over', z: 6, on });
      FX.spawn(L, { sp: SP.star, color: '#FFFFFF', x: b.x, y: b.y, s: s * 0.5, s1: s * 0.2, r, vr: 3, life: ms, delay: d, fi: 0.15, fo: 0.85, o: 0.9, blend: 'lighter', z: 7, on });
      if (i % 3 === 0) FX.spawn(L, { sp: SP.dot, color: col, x: b.x, y: b.y, s: s * 0.5, s1: s * 0.2, life: ms, delay: d + 40, fi: 0.15, fo: 0.85, o: 0.8, blend: 'lighter', z: 5, on });
    }
    later(ms, () => {
      glow(L, b.x, b.y, 34 * k, CY, { o: 0.7, life: 420 });
      FX.shock(L, b.x, b.y, 6 * k, (big ? 50 : 38) * k, CY, { w: 2.6 * k, life: 460, sq: 0.55 });
      FX.draw(L, 460, (g, u) => spike(g, b.x, b.y - 4 * k, 30 * k * Math.sin(Math.PI * Math.min(1, u * 1.2)), CY, 1), { z: 7, blend: 'lighter' });
      for (let i = 0; i < (big ? 10 : 6); i++) star(L, b.x + rnd(-16, 16) * k, b.y + rnd(-12, 4) * k, k, { vy: -rnd(40, 160) * k });
    });
  },
  // 접기: 카드가 빛의 점으로 오그라들었다가, 혜성이 되어 테이블 밖으로 날아가 버린다
  fold(c, els, d, o) {
    const L = c.layer, mine = !!o.mine, cw = L ? L.clientWidth : 400, ch = L ? L.clientHeight : 700;
    els.forEach((el, j) => later(j * 90, () => {
      if (!el.isConnected) return;
      const p = now(el), k = p.w / 100, cx = cw / 2, cy = ch * 0.42;
      let dx = p.x - cx, dy = p.y - cy - ch * 0.3; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
      A.to(el, { s: p.s * 0.25, r: p.r + (j ? 40 : -40) }, { k: 160, c: 18 });
      glow(L, p.x, p.y, 0.8 * p.w, CY, { s0: 1, s1: 0.4, o: 0.8, life: 200, z: 5 });
      later(150, () => {
        if (!el.isConnected) return;
        faceFade(el, 0, 0); A.set(el, { o: 0 });
        const Lx = (mine ? 1.1 : 0.8) * Math.max(cw, ch);
        FX.flash(L, p.x, p.y, 0.5 * p.w, '#E8FBFF', { life: 220 });
        comet(L, p.x, p.y, p.x + dx * Lx, p.y + dy * Lx, { color: j ? VI : CY, len: (mine ? 220 : 130) * Math.max(0.8, k), w: (mine ? 8 : 5.5) * Math.max(0.8, k), halo: 4, life: mine ? 760 : 620, travel: 0.9, ease: (u) => u * u * (2.2 - 1.2 * u), dust: (x, y) => { dust(L, x, y, Math.max(0.7, k)); if (Math.random() < 0.3) star(L, x, y, Math.max(0.7, k) * 0.7, { vx: 0, vy: 0, life: 420 }); } });
      });
    }));
    return 200 + (els.length - 1) * 90;
  },
  // 올인: 칩 더미에서 빛이 모였다가 초신성처럼 터진다 (빛살 · 고리 셋 · 별 · 성운 구름)
  allin(c) {
    const L = c.layer, k = c.k, b = c.bet;
    Snd.at(0, (t, I) => { I.whoosh(t, 0.9, 0.62, true); I.shimmer(t, [262, 330, 392], 0.62, 0.8); I.rumble(t + 0.62, 1.2, 1.1); I.tone(t + 0.62, 110, 38, 0.32, 0.9); I.hiss(t + 0.62, 9000, 600, 0.6, 0.3, 0.9, 0.003, 'lowpass'); I.shimmer(t + 0.66, [523, 784, 1047, 1568, 2093, 2637], 1.6, 1.1); [3136, 2637, 3520, 4186].forEach((f, i) => I.chime(t + 0.7 + i * 0.09, f, 0.8, 0.9)); });
    FX.draw(L, 620, (g, u) => { // 빛이 모인다
      const R = 46 * k * (1 - u * 0.75), rg = g.createRadialGradient(b.x, b.y, 0, b.x, b.y, R);
      rg.addColorStop(0, rgba('#FFFFFF', 0.4 + 0.6 * u)); rg.addColorStop(0.35, rgba(CY, 0.5 * u)); rg.addColorStop(1, rgba(VI, 0)); g.fillStyle = rg; g.fillRect(b.x - R, b.y - R, 2 * R, 2 * R);
    }, { z: 5, blend: 'lighter' });
    for (let i = 0; i < 16; i++) { const a = rnd(0, P2), r0 = rnd(50, 80) * k; FX.spawn(L, { sp: SP.dot, color: pick(COL), x: b.x + Math.cos(a) * r0, y: b.y + Math.sin(a) * r0, vx: -Math.cos(a) * r0 * 1.6, vy: -Math.sin(a) * r0 * 1.6, s: 5 * k, s1: 2 * k, life: 600, fi: 0.1, fo: 0.8, blend: 'lighter', z: 6 }); }
    later(620, () => {
      FX.flash(L, b.x, b.y, 60 * k, '#F2FDFF', { life: 360 });
      glow(L, b.x, b.y, 120 * k, VI, { s0: 0.3, s1: 1.4, o: 0.45, life: 1100, fo: 0.4, blend: 'source-over', z: 0 });
      glow(L, b.x, b.y, 90 * k, CY, { s0: 0.3, s1: 1.3, o: 0.4, life: 900, fo: 0.4, blend: 'source-over', z: 0 });
      FX.shock(L, b.x, b.y, 8 * k, 120 * k, '#FFFFFF', { w: 5 * k, life: 520 });
      FX.shock(L, b.x, b.y, 8 * k, 100 * k, CY, { w: 4 * k, life: 640, delay: 60 });
      FX.shock(L, b.x, b.y, 8 * k, 80 * k, VI, { w: 3 * k, life: 700, delay: 130 });
      rays(L, b.x, b.y, 150 * k, { n: 20, colors: [rgba(CY, 0.7), rgba(VI, 0.6), rgba(PK, 0.5)], life: 900, spin: 0.3, width: 0.06 });
      for (let i = 0; i < 28; i++) { const a = rnd(0, P2), v = rnd(160, 420) * k; star(L, b.x, b.y, k * 1.1, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 3, life: rnd(600, 1000) }); }
    });
  },
  // 이기면: 테이블 위로 오로라 커튼이 일렁이고, 유성우가 쏟아지고, 팟에서 은하가 돌다가 별로 흩어진다
  win(c) {
    const L = c.layer, a = c.at, k = c.k, R = c.area || { x0: a.x - 160 * k, x1: a.x + 160 * k, y0: a.y - 220 * k, y1: a.y + 220 * k }, Q = q(c);
    warmUp();
    const W = R.x1 - R.x0, H = R.y1 - R.y0, life = 2300 / Q;
    later(c.lag - 80, () => {
      auroraAt(L, R.x0 + W * 0.3, R.y0 + H * 0.55, W * 0.95, H * 0.5, life, { o: 0.85 });
      auroraAt(L, R.x0 + W * 0.7, R.y0 + H * 0.5, W * 0.95, H * 0.46, life, { o: 0.7, delay: 120 / Q, speed: 3 });
      galaxyAt(L, a.x, a.y, Math.min(W, H) * 0.42 * (c.mine ? 1.15 : 1), 1500 / Q, { burst: 0.78, turn: 6, z: 3 });
      glow(L, a.x, a.y, Math.min(W, H) * 0.3, VI, { s0: 0.4, s1: 1.2, o: 0.5, life: 1500 / Q, fo: 0.6, blend: 'source-over', z: 0 });
      // 유성우: 위 왼쪽에서 아래 오른쪽으로 비스듬히
      const n = c.mine ? 16 : 11;
      for (let i = 0; i < n; i++) {
        const x0 = R.x0 + rnd(-0.2, 0.9) * W, y0 = R.y0 + rnd(-0.1, 0.5) * H, len = rnd(0.35, 0.6) * H;
        comet(L, x0, y0, x0 + len * 0.62, y0 + len, { color: pick([CY, VI, MT, '#FFFFFF']), len: rnd(50, 90) * k, w: rnd(2, 3.4) * k, life: rnd(420, 620), delay: (160 + i * 95 + rnd(0, 60)) / Q, travel: 0.92, ease: (u) => u });
      }
      later(1500 * 0.78 / Q, () => { // 은하가 별로 흩어진다
        FX.flash(L, a.x, a.y, 70 * k, '#F2FDFF', { life: 320 });
        FX.shock(L, a.x, a.y, 10 * k, Math.min(W, H) * 0.6, CY, { w: 4 * k, life: 640, sq: 0.6 });
        for (let i = 0; i < (c.mine ? 34 : 22); i++) { const an = rnd(0, P2), v = rnd(120, 380) * k; star(L, a.x + Math.cos(an) * 20 * k, a.y + Math.sin(an) * 9 * k, k * 1.15, { vx: Math.cos(an) * v, vy: Math.sin(an) * v * 0.6 - 40 * k, drag: 2, life: rnd(700, 1100) }); }
      });
    });
  },
  fly: { lift: 0.3, cfg: { k: 140, c: 16 }, stagger: 22, land(c, p, i) { star(c.layer, p.x, p.y, c.k * 0.8, { vy: -60 * c.k }); if (i % 2 === 0) dust(c.layer, p.x, p.y, c.k); } },
};

Snd.skin(ID, {
  deal: (t, I) => { I.whoosh(t, 0.55, 0.3, true); I.chime(t + 0.06, 2637, 0.35, 0.4); },
  land: (t, I) => { [1568, 2093, 3136].forEach((f, i) => I.chime(t + i * 0.025, f, 0.7, 0.7)); I.tone(t, 98, 70, 0.08, 0.25); },
  flip: (t, I) => { I.shimmer(t, [1568, 2093, 2637, 3136], 0.5, 0.8); I.hiss(t, 2000, 9000, 1, 0.04, 0.15, 0.01, 'highpass'); },
  fold: (t, I) => { I.whoosh(t + 0.15, 0.8, 0.5, false); [3136, 2637, 2093].forEach((f, i) => I.chime(t + 0.15 + i * 0.08, f, 0.6, 0.5)); }, // 혜성이 날아간다
  win: (t, I) => {
    t += 0.15;
    I.shimmer(t, [262, 330, 392, 523], 2.2, 1); I.shimmer(t + 0.3, [659, 784, 1047, 1319], 1.8, 0.9); // 우주의 화음
    [1047, 1319, 1568, 2093, 2637, 3136].forEach((f, i) => I.chime(t + 0.25 + i * 0.09, f, 0.8, 1.1));
    for (let i = 0; i < 4; i++) I.whoosh(t + 0.3 + i * 0.2, 0.45, 0.35, false); // 유성
    I.rumble(t + 1.1, 0.7, 0.8); I.shimmer(t + 1.15, [1568, 2093, 2637, 3520], 1, 0.9);
  },
});

const STAR4 = 'polygon(50% 0,58% 42%,100% 50%,58% 58%,50% 100%,42% 58%,0 50%,42% 42%)';
kitCss(ID, (u) =>
  '.card.dk-lg_challenger{--cb:url("' + u(IMG.back) + '") center/100% 100% no-repeat #0B1233}'
  // 은하: 뒷면 가운데에 비스듬히 누워 천천히 돈다 (메달 뒤)
  + '.card.dk-lg_challenger .cgx{position:absolute;left:50%;top:49.3%;width:130%;aspect-ratio:1;margin:-65% 0 0 -65%;background:url("' + u(IMG.galaxy) + '") center/100% 100% no-repeat;mix-blend-mode:screen;transform:perspective(260px) rotateX(56deg) rotate(0deg);animation:cgSpin 30s linear infinite;pointer-events:none}'
  + '@keyframes cgSpin{to{transform:perspective(260px) rotateX(56deg) rotate(-360deg)}}'
  + '.card.dk-lg_challenger .cf.back .art{z-index:1}'
  + '.card.dk-lg_challenger .cf.back::after{content:"";position:absolute;inset:-10% -70%;background:linear-gradient(105deg,transparent 42%,rgba(124,242,255,.2) 48%,rgba(185,166,255,.26) 52%,transparent 58%);transform:translateX(-62%);animation:sheen 4.6s ease-in-out infinite;pointer-events:none;z-index:2}'
  + '.card.dk-lg_challenger .tw{z-index:2}.card.dk-lg_challenger .ss{z-index:2}'
  + '.card.dk-lg_challenger .cf.back{box-shadow:0 0 0 1.5px #9FB3FF,0 0 16px 2px rgba(124,242,255,.55),0 0 28px 5px rgba(185,166,255,.3)}'
  // 테두리: 별이 박힌 성운 고리가 돌고, 작은 별 하나가 둘레를 돈다
  + '.avf[data-set=lg_challenger]{--fw:0px;box-shadow:none;animation:none}'
  + '.avf[data-set=lg_challenger]::before{inset:-27%;border-radius:0;background:url("' + u(IMG.ring) + '") center/100% 100% no-repeat;-webkit-mask:none;mask:none;animation:avfSpin 16s linear infinite;filter:drop-shadow(0 0 calc(5px*var(--k)) rgba(124,242,255,.55))}'
  + '.avf[data-set=lg_challenger] b{inset:calc(-7px*var(--k));animation:avfSpin 5s linear infinite reverse}'
  + '.avf[data-set=lg_challenger] b::after{display:none}'
  + '.avf[data-set=lg_challenger] b::before{left:50%;top:0;width:calc(9px*var(--k));height:calc(9px*var(--k));transform:translate(-50%,-50%);background:radial-gradient(circle,#FFFFFF 30%,#7CF2FF);clip-path:' + STAR4 + ';filter:drop-shadow(0 0 3px #7CF2FF)}'
  + '.avf[data-set=lg_challenger]::after{left:86%;top:12%;width:calc(11px*var(--k));height:calc(11px*var(--k));transform:translate(-50%,-50%);background:radial-gradient(circle,#FFFFFF 20%,#B9F8FF);clip-path:' + STAR4 + ';animation:avfTw 1.8s ease-in-out infinite}');
