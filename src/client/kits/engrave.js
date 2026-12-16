// 판화 세트 (자수정 450, 4단계): 검은 바탕에 은빛 기요셰(돌림 무늬) 선을 새긴 카드 + 별을 새긴 은 메달 (tools/art/engrave.py).
// 2026-12-16 사용자: "전에 나오는 거 참고해서 더 화려하게, 빨간색 찍는 거는 별로" → 붉은 인장·붉은 잉크를 빼고 은 메달·은빛 불꽃으로 바꿨다.
// 뒷면: 새긴 선을 따라 은빛이 한 바퀴씩 돌고(선이 새겨지는 듯), 은빛 결이 훑는다.
// 뒤집을 때는 카드 둘레로 돌림 무늬가 그려졌다 사라진다. 접으면 잉크 롤러가 카드 위를 지나가며 카드를 잉크로 덮고,
// 찍힌 무늬만 남았다가 바랜다. 올인은 칩 둘레로 큰 돌림 무늬가 그려지고 작은 은 메달이 꾹 눌린다.
// 이기면 큰 은 메달이 테이블 가운데에 꾹 눌러 찍히고, 은빛이 훑고, 은 불꽃이 튀고, 무늬 고리가 퍼진다. 소리: 판을 누르는 소리, 메달이 쿵, 은빛 울림.
import * as A from '../anim.js';
import * as FX from '../fx.js';
import { Snd } from '../sound.js';
import { ART, MOVE, CHEER, flash, sheen, faceFade, later } from '../decks.js';
import { SETS } from '../sets.js';
import { kitCss, pick, now, rgba } from './kit.js';

const ID = 'engrave', D = 'sets/engrave/';
const IMG = { back: D + 'back.webp', lines: D + 'lines.webp', medal: D + 'medal.webp', ring: D + 'ring.webp' };
const SILV = ['#FFFFFF', '#E3E7EC', '#C9CED6'];
const { rnd, P2, SP } = FX;
let warm = false;
function warmUp() { if (warm || typeof document === 'undefined') return; warm = true; FX.preload([[IMG.medal]]); }

const BACK = '<i class="enl"></i>';
const prev = ART[ID] || {};
ART[ID] = { get back() { warmUp(); return BACK; }, front: prev.front || '' };

