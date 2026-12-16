// 번개 세트 (자수정 200, 3단계): 먹구름 속 금빛 번개 문장 (tools/art/bolt.py).
// 뒷면: 구름 속이 가끔 번쩍이고, 그때 갈라진 번개 한 줄기가 카드를 가로지른다.
// 나눠 줄 때 카드 둘레로 전기가 튀며 날아오고(고유 나눠 주기), 뒤집으면 전기가 번쩍. 번개는 매번 새로 갈라지게 그린다.
// 접으면 번개를 맞고 번쩍인 뒤 불꽃을 끌며 덱 쪽으로 빨려 든다. 올인은 칩에 큰 번개가 내리꽂히고,
// 이기면 테이블 위에 먹구름이 끼고 번개 여러 줄기가 연달아 내리꽂힌다. 소리: 지지직 전기, 우르릉 천둥.
import * as A from '../anim.js';
import * as FX from '../fx.js';
import { Snd } from '../sound.js';
import { ART, MOVE, CHEER, flash, faceFade, later } from '../decks.js';
import { SETS } from '../sets.js';
import { kitCss, pick, now, rgba } from './kit.js';

const ID = 'bolt', D = 'sets/bolt/';
const IMG = { back: D + 'back.webp', fork: D + 'fork.webp', ring: D + 'ring.webp' };
const YEL = '#FFD83D', SPK = ['#FFD83D', '#FFF3B0', '#FFFFFF', '#9FC4FF'];
const { rnd, P2, SP } = FX;

const BACK = '<i class="bol"></i><i class="bof"></i>';
const prev = ART[ID] || {};
ART[ID] = { back: BACK, front: prev.front || '' };

// 번개 점들: 중간점을 흔들어 갈라지게 (가지 몇 개)
function boltPts(x0, y0, x1, y1, rough, depth) {
  let P = [[x0, y0], [x1, y1]];
  for (let d = 0; d < depth; d++) {
    const out = [P[0]];
    for (let i = 1; i < P.length; i++) { const [ax, ay] = P[i - 1], [bx, by] = P[i], L = Math.hypot(bx - ax, by - ay) || 1, off = (Math.random() * 2 - 1) * rough * L; out.push([(ax + bx) / 2 - ((by - ay) / L) * off, (ay + by) / 2 + ((bx - ax) / L) * off], [bx, by]); }
    P = out;
  }
  return P;
}
// 번개 한 줄기 (빛 세 겹: 넓은 푸른 빛 · 노란 빛 · 흰 심). 깜빡이고, flick 번 다시 갈라진다.
function zap(L, x0, y0, x1, y1, o) {
  const life = o?.life || 260, w = o?.w || 3, br = o?.branches ?? 2, again = o?.again ?? 1;
  let lines = [];
  const make = () => {
    const main = boltPts(x0, y0, x1, y1, o?.rough ?? 0.22, o?.depth ?? 6);
    lines = [[main, 1]];
    for (let i = 0; i < br; i++) { const j = 3 + Math.floor(Math.random() * (main.length * 0.6)), [bx, by] = main[Math.min(j, main.length - 1)], ang = Math.atan2(y1 - y0, x1 - x0) + rnd(-0.9, 0.9), Lb = Math.hypot(x1 - x0, y1 - y0) * rnd(0.2, 0.4); lines.push([boltPts(bx, by, bx + Math.cos(ang) * Lb, by + Math.sin(ang) * Lb, 0.25, 4), 0.5]); }
  };
  make();
  let flips = 0;
  return FX.draw(L, life, (g, u) => {
    if (again && u > 0.45 && flips < again) { flips++; make(); }
    const al = (u < 0.08 ? 1 : 0.55 + 0.45 * Math.random()) * (u > 0.7 ? (1 - u) / 0.3 : 1);
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [pass, col, ww, aa] of [[0, '#7FA8FF', 5, 0.25], [1, YEL, 2.2, 0.7], [2, '#FFFFFF', 0.9, 1]]) {
      void pass;
      for (const [P, m] of lines) {
        g.strokeStyle = rgba(col, al * aa); g.lineWidth = w * ww * m * 0.5;
        g.beginPath(); g.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) g.lineTo(P[i][0], P[i][1]); g.stroke();
      }
    }
  }, { z: o?.z ?? 7, delay: o?.delay, blend: 'lighter' });
}
// 불꽃 튐
const spark = (L, x, y, k, o) => FX.spawn(L, { sp: SP.streak, color: pick(SPK), x, y, vx: o?.vx ?? rnd(-260, 260) * k, vy: o?.vy ?? rnd(-320, 40) * k, ay: 700 * k, drag: 1.2, s: rnd(10, 18) * k, s1: 2, st: 0.012, life: o?.life ?? rnd(260, 480), delay: o?.delay, fi: 0, fo: 0.5, o: 1, blend: 'lighter', z: 7 });
const glow = (L, x, y, r, color, o) => FX.spawn(L, { sp: SP.glow, color, x, y, s: r * (o?.s0 ?? 0.6), s1: r * (o?.s1 ?? 1.6), se: 'out3', o: o?.o ?? 0.8, fi: 0.03, fo: o?.fo ?? 0.3, life: o?.life ?? 300, delay: o?.delay, blend: 'lighter', z: o?.z ?? 2 });
// 내리꽂힘: (x,y) 에 위에서 번개 + 번쩍 + 땅 불꽃
function strike(L, x, y, h, k, o) {
  zap(L, x + rnd(-0.25, 0.25) * h, y - h, x, y, { w: (o?.w ?? 3.2) * k, life: o?.life ?? 300, branches: 3, delay: o?.delay });
  later(o?.delay || 0, () => {
    glow(L, x, y, (o?.r ?? 50) * k, '#FFF6C2', { o: 0.9, life: 260 });
    FX.shock(L, x, y, 6 * k, (o?.r ?? 50) * k, YEL, { w: 2.5 * k, life: 380, sq: 0.55 });
    for (let i = 0; i < (o?.n ?? 10); i++) spark(L, x, y, k);
  });
}

