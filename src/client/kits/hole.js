// 블랙홀 세트 (자수정 1,200, 6단계): 가운데가 진짜 뚫린 카드. 구멍 둘레로 눕힌 강착 원반이 돌고, 빛이 휘어 고리가 된다 (tools/art/hole.py).
// 원반은 뒤 반쪽 · 빛 고리 · 앞 반쪽 세 겹이라 구멍 앞뒤로 원반이 지나간다.
// 나눠 줄 때 원반처럼 돌며 날아오고, 내려앉으면 둘레가 안으로 빨려 들었다가 퍼진다.
// 접으면 그 자리에 작은 블랙홀이 열리고 카드가 가늘게 늘어나며 빨려 든다(사라지는 변신). 올인은 칩 너머로 사건의 지평선이 열린다.
// 이기면 테이블 가운데에 큰 블랙홀이 생겨 테이블의 빛을 빨아들이다가, 위아래로 제트를 뿜고 닫힌다.
// 소리: 낮게 깔리는 울림, 빨려 드는 바람, 제트가 터지는 굉음. 테두리: 얼굴 둘레를 도는 강착 원반.
import * as A from '../anim.js';
import * as FX from '../fx.js';
import { Snd } from '../sound.js';
import { ART, MOVE, CHEER, flash, faceFade, later } from '../decks.js';
import { SETS } from '../sets.js';
import { kitCss, pick, now, rgba } from './kit.js';

const ID = 'hole', D = 'sets/hole/';
const IMG = { back: D + 'back.webp', disk: D + 'disk.webp', lens: D + 'lens.webp', ring: D + 'ring.webp' };
const MG = '#FF4FD8', VI = '#7A5CFF', CY = '#4FE3FF', COL = [MG, VI, CY, '#FFFFFF', MG, CY];
const { rnd, P2, SP } = FX;
let warm = false;
function warmUp() { if (warm || typeof document === 'undefined') return; warm = true; FX.preload([[IMG.disk], [IMG.lens]]); }

const FRAME = '<svg class="art" viewBox="0 0 100 140" aria-hidden="true"><rect x="4" y="4" width="92" height="132" rx="8" fill="none" stroke="#7A5CFF" stroke-opacity=".7" stroke-width=".8"/></svg>';
const BACK = '<i class="hdw b"><i class="hdk"></i></i><i class="hln"></i><i class="hdw f"><i class="hdk"></i></i>';
ART[ID] = { get back() { warmUp(); return BACK; }, front: FRAME + '<i class="hln"></i>' };