// 돌림 곡선(하이포트로코이드) 한 줄: 반지름 1 에 맞춘 점들
function troch(R, r, d, n) {
  const k = (R - r) / r, g = (a, b) => (b ? g(b, a % b) : a), T = (2 * Math.PI * r) / g(R, r), P = [];
  let m = 0;
  for (let i = 0; i <= n; i++) { const t = (T * i) / n, x = (R - r) * Math.cos(t) + d * Math.cos(k * t), y = (R - r) * Math.sin(t) - d * Math.sin(k * t); P.push([x, y]); m = Math.max(m, Math.hypot(x, y)); }
  return P.map(([x, y]) => [x / m, y / m]);
}
const ROS = troch(96, 36, 52, 420), ROS2 = troch(120, 45, 70, 520), ROS3 = troch(80, 30, 24, 300);
// 돌림 무늬가 (x,y) 둘레에 반지름 r 로 그려졌다 사라진다 (그려지는 끝이 밝다)
function rosette(L, x, y, r, life, o) {
  const P = o?.shape || ROS, rot = o?.rot ?? rnd(0, P2), draw = o?.draw ?? 0.55, col = o?.color || '#E3E7EC', lw = o?.lw ?? 1;
  return FX.draw(L, life, (g, u) => {
    const e = Math.min(1, u / draw), n = Math.max(2, Math.floor(P.length * e)), al = u > 0.7 ? (1 - u) / 0.3 : 1, c = Math.cos(rot + u * (o?.spin ?? 0.5)), s = Math.sin(rot + u * (o?.spin ?? 0.5));
    g.lineWidth = lw; g.lineJoin = 'round'; g.strokeStyle = rgba(col, 0.9 * al);
    g.beginPath();
    for (let i = 0; i < n; i++) { const [px, py] = P[i], X = x + (px * c - py * s) * r, Y = y + (px * s + py * c) * r * (o?.sq ?? 1); if (i) g.lineTo(X, Y); else g.moveTo(X, Y); }
    g.stroke();
    if (e < 1) { const [px, py] = P[n - 1], X = x + (px * c - py * s) * r, Y = y + (px * s + py * c) * r * (o?.sq ?? 1), hg = g.createRadialGradient(X, Y, 0, X, Y, lw * 6); hg.addColorStop(0, rgba('#FFFFFF', al)); hg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = hg; g.fillRect(X - lw * 6, Y - lw * 6, lw * 12, lw * 12); }
  }, { z: o?.z ?? 6, delay: o?.delay, blend: o?.blend || 'source-over' });
}
const glint = (L, x, y, k, o) => {
  const s = (o?.s ?? rnd(9, 15)) * k, r = rnd(0, P2), life = o?.life ?? rnd(380, 620);
  FX.spawn(L, { sp: SP.star, color: '#C9CED6', x, y, s, s1: s * 0.15, r, vr: 2, life, delay: o?.delay, fi: 0.1, fo: 0.5, o: 0.9, blend: 'source-over', z: 7 });
  FX.spawn(L, { sp: SP.star, color: '#FFFFFF', x, y, s: s * 0.55, s1: s * 0.1, r, vr: 2, life, delay: o?.delay, fi: 0.1, fo: 0.5, o: 1, blend: 'lighter', z: 8 });
};
// 은 불꽃 (튀었다 떨어지며 반짝인다)
const drop = (L, x, y, k, o) => FX.spawn(L, { sp: SP.star, color: pick(SILV), x, y, vx: o?.vx ?? rnd(-200, 200) * k, vy: o?.vy ?? rnd(-220, -40) * k, ay: 600 * k, drag: 1, s: (o?.s ?? rnd(6, 12)) * k, s1: 2 * k, r: rnd(0, P2), vr: rnd(-6, 6), life: o?.life ?? rnd(500, 800), delay: o?.delay, fi: 0, fo: 0.6, o: 1, blend: 'lighter', z: 6, flick: 0.3 });
// 은 메달이 위에서 내려와 꾹 눌러 찍히고, 찍힌 뒤 은빛이 한 번 훑는다 (r: 반지름 px)
function stamp(L, x, y, r, life, o) {
  const SE = FX.art(IMG.medal), hit = o?.hit ?? 0.22, rot = o?.rot ?? rnd(-0.25, 0.25);
  return FX.draw(L, life, (g, u) => {
    if (!SE.ok) return;
    const fall = u < hit ? 1 - Math.pow(u / hit, 2) : 0, sc = 1 + fall * 0.9, al = (u < hit ? 0.35 + 0.65 * (u / hit) : u > 0.75 ? (1 - u) / 0.25 : 1);
    g.save(); g.globalAlpha = al; g.translate(x, y - fall * r * 0.5); g.rotate(rot); g.scale(sc, sc);
    if (u < hit) { g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = r * 0.4 * fall; g.shadowOffsetY = r * 0.25 * fall; }
    g.drawImage(SE.cv, -r, -r, 2 * r, 2 * r);
    const sw = (u - hit) / 0.3; // 찍힌 뒤 은빛 띠가 메달을 훑는다
    if (sw > 0 && sw < 1) {
      g.beginPath(); g.arc(0, 0, r * 0.96, 0, P2); g.clip();
      const bx = -r * 1.4 + sw * r * 2.8, gr = g.createLinearGradient(bx - r * 0.35, -r, bx + r * 0.35, r);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.fillRect(-r, -r, 2 * r, 2 * r);
    }
    g.restore();
  }, { z: o?.z ?? 6, delay: o?.delay });
}

MOVE[ID] = {
  // 내려앉으면 은빛 고리가 퍼지고 선 끝이 반짝인다
  deal(el, t, c) {
    warmUp();
    A.set(el, { r: t.r - c.d * 180 });
    const L = c.layer, w = c.w, sm = c.small;
    const p = A.fly(el, { x: t.x, y: t.y, s: t.s }, { cfg: { k: 150, c: 18 }, lift: 0.2, bounce: -0.5 * t.s,
      onLand: () => {
        if (!sm && !c.mute) Snd.card(ID, 'land');
        if (!L || c.plain) return;
        sheen(el);
        const k = w / 100;
        FX.shock(L, t.x, t.y, 0.3 * w, (sm ? 1 : 1.4) * w, '#E3E7EC', { w: 1.6 * k, life: 420 });
        if (!sm) FX.shock(L, t.x, t.y, 0.3 * w, 1.1 * w, '#C9CED6', { w: 1 * k, life: 380, delay: 70 });
        for (let i = 0; i < (sm ? 1 : 3); i++) glint(L, t.x + rnd(-0.4, 0.4) * w, t.y + rnd(-0.6, 0.6) * w, k, { delay: i * 50 });
      } });
    A.to(el, { r: t.r }, { k: 84, c: 13 });
    return p;
  },
  // 뒤집기: 카드 둘레로 돌림 무늬가 그려졌다 사라진다
  flip(el, c) {
    sheen(el);
    A.kick(el, { s: 1.1 * c.k });
    if (!c.plain && c.layer) rosette(c.layer, c.x, c.y, 0.85 * c.w, 640, { shape: ROS2, draw: 0.5, lw: Math.max(0.8, c.w / 90), spin: 0.6 });
    return A.to(el, { ry: 180 }, { k: 200, c: 19 });
  },
};
CHEER[ID] = (el, c) => {
  sheen(el); flash(el);
  A.kick(el, { y: -8 * c.w, s: 1.6 * c.k });
  if (!c.layer) return;
  const L = c.layer, k = c.w / 100;
  rosette(L, c.x, c.y, 1.0 * c.w, 900, { shape: ROS2, lw: 1.2 * k });
  stamp(L, c.x + 0.25 * c.w, c.y + 0.35 * c.w, 0.32 * c.w, 900, { hit: 0.25 });
};

