// 오페라 세트 (자수정 750, 5단계): 금빛 무대 액자 안, 묶어 올린 벨벳 커튼 사이로 조명이 떨어지고 무대 위에 장미 한 송이 (tools/art/opera.py).
// 뒷면: 양쪽 커튼이 살랑이고, 조명 빛기둥이 깜빡이며 먼지가 떠오르고, 금빛이 훑는다.
// 나눠 줄 때 내려앉으면 조명이 비추고 꽃잎이 떨어진다. 뒤집으면 위에서 조명이 떨어진다.
// 접으면 카드 위에 작은 무대의 벨벳 커튼이 양쪽에서 닫히며 카드를 감추고 사라진다(모양이 바뀌는 접기).
// 올인은 조명 둘이 칩 위에서 엇갈리고 장미가 날아와 내려앉는다. 이기면 커튼콜: 테이블이 무대가 된다. 객석 불이 꺼지고 위 장막이 내려오고 막이 닫혔다 열리면,
// 조명이 이긴 사람에게 모이고 장미와 금종이가 쏟아지고 박수가 터진다. 효과의 커튼 · 장막 · 조명은 그림 파일 없이 직접 그린다 (2026-12-17 다시 만듦, 아래 「그리는 도구」).
// 소리: 현의 피치카토, 팀파니, 금관 팡파르, 박수. 테두리: 금 테 + 벨벳 + 장미.
import * as A from '../anim.js';
import * as FX from '../fx.js';
import { Snd } from '../sound.js';
import { ART, MOVE, CHEER, flash, sheen, faceFade, later } from '../decks.js';
import { SETS } from '../sets.js';
import { kitCss, pick, now, rgba } from './kit.js';

const ID = 'opera', D = 'sets/opera/';
const IMG = { back: D + 'back.webp', curtain: D + 'curtain.webp', top: D + 'top.webp', rose: D + 'rose.webp', ring: D + 'ring.webp' };
const RED = ['#C9182F', '#E0485E', '#8E1A30', '#B0122C'], GOLD = ['#F7CF52', '#FFE9A8', '#E9C47A', '#FFF6CF'], WARM = '#FFE8B0';
const { rnd, P2, SP } = FX;
let warm = false;
function warmUp() { if (warm || typeof document === 'undefined') return; warm = true; FX.preload([[IMG.rose]]); }

const BACK = '<i class="opb"></i><i class="opc l"></i><i class="opc r"></i><i class="opt"></i>';
const prev = ART[ID] || {};
ART[ID] = { get back() { warmUp(); return BACK; }, front: prev.front || '' };

/* ───────── 그리는 도구 ─────────
   2026-12-17 사용자: "오페라 세트 이펙트가 2D 너무 부자연스럽고 퀄리티 떨어져" → 다시 만들었다.
   전에는 커튼 그림 한 장을 가로로 늘였다 줄였고(고무처럼 늘어났다), 조명은 모서리가 선 사각형, 장미는 떠서 사라지는 그림이었다.
   · 커튼: 주름을 하나씩 그린다. 천의 폭은 그대로라서 모이면 주름이 깊어지고(어두운 골, 밝은 마루), 아래쪽은 위를 뒤따라오다가 멈추면 한두 번 흔들린다.
   · 조명: 가장자리가 스러지는 빛기둥 + 닿는 곳의 빛 웅덩이(바닥에서는 눕는다) + 빛 속의 먼지.
   · 장미: 높이만큼 떨어진 그림자와 함께 날아와 내려앉아 한 번 튀고 잠깐 머문다.
   · 금종이 · 꽃잎: 뒤집히며 떨어진다(앞뒤 색이 다르고, 가까운 것은 크고 빠르다). */