// 빨려 드는 입자: (x,y) 둘레 R 에서 n 개가 나선으로 감기며 들어간다 (속도 방향으로 늘어진 빛줄기)
function infall(L, x, y, R, n, k, o) {
  const life = o?.life || 700, sq = o?.sq ?? 0.5;
  for (let i = 0; i < n; i++) {
    const a0 = rnd(0, P2), r0 = R * rnd(0.6, 1.1), spin = (o?.dir || 1) * rnd(3.5, 6), s = rnd(10, 18) * k, d = o?.delay ? o.delay + rnd(0, life * 0.3) : rnd(0, life * 0.3);
    FX.spawn(L, { sp: SP.streak, color: pick(COL), x, y, s, s1: s * 0.4, life, delay: d, fi: 0.1, fo: 0.8, o: 0.95, blend: 'lighter', z: 6, st: 0.012,
      on: (p, u) => { const e = Math.pow(1 - u, 1.6), a = a0 + spin * u * u, rr = r0 * e; p.vx = -Math.sin(a) * rr * 6 - Math.cos(a) * r0; p.vy = (Math.cos(a) * rr * 6 - Math.sin(a) * r0) * sq; p.x = x + Math.cos(a) * rr; p.y = y + Math.sin(a) * rr * sq; } });
  }
}
// 작은 블랙홀(그리기): 원반 뒤 반쪽 → 검은 구멍 + 빛 고리 → 원반 앞 반쪽. r: 구멍 반지름, life 동안 열렸다 닫힌다.
function horizon(L, x, y, r, life, o) {
  const DK = FX.art(IMG.disk), LN = FX.art(IMG.lens), tilt = o?.tilt ?? 0.3, spin = o?.spin ?? 5, open = o?.open ?? 0.22, close = o?.close ?? 0.25;
  const env = (u) => (u < open ? 1 - Math.pow(1 - u / open, 3) : u > 1 - close ? Math.pow((1 - u) / close, 1.5) : 1);
  const diskHalf = (g, u, R, top) => {
    if (!DK.ok) return;
    g.save(); g.beginPath(); if (top) g.rect(x - R * 1.2, y - R * 1.2, R * 2.4, R * 1.2); else g.rect(x - R * 1.2, y, R * 2.4, R * 1.2); g.clip();
    g.translate(x, y); g.scale(1, tilt); g.rotate(-u * spin); g.globalCompositeOperation = 'lighter'; g.drawImage(DK.cv, -R, -R, 2 * R, 2 * R); g.restore();
  };
  FX.draw(L, life, (g, u) => diskHalf(g, u, r * 3.4 * env(u), true), { z: (o?.z ?? 5), delay: o?.delay });
  FX.draw(L, life, (g, u) => { // 구멍 + 빛 고리
    const e = env(u), R = r * e;
    if (R < 0.5) return;
    if (LN.ok) { g.globalCompositeOperation = 'lighter'; const LR = R / 0.56; g.drawImage(LN.cv, x - LR, y - LR, 2 * LR, 2 * LR); }
    g.globalCompositeOperation = 'source-over'; g.fillStyle = '#05030A'; g.beginPath(); g.arc(x, y, R, 0, P2); g.fill();
  }, { z: (o?.z ?? 5) + 1, delay: o?.delay });
  FX.draw(L, life, (g, u) => diskHalf(g, u, r * 3.4 * env(u), false), { z: (o?.z ?? 5) + 2, delay: o?.delay });
}
// 제트: (x,y) 에서 위·아래로 빛줄기가 뿜어 나온다
function jets(L, x, y, len, w, life, o) {
  FX.draw(L, life, (g, u) => {
    const e = u < 0.18 ? 1 - Math.pow(1 - u / 0.18, 3) : 1, al = u > 0.55 ? Math.max(0, (1 - u) / 0.45) : 1, Lh = len * e, fl = 0.85 + 0.15 * Math.sin(u * 60);
    for (const sg of [-1, 1]) {
      const gr = g.createLinearGradient(x, y, x, y + sg * Lh); gr.addColorStop(0, rgba('#FFFFFF', al)); gr.addColorStop(0.25, rgba(CY, 0.85 * al)); gr.addColorStop(0.7, rgba(VI, 0.5 * al)); gr.addColorStop(1, rgba(MG, 0));
      g.fillStyle = gr; g.beginPath(); g.moveTo(x - w * 0.25 * fl, y); g.quadraticCurveTo(x - w * 0.6, y + sg * Lh * 0.5, x - w * 0.15, y + sg * Lh); g.lineTo(x + w * 0.15, y + sg * Lh); g.quadraticCurveTo(x + w * 0.6, y + sg * Lh * 0.5, x + w * 0.25 * fl, y); g.closePath(); g.fill();
    }
  }, { z: o?.z ?? 7, delay: o?.delay, blend: 'lighter' });
  for (let i = 0; i < (o?.n ?? 24); i++) { const sg = i % 2 ? 1 : -1, v = rnd(500, 900) * (o?.k || 1); FX.spawn(L, { sp: SP.streak, color: pick([CY, '#FFFFFF', VI]), x: x + rnd(-w, w) * 0.2, y, vx: rnd(-40, 40), vy: sg * v, drag: 1.2, s: rnd(14, 26) * (o?.k || 1), s1: 4, st: 0.01, life: rnd(400, 700), delay: (o?.delay || 0) + rnd(0, life * 0.4), fi: 0.05, fo: 0.5, blend: 'lighter', z: 8 }); }
}
const glow = (L, x, y, r, color, o) => FX.spawn(L, { sp: SP.glow, color, x, y, s: r * (o?.s0 ?? 0.6), s1: r * (o?.s1 ?? 1.6), se: 'out3', o: o?.o ?? 0.8, fi: 0.03, fo: o?.fo ?? 0.3, life: o?.life ?? 460, delay: o?.delay, blend: 'lighter', z: o?.z ?? 1 });