const q = (c) => c.quick || FX.FXT.f || 1;
SETS[ID] = {
  tint: '#C9CED6',
  // 체크: 캐릭터 옆에 작은 돌림 무늬가 그려진다
  check(c) {
    rosette(c.layer, c.at.x + 24 * c.k, c.at.y - 22 * c.k, 13 * c.k, 700, { shape: ROS3, lw: 0.9 * c.k });
    Snd.at(0, (t, I) => { I.hiss(t, 6000, 0, 1, 0.03, 0.05, 0.002, 'highpass'); I.chime(t + 0.05, 2349, 0.4, 0.6); });
  },
  // 걸기: 칩 둘레로 돌림 무늬가 빙글 그려지고 은빛이 반짝인다
  bet(c, big) {
    const L = c.layer, k = c.k, b = c.bet;
    Snd.at(0, (t, I) => { I.hiss(t, 3000, 6000, 1, 0.04, 0.3, 0.05, 'highpass'); I.chime(t + 0.3, 1976, 0.5, 0.7); if (big) I.chime(t + 0.36, 2637, 0.4, 0.7); });
    rosette(L, b.x, b.y, (big ? 34 : 26) * k, 620, { sq: 0.6, lw: 1 * k, draw: 0.5 });
    for (let i = 0; i < (big ? 4 : 2); i++) glint(L, b.x + rnd(-20, 20) * k, b.y - rnd(4, 20) * k, k, { delay: 280 + i * 50 });
  },
  // 접기: 잉크 롤러가 카드 위를 지나가며 카드를 잉크로 덮고, 찍힌 무늬만 남았다가 바랜다
  fold(c, els, d, o) {
    const L = c.layer, mine = !!o.mine, life = mine ? 900 : 760, roll = 0.42;
    els.forEach((el, j) => later(j * 80, () => {
      if (!el.isConnected) return;
      const p = now(el), w = p.w, h = w * 1.4, rot = (p.r * Math.PI) / 180, k = Math.max(0.6, w / 100);
      FX.draw(L, life, (g, u) => {
        const e = Math.min(1, u / roll), rx = -w / 2 - w * 0.12 + e * (w + w * 0.24), fade = u < roll ? 1 : Math.max(0, 1 - (u - roll) / (1 - roll));
        g.save(); g.translate(p.x, p.y); g.rotate(rot);
        // 잉크가 덮인 자리 (롤러가 지나간 곳)
        const inkW = Math.max(0, Math.min(w, rx + w / 2));
        if (inkW > 0) { g.globalAlpha = fade * (u < roll ? 1 : 0.9); g.fillStyle = '#121014'; g.fillRect(-w / 2, -h / 2, inkW, h); }
        // 찍힌 무늬 (잉크 위의 은빛 돌림 무늬)
        if (u > roll * 0.6) { g.globalAlpha = fade * Math.min(1, (u - roll * 0.6) / 0.2) * 0.85; g.strokeStyle = '#C9CED6'; g.lineWidth = Math.max(0.6, w / 140); g.beginPath(); ROS.forEach(([px, py], i) => (i ? g.lineTo(px * w * 0.36, py * w * 0.36) : g.moveTo(px * w * 0.36, py * w * 0.36))); g.stroke(); }
        // 롤러
        if (u < roll + 0.08) {
          const ra = u < roll ? 1 : 1 - (u - roll) / 0.08, rw = w * 0.2, rh = h * 1.12, gr = g.createLinearGradient(rx - rw / 2, 0, rx + rw / 2, 0);
          gr.addColorStop(0, '#1B1B20'); gr.addColorStop(0.35, '#6A6E78'); gr.addColorStop(0.5, '#D9DDE2'); gr.addColorStop(0.65, '#6A6E78'); gr.addColorStop(1, '#141418');
          g.globalAlpha = ra; g.fillStyle = gr; g.beginPath(); g.roundRect ? g.roundRect(rx - rw / 2, -rh / 2, rw, rh, rw * 0.45) : g.rect(rx - rw / 2, -rh / 2, rw, rh); g.fill();
          g.fillStyle = '#2A2A2E'; g.fillRect(rx - rw * 0.12, -rh / 2 - rw * 0.35, rw * 0.24, rw * 0.35); g.fillRect(rx - rw * 0.12, rh / 2, rw * 0.24, rw * 0.35);
        }
        g.restore(); g.globalAlpha = 1;
      }, { z: 6 });
      later(life * roll, () => { if (el.isConnected) { faceFade(el, 0, 0); A.set(el, { o: 0 }); } for (let i = 0; i < (mine ? 3 : 1); i++) glint(L, p.x + rnd(-0.3, 0.3) * w, p.y + rnd(-0.4, 0.4) * w, k); });
    }));
    return 820 * 0.42 + 40 + (els.length - 1) * 80;
  },
  // 올인: 칩 둘레로 큰 돌림 무늬 둘이 엇갈려 그려지고, 칩 위에 은 메달이 꾹 눌린다
  allin(c) {
    const L = c.layer, k = c.k, b = c.bet;
    warmUp();
    Snd.at(0, (t, I) => { I.hiss(t, 2000, 7000, 1, 0.05, 0.6, 0.1, 'highpass'); I.shimmer(t + 0.1, [1568, 1976, 2349], 0.8, 0.7); I.tone(t + 0.62, 90, 45, 0.3, 0.35); I.hiss(t + 0.62, 1800, 200, 0.6, 0.16, 0.2, 0.002, 'lowpass'); I.chime(t + 0.66, 1319, 0.6, 1.1); });
    rosette(L, b.x, b.y, 64 * k, 1200, { shape: ROS2, sq: 0.62, lw: 1.3 * k, draw: 0.45, spin: 0.5 });
    rosette(L, b.x, b.y, 44 * k, 1200, { shape: ROS, sq: 0.62, lw: 1.1 * k, draw: 0.45, spin: -0.6, delay: 80 });
    stamp(L, b.x, b.y - 8 * k, 22 * k, 1100, { delay: 520, hit: 0.18 });
    later(620, () => { FX.shock(L, b.x, b.y, 10 * k, 70 * k, '#E3E7EC', { w: 3 * k, life: 500, sq: 0.6 }); for (let i = 0; i < 10; i++) drop(L, b.x, b.y - 8 * k, k); });
  },
  // 이기면: 큰 은 메달이 테이블 가운데에 꾹 찍히고, 은빛이 훑고, 은 불꽃이 튀고, 은빛 무늬 고리가 퍼진다
  win(c) {
    const L = c.layer, a = c.at, k = c.k, R = c.area || { x0: a.x - 160 * k, x1: a.x + 160 * k, y0: a.y - 220 * k, y1: a.y + 220 * k }, Q = q(c);
    warmUp();
    const W = R.x1 - R.x0, H = R.y1 - R.y0, r = Math.min(W, H) * (c.mine ? 0.26 : 0.22), life = 1800 / Q;
    later(c.lag - 80, () => {
      rosette(L, a.x, a.y, r * 1.35, life * 0.6, { shape: ROS2, lw: 1.3 * k, draw: 0.4, spin: 0.4, z: 4 });
      stamp(L, a.x, a.y, r, life, { hit: 0.24, z: 6 });
      later(life * 0.24, () => {
        FX.flash(L, a.x, a.y, r * 1.2, '#F4F6FA', { life: 240 });
        FX.shock(L, a.x, a.y, r * 0.8, r * 2.6, '#FFFFFF', { w: 4 * k, life: 560 });
        FX.shock(L, a.x, a.y, r * 0.8, r * 2.1, '#E3E7EC', { w: 2.5 * k, life: 520, delay: 70 / Q });
        for (let i = 0; i < (c.mine ? 30 : 20); i++) { const an = rnd(0, P2), v = rnd(160, 420) * k; drop(L, a.x + Math.cos(an) * r * 0.7, a.y + Math.sin(an) * r * 0.7, k * 1.2, { vx: Math.cos(an) * v, vy: Math.sin(an) * v - 80 * k }); }
        for (let i = 0; i < 2; i++) rosette(L, a.x, a.y, r * (1.25 + i * 0.3), life * 0.55, { shape: [ROS3, ROS][i], lw: 0.9 * k, draw: 0.35, delay: (i * 80) / Q, z: 4, color: '#C9CED6' });
        for (let i = 0; i < 8; i++) glint(L, a.x + rnd(-1.4, 1.4) * r, a.y + rnd(-1.4, 1.4) * r, k * 1.2, { delay: i * 40 });
      });
    });
  },
  fly: { lift: 0.22, cfg: { k: 140, c: 17 }, stagger: 26, land(c, p, i) { if (i % 2 === 0) glint(c.layer, p.x, p.y, c.k * 0.8); } },
};

