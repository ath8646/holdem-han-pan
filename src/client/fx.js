// 캔버스 효과: 입자 수백 개 · 그림 낱장(불길·연기·총구 화염) · 직접 그리는 효과(번개·충격파·오로라)를
// 레이어마다 캔버스 하나에 그린다. 가상 시계(anim.js)로 돌아서 화면 시험(시계를 손으로 넘김)·속도 조절이 DOM 효과와 같다.
// 좌표는 레이어 안의 CSS px (DOM 효과의 x·y 와 같다). 크기(s)는 그림 너비를 CSS px 로 적는다.
import * as A from './anim.js';

export const FXT = { f: 1 }; // 효과 시간 배율 (sets.win 이 크고 짧게 하려고 잠깐 줄인다)
export const P2 = Math.PI * 2;
export const rnd = (a, b) => a + Math.random() * (b - a);
const CAP = 2400; // 한 화면에 동시에 그리는 입자 수 상한

/* ───────── 그림 (스프라이트) ───────── */
// 그림 하나 = { cv: 캔버스·이미지, w·h: 한 칸 크기(px), n: 칸 수, cols, ok: 그릴 수 있는지 }
const CACHE = new Map();
// 브라우저에서 바로 그리는 그림. draw(g, w, h)
export function made(key, w, h, draw, o) {
  let s = CACHE.get(key);
  if (s) return s;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  s = { cv, w: w / (o?.cols || 1), h: h / Math.ceil((o?.n || 1) / (o?.cols || 1)), n: o?.n || 1, cols: o?.cols || 1, ok: true };
  CACHE.set(key, s);
  return s;
}
// 미리 칠한 그림 파일 (src/client/assets/sets/…). 처음 부를 때 받기 시작하고, 받기 전에는 그리지 않는다.
const BASE = (typeof window !== 'undefined' && window.__ASSET) || './assets/';
/* global __ASSETV__ */
const VER = typeof __ASSETV__ !== 'undefined' ? __ASSETV__ : {};
export const assetUrl = (p) => BASE + p + (VER[p] ? '?v=' + VER[p] : '');
export function art(path, o) {
  let s = CACHE.get(path);
  if (s) return s;
  const n = o?.n || 1, cols = o?.cols || n;
  s = { cv: null, w: 0, h: 0, n, cols, ok: false, url: assetUrl(path), wait: [] };
  CACHE.set(path, s);
  if (typeof Image === 'function') {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => { s.cv = img; s.w = img.naturalWidth / cols; s.h = img.naturalHeight / Math.ceil(n / cols); s.ok = true; for (const f of s.wait) f(s); s.wait = null; };
    img.onerror = () => { s.bad = true; };
    img.src = s.url;
  }
  return s;
}
// 그림이 준비되면 fn(그림) (이미 준비됐으면 바로)
export const ready = (s, fn) => { if (s.ok) fn(s); else if (s.wait) s.wait.push(fn); };
// 흰 그림에 색을 입힌 그림 (같은 색은 한 번만 만든다)
export function tint(s, color) {
  if (!color || !s.ok) return s;
  const key = s; let m = TINT.get(key);
  if (!m) TINT.set(key, (m = new Map()));
  let t = m.get(color);
  if (t) return t;
  const cv = document.createElement('canvas');
  cv.width = s.cv.width || s.w * s.cols; cv.height = s.cv.height || s.h;
  const g = cv.getContext('2d');
  g.drawImage(s.cv, 0, 0);
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = color; g.fillRect(0, 0, cv.width, cv.height);
  t = { cv, w: s.w, h: s.h, n: s.n, cols: s.cols, ok: true };
  m.set(color, t);
  return t;
}
const TINT = new WeakMap();