MOVE[ID] = {
  // 원반처럼 두 바퀴 돌며 날아온다 (둘레로 빛 알갱이가 돈다). 내려앉으면 둘레가 빨려 들었다 퍼진다.
  deal(el, t, c) {
    warmUp();
    A.set(el, { r: t.r - c.d * 720 });
    const L = c.layer, w = c.w, sm = c.small, k = w / 100;
    let done = false;
    if (L && !c.plain && !sm) {
      const ph = rnd(0, P2);
      for (let i = 0; i < 3; i++) FX.spawn(L, { sp: SP.dot, color: COL[i], x: t.x, y: t.y, s: 7 * k, s1: 4 * k, life: 800, fi: 0.05, fo: 0.8, blend: 'lighter', z: 6,
        on: (p, u) => { if (!el.isConnected) return; const s = A.st(el), a = ph + i * 2.09 + u * 22; p.x = s.x + Math.cos(a) * w * 0.55; p.y = s.y + Math.sin(a) * w * 0.2; if (done) p.o *= 0.85; } });
    }
    const p = A.fly(el, { x: t.x, y: t.y, s: t.s }, { cfg: { k: 290, c: 27 }, lift: 0.26, bounce: -1.1 * t.s,
      onLand: () => {
        done = true;
        if (!sm && !c.mute) Snd.card(ID, 'land');
        if (!L || c.plain) return;
        FX.shock(L, t.x, t.y, (sm ? 1 : 1.5) * w, 0.2 * w, VI, { w: 2.4 * k, life: 260 }); // 안으로 빨려 들었다가
        FX.shock(L, t.x, t.y, 0.2 * w, (sm ? 1.2 : 1.8) * w, CY, { w: 2 * k, life: 440, delay: 200 }); //  다시 퍼진다
        if (!sm) infall(L, t.x, t.y, 0.9 * w, 6, k, { life: 360 });
      } });
    A.to(el, { r: t.r }, { k: 96, c: 15 });
    return p;
  },
  // 앞면 그대로 한 바퀴 돈 뒤 뒤집힌다. 빛 고리가 번쩍.
  flip(el, c) {
    A.set(el, { ry: A.st(el).ry - 360 });
    if (!c.plain && c.layer) { const k = c.w / 100; FX.shock(c.layer, c.x, c.y, 0.2 * c.w, 1.6 * c.w, MG, { w: 2.4 * k, life: 420 }); glow(c.layer, c.x, c.y, 0.5 * c.w, VI, { o: 0.6, life: 300 }); }
    return A.to(el, { ry: 180 }, { k: 150, c: 17.5 });
  },
};
CHEER[ID] = (el, c) => {
  A.set(el, { ry: A.st(el).ry - 360 });
  A.to(el, { ry: 180 }, { k: 150, c: 17.5 });
  A.kick(el, { y: -8 * c.w, s: 1.8 * c.k });
  if (!c.layer) return;
  const k = c.w / 100;
  FX.shock(c.layer, c.x, c.y, 1.8 * c.w, 0.2 * c.w, VI, { w: 3 * k, life: 300 });
  FX.shock(c.layer, c.x, c.y, 0.2 * c.w, 2.2 * c.w, MG, { w: 3 * k, life: 520, delay: 260 });
  infall(c.layer, c.x, c.y, 1.4 * c.w, 10, k, { life: 420 });
};