Snd.skin(ID, {
  deal: (t, I) => { I.hiss(t, 2400, 900, 0.7, 0.05, 0.12, 0.01); },
  land: (t, I) => { I.tone(t, 160, 90, 0.1, 0.12); I.hiss(t, 1800, 0, 1, 0.06, 0.04, 0.002); I.chime(t + 0.02, 2349, 0.3, 0.5); },
  flip: (t, I) => { I.hiss(t, 4000, 9000, 1, 0.04, 0.4, 0.1, 'highpass'); I.chime(t + 0.1, 1976, 0.45, 0.8); },
  fold: (t, I) => { I.hiss(t, 300, 900, 0.5, 0.1, 0.38, 0.05, 'lowpass'); I.tone(t, 70, 60, 0.08, 0.38); I.hiss(t + 0.38, 1600, 0, 0.8, 0.05, 0.06, 0.002); }, // 롤러가 구르는 소리
  win: (t, I) => {
    t += 0.08;
    I.hiss(t, 2000, 7000, 1, 0.05, 0.4, 0.1, 'highpass');
    const h = t + 0.42; // 메달이 쿵
    I.tone(h, 110, 38, 0.36, 0.45); I.hiss(h, 2400, 200, 0.6, 0.22, 0.25, 0.002, 'lowpass'); I.rumble(h, 0.6, 0.6);
    for (let i = 0; i < 12; i++) I.hiss(h + 0.04 + Math.random() * 0.3, 900 + Math.random() * 1600, 0, 1.4, 0.04, 0.02, 0.001); // 은 불꽃
    I.shimmer(h + 0.08, [1319, 1568, 1976, 2637], 1.2, 0.9); I.chime(h + 0.2, 2637, 0.5, 1.2);
  },
});