MOVE[ID] = {
  // 카드 둘레로 전기가 지지직 튀며 날아온다
  deal(el, t, c) {
    A.set(el, { r: t.r - c.d * 160 });
    const L = c.layer, w = c.w, sm = c.small;
    let done = false;
    if (L && !c.plain) {
      const tick = FX.pace(sm ? 120 : 60);
      FX.follow(700, (ms, u, dt) => {
        if (done || !el.isConnected) return;
        const s = A.st(el);
        for (let i = tick(dt); i > 0; i--) { const a0 = rnd(0, P2), a1 = a0 + rnd(0.8, 2), rr = w * 0.62; zap(L, s.x + Math.cos(a0) * rr, s.y + Math.sin(a0) * rr * 1.3, s.x + Math.cos(a1) * rr, s.y + Math.sin(a1) * rr * 1.3, { w: 1.4 * (w / 100), life: 110, branches: 0, again: 0, depth: 4, rough: 0.35, z: 6 }); }
      });
    }
    const p = A.fly(el, { x: t.x, y: t.y, s: t.s }, { cfg: { k: 180, c: 20 }, lift: 0.16, bounce: -0.5 * t.s,
      onLand: () => {
        done = true;
        if (!sm && !c.mute) Snd.card(ID, 'land');
        if (!L || c.plain) return;
        flash(el);
        const k = w / 100;
        glow(L, t.x, t.y, 0.8 * w, '#FFF6C2', { o: 0.6, life: 220 });
        for (let i = 0; i < (sm ? 3 : 7); i++) spark(L, t.x + rnd(-0.3, 0.3) * w, t.y + 0.5 * w, k, { vy: -rnd(80, 260) * k });
      } });
    A.to(el, { r: t.r }, { k: 110, c: 14 });
    return p;
  },
  // 뒤집을 때 카드 위로 전기가 번쩍
  flip(el, c) {
    flash(el);
    A.kick(el, { s: 1.4 * c.k, r: rnd(-6, 6) });
    if (!c.plain && c.layer) {
      const L = c.layer, k = c.w / 100;
      zap(L, c.x - 0.5 * c.w, c.y - 0.7 * c.w, c.x + 0.5 * c.w, c.y + 0.7 * c.w, { w: 1.8 * k, life: 200, branches: 1, depth: 5 });
      for (let i = 0; i < (c.small ? 2 : 5); i++) spark(L, c.x, c.y, k);
    }
    return A.to(el, { ry: 180 }, { k: 230, c: 20 });
  },
};
CHEER[ID] = (el, c) => {
  flash(el);
  A.kick(el, { y: -9 * c.w, s: 1.8 * c.k });
  if (!c.layer) return;
  strike(c.layer, c.x, c.y + 0.2 * c.w, 2.6 * c.w, c.w / 100, { r: 80, n: 12 });
};