const q = (c) => c.quick || FX.FXT.f || 1;
SETS[ID] = {
  tint: MG,
  // 체크: 캐릭터 옆에 작은 소용돌이가 빨려 들었다 사라진다
  check(c) {
    const L = c.layer, k = c.k, x = c.at.x + 26 * k, y = c.at.y - 22 * k;
    horizon(L, x, y, 4.5 * k, 640, { spin: 6 });
    infall(L, x, y, 30 * k, 6, k * 0.7, { life: 480, sq: 0.45 });
    Snd.at(0, (t, I) => { I.whoosh(t, 0.35, 0.4, false); I.tone(t + 0.35, 80, 160, 0.06, 0.1); });
  },
  // 걸기: 칩 둘레로 빛 알갱이가 나선으로 감겨 들고, 칩 위에서 빛 고리가 번쩍 퍼진다
  bet(c, big) {
    const L = c.layer, k = c.k, b = c.bet;
    Snd.at(0, (t, I) => { I.whoosh(t, 0.45, 0.45, false); I.tone(t, 330, 90, 0.05, 0.42); I.tone(t + 0.45, 90, 180, 0.08, 0.1); });
    infall(L, b.x, b.y, (big ? 64 : 48) * k, big ? 16 : 10, k, { life: 460, sq: 0.5 });
    later(440, () => { FX.shock(L, b.x, b.y, 4 * k, (big ? 52 : 40) * k, MG, { w: 3 * k, life: 420, sq: 0.55 }); if (big) FX.shock(L, b.x, b.y, 4 * k, 64 * k, CY, { w: 2 * k, life: 500, sq: 0.55, delay: 70 }); glow(L, b.x, b.y, 26 * k, VI, { o: 0.6, life: 320 }); });
  },
  // 접기: 카드 곁에 작은 블랙홀이 열리고, 카드가 가늘게 늘어나며 휘감겨 빨려 든다
  fold(c, els, d, o) {
    const L = c.layer, mine = !!o.mine, a = now(els[0]), b2 = now(els[els.length - 1]), m = { x: (a.x + b2.x) / 2, y: (a.y + b2.y) / 2 }, k = Math.max(0.6, a.w / 100);
    const cw = L ? L.clientWidth : 400, ch = L ? L.clientHeight : 700;
    let hx = m.x, hy = m.y;
    if (mine) hy -= a.w * 1.0; else { const dx = cw / 2 - m.x, dy = ch * 0.45 - m.y, dl = Math.hypot(dx, dy) || 1; hx += (dx / dl) * a.w * 0.55; hy += (dy / dl) * a.w * 0.55; }
    const R = (mine ? 0.2 : 0.14) * a.w * 1.4, ms = mine ? 560 : 460;
    horizon(L, hx, hy, R, ms + 420, { open: 0.25, close: 0.3, spin: 7 });
    els.forEach((el, j) => {
      const p = now(el), ang = (Math.atan2(hy - p.y, hx - p.x) * 180) / Math.PI, face = A.st(el).ry > 90;
      A.to(el, { x: hx }, { k: 60, c: 11 }); // 가로와 세로 스프링이 달라 휘감겨 들어간다
      A.to(el, { y: hy }, { k: 120, c: 15 });
      A.to(el, { r: ang + 90 + (j ? 1 : -1) * 200, s: p.s * 0.06, ry: face ? 105 : 75 }, { k: 80, c: 15 });
      const tick = FX.pace(mine ? 14 : 22);
      FX.follow(ms, (t, u, dt) => { // 늘어진 빛 가닥
        if (!el.isConnected) return;
        const s = A.st(el);
        for (let i = tick(dt); i > 0; i--) { const dx = hx - s.x, dy = hy - s.y; FX.spawn(L, { sp: SP.streak, color: pick(COL), x: s.x + rnd(-6, 6) * k, y: s.y + rnd(-6, 6) * k, vx: dx * 3, vy: dy * 3, s: rnd(14, 22) * k, s1: 2, st: 0.02, life: 260, fi: 0.05, fo: 0.4, blend: 'lighter', z: 7 }); }
      });
    });
    later(ms, () => {
      els.forEach((el) => { if (el.isConnected) { faceFade(el, 0, 0); A.set(el, { o: 0 }); } });
      FX.flash(L, hx, hy, R * 2.2, '#F3E8FF', { life: 220 });
      FX.shock(L, hx, hy, R * 0.5, R * 6, CY, { w: 2.5 * k, life: 420 });
    });
    return ms + 60;
  },
  // 올인: 칩 너머로 사건의 지평선이 열리고, 둘레의 빛이 빨려 들다가 위아래로 짧은 제트가 터진다
  allin(c) {
    const L = c.layer, k = c.k, b = c.bet, dx = b.x - c.at.x, dy = b.y - c.at.y, dl = Math.hypot(dx, dy) || 1, hx = b.x + (dx / dl) * 44 * k, hy = b.y + (dy / dl) * 44 * k; // 칩 너머(테이블 가운데 쪽)
    warmUp();
    Snd.at(0, (t, I) => { I.rumble(t, 1, 1.3); I.whoosh(t, 0.9, 0.9, false); I.tone(t, 220, 45, 0.16, 0.9); I.tone(t + 0.9, 55, 150, 0.28, 0.5); I.hiss(t + 0.9, 600, 7000, 0.7, 0.16, 0.7, 0.01); I.shimmer(t + 0.95, [1047, 1568, 2093], 0.9, 0.8); });
    horizon(L, hx, hy, 14 * k, 1400, { open: 0.2, close: 0.2, spin: 9 });
    infall(L, hx, hy, 110 * k, 22, k, { life: 820, sq: 0.35 });
    later(900, () => { jets(L, hx, hy, 130 * k, 22 * k, 560, { k, n: 14 }); FX.flash(L, hx, hy, 40 * k, '#F3E8FF', { life: 260 }); FX.shock(L, hx, hy, 10 * k, 110 * k, MG, { w: 3.5 * k, life: 600, sq: 0.5 }); });
  },
  // 이기면: 테이블 가운데에 큰 블랙홀이 열려 둘레의 빛을 빨아들이고, 위아래로 제트를 뿜고 닫힌다
  win(c) {
    const L = c.layer, a = c.at, k = c.k, R = c.area || { x0: a.x - 160 * k, x1: a.x + 160 * k, y0: a.y - 220 * k, y1: a.y + 220 * k }, Q = q(c);
    warmUp();
    const W = R.x1 - R.x0, H = R.y1 - R.y0, life = 2400 / Q, hr = Math.min(W, H) * (c.mine ? 0.075 : 0.065);
    later(c.lag - 80, () => {
      FX.draw(L, life, (g, u) => { // 테이블이 어두워지며 빛이 가운데로 휘어 든다
        const al = (u < 0.15 ? u / 0.15 : u > 0.8 ? (1 - u) / 0.2 : 1) * 0.42;
        g.save(); g.translate(a.x, a.y); g.scale(W * 0.55, H * 0.5);
        const ng = g.createRadialGradient(0, 0, 0, 0, 0, 1); ng.addColorStop(0, rgba('#05030A', al)); ng.addColorStop(0.6, rgba('#120A24', al * 0.7)); ng.addColorStop(1, 'rgba(18,10,36,0)');
        g.fillStyle = ng; g.fillRect(-1, -1, 2, 2); g.restore();
      }, { z: 0, blend: 'source-over' });
      horizon(L, a.x, a.y, hr, life, { open: 0.18, close: 0.16, spin: 10, tilt: 0.28, z: 4 });
      FX.shock(L, a.x, a.y, Math.min(W, H) * 0.6, hr, VI, { w: 4 * k, life: 520 });
      FX.shock(L, a.x, a.y, Math.min(W, H) * 0.5, hr, MG, { w: 3 * k, life: 520, delay: 160 / Q });
      infall(L, a.x, a.y, Math.min(W, H) * 0.55, c.mine ? 46 : 34, k * 1.3, { life: 1100 / Q, sq: 0.55 });
      later(1150 / Q, () => { // 제트
        jets(L, a.x, a.y, H * 0.62, hr * 1.6, 1000 / Q, { k: k * 1.3, n: c.mine ? 40 : 28 });
        FX.flash(L, a.x, a.y, hr * 4, '#F3E8FF', { life: 300 });
        FX.shock(L, a.x, a.y, hr, Math.min(W, H) * 0.7, CY, { w: 5 * k, life: 700, sq: 0.6 });
        FX.shock(L, a.x, a.y, hr, Math.min(W, H) * 0.55, MG, { w: 3.5 * k, life: 640, sq: 0.6, delay: 90 / Q });
      });
    });
  },
  fly: { lift: 0.26, cfg: { k: 140, c: 16 }, stagger: 24, land(c, p, i) { if (i % 2 === 0) FX.shock(c.layer, p.x, p.y, 14 * c.k, 2 * c.k, i % 4 ? MG : CY, { w: 2 * c.k, life: 220 }); } },
};