// 기본 그림들 (흰색, 색은 tint 로)
export const SP = {
  // 부드러운 빛 한 점
  get glow() { return made('glow', 64, 64, (g, w) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.55)'); r.addColorStop(0.6, 'rgba(255,255,255,.14)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }); },
  // 가운데가 단단한 점 (불티·별가루)
  get dot() { return made('dot', 32, 32, (g) => { const r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.9)'); r.addColorStop(0.55, 'rgba(255,255,255,.3)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); }); },
  // 길쭉한 불꽃 (속도 방향으로 눕혀 그린다)
  get streak() { return made('streak', 64, 16, (g) => { const r = g.createLinearGradient(0, 0, 64, 0); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.7, 'rgba(255,255,255,.7)'); r.addColorStop(1, 'rgba(255,255,255,1)'); g.fillStyle = r; g.beginPath(); g.ellipse(32, 8, 32, 4, 0, 0, P2); g.fill(); const h = g.createRadialGradient(56, 8, 0, 56, 8, 8); h.addColorStop(0, 'rgba(255,255,255,1)'); h.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = h; g.fillRect(40, 0, 24, 16); }); },
  // 네 갈래 별빛
  get star() { return made('star', 64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.15, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * P2 - Math.PI / 2, rr = i % 2 ? 4.5 : 32; g.lineTo(32 + Math.cos(a) * rr, 32 + Math.sin(a) * rr); } g.closePath(); g.fill(); const c = g.createRadialGradient(32, 32, 0, 32, 32, 12); c.addColorStop(0, 'rgba(255,255,255,1)'); c.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = c; g.fillRect(20, 20, 24, 24); }); },
  // 위로 뾰족한 불꽃 혀 하나 (아래가 둥글고 속이 밝다. 기준점은 ox .5 · oy .78 로 아래쪽)
  get tongue() { return made('tongue', 48, 96, (g) => { g.beginPath(); g.moveTo(24, 2); g.bezierCurveTo(30, 26, 44, 44, 44, 66); g.bezierCurveTo(44, 84, 35, 94, 24, 94); g.bezierCurveTo(13, 94, 4, 84, 4, 66); g.bezierCurveTo(4, 44, 18, 26, 24, 2); g.closePath(); const r = g.createRadialGradient(24, 72, 0, 24, 64, 40); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.75)'); r.addColorStop(0.75, 'rgba(255,255,255,.22)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fill(); }); },
  // 깃털 한 장 (깃대가 밝다)
  get feather() { return made('feather', 24, 64, (g) => { g.beginPath(); g.moveTo(12, 1); g.bezierCurveTo(20, 12, 22, 34, 16, 52); g.lineTo(12, 63); g.lineTo(8, 52); g.bezierCurveTo(2, 34, 4, 12, 12, 1); g.closePath(); const l = g.createLinearGradient(0, 0, 0, 64); l.addColorStop(0, 'rgba(255,255,255,.95)'); l.addColorStop(1, 'rgba(255,255,255,.55)'); g.fillStyle = l; g.fill(); g.strokeStyle = 'rgba(255,255,255,1)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(12, 4); g.lineTo(12, 62); g.stroke(); }); },
  // 뭉게연기 세 가지 (가장자리가 부드럽고 속이 고르지 않다)
  smoke(i) { return made('smoke' + (i % 3), 96, 96, (g) => { let seed = 7 + (i % 3) * 13; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; for (let k = 0; k < 15; k++) { const x = 48 + (R() - 0.5) * 34, y = 48 + (R() - 0.5) * 34, r = 14 + R() * 22, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,' + (0.16 + R() * 0.12) + ')'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 96, 96); } }); },
};

/* ───────── 캔버스 (레이어마다 하나) ───────── */
const SURF = new Map();
function fit(S) {
  const w = S.layer.clientWidth, h = S.layer.clientHeight, d = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
  if (w === S.w && h === S.h && d === S.dpr) return;
  S.w = w; S.h = h; S.dpr = d;
  S.cv.width = Math.max(1, Math.round(w * d)); S.cv.height = Math.max(1, Math.round(h * d));
}
function surf(layer) {
  let S = SURF.get(layer);
  if (S && S.cv.isConnected) return S;
  if (S) { if (S.ro) S.ro.disconnect(); SURF.delete(layer); }
  const cv = document.createElement('canvas');
  cv.className = 'fxcv';
  cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:0';
  layer.prepend(cv);
  S = { layer, cv, g: cv.getContext('2d'), w: -1, h: -1, dpr: 1, items: [], dirty: false };
  fit(S);
  if (typeof ResizeObserver === 'function') { S.ro = new ResizeObserver(() => fit(S)); S.ro.observe(layer); }
  SURF.set(layer, S);
  hook();
  return S;
}
let hooked = false, total = 0;
function hook() { if (!hooked) { hooked = true; A.onTick(tick); } }
function add(S, it) {
  const z = it.z || 0, L = S.items;
  let i = L.length;
  while (i > 0 && (L[i - 1].z || 0) > z) i--;
  L.splice(i, 0, it);
  total++;
}
// 레이어의 효과를 모두 지운다 (화면을 떠날 때)
export function wipe(layer) { const S = SURF.get(layer); if (S) { total -= S.items.length; S.items.length = 0; S.dirty = true; } }

const EASE = {
  lin: (u) => u,
  out: (u) => 1 - (1 - u) * (1 - u),
  out3: (u) => 1 - Math.pow(1 - u, 3),
  in: (u) => u * u,
  io: (u) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2),
  pop: (u) => { const c = 2.2; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); },
};
export { EASE };

function tick(dt) {
  for (const S of SURF.values()) {
    if (!S.items.length) { if (S.dirty) { S.g.setTransform(1, 0, 0, 1, 0, 0); S.g.clearRect(0, 0, S.cv.width, S.cv.height); S.dirty = false; } continue; }
    if (!S.cv.isConnected) { total -= S.items.length; S.items.length = 0; continue; }
    if (S.w < 0 || !S.ro) fit(S);
    run(S, dt);
  }
}
function run(S, dt) {
  const g = S.g, d = S.dpr, ds = dt / 1000, L = S.items;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, S.cv.width, S.cv.height);
  let n = 0;
  for (let i = 0; i < L.length; i++) {
    const p = L[i];
    p.t += dt;
    if (p.t >= p.life) { total--; continue; }
    L[n++] = p;
    if (p.t < 0) continue; // 아직 기다리는 중
    const u = p.t / p.life;
    if (p.k === 1) { // 직접 그리는 효과
      g.setTransform(d, 0, 0, d, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = p.blend || 'source-over';
      p.draw(g, u, p);
      continue;
    }
    // 움직임
    if (p.ax || p.ay) { p.vx += p.ax * ds; p.vy += p.ay * ds; }
    if (p.drag) { const k = Math.exp(-p.drag * ds); p.vx *= k; p.vy *= k; }
    if (p.wob) { const w = Math.sin(p.t * 0.001 * p.wf + p.ph) * p.wob; p.x += w * ds * Math.cos(p.wa); p.y += w * ds * Math.sin(p.wa); }
    p.x += p.vx * ds; p.y += p.vy * ds;
    if (p.vr) p.r += p.vr * ds;
    if (p.on) p.on(p, u, ds);
    const sp = p.sp;
    if (!sp.ok) continue;
    // 투명도: 들어오기(fi)·나가기(fo) 구간
    let a = p.o;
    if (u < p.fi) a *= u / p.fi; else if (u > p.fo) a *= (1 - u) / (1 - p.fo);
    if (p.flick) a *= 1 - p.flick * Math.random();
    if (a <= 0.003) continue;
    const sc = (p.s + (p.s1 - p.s) * p.se(u)) / sp.w;
    if (sc <= 0) continue;
    let ang = p.r, sx = sc, sy = sc * (p.ar || 1);
    if (p.st) { // 속도 방향으로 길게
      const v = Math.hypot(p.vx, p.vy);
      ang = Math.atan2(p.vy, p.vx);
      sx = sc * (1 + v * p.st);
    }
    const c = Math.cos(ang), s = Math.sin(ang);
    g.globalAlpha = a > 1 ? 1 : a;
    g.globalCompositeOperation = p.blend;
    g.setTransform(d * c * sx, d * s * sx, -d * s * sy, d * c * sy, d * p.x, d * p.y);
    let f = 0;
    if (sp.n > 1) f = p.fps ? Math.floor((p.t * p.fps) / 1000 + p.f0) % sp.n : Math.min(sp.n - 1, Math.floor(u * sp.n * (p.fr || 1) + p.f0) % sp.n);
    const fx = (f % sp.cols) * sp.w, fy = Math.floor(f / sp.cols) * sp.h;
    g.drawImage(sp.cv, fx, fy, sp.w, sp.h, -sp.w * p.ox, -sp.h * p.oy, sp.w, sp.h);
  }
  L.length = n;
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  S.dirty = true;
}

/* ───────── 만들기 ───────── */
// v: 숫자 · [최소, 최대] · 함수(i)
const val = (v, i, d) => (v === undefined ? d : typeof v === 'function' ? v(i) : Array.isArray(v) ? v[0] + Math.random() * (v[1] - v[0]) : v);
const ok = (layer) => layer && layer.isConnected && !A.reduced;

// 입자 하나. o 의 이름: sp(그림) x y vx vy ax ay drag r vr s(시작 너비 px) s1(끝 너비) se(크기 변화) o(투명도) fi fo(들어오기·나가기 비율)
// life(ms) delay(ms) blend z st(속도 방향으로 늘이기) ar(세로 비율) ox oy(그림의 기준점 0~1) fps f0(낱장) wob(흔들림) on(매 걸음)
export function spawn(layer, o) {
  if (!ok(layer) || total >= CAP) return null;
  const S = surf(layer), f = FXT.f || 1;
  const sp = o.sp || SP.glow;
  const p = {
    k: 0, sp: o.color ? (sp.ok ? tint(sp, o.color) : sp) : sp, x: o.x, y: o.y, vx: (o.vx || 0) / f, vy: (o.vy || 0) / f, ax: (o.ax || 0) / (f * f), ay: (o.ay || 0) / (f * f), drag: (o.drag || 0) / f,
    r: o.r || 0, vr: (o.vr || 0) / f, s: o.s ?? 20, s1: o.s1 ?? o.s ?? 20, se: EASE[o.se || 'out'] || o.se, o: o.o ?? 1, fi: o.fi ?? 0.08, fo: o.fo ?? 0.55,
    life: Math.max(1, (o.life || 600) * f), t: -(o.delay || 0) * f, blend: o.blend || 'lighter', z: o.z || 0, st: o.st ? o.st * f : 0, ar: o.ar || 1,
    ox: o.ox ?? 0.5, oy: o.oy ?? 0.5, fps: o.fps ? o.fps / f : 0, f0: o.f0 || 0, fr: o.fr || 1, flick: o.flick || 0, on: o.on || null,
    wob: o.wob ? o.wob / f : 0, wf: (o.wf || 3) / f, ph: Math.random() * P2, wa: o.wa ?? Math.random() * P2,
  };
  if (o.color && !sp.ok) ready(sp, () => { p.sp = tint(sp, o.color); });
  add(S, p);
  return p;
}
// 여러 개를 한꺼번에: n 개, 각 이름에 [최소, 최대] 나 함수(i) 를 줄 수 있다.
// a(방향, 라디안) · arc(퍼지는 각) · v(속력 px/s) · from(처음 거리 px) 으로 vx·vy 를 정한다. colors 는 차례로 돌려 쓴다.
export function burst(layer, x, y, o) {
  if (!ok(layer)) return;
  const n = o.n || 8, base = o.a ?? Math.random() * P2, arc = o.arc ?? P2;
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 + (Math.random() - 0.5) * 0.3 : i / (n - 1) + ((Math.random() - 0.5) * (o.jit ?? 0.6)) / (n - 1);
    const a = base + (arc >= P2 ? (P2 * (i + Math.random())) / n : arc * (t - 0.5)), v = val(o.v, i, 100), r0 = val(o.from, i, 0);
    spawn(layer, {
      sp: typeof o.sp === 'function' ? o.sp(i) : o.sp, color: o.colors ? o.colors[i % o.colors.length] : o.color,
      x: x + Math.cos(a) * r0 + val(o.dx, i, 0), y: y + Math.sin(a) * r0 + val(o.dy, i, 0), vx: Math.cos(a) * v, vy: Math.sin(a) * v, ax: val(o.ax, i, 0), ay: val(o.ay, i, 0), drag: val(o.drag, i, 0),
      r: o.r === 'a' ? a : val(o.r, i, Math.random() * P2), vr: val(o.vr, i, 0), s: val(o.s, i, 16), s1: o.s1 === undefined ? undefined : val(o.s1, i, 0), se: o.se, o: val(o.o, i, 1),
      fi: o.fi, fo: o.fo, life: val(o.life, i, 700), delay: val(o.delay, i, 0), blend: o.blend, z: o.z, st: o.st, ar: o.ar, ox: o.ox, oy: o.oy, fps: o.fps, f0: o.f0 === 'rand' ? Math.floor(Math.random() * 64) : o.f0, fr: o.fr, flick: o.flick, on: o.on, wob: val(o.wob, i, 0), wf: o.wf,
    });
  }
}
// 직접 그리는 효과: draw(g, u(0~1), it) 를 life ms 동안 부른다. g 는 CSS px 좌표.
export function draw(layer, life, fn, o) {
  if (!ok(layer)) return null;
  const S = surf(layer), f = FXT.f || 1;
  const it = { k: 1, draw: fn, life: Math.max(1, life * f), t: -((o && o.delay) || 0) * f, z: (o && o.z) || 0, blend: o && o.blend, S };
  add(S, it);
  return it;
}
// 크게 번쩍이는 빛 (r: 반지름 px)
export function flash(layer, x, y, r, color, o) {
  return spawn(layer, { sp: SP.glow, color: color || '#FFFFFF', x, y, s: r * 0.8, s1: r * 2.2, se: 'out3', o: o?.o ?? 1, fi: 0.04, fo: 0.2, life: o?.life ?? 380, delay: o?.delay, blend: 'lighter', z: o?.z ?? 5 });
}
// 퍼져 나가는 충격파 고리 (선 굵기가 점점 가늘어진다)
export function shock(layer, x, y, r0, r1, color, o) {
  const w = o?.w ?? 6, al = o?.o ?? 0.9, sq = o?.sq ?? 1;
  return draw(layer, o?.life ?? 520, (g, u) => {
    const e = EASE.out3(u), r = r0 + (r1 - r0) * e;
    g.globalAlpha = al * (1 - u) * (1 - u);
    g.strokeStyle = color; g.lineWidth = Math.max(0.5, w * (1 - e * 0.85));
    g.beginPath(); g.ellipse(x, y, r, r * sq, 0, 0, P2); g.stroke();
  }, { delay: o?.delay, z: o?.z ?? 4, blend: o?.blend || 'lighter' });
}
// 그림 낱장을 한 번 넘긴다 (폭발·총구 화염). sp 는 낱장 그림, s 는 너비 px
export function sheet(layer, x, y, sp, o) {
  return spawn(layer, { sp, x, y, s: o.s, s1: o.s1 ?? o.s, r: o.r || 0, life: o.life || 400, delay: o.delay, blend: o.blend || 'lighter', fi: o.fi ?? 0.01, fo: o.fo ?? 0.7, o: o.o ?? 1, z: o.z ?? 3, ox: o.ox, oy: o.oy, se: o.se || 'lin', fr: o.fr });
}
// 시간에 걸쳐 계속 뿜는다: ms 동안 every ms 마다 make(i, u) 가 spawn 할 내용을 돌려준다
export function emit(layer, ms, every, make, o) {
  if (!ok(layer)) return;
  const f = FXT.f || 1, n = Math.max(1, Math.floor(ms / every));
  for (let i = 0; i < n; i++) {
    const d = (o?.delay || 0) + i * every, p = make(i, i / n);
    if (!p) continue;
    if (Array.isArray(p)) p.forEach((q) => spawn(layer, { ...q, delay: (q.delay || 0) + d }));
    else spawn(layer, { ...p, delay: (p.delay || 0) + d });
  }
  return f;
}

// ms 동안 걸음마다 fn(지난 ms, 0~1) 을 부른다 (카드를 따라가며 불꽃을 뿌릴 때). 효과 시간 배율을 따른다.
// 돌려받은 함수를 부르면 그 자리에서 멈춘다.
export function follow(ms, fn) {
  if (A.reduced) return () => {};
  const f = FXT.f || 1, total = Math.max(1, ms * f);
  let t = 0;
  const off = A.onTick((dt) => { t += dt; if (t >= total) { off(); return; } try { fn(t / f, t / total, dt / f); } catch (e) { off(); } });
  return off;
}
// every ms 마다 한 번씩 (시계 걸음 크기와 상관없이 같은 빈도로 뿌린다)
export function pace(every) { let acc = 0; return (dt) => { acc += dt; let n = 0; while (acc >= every) { acc -= every; n++; } return n; }; }

/* ───────── 카드 한 장에 거는 효과 (가면) ───────── */
// 카드의 두 면(.cf)에 낱장 가면 그림을 씌우고, ms 동안 낱장을 넘긴다 (불에 타들어 가기·안개에서 나타나기).
// sheetPath: 가면 낱장(흰=보임, 투명=안 보임), edgePath: 같은 칸 배치의 가장자리 빛(없으면 null). back: 거꾸로(나타나기)
// edgeOnly: 가면은 씌우지 않고 가장자리 빛만 카드를 훑고 지나간다 (불길이 훑는 뒤집기)
export function maskRun(el, sheetPath, o) {
  if (!el || !el.isConnected) return Promise.resolve();
  const sp = art(sheetPath, { n: o.n, cols: o.cols }), ed = o.edge ? art(o.edge, { n: o.n, cols: o.cols }) : null;
  const faces = o.edgeOnly ? [] : [...el.children].filter((n) => n.classList.contains('cf'));
  const glowAt = o.edgeOnly ? [...el.children].filter((n) => n.classList.contains('cf')) : faces;
  const rows = Math.ceil(o.n / o.cols), url = 'url("' + sp.url + '")';
  const glows = [];
  for (const fc of faces) {
    fc.style.webkitMaskImage = fc.style.maskImage = url;
    fc.style.webkitMaskSize = fc.style.maskSize = o.cols * 100 + '% ' + rows * 100 + '%';
    fc.style.webkitMaskRepeat = fc.style.maskRepeat = 'no-repeat';
  }
  for (const fc of glowAt) {
    if (ed) {
      const gl = document.createElement('i');
      gl.className = 'mrun';
      gl.style.cssText = 'position:absolute;inset:0;pointer-events:none;border-radius:inherit;z-index:9;mix-blend-mode:screen;background:url("' + ed.url + '") 0 0/' + o.cols * 100 + '% ' + rows * 100 + '% no-repeat';
      fc.appendChild(gl); glows.push(gl);
    }
  }
  const put = (p) => {
    const u = o.back ? 1 - p : p, f = Math.min(o.n - 1, Math.floor(u * o.n));
    const pos = (o.cols > 1 ? ((f % o.cols) / (o.cols - 1)) * 100 : 0) + '% ' + (rows > 1 ? (Math.floor(f / o.cols) / (rows - 1)) * 100 : 0) + '%';
    for (const fc of faces) fc.style.webkitMaskPosition = fc.style.maskPosition = pos;
    for (const gl of glows) gl.style.backgroundPosition = pos;
  };
  put(0);
  return A.tween((o.ms || 700) * (FXT.f || 1), put, EASE.lin).then(() => {
    for (const gl of glows) gl.remove();
    if (o.keep) return; // 다 타 버린 카드는 가면을 그대로 둔다 (곧 지워진다)
    for (const fc of faces) { fc.style.webkitMaskImage = fc.style.maskImage = ''; fc.style.webkitMaskSize = fc.style.maskSize = ''; fc.style.webkitMaskPosition = fc.style.maskPosition = ''; fc.style.webkitMaskRepeat = fc.style.maskRepeat = ''; }
  });
}
// 미리 받아 둔다 (세트가 처음 보일 때 부른다)
export const preload = (paths) => { for (const [p, o] of paths) art(p, o); };