const q = (c) => c.quick || FX.FXT.f || 1;
SETS[ID] = {
  tint: YEL,
  // 체크: 캐릭터 옆에 작은 번개가 톡
  check(c) {
    const L = c.layer, k = c.k, x = c.at.x + 22 * k, y = c.at.y - 10 * k;
    zap(L, x + 4 * k, y - 46 * k, x, y, { w: 1.6 * k, life: 200, branches: 1, depth: 5 });
    for (let i = 0; i < 4; i++) spark(L, x, y, k * 0.8);
    Snd.at(0, (t, I) => { I.hiss(t, 6000, 2000, 0.9, 0.08, 0.08, 0.001); I.crackle(t, 4, 0.12, 0.8); });
  },
  // 걸기: 칩에 번개가 톡 떨어지고 불꽃이 튄다
  bet(c, big) {
    const L = c.layer, k = c.k, b = c.bet;
    Snd.at(0, (t, I) => { I.hiss(t, 7000, 1500, 0.9, 0.12, 0.12, 0.001); I.crackle(t, 6, 0.2, 1); I.tone(t, 140, 60, 0.1, 0.18); if (big) { I.hiss(t + 0.08, 1500, 200, 0.5, 0.1, 0.5, 0.01, 'lowpass'); I.rumble(t + 0.08, 0.5, 0.6); } });
    strike(L, b.x, b.y, (big ? 110 : 80) * k, k, { w: big ? 2.8 : 2.2, r: big ? 44 : 32, n: big ? 10 : 6, life: 240 });
  },
  // 접기: 번개를 맞고 번쩍인 뒤 불꽃을 끌며 덱 쪽으로 빨려 든다
  fold(c, els, d, o) {
    const L = c.layer, mine = !!o.mine, cw = L ? L.clientWidth : 400, ch = L ? L.clientHeight : 700, tx = cw / 2, ty = ch * 0.28;
    els.forEach((el, j) => later(j * 90, () => {
      if (!el.isConnected) return;
      const p = now(el), k = Math.max(0.6, p.w / 100);
      strike(L, p.x, p.y, (mine ? 1.8 : 1.4) * p.w, k, { w: 2.6, r: 40, n: mine ? 10 : 5, life: 240 });
      flash(el); A.kick(el, { x: rnd(-4, 4), r: rnd(-14, 14) });
      later(220, () => {
        if (!el.isConnected) return;
        A.to(el, { x: tx, y: ty, s: p.s * 0.15, r: p.r + (j ? 400 : -400) }, { k: 140, c: 16 });
        A.fade(el, 0, 300);
        const tick = FX.pace(18);
        FX.follow(320, (ms, u, dt) => { if (!el.isConnected) return; const s = A.st(el); for (let i = tick(dt); i > 0; i--) spark(L, s.x, s.y, k * 0.8, { vx: rnd(-60, 60) * k, vy: rnd(-60, 60) * k, life: 260 }); });
      });
    }));
    return 540 + (els.length - 1) * 90;
  },
  // 올인: 칩에 큰 번개가 내리꽂히고 양옆으로 갈라진다
  allin(c) {
    const L = c.layer, k = c.k, b = c.bet;
    Snd.at(0, (t, I) => { I.crackle(t, 14, 0.4, 1); I.hiss(t + 0.35, 8000, 600, 0.7, 0.3, 0.2, 0.001); I.tone(t + 0.35, 120, 40, 0.3, 0.5); I.hiss(t + 0.4, 1600, 150, 0.5, 0.18, 1.2, 0.02, 'lowpass'); I.rumble(t + 0.4, 1, 1.4); });
    for (let i = 0; i < 5; i++) zap(L, b.x + rnd(-40, 40) * k, b.y + rnd(-50, 10) * k, b.x + rnd(-40, 40) * k, b.y + rnd(-50, 10) * k, { w: 1.4 * k, life: 120, branches: 0, depth: 4, delay: i * 60, again: 0 });
    later(350, () => { strike(L, b.x, b.y, 200 * k, k, { w: 4.2, r: 80, n: 18, life: 380 }); zap(L, b.x, b.y - 90 * k, b.x - 70 * k, b.y + 10 * k, { w: 2.2 * k, life: 260, branches: 1 }); zap(L, b.x, b.y - 90 * k, b.x + 70 * k, b.y + 14 * k, { w: 2.2 * k, life: 260, branches: 1, delay: 40 }); });
  },
  // 이기면: 테이블 위쪽에 먹구름이 끼고, 번개 여러 줄기가 연달아 내리꽂힌다
  win(c) {
    const L = c.layer, a = c.at, k = c.k, R = c.area || { x0: a.x - 160 * k, x1: a.x + 160 * k, y0: a.y - 220 * k, y1: a.y + 220 * k }, Q = q(c);
    const W = R.x1 - R.x0, H = R.y1 - R.y0, life = 1500 / Q;
    later(c.lag - 80, () => {
      FX.draw(L, life, (g, u) => { // 먹구름: 펠트 위쪽 가운데가 어두워진다 (가장자리로 갈수록 옅게)
        const al = (u < 0.15 ? u / 0.15 : u > 0.8 ? (1 - u) / 0.2 : 1) * 0.5;
        g.save(); g.translate((R.x0 + R.x1) / 2, R.y0 + H * 0.12); g.scale(W * 0.5, H * 0.42);
        const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, rgba('#10152A', al)); gr.addColorStop(0.65, rgba('#10152A', al * 0.6)); gr.addColorStop(1, 'rgba(16,21,42,0)');
        g.fillStyle = gr; g.fillRect(-1, -1, 2, 2); g.restore();
      }, { z: 0, blend: 'source-over' });
      const n = c.mine ? 6 : 4;
      for (let i = 0; i < n; i++) {
        const tx = a.x + (i === 0 ? 0 : rnd(-0.32, 0.32) * W), ty = a.y + (i === 0 ? 0 : rnd(-0.15, 0.2) * H);
        later((120 + i * 170) / Q, () => strike(L, tx, ty, ty - R.y0 + 20 * k, k * (i === 0 ? 1.4 : 1.1), { w: i === 0 ? 4.6 : 3.4, r: i === 0 ? 90 : 60, n: i === 0 ? 18 : 10, life: 360 }));
      }
      later(140, () => FX.draw(L, 420, (g, u) => { const al = (u < 0.1 ? 1 : Math.random() < 0.3 ? 0.6 : 0.15) * (1 - u) * 0.5; g.save(); g.translate((R.x0 + R.x1) / 2, (R.y0 + R.y1) / 2); g.scale(W * 0.5, H * 0.5); const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, rgba('#EAF0FF', al)); gr.addColorStop(0.8, rgba('#EAF0FF', al * 0.6)); gr.addColorStop(1, 'rgba(234,240,255,0)'); g.fillStyle = gr; g.fillRect(-1, -1, 2, 2); g.restore(); }, { z: 1, blend: 'lighter' }));
    });
  },
  fly: { lift: 0.18, cfg: { k: 170, c: 19 }, stagger: 22, land(c, p, i) { if (i % 2 === 0) spark(c.layer, p.x, p.y, c.k * 0.8, { vy: -rnd(60, 160) * c.k }); } },
};