const c01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const eOut = (u) => 1 - Math.pow(1 - c01(u), 3);
const eIO = (u) => { u = c01(u); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
const V_SH = [36, 3, 13], V_BASE = [138, 19, 45], V_HI = [233, 76, 98], G_SH = [112, 72, 14], G_BASE = [224, 176, 82], G_HI = [255, 243, 200];
const mix3 = (a, b, t) => { t = c01(t); return 'rgb(' + ((a[0] + (b[0] - a[0]) * t) | 0) + ',' + ((a[1] + (b[1] - a[1]) * t) | 0) + ',' + ((a[2] + (b[2] - a[2]) * t) | 0) + ')'; };
const rr = (g, x, y, w, h, r) => { r = Math.max(0, Math.min(r, w / 2, h / 2)); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
// 주름마다 폭과 밝기가 조금씩 다르다 (자로 잰 듯 고르면 천 같지 않다)
const pleats = (n) => { const w = Array.from({ length: n }, () => rnd(0.78, 1.26)), sum = w.reduce((a, b) => a + b, 0); return w.map((v) => ({ w: v / sum, l: rnd(-0.07, 0.07) })); };

// 꽃잎 · 금종이 그림 (흰 그림에 색을 입혀 쓴다)
const PETAL = () => FX.made('opPetal', 20, 26, (g) => { g.beginPath(); g.moveTo(10, 25); g.bezierCurveTo(-2, 16, 1, 2, 10, 1); g.bezierCurveTo(19, 2, 22, 16, 10, 25); g.closePath(); const l = g.createLinearGradient(0, 0, 20, 26); l.addColorStop(0, '#FFFFFF'); l.addColorStop(1, 'rgba(255,255,255,.55)'); g.fillStyle = l; g.fill(); });
const CONF = () => FX.made('opConf', 8, 14, (g) => { g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, 8, 14); });
// 뒤집히며 떨어지는 조각: 뒤집힐 때 납작해지고 앞뒤 색이 다르다. 가까운 조각(dz 가 큰 것)은 크고 빠르고, 먼 조각은 작고 느리고 옅다.
function flutter(L, sp, front, back, o) {
  const dz = rnd(0.68, 1.42), w = rnd(5, 11) * (o.spin || 1), tf = FX.FXT.f || 1, F = FX.tint(sp, front), B = FX.tint(sp, back), ar = o.ar || 1;
  let ph = rnd(0, P2);
  return FX.spawn(L, { ...o, sp: F, s: o.s * dz, vy: (o.vy || 0) * (0.6 + 0.4 * dz), ay: (o.ay || 0) * dz, o: (o.o ?? 1) * (dz < 0.9 ? 0.78 : 1), z: dz > 1.15 ? 8 : 6,
    on: (p, u, ds) => { ph += (w / tf) * ds; const c = Math.cos(ph); p.sp = c < 0 ? B : F; p.ar = Math.max(0.14, Math.abs(c)) * ar; } });
}
const petal = (L, x, y, k, o) => flutter(L, PETAL(), pick(RED), '#6A0C1F', { x, y, vx: o?.vx ?? rnd(-40, 40) * k, vy: o?.vy ?? rnd(-60, 10) * k, ay: 120 * k, drag: 1.4, s: rnd(8, 12) * k, r: rnd(0, P2), vr: rnd(-3, 3), wob: rnd(20, 50) * k, wf: 4, life: o?.life ?? rnd(800, 1200), delay: o?.delay, fi: 0.05, fo: 0.7, o: 0.95, blend: 'source-over' });
const conf = (L, x, y, k, o) => flutter(L, CONF(), pick(GOLD), '#A0720E', { x, y, vx: o?.vx ?? rnd(-60, 60) * k, vy: o?.vy ?? rnd(-40, 40) * k, ay: 160 * k, drag: 1.6, s: rnd(5, 8) * k, ar: 1.6, r: rnd(0, P2), vr: rnd(-6, 6), wob: rnd(20, 60) * k, wf: 6, life: o?.life ?? rnd(900, 1400), delay: o?.delay, fi: 0.03, fo: 0.75, o: 1, blend: 'source-over', spin: 1.5 });
const glow = (L, x, y, r, color, o) => FX.spawn(L, { sp: SP.glow, color, x, y, s: r * (o?.s0 ?? 0.6), s1: r * (o?.s1 ?? 1.6), se: 'out3', o: o?.o ?? 0.8, fi: 0.03, fo: o?.fo ?? 0.3, life: o?.life ?? 460, delay: o?.delay, blend: o?.blend || 'lighter', z: o?.z ?? 1 });

// 빛기둥 한 줄기: 등 (sx, sy) 에서 닿는 곳 p 까지. 여러 겹을 겹쳐 가운데가 밝고 가장자리가 스러지고, 닿는 곳에서 사라진다. 빛 속에 먼지가 떠오른다.
function cone(g, sx, sy, p, r, al, seed, u, N) {
  const dx = p.x - sx, dy = p.y - sy, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
  const gr = g.createLinearGradient(sx, sy, p.x, p.y); gr.addColorStop(0, rgba(WARM, 0.34)); gr.addColorStop(0.45, rgba(WARM, 0.15)); gr.addColorStop(0.82, rgba(WARM, 0.06)); gr.addColorStop(1, rgba(WARM, 0));
  g.fillStyle = gr; g.globalAlpha = Math.min(1, al * 0.62);
  for (let j = 0; j < 6; j++) {
    const f = 1 - j * 0.15, r0 = r * 0.09 * f, r1 = r * 0.96 * f;
    g.beginPath(); g.moveTo(sx + nx * r0, sy + ny * r0); g.lineTo(p.x + nx * r1, p.y + ny * r1); g.lineTo(p.x - nx * r1, p.y - ny * r1); g.lineTo(sx - nx * r0, sy - ny * r0); g.closePath(); g.fill();
  }
  g.fillStyle = '#FFF6DC';
  for (let i = 0; i < N; i++) { // 먼지: 천천히 떠오르며 반짝인다
    let a = (i * 0.618 + seed * 0.37 - u * 0.3) % 1; if (a < 0) a += 1; a = 0.2 + 0.78 * a;
    const l = Math.sin(i * 12.9898 + seed) * 0.72, rl = r * (0.09 + 0.87 * a), tw = 0.5 + 0.5 * Math.sin(u * 44 + i * 2.4 + seed);
    g.globalAlpha = Math.min(1, al * 1.1 * tw * tw); g.beginPath(); g.arc(sx + dx * a + nx * l * rl, sy + dy * a + ny * l * rl, 0.7 + 0.25 * ((i * 7) % 3), 0, P2); g.fill();
  }
  g.globalAlpha = 1;
}
// 작은 조명: 위 (sx, sy) 의 등에서 테이블 위 (x, y) 로 떨어지는 빛. 닿는 곳에 누운 빛 웅덩이가 생긴다.
// o.path(u): 비추는 곳이 움직인다 · o.dust: 먼지 수
function beam(L, sx, sy, x, y, r, life, o) {
  const seed = rnd(0, 100), N = o?.dust ?? 6;
  return FX.draw(L, life, (g, u) => {
    const p = o?.path ? o.path(u) : { x, y }, env = u < 0.14 ? u / 0.14 : u > 0.76 ? (1 - u) / 0.24 : 1, al = env * (o?.o ?? 0.55) * (0.95 + 0.05 * Math.sin(u * 61 + seed));
    if (al <= 0.004) return;
    g.save();
    cone(g, sx, sy, p, r, al, seed, u, N);
    // 빛 웅덩이: 가운데가 뜨겁고, 둘레가 또렷하다가 부드럽게 스러진다
    g.translate(p.x, p.y); g.scale(1, 0.6);
    const pg = g.createRadialGradient(0, 0, 0, 0, 0, r * 1.12); pg.addColorStop(0, rgba('#FFFCF0', al)); pg.addColorStop(0.3, rgba(WARM, al * 0.62)); pg.addColorStop(0.7, rgba(WARM, al * 0.36)); pg.addColorStop(1, rgba(WARM, 0));
    g.fillStyle = pg; g.beginPath(); g.arc(0, 0, r * 1.12, 0, P2); g.fill();
    g.restore();
  }, { z: o?.z ?? 2, delay: o?.delay, blend: 'screen' });
}
// 장미 한 송이가 날아와 내려앉는다. 테이블 위의 그림자가 높이를 말해 준다: 높이 뜨면 크고 옅게 멀어지고, 내려앉으면 장미 밑으로 모인다.
// 닿으면 한 번 살짝 튀고, 잠깐 머물다 사라진다. o.onLand(x, y): 닿는 순간
function toss(L, x0, y0, x1, y1, k, life, o) {
  const RO = FX.art(IMG.rose), sz = (o?.size || 26) * k, top = o?.arc ?? 80 * k, spin = rnd(-5, 5), tum = rnd(1.5, 3), ph = rnd(0, P2), fly = 0.6, rest = 0.26;
  let landed = false;
  return FX.draw(L, life, (g, u) => {
    if (!RO.ok) return;
    const e = Math.min(1, u / fly), gx = x0 + (x1 - x0) * e, gy = y0 + (y1 - y0) * e, b = (u - fly) / 0.1;
    const h = e < 1 ? 4 * top * e * (1 - e) : b < 1 ? top * 0.08 * 4 * b * (1 - b) : 0, hf = Math.min(1, h / top);
    const al = u < 0.06 ? u / 0.06 : u > fly + rest ? Math.max(0, 1 - (u - fly - rest) / (1 - fly - rest)) : 1;
    if (e >= 1 && !landed) { landed = true; if (o?.onLand) o.onLand(gx, gy); }
    // 그림자
    const sr = sz * (0.52 + 0.34 * hf);
    g.save(); if (o?.clip) o.clip(g); g.globalAlpha = al * (0.36 - 0.22 * hf) * c01((e - 0.5) / 0.3); g.translate(gx + h * 0.16, gy + sz * 0.26 + h * 0.08); g.scale(1, 0.46);
    const sg = g.createRadialGradient(0, 0, 0, 0, 0, sr); sg.addColorStop(0, 'rgba(0,0,0,1)'); sg.addColorStop(0.5, 'rgba(0,0,0,.55)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = sg; g.beginPath(); g.arc(0, 0, sr, 0, P2); g.fill(); g.restore();
    // 장미: 뜬 만큼 위에, 가까워진 만큼 크게. 날아오는 동안 돌고 앞뒤로 구른다.
    const s = sz * (1 + 0.42 * hf);
    g.save(); g.globalAlpha = al; g.translate(gx, gy - h); g.rotate(e < 1 ? spin * e : spin); g.scale(1, e < 1 ? 0.8 + 0.2 * Math.cos(ph + tum * P2 * e) : 1); g.drawImage(RO.cv, -s / 2, -s / 2, s, s); g.restore();
  }, { z: o?.z ?? 7, delay: o?.delay });
}
// 내려앉은 장미에서 꽃잎이 몇 장 튄다
const scatter = (L, k, n) => (x, y) => { for (let i = 0; i < n; i++) petal(L, x + rnd(-4, 4) * k, y, k * 0.85, { vx: rnd(-70, 70) * k, vy: -rnd(30, 90) * k, life: rnd(420, 620) }); };

// 주름의 옆선이 위 끝의 자리에서 아래 끝의 자리로 얼마나 갔는지 (높이를 SEG 토막으로 나눈 자리마다). 천은 위에 매달려 있어 위쪽은 거의 곧고 아래로 갈수록 뒤처진다.
const SEG = 4, WY = Array.from({ length: SEG + 1 }, (_, j) => { const s = (1.24 - Math.sqrt(1.5376 - (0.96 * j) / SEG)) / 0.48; return 0.44 * s + 0.56 * s * s; });
// 커튼 한 폭. xo: 바깥 끝(고정) · dir: 안쪽 방향(+1 = 오른쪽으로) · st: 위 끝이 덮은 폭 · sb: 아래 끝이 덮은 폭(뒤따라온다) · full: 주름을 다 편 폭 · P: pleats()
// o.mini: 카드만 한 작은 커튼 · o.lit(g): 이 폭의 천 위에만 그리는 것 (조명이 닿은 자리)
function panel(g, xo, dir, st, sb, top, bot, full, P, t, o) {
  if (st < 0.6 && Math.abs(sb) < 0.6) return;
  const mini = !!(o && o.mini), H = bot - top, n = P.length, depth = Math.sqrt(Math.max(0, 1 - Math.min(1, st / full) ** 2)), yc = top + H * 0.62, ym = top + H * 0.5;
  const hem = Math.min(H * 0.016, (st / n) * 0.28) * (0.5 + 0.5 * depth), band = H * (mini ? 0.055 : 0.034), sw = Math.min(st, full) * 0.014;
  const bx = (f, i) => xo + dir * sb * f + Math.sin(t * 2.3 + i * 1.7) * sw * f; // 아래 끝의 주름 자리 (살랑임은 안쪽일수록 크다)
  const outline = () => { g.beginPath(); g.moveTo(xo, top); g.lineTo(xo + dir * st, top); g.quadraticCurveTo(xo + dir * (st + (sb - st) * 0.22), yc, bx(1, n), bot + hem); g.lineTo(xo, bot + hem); g.closePath(); };
  if (!mini) { // 밑단이 바닥에 드리우는 그늘: 커튼이 바닥에 닿아 있다
    const cs = g.createLinearGradient(0, bot - H * 0.012, 0, bot + H * 0.04); cs.addColorStop(0, 'rgba(0,0,0,.46)'); cs.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = cs; g.fillRect(Math.min(xo, xo + dir * sb), bot - H * 0.012, Math.abs(sb), H * 0.052);
  }
  g.fillStyle = mix3(V_BASE, V_SH, 0.5); outline(); g.fill(); // 바탕: 주름 사이로 뒤가 비치지 않게
  let a = 0;
  for (let i = 0; i < n; i++) {
    const f0 = a, f1 = (a += P[i].w), xt0 = xo + dir * st * f0, xt1 = xo + dir * st * f1, xb0 = bx(f0, i), xb1 = bx(f1, i + 1), hx = (xb0 + xb1) / 2;
    // 벨벳: 골은 어둡고 마루는 밝다. 깊이 접힐수록 차이가 커진다.
    const dk = 0.36 + 0.26 * depth, hi = 0.34 + 0.34 * depth + P[i].l;
    const cv = mix3(V_BASE, V_SH, dk), c1 = mix3(V_BASE, V_HI, hi * 0.3), c2 = mix3(V_BASE, V_HI, hi), c3 = mix3(V_BASE, V_SH, dk * 0.3);
    // 주름은 아래로 갈수록 휘고 폭도 달라진다. 높이를 몇 토막으로 나눠, 토막마다 그 자리의 기울기에 수직으로 색이 바뀌게 한다 (빛이 주름을 따라 휜다).
    for (let j = 0; j < SEG; j++) {
      const ya = top + (H * j) / SEG, yb = top + (H * (j + 1)) / SEG, wa = WY[j], wb = WY[j + 1];
      const a0 = xt0 + (xb0 - xt0) * wa, a1 = xt1 + (xb1 - xt1) * wa, b0 = xt0 + (xb0 - xt0) * wb, b1 = xt1 + (xb1 - xt1) * wb;
      const m0 = (a0 + b0) / 2, m1 = (a1 + b1) / 2, lean = (b0 + b1 - a0 - a1) / 2, hh = yb - ya, ll = Math.hypot(lean, hh), nx = hh / ll, ny = -lean / ll, pw = (m1 - m0) * nx;
      if (Math.abs(pw) < 0.35) continue;
      const ymid = (ya + yb) / 2, gr = g.createLinearGradient(m0, ymid, m0 + nx * pw, ymid + ny * pw);
      gr.addColorStop(0, cv); gr.addColorStop(0.28, c1); gr.addColorStop(0.46, c2); gr.addColorStop(0.64, c3); gr.addColorStop(1, cv);
      g.fillStyle = gr; g.beginPath(); g.moveTo(a0, ya); g.lineTo(a1, ya);
      if (j === SEG - 1) { g.lineTo(b1, bot); g.quadraticCurveTo(hx, bot + hem * 2, b0, bot); } else { g.lineTo(b1, yb + 0.6); g.lineTo(b0, yb + 0.6); }
      g.closePath(); g.fill();
    }
    if (Math.abs(xb1 - xb0) < 0.5) continue;
    // 밑단의 금 띠: 주름을 따라 같이 접힌다
    const k0 = ((xb0 - xt0) * 0.78) / (bot - yc), k1 = ((xb1 - xt1) * 0.78) / (bot - yc);
    const gr = g.createLinearGradient(xb0, 0, xb1, 0);
    gr.addColorStop(0, mix3(G_BASE, G_SH, 0.78)); gr.addColorStop(0.3, mix3(G_BASE, G_HI, 0.08)); gr.addColorStop(0.46, mix3(G_BASE, G_HI, 0.78)); gr.addColorStop(0.66, mix3(G_BASE, G_SH, 0.3)); gr.addColorStop(1, mix3(G_BASE, G_SH, 0.82));
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(xb0 - band * k0, bot - band); g.quadraticCurveTo(hx - (band * (k0 + k1)) / 2, bot - band + hem * 2, xb1 - band * k1, bot - band); g.lineTo(xb1, bot); g.quadraticCurveTo(hx, bot + hem * 2, xb0, bot); g.closePath(); g.fill();
  }
  // 위는 장막 그늘에 잠기고, 밑단 쪽도 조금 어둡다
  const sh = g.createLinearGradient(0, top, 0, bot);
  sh.addColorStop(0, 'rgba(14,0,5,.5)'); sh.addColorStop(0.14, 'rgba(14,0,5,.16)'); sh.addColorStop(0.36, 'rgba(14,0,5,0)'); sh.addColorStop(0.84, 'rgba(14,0,5,0)'); sh.addColorStop(1, 'rgba(14,0,5,.3)');
  g.fillStyle = sh; outline(); g.fill();
  if (o && o.lit) { g.save(); outline(); g.clip(); o.lit(g); g.restore(); }
  // 안쪽 끝: 천의 두께가 보이는 밝은 선
  if (st < 3 && Math.abs(sb) < 3) return;
  g.strokeStyle = 'rgba(255,150,166,.34)'; g.lineWidth = mini ? 0.8 : 1.2; g.beginPath(); g.moveTo(xo + dir * st, top); g.quadraticCurveTo(xo + dir * (st + (sb - st) * 0.22), yc, bx(1, n), bot); g.stroke();
}
// 커튼이 무대 바닥에 드리우는 그림자: 안쪽 끝에서 안으로 w 만큼
function edgeShade(g, xo, dir, st, sb, top, bot, w, al) {
  const et = xo + dir * st, eb = xo + dir * sb, xm = (et + eb) / 2, gr = g.createLinearGradient(xm, 0, xm + dir * w, 0);
  gr.addColorStop(0, 'rgba(0,0,0,' + (0.4 * al).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.beginPath(); g.moveTo(et, top); g.lineTo(et + dir * w, top); g.lineTo(eb + dir * w, bot); g.lineTo(eb, bot); g.closePath(); g.fill();
}
// 위 장막: 가운데가 처진 주름 장막을 나란히 걸고, 밑에 금 띠와 술, 이음매에 금 매듭
function valance(g, x0, x1, top, h, mini) {
  const W = x1 - x0, n = Math.max(2, Math.min(7, Math.round(W / (h * 2.5)))), sw = W / n, folds = mini ? 2 : 3;
  for (let i = 0; i < n; i++) {
    const xl = x0 + i * sw, xr = xl + sw, cx = xl + sw / 2, ye = top + h * 0.5, yl = top + h, yq = 2 * yl - ye;
    const gr = g.createLinearGradient(0, top, 0, yl);
    gr.addColorStop(0, mix3(V_BASE, V_SH, 0.74)); gr.addColorStop(0.36, mix3(V_BASE, V_SH, 0.14)); gr.addColorStop(0.7, mix3(V_BASE, V_HI, 0.5)); gr.addColorStop(1, mix3(V_BASE, V_SH, 0.3));
    g.fillStyle = gr; g.beginPath(); g.moveTo(xl - 0.5, top - 1); g.lineTo(xr + 0.5, top - 1); g.lineTo(xr + 0.5, ye); g.quadraticCurveTo(cx, yq, xl - 0.5, ye); g.closePath(); g.fill();
    for (let j = 1; j <= folds; j++) { // 처진 주름: 어두운 골과 그 아래의 밝은 마루
      const f = j / (folds + 1), ya = top + (ye - top) * f, yb = top + h * (0.2 + 0.62 * f), yk = 2 * yb - ya;
      g.lineWidth = Math.max(0.8, h * 0.05); g.strokeStyle = 'rgba(28,0,9,.5)'; g.beginPath(); g.moveTo(xl, ya); g.quadraticCurveTo(cx, yk, xr, ya); g.stroke();
      g.lineWidth = Math.max(0.6, h * 0.036); g.strokeStyle = 'rgba(255,140,158,.27)'; g.beginPath(); g.moveTo(xl, ya + h * 0.06); g.quadraticCurveTo(cx, yk + h * 0.12, xr, ya + h * 0.06); g.stroke();
    }
    g.lineWidth = Math.max(1, h * 0.075); g.strokeStyle = mix3(G_BASE, G_HI, 0.3); g.beginPath(); g.moveTo(xl, ye); g.quadraticCurveTo(cx, yq, xr, ye); g.stroke();
    if (!mini) { g.save(); g.setLineDash([1.3, 1.1]); g.lineWidth = h * 0.13; g.strokeStyle = 'rgba(206,156,62,.9)'; g.beginPath(); g.moveTo(xl, ye + h * 0.1); g.quadraticCurveTo(cx, yq + h * 0.2, xr, ye + h * 0.1); g.stroke(); g.restore(); }
  }
  for (let i = 1; i < n; i++) { // 이음매: 늘어진 작은 자락과 금 매듭
    const x = x0 + i * sw, y = top + h * 0.5, rk = Math.max(1.6, h * 0.11);
    g.fillStyle = mix3(V_BASE, V_SH, 0.35); g.beginPath(); g.moveTo(x - rk * 1.3, y - rk); g.lineTo(x + rk * 1.3, y - rk); g.lineTo(x + rk * 0.5, y + h * 0.42); g.lineTo(x - rk * 0.5, y + h * 0.42); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,140,158,.3)'; g.lineWidth = Math.max(0.6, rk * 0.3); g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + h * 0.4); g.stroke();
    const kg = g.createRadialGradient(x - rk * 0.3, y - rk * 0.3, 0, x, y, rk); kg.addColorStop(0, mix3(G_BASE, G_HI, 0.9)); kg.addColorStop(0.6, mix3(G_BASE, G_SH, 0.1)); kg.addColorStop(1, mix3(G_BASE, G_SH, 0.75));
    g.fillStyle = kg; g.beginPath(); g.arc(x, y, rk, 0, P2); g.fill();
  }
}
// 어두워진 무대: 조명이 닿은 자리만 둥글게 비워 둔다 (그 자리의 테이블은 제 밝기로 보인다). 흐릿한 그림이라 절반 크기로 그려 늘인다.
let shadeCv = null;
function shade(g, R, W, H, dim, pts, r, fl, on) {
  if (dim <= 0.004) return;
  const s = 0.5, w = Math.max(1, Math.ceil(W * s)), h = Math.max(1, Math.ceil(H * s));
  if (!shadeCv) shadeCv = document.createElement('canvas');
  if (shadeCv.width !== w || shadeCv.height !== h) { shadeCv.width = w; shadeCv.height = h; }
  const sg = shadeCv.getContext('2d');
  sg.setTransform(1, 0, 0, 1, 0, 0); sg.globalCompositeOperation = 'source-over'; sg.clearRect(0, 0, w, h);
  sg.fillStyle = 'rgba(10,2,6,' + dim.toFixed(3) + ')'; sg.fillRect(0, 0, w, h);
  if (on > 0.01) {
    sg.globalCompositeOperation = 'destination-out';
    for (const p of pts) {
      sg.setTransform(s, 0, 0, s * (1 - 0.42 * fl), (p.x - R.x0) * s, (p.y - R.y0) * s);
      const hg = sg.createRadialGradient(0, 0, 0, 0, 0, r); hg.addColorStop(0, 'rgba(0,0,0,' + (0.92 * on).toFixed(3) + ')'); hg.addColorStop(0.6, 'rgba(0,0,0,' + (0.92 * on).toFixed(3) + ')'); hg.addColorStop(1, 'rgba(0,0,0,0)');
      sg.fillStyle = hg; sg.beginPath(); sg.arc(0, 0, r, 0, P2); sg.fill();
    }
  }
  g.drawImage(shadeCv, R.x0, R.y0, W, H);
}
// 아래 끝이 위 끝을 뒤따라온다: 무게가 있어 늦게 따라오고, 멈추면 한두 번 흔들리다 선다
function follower(K, C) {
  let b = 0, v = 0, last = 0;
  return (p, u, life) => {
    const dt = Math.min(0.05, Math.max(0, ((u - last) * life) / 1000)); last = u;
    for (let i = 0; i < 4; i++) { v += (-K * (b - p) - C * v) * (dt / 4); b += v * (dt / 4); }
    return b;
  };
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
        glow(L, t.x, t.y, 0.9 * w, WARM, { o: 0.5, life: 420 });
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
      beam(L, c.x + 0.25 * c.w, c.y - 2.4 * c.w, c.x, c.y + 0.15 * c.w, 0.62 * c.w, 640, { o: 0.6, dust: c.small ? 0 : 5 });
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
  beam(L, c.x - 0.6 * c.w, c.y - 3 * c.w, c.x, c.y + 0.2 * c.w, 0.78 * c.w, 950, { o: 0.65 });
  toss(L, c.x - 1.7 * c.w, c.y + 0.9 * c.w, c.x + rnd(-0.2, 0.2) * c.w, c.y + 0.35 * c.w, k, 900, { size: 30, arc: 70 * k, onLand: scatter(L, k, 2) });
  for (let i = 0; i < 8; i++) petal(L, c.x + rnd(-0.6, 0.6) * c.w, c.y - rnd(0.6, 1.2) * c.w, k);
};

const q = (c) => c.quick || FX.FXT.f || 1;
SETS[ID] = {
  tint: '#C9182F',
  // 체크: 캐릭터 위로 조명이 한 번 비춘다
  check(c) {
    const L = c.layer, k = c.k;
    beam(L, c.at.x + 24 * k, c.at.y - 140 * k, c.at.x, c.at.y + 6 * k, 28 * k, 720, { o: 0.5, dust: 4 });
    Snd.at(0, (t, I) => { I.tone(t, 392, 392, 0.05, 0.18, 'triangle'); I.tone(t + 0.12, 523, 523, 0.04, 0.22, 'triangle'); });
  },
  // 걸기: 칩 위로 붉은 꽃잎이 흩날리고 금종이가 튄다
  bet(c, big) {
    const L = c.layer, k = c.k, b = c.bet;
    Snd.at(0, (t, I) => { [523, 659, 784].forEach((f, i) => I.tone(t + i * 0.07, f, f, 0.05, 0.16, 'triangle')); if (big) I.tone(t + 0.22, 98, 70, 0.14, 0.4); });
    for (let i = 0; i < (big ? 9 : 5); i++) petal(L, b.x + rnd(-22, 22) * k, b.y - rnd(30, 60) * k, k, { vy: rnd(0, 40) * k, delay: i * 30 });
    for (let i = 0; i < (big ? 6 : 3); i++) conf(L, b.x + rnd(-14, 14) * k, b.y - rnd(10, 30) * k, k, { vy: -rnd(60, 160) * k, delay: 80 + i * 25 });
    glow(L, b.x, b.y, 22 * k, WARM, { o: 0.5, life: 360, delay: 60 });
  },
  // 접기: 카드 위에 작은 무대의 커튼이 양쪽에서 닫힌다. 닫힌 틈으로 빛 한 줄이 새다가 꺼지고, 막째로 살짝 줄어들며 사라진다(모양이 바뀌는 접기).
  fold(c, els, d, o) {
    const L = c.layer, mine = !!o.mine;
    warmUp();
    els.forEach((el, j) => later(j * 70, () => {
      if (!el.isConnected) return;
      const p = now(el), w = p.w * 1.08, h = p.w * 1.45, life = mine ? 860 : 740, shut = 0.4, half = w / 2, full = half * 1.5, r = (p.r * Math.PI) / 180;
      const PL = pleats(5), PR = pleats(5), fol = follower(520, 15);
      // 작은 무대는 따로 그린 뒤 한 장으로 얹는다: 나타나고 사라질 때 겹쳐 그린 곳(주름 · 장막 · 그늘)이 비쳐 보이지 않는다
      const pad = 3, dp = Math.min(3, (typeof devicePixelRatio === 'number' && devicePixelRatio) || 1), off = document.createElement('canvas'), og = off.getContext('2d');
      off.width = Math.ceil((w + pad * 2) * dp); off.height = Math.ceil((h + pad * 2) * dp);
      A.to(el, { y: p.y - 4 * (w / 100) }, { k: 60, c: 12 });
      FX.draw(L, life, (g, u) => {
        const pt = 0.1 + 0.9 * eOut(u / shut), pb = Math.max(0.06, fol(pt, u, life)), out = c01((u - 0.78) / 0.22), al = Math.min(1, u / 0.07) * (1 - out), sc = 1 - 0.08 * out, t = (u * life) / 1000;
        if (al <= 0) return;
        og.setTransform(1, 0, 0, 1, 0, 0); og.clearRect(0, 0, off.width, off.height); og.setTransform(dp, 0, 0, dp, (half + pad) * dp, (h / 2 + pad) * dp);
        og.save(); rr(og, -half, -h / 2, w, h, w * 0.09); og.clip();
        if (pt < 0.97) { edgeShade(og, -half, 1, half * pt, half * pb, -h / 2, h / 2, w * 0.12, 1); edgeShade(og, half, -1, half * pt, half * pb, -h / 2, h / 2, w * 0.12, 1); }
        panel(og, -half, 1, half * pt * 1.03, half * pb * 1.03, -h / 2, h / 2 - h * 0.02, full, PL, t, { mini: true });
        panel(og, half, -1, half * pt * 1.03, half * pb * 1.03, -h / 2, h / 2 - h * 0.02, full, PR, t + 1.7, { mini: true });
        valance(og, -half, half, -h / 2, h * 0.15, true);
        // 닫히는 순간: 커튼 틈으로 새는 조명 한 줄이 가늘어지다 꺼진다
        const e = u < shut * 0.8 || u > 0.6 ? 0 : 1 - Math.abs((u - shut * 0.8) / (0.6 - shut * 0.8) - 0.35) / 0.65;
        if (e > 0) { const sl = w * (0.02 + 0.04 * e), gr = og.createLinearGradient(-sl, 0, sl, 0); gr.addColorStop(0, 'rgba(255,214,140,0)'); gr.addColorStop(0.5, 'rgba(255,224,160,' + (0.8 * e).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(255,214,140,0)'); og.globalCompositeOperation = 'lighter'; og.fillStyle = gr; og.fillRect(-sl, -h * 0.34, sl * 2, h * 0.8); og.globalCompositeOperation = 'source-over'; }
        og.restore();
        og.lineWidth = Math.max(1, w * 0.028); og.strokeStyle = mix3(G_BASE, G_HI, 0.2); rr(og, -half, -h / 2, w, h, w * 0.09); og.stroke(); // 작은 무대의 금 테
        g.save(); g.globalAlpha = al; g.translate(p.x, p.y); g.rotate(r); g.scale(sc, sc); g.drawImage(off, -(half + pad), -(h / 2 + pad), w + pad * 2, h + pad * 2); g.restore();
      }, { z: 6 });
      later(life * shut, () => { if (el.isConnected) { faceFade(el, 0, 0); A.set(el, { o: 0 }); } for (let i = 0; i < (mine ? 4 : 2); i++) petal(L, p.x + rnd(-0.4, 0.4) * w, p.y + rnd(-0.3, 0.3) * h, w / 100, { vy: rnd(10, 50) }); });
    }));
    return 340 + (els.length - 1) * 70;
  },
  // 올인: 조명 둘이 양쪽에서 훑어 와 칩 위에서 엇갈리고, 장미가 날아와 내려앉고, 금종이가 터진다
  allin(c) {
    const L = c.layer, k = c.k, b = c.bet;
    warmUp();
    Snd.at(0, (t, I) => { for (let i = 0; i < 9; i++) I.tone(t + i * 0.045, 82, 70, 0.1, 0.09); [392, 494, 587, 784].forEach((f) => I.brass(t + 0.42, f, 0.9, 0.85)); I.tone(t + 0.42, 65, 49, 0.22, 0.6); I.hiss(t + 0.42, 8000, 3000, 0.7, 0.06, 1.1, 0.01, 'highpass'); });
    const LW = L.clientWidth || 9999, lamp = (x) => Math.max(LW * 0.2, Math.min(LW * 0.8, x));
    for (const sg of [-1, 1]) beam(L, lamp(b.x + sg * 150 * k), b.y - 230 * k, b.x, b.y, 36 * k, 1350, { o: 0.62, delay: sg > 0 ? 80 : 0, dust: 6, path: (u) => { const e = eOut(u / 0.34); return { x: b.x + sg * 90 * k * (1 - e), y: b.y + 26 * k * (1 - e) }; } });
    for (let i = 0; i < 4; i++) { const sg = i % 2 ? 1 : -1; toss(L, b.x + sg * rnd(150, 210) * k, b.y + rnd(60, 130) * k, b.x + rnd(-24, 24) * k, b.y + rnd(-6, 14) * k, k, 1000, { size: 28, arc: rnd(70, 120) * k, delay: 140 + i * 90, onLand: scatter(L, k, 2) }); }
    later(420, () => { glow(L, b.x, b.y, 50 * k, WARM, { o: 0.7, life: 500 }); for (let i = 0; i < 18; i++) conf(L, b.x, b.y - 10 * k, k, { vx: rnd(-180, 180) * k, vy: -rnd(120, 320) * k }); for (let i = 0; i < 8; i++) petal(L, b.x + rnd(-30, 30) * k, b.y - rnd(40, 90) * k, k); });
  },
  // 이기면 커튼콜: 테이블이 무대가 된다. 객석 불이 꺼지고, 위 장막이 내려오고, 양쪽에서 막이 닫힌다(조명 셋이 닫힌 막 위를 훑는다).
  // 막이 다시 열리면 조명이 무대 바닥으로 떨어져 이긴 사람에게 모이고, 객석에서 장미가 날아와 내려앉고, 금종이와 꽃잎이 뒤집히며 쏟아진다.
  // 끝나면 막은 양옆으로, 장막은 위로 물러난다 (들어온 길로 나간다).
  win(c) {
    const L = c.layer, a = c.at, k = c.k, R = c.area || { x0: a.x - 160 * k, x1: a.x + 160 * k, y0: a.y - 220 * k, y1: a.y + 220 * k }, Q = q(c);
    warmUp();
    const W = R.x1 - R.x0, H = R.y1 - R.y0, cx = (R.x0 + R.x1) / 2, cy = (R.y0 + R.y1) / 2, ms = 2500, life = ms / Q, to = c.bet || a; // ms: 실제로 걸리는 시간
    later(c.lag - 80, () => {
      const rad = Math.min(R.r ?? Math.min(W, H) * 0.14, W / 2, H / 2), half = W / 2, full = half * 1.45, vh = Math.min(H * 0.12, W * 0.17), bot = R.y1 - H * 0.035, rp = Math.min(W, H) * 0.16;
      const np = Math.max(9, Math.min(22, Math.round(half / 15))), PL = pleats(np), PR = pleats(np), fol = follower(560, 14), clip = (g) => { rr(g, R.x0, R.y0, W, H, rad); g.clip(); };
      const LT = [0, 1, 2].map((i) => ({ sx: R.x0 + W * (0.22 + 0.28 * i), ph: i * 2.1 + rnd(0, 0.6), seed: rnd(0, 100) }));
      // 위 끝이 덮은 정도: 0.16 까지 닫히고 · 0.34 까지 닫혀 있다가 · 0.62 까지 열려 양옆에 모이고 · 0.84 부터 양옆으로 물러난다
      const shutAt = (u) => (u < 0.16 ? 1 - Math.pow(1 - u / 0.16, 2.2) : u < 0.34 ? 1 : u < 0.62 ? 1 - 0.82 * eIO((u - 0.34) / 0.28) : u < 0.84 ? 0.18 : 0.18 * (1 - eIO((u - 0.84) / 0.12)));
      FX.draw(L, life, (g, u) => {
        const p = shutAt(u), b = Math.max(0, fol(p, u, ms)), t = (u * ms) / 1000, out = c01((u - 0.84) / 0.16);
        const on = c01((u - 0.15) / 0.05) * (1 - c01((u - 0.8) / 0.08)), fl = c01((u - 0.36) / 0.2), cv = eIO((u - 0.52) / 0.26); // 조명: 켜짐 · 바닥에 누운 정도 · 이긴 사람에게 모인 정도
        const pts = LT.map((l) => { const wx = cx + Math.sin(l.ph + u * 13) * W * 0.3, wy = cy + Math.cos(l.ph * 1.3 + u * 9.5) * H * 0.2; return { x: wx + (to.x - wx) * cv, y: wy + (to.y - wy) * cv }; });
        const disc = (r0, c0, c1) => { for (const pt of pts) { g.save(); g.translate(pt.x, pt.y); g.scale(1, 1 - 0.42 * fl); const dg = g.createRadialGradient(0, 0, 0, 0, 0, r0); dg.addColorStop(0, c0); dg.addColorStop(0.62, c0); dg.addColorStop(1, c1); g.fillStyle = dg; g.beginPath(); g.arc(0, 0, r0, 0, P2); g.fill(); g.restore(); } };
        g.save(); clip(g);
        // 객석 불이 꺼진다. 조명이 닿은 바닥만 제 밝기로 남고 따뜻한 빛이 얹힌다.
        shade(g, R, W, H, 0.36 * Math.min(1, u / 0.1) * (1 - out), pts, rp * 1.12, fl, on);
        if (on > 0.01) disc(rp * 1.12, 'rgba(255,238,200,' + (0.13 * on).toFixed(3) + ')', 'rgba(255,238,200,0)');
        // 위 장막이 무대에 드리우는 그늘
        const vy = -vh * 1.35 * (u < 0.15 ? 1 - eOut(u / 0.15) : eIO((u - 0.86) / 0.14));
        const vs = g.createLinearGradient(0, R.y0 + vh * 0.7 + vy, 0, R.y0 + vh * 1.7 + vy); vs.addColorStop(0, 'rgba(0,0,0,.34)'); vs.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = vs; g.fillRect(R.x0, R.y0 + vy, W, vh * 1.7);
        // 막
        const lit = on > 0.01 ? (gg) => { gg.globalCompositeOperation = 'overlay'; disc(rp, 'rgba(255,244,214,' + (0.86 * on).toFixed(3) + ')', 'rgba(255,244,214,0)'); gg.globalCompositeOperation = 'screen'; disc(rp * 0.7, 'rgba(255,232,176,' + (0.2 * on).toFixed(3) + ')', 'rgba(255,232,176,0)'); gg.globalCompositeOperation = 'source-over'; } : null;
        if (p < 0.97 && p > 0.02) { edgeShade(g, R.x0, 1, half * p, half * b, R.y0, bot, W * 0.08, 1); edgeShade(g, R.x1, -1, half * p, half * b, R.y0, bot, W * 0.08, 1); }
        g.globalAlpha = 1 - c01((u - 0.9) / 0.06); // 물러난 막의 끝자락이 선으로 남지 않게
        panel(g, R.x0, 1, half * p * 1.02, half * b * 1.02, R.y0, bot, full, PL, t, { lit });
        panel(g, R.x1, -1, half * p * 1.02, half * b * 1.02, R.y0, bot, full, PR, t + 1.7, { lit });
        g.globalAlpha = 1;
        // 위 장막: 내려와 자리 잡고, 끝나면 다시 올라간다
        g.save(); g.translate(0, vy); valance(g, R.x0, R.x1, R.y0, vh); g.restore();
        // 빛기둥
        if (on > 0.01) { g.globalCompositeOperation = 'screen'; LT.forEach((l, i) => cone(g, l.sx, R.y0 + vh * 0.3, pts[i], rp, 0.5 * on, l.seed, u, 8)); g.globalCompositeOperation = 'source-over'; }
        g.restore();
        // 무대의 금 테 (펠트의 둥근 모양 그대로)
        g.save(); g.globalAlpha = Math.min(1, u / 0.08) * (1 - out); g.lineWidth = Math.max(1.5, 2.4 * k);
        const fg = g.createLinearGradient(R.x0, R.y0, R.x1, R.y1); fg.addColorStop(0, mix3(G_BASE, G_HI, 0.7)); fg.addColorStop(0.5, mix3(G_BASE, G_SH, 0.25)); fg.addColorStop(1, mix3(G_BASE, G_HI, 0.4));
        g.strokeStyle = fg; rr(g, R.x0 + 1, R.y0 + 1, W - 2, H - 2, rad); g.stroke(); g.restore();
      }, { z: 5 });
      later(life * 0.7, () => glow(L, to.x, to.y, 60 * k, WARM, { o: 0.5, life: 520, z: 6 }));
      // 장미: 객석(테이블 아래 · 양옆)에서 이긴 사람 둘레로 날아와 내려앉는다
      const n = c.mine ? 9 : 6;
      for (let i = 0; i < n; i++) { const sg = i % 2 ? 1 : -1; toss(L, cx + sg * W * rnd(0.5, 0.72), R.y1 + H * rnd(-0.12, 0.08), to.x + rnd(-0.2, 0.2) * W, to.y + rnd(-0.07, 0.07) * H, k, 1050 / Q, { size: 34, arc: rnd(90, 170) * k, delay: life * 0.44 + i * 75, clip, onLand: scatter(L, k, 2) }); }
      // 금종이 · 꽃잎: 막이 열리는 동안 위 장막 밑에서부터 쏟아진다
      later(life * 0.4, () => {
        for (let i = 0; i < (c.mine ? 44 : 30); i++) conf(L, R.x0 + rnd(0.1, 0.9) * W, R.y0 + vh * rnd(0.6, 1.6), k * 1.2, { vx: rnd(-40, 40) * k, vy: rnd(50, 150) * k, life: rnd(1150, 1650), delay: rnd(0, 320) });
        for (let i = 0; i < (c.mine ? 16 : 11); i++) petal(L, R.x0 + rnd(0.1, 0.9) * W, R.y0 + vh * rnd(0.6, 1.8), k * 1.2, { vy: rnd(40, 120) * k, life: rnd(1150, 1650), delay: rnd(0, 320) });
      });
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