Snd.skin(ID, {
  deal: (t, I) => { I.whoosh(t, 0.55, 0.22, false); I.tone(t, 110, 70, 0.07, 0.2); },
  land: (t, I) => { I.tone(t, 196, 70, 0.16, 0.32); I.tone(t + 0.2, 70, 140, 0.08, 0.14); I.ping(t + 0.22, 1480, 0.03, 0.2); },
  flip: (t, I) => { I.whoosh(t, 0.5, 0.18, true); I.tone(t + 0.02, 147, 294, 0.06, 0.2); },
  fold: (t, I) => { I.whoosh(t, 0.9, 0.5, false); I.tone(t, 330, 55, 0.12, 0.5); I.rumble(t, 0.5, 0.6); I.tone(t + 0.5, 70, 180, 0.1, 0.12); }, // 빨려 든다
  win: (t, I) => {
    t += 0.06;
    I.rumble(t, 1.4, 2.2); I.tone(t, 55, 41, 0.22, 2); // 깊은 울림
    I.whoosh(t + 0.1, 1, 1.1, false); I.tone(t + 0.2, 440, 60, 0.1, 1);
    const j = t + 1.15; // 제트
    I.tone(j, 50, 160, 0.34, 0.6); I.hiss(j, 500, 8000, 0.7, 0.24, 0.9, 0.01); I.hiss(j + 0.05, 3000, 900, 0.6, 0.1, 1.1, 0.02, 'lowpass');
    I.shimmer(j + 0.05, [784, 1047, 1568, 2093, 2637], 1.3, 1);
  },
});