Snd.skin(ID, {
  deal: (t, I) => { I.crackle(t, 5, 0.25, 0.7); I.hiss(t, 4000, 9000, 1, 0.04, 0.2, 0.01, 'highpass'); },
  land: (t, I) => { I.hiss(t, 6000, 1500, 0.9, 0.1, 0.08, 0.001); I.tone(t, 120, 60, 0.12, 0.14); I.crackle(t, 3, 0.1, 0.8); },
  flip: (t, I) => { I.hiss(t, 8000, 3000, 1, 0.08, 0.06, 0.001, 'highpass'); I.crackle(t, 4, 0.12, 0.8); },
  fold: (t, I) => { I.hiss(t, 8000, 800, 0.8, 0.2, 0.15, 0.001); I.tone(t, 110, 45, 0.2, 0.3); I.crackle(t + 0.2, 8, 0.3, 0.9); I.whoosh(t + 0.22, 0.5, 0.3, false); },
  win: (t, I) => {
    t += 0.1;
    for (let i = 0; i < 4; i++) { const s = t + 0.12 + i * 0.17; I.hiss(s, 9000, 700, 0.7, 0.26, 0.16, 0.001); I.tone(s, 130, 42, 0.26, 0.35); I.crackle(s, 6, 0.2, 1); } // 번개 치는 소리
    I.hiss(t + 0.2, 1400, 120, 0.5, 0.2, 2, 0.05, 'lowpass'); I.rumble(t + 0.2, 1.4, 2); // 우르릉
  },
});