kitCss(ID, (u) =>
  '.card.dk-engrave{--cb:url("' + u(IMG.back) + '") center/100% 100% no-repeat #0E0E10}'
  // 새긴 선을 따라 은빛이 한 바퀴씩 돈다 (선 자리만 보이게 가린 상자 안에서 빛살이 돈다)
  + '.card.dk-engrave .enl{position:absolute;inset:0;-webkit-mask:url("' + u(IMG.lines) + '") center/100% 100% no-repeat;mask:url("' + u(IMG.lines) + '") center/100% 100% no-repeat;overflow:hidden;pointer-events:none}'
  + '.card.dk-engrave .enl::before{content:"";position:absolute;left:50%;top:50%;width:200%;aspect-ratio:1;margin:-100% 0 0 -100%;background:conic-gradient(from 0deg,transparent 0 280deg,rgba(255,255,255,.16) 318deg,rgba(255,255,255,.7) 354deg,transparent 360deg);animation:turn 4.5s linear infinite}'
  + '.card.dk-engrave .cf.back::after{content:"";position:absolute;inset:-10% -70%;background:linear-gradient(105deg,transparent 44%,rgba(255,255,255,.2) 50%,transparent 56%);transform:translateX(-62%);animation:sheen 6s ease-in-out infinite;pointer-events:none;z-index:1}'
  + '.card.dk-engrave.sh .cf::after{content:"";position:absolute;inset:-10% -70%;background:linear-gradient(105deg,transparent 44%,rgba(255,255,255,.4) 50%,transparent 56%);animation:sheen1 .75s ease-out 1;pointer-events:none;z-index:1}'
  + '.card.dk-engrave.fl .cf::before{background:#F4F6F8}'
  + '.card.dk-engrave .cf.back{box-shadow:0 0 0 1.5px #C9CED6,0 0 8px 1px rgba(227,231,236,.3)}'
  // 테두리: 깔끔한 은 고리 (잔눈금, 천천히 돈다)
  + '.avf[data-set=engrave]{--fw:0px;box-shadow:none}'
  + '.avf[data-set=engrave]::before{inset:-27%;border-radius:0;background:url("' + u(IMG.ring) + '") center/100% 100% no-repeat;-webkit-mask:none;mask:none;animation:avfSpin 40s linear infinite}'
  + '.avf[data-set=engrave] b,.avf[data-set=engrave]::after{display:none}');