kitCss(ID, (u) =>
  '.card.dk-hole{--cf:#0A0714;--ci:#EFE9FF;--cr:#FF5FB0;--ce:transparent;--cb:url("' + u(IMG.back) + '") center/100% 100% no-repeat #0A0714;--cbe:transparent;--cbs:#150D2A}'
  // 가운데가 진짜 뚫린다 (쌓아 둔 덱은 그대로)
  + '.card.dk-hole:not(.deck) .cf{-webkit-mask:radial-gradient(circle at 50% 50%,transparent 13.5px,#000 14.5px);mask:radial-gradient(circle at 50% 50%,transparent 13.5px,#000 14.5px)}'
  // 원반: 화면 기준으로 위 반쪽(뒤)·아래 반쪽(앞)을 잘라 두 장. 그 사이에 빛 고리.
  + '.card.dk-hole .hdw{position:absolute;inset:0;pointer-events:none}.card.dk-hole .hdw.b{clip-path:inset(0 0 50% 0)}.card.dk-hole .hdw.f{clip-path:inset(50% 0 0 0);z-index:2}'
  + '.card.dk-hole .hdk{position:absolute;left:50%;top:50%;width:104%;aspect-ratio:1;margin:-52% 0 0 -52%;background:url("' + u(IMG.disk) + '") center/100% 100% no-repeat;mix-blend-mode:screen;transform:perspective(320px) rotateX(73deg) rotate(0deg);animation:hlDisk 7s linear infinite}'
  + '.card.dk-hole .hln{position:absolute;left:50%;top:50%;width:54%;aspect-ratio:1;margin:-27% 0 0 -27%;background:url("' + u(IMG.lens) + '") center/100% 100% no-repeat;mix-blend-mode:screen;animation:hlPulse 3.2s ease-in-out infinite;pointer-events:none;z-index:1}'
  + '.card.dk-hole .front .hln{animation:none;opacity:.85}'
  + '@keyframes hlDisk{to{transform:perspective(320px) rotateX(73deg) rotate(-360deg)}}@keyframes hlPulse{0%,100%{transform:scale(1);opacity:.9}50%{transform:scale(1.04);opacity:1}}'
  + '.card.dk-hole .cf.back{box-shadow:0 0 0 1.5px #7A5CFF,0 0 14px 2px rgba(176,107,255,.55)}.card.dk-hole .cf.front{box-shadow:0 0 0 1.5px #7A5CFF,0 0 10px 1px rgba(176,107,255,.45)}'
  + '.card.dk-hole.deck .back{box-shadow:0 0 0 1.5px #7A5CFF,0 5px 0 0 var(--cbs),0 5px 0 1.5px #7A5CFF,0 0 14px 2px rgba(176,107,255,.55)}'
  + '.card.dk-hole.fl .cf::before{background:#E8DEFF}'
  // 테두리: 얼굴 둘레를 도는 강착 원반
  + '.avf[data-set=hole]{--fw:0px;box-shadow:none}'
  + '.avf[data-set=hole]::before{inset:-27%;border-radius:0;background:url("' + u(IMG.ring) + '") center/100% 100% no-repeat;-webkit-mask:none;mask:none;animation:avfSpin 4s linear infinite;filter:drop-shadow(0 0 calc(5px*var(--k)) rgba(176,107,255,.6))}'
  + '.avf[data-set=hole] b,.avf[data-set=hole]::after{display:none}');