kitCss(ID, (u) =>
  '.card.dk-bolt{--cf:linear-gradient(160deg,#141A2C,#2A3454);--ci:#F2F6FF;--cr:#FF6A55;--ce:#FFD83D;--cb:url("' + u(IMG.back) + '") center/100% 100% no-repeat #10152A;--cbe:#FFD83D;--cbs:#05070E}'
  + '.card.dk-bolt.fl .cf::before{background:#FFF6C2}'
  // 구름 속이 번쩍이고, 그 순간 번개 한 줄기가 보인다 (같은 박자)
  + '.card.dk-bolt .bol{position:absolute;inset:0;background:radial-gradient(60% 40% at 58% 30%,rgba(200,215,255,.55),transparent 70%);opacity:0;animation:boFlash 5.2s linear infinite;pointer-events:none}'
  + '.card.dk-bolt .bof{position:absolute;inset:0;background:url("' + u(IMG.fork) + '") center/100% 100% no-repeat;opacity:0;animation:boFlash 5.2s linear infinite;pointer-events:none;z-index:1}'
  + '@keyframes boFlash{0%,84%{opacity:0}85%{opacity:1}87%{opacity:.15}89%{opacity:.9}92%{opacity:0}100%{opacity:0}}'
  + '.card.dk-bolt .cf.back{box-shadow:0 0 0 1.5px #FFD83D,0 0 10px 1px rgba(255,216,61,.35)}'
  // 테두리: 먹구름 고리 + 번개 (가끔 번쩍)
  + '.avf[data-set=bolt]{--fw:0px;box-shadow:none}'
  + '.avf[data-set=bolt]::before{inset:-27%;border-radius:0;background:url("' + u(IMG.ring) + '") center/100% 100% no-repeat;-webkit-mask:none;mask:none;animation:avfSpin 24s linear infinite}'
  + '.avf[data-set=bolt]::after{left:86%;top:8%;width:calc(10px*var(--k));height:calc(15px*var(--k));transform:translate(-50%,-50%) rotate(14deg);background:#FFD83D;clip-path:polygon(64% 0,14% 56%,46% 56%,30% 100%,86% 40%,54% 40%,78% 0);filter:drop-shadow(0 0 3px #FFD83D);animation:boIcon 3.4s linear infinite}'
  + '@keyframes boIcon{0%,84%{opacity:1}86%{opacity:.3}88%{opacity:1}90%{opacity:.4}92%,100%{opacity:1}}'
  + '.avf[data-set=bolt] b{display:none}');
