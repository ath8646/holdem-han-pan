// 가상 시계 하나로 스프링·페이드·대기를 모두 굴린다. transform 과 opacity 만 움직인다.
// 시계를 손으로 넘길 수 있어서(useManual/advance) 화면 시험과 속도 조절이 같은 길을 탄다.

export const BOUNCY = { k: 220, c: 18 }; // 한 점: 튕김 스프링 — 칩·카드처럼 손에 잡히는 것
export const FLAT = { k: 240, c: 30 }; //   한 점: 평평한 스프링 — 이동·전환
export const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const EPS = { x: [0.4, 14], y: [0.4, 14], s: [0.003, 0.05], r: [0.5, 9], ry: [0.8, 12], o: [0.01, 0.1] };
const states = new Map();
const live = new Set();
const tweens = new Set();
const tickers = new Set(); // 매 걸음마다 부를 함수 (캔버스 효과가 그림을 다시 그린다)
let timers = [];
let now = 0, last = 0, rate = 1, manual = false, raf = 0;

export function st(el) {
  let s = states.get(el);
  if (!s) { s = { el, x: 0, y: 0, s: 1, r: 0, ry: 0, o: 1, v: {}, t: {}, cfg: {}, wait: [], flip: false, lift: null }; states.set(el, s); }
  return s;
}

function apply(s) {
  let sc = s.s;
  const L = s.lift;
  if (L) {
    const p = Math.max(0, Math.min(1, 1 - Math.hypot(s.x - L.tx, s.y - L.ty) / L.d));
    sc *= 1 + L.h * Math.sin(Math.PI * p);
    if (p > 0.93 && !L.landed) {
      L.landed = true;
      if (!reduced && L.b !== 0) { s.v.s = L.b ?? -0.9; if (s.t.s === undefined) { s.t.s = s.s; s.cfg.s = BOUNCY; } else s.cfg.s = BOUNCY; }
      if (L.onLand) L.onLand();
    }
  }
  s.el.style.transform = 'translate3d(' + s.x.toFixed(2) + 'px,' + s.y.toFixed(2) + 'px,0)'
    + (s.r ? ' rotate(' + s.r.toFixed(2) + 'deg)' : '')
    + (s.flip ? ' perspective(900px) rotateY(' + s.ry.toFixed(1) + 'deg)' : '')
    + (sc !== 1 ? ' scale(' + sc.toFixed(4) + ')' : '');
  s.el.style.opacity = s.o >= 0.999 ? '' : s.o.toFixed(3);
}

function settle(s, key) {
  for (let i = s.wait.length - 1; i >= 0; i--) {
    const w = s.wait[i];
    w.keys.delete(key);
    if (!w.keys.size) { s.wait.splice(i, 1); w.res(); }
  }
}

export function set(el, props) {
  const s = st(el);
  for (const k in props) { s[k] = props[k]; s.v[k] = 0; if (k in s.t) { delete s.t[k]; settle(s, k); } }
  if (props.x !== undefined || props.y !== undefined) s.lift = null;
  apply(s);
  return s;
}

// 스프링으로 옮긴다. 움직이는 중에 다시 부르면 속도를 이어받아 방향만 바꾼다.
export function to(el, props, cfg) {
  const s = st(el);
  cfg = reduced ? FLAT : cfg || FLAT;
  const keys = new Set();
  for (const k in props) {
    if (k in s.t) settle(s, k);
    s.t[k] = props[k]; s.cfg[k] = cfg; if (s.v[k] === undefined) s.v[k] = 0;
    keys.add(k);
  }
  // 던져서 날아가는 중에 갈 곳이 바뀌면 착지(떠오름·튀기) 기준도 새 자리로 옮긴다
  if (s.lift) { if (props.x !== undefined) s.lift.tx = props.x; if (props.y !== undefined) s.lift.ty = props.y; }
  live.add(s);
  return new Promise((res) => s.wait.push({ keys, res }));
}

export function kick(el, vel, cfg) {
  if (reduced) return;
  const s = st(el);
  for (const k in vel) { s.v[k] = (s.v[k] || 0) + vel[k]; if (s.t[k] === undefined) s.t[k] = s[k]; s.cfg[k] = cfg || BOUNCY; }
  live.add(s);
}

// 던지듯 옮긴다: 가는 동안 살짝 커졌다가(떠오름) 착지하면서 한 번 튄다.
// props 가 함수면 떠나는 순간에 불러 갈 곳을 정한다: 늦게 출발하는 칩은 기다리는 사이에 갈 자리가 바뀔 수 있다. null 이면 날지 않는다.
export function fly(el, props, o) {
  o = o || {};
  const go = () => {
    const p = typeof props === 'function' ? props() : props;
    if (!p) return Promise.resolve();
    const s = st(el);
    const tx = p.x ?? s.x, ty = p.y ?? s.y, d = Math.hypot(tx - s.x, ty - s.y);
    if (d > 6 && !reduced) s.lift = { tx, ty, d, h: o.lift ?? 0.2, landed: false, onLand: o.onLand, b: o.bounce }; // bounce: 착지할 때 눌리는 세기 (0 이면 없음)
    else { s.lift = null; if (o.onLand) wait(reduced ? 0 : 60).then(o.onLand); }
    return to(el, p, o.cfg || FLAT);
  };
  return o.delay ? wait(o.delay).then(go) : go();
}

export function wait(ms) {
  return new Promise((res) => {
    const at = now + Math.max(0, ms);
    let i = timers.length;
    while (i > 0 && timers[i - 1].at > at) i--;
    timers.splice(i, 0, { at, res });
  });
}

// fn(0..1) 을 ms 동안 부른다 (숫자 세기, 진행 막대)
export function tween(ms, fn, ease) {
  return new Promise((res) => { const t = { t0: now, ms: Math.max(1, ms), fn, ease: ease || ((p) => 1 - Math.pow(1 - p, 3)), res }; fn(0); tweens.add(t); t.cancel = () => { tweens.delete(t); res(); }; fn.tween = t; });
}

export function fade(el, o, ms) {
  const s = st(el), from = s.o;
  if (el.__fade) el.__fade.cancel();
  const fn = (p) => { s.o = from + (o - from) * p; apply(s); };
  const pr = tween(ms ?? 180, fn);
  el.__fade = fn.tween;
  return pr;
}

export function drop(el) { const s = states.get(el); if (s) { live.delete(s); states.delete(el); for (const w of s.wait) w.res(); } if (el.__fade) el.__fade.cancel(); }

function step(dt) {
  now += dt;
  while (timers.length && timers[0].at <= now) timers.shift().res();
  for (const t of tweens) {
    const p = Math.min(1, (now - t.t0) / t.ms);
    t.fn(t.ease(p));
    if (p >= 1) { tweens.delete(t); t.res(); }
  }
  for (const f of tickers) f(dt);
  if (!live.size) return;
  const n = Math.max(1, Math.ceil(dt / 4)), h = dt / n / 1000;
  for (const s of live) {
    let busy = false;
    for (const k in s.t) {
      const c = s.cfg[k], tg = s.t[k];
      let x = s[k], v = s.v[k] || 0;
      for (let i = 0; i < n; i++) { v += (-c.k * (x - tg) - c.c * v) * h; x += v * h; }
      const e = EPS[k];
      if (Math.abs(x - tg) < e[0] && Math.abs(v) < e[1]) { s[k] = tg; s.v[k] = 0; delete s.t[k]; settle(s, k); }
      else { s[k] = x; s.v[k] = v; busy = true; }
    }
    if (!busy) { live.delete(s); if (s.lift && s.lift.landed) s.lift = null; else if (s.lift) { const L = s.lift; s.lift = null; if (L.onLand && !L.landed) L.onLand(); } }
    apply(s);
  }
}

function frame(ts) {
  raf = requestAnimationFrame(frame);
  const dt = Math.min(64, ts - (last || ts));
  last = ts;
  if (dt > 0) step(dt * rate);
}

export const time = () => now;
// 걸음마다 fn(dt) 를 부른다 (그만 부르려면 돌려받은 함수를 부른다)
export const onTick = (fn) => { tickers.add(fn); return () => tickers.delete(fn); };
export const setRate = (r) => { rate = r; };
export const getRate = () => rate;
export function start() { if (!manual && !raf && typeof requestAnimationFrame === 'function') raf = requestAnimationFrame(frame); }
export function useManual() { manual = true; if (raf) cancelAnimationFrame(raf); raf = 0; }
// 시험용: 시계를 ms 만큼 넘긴다. 사이사이 약속(Promise) 뒤의 코드가 돌 틈을 준다.
export async function advance(ms) {
  const tick = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
  for (let t = 0; t < ms; t += 8) { step(Math.min(8, ms - t)); await tick(); }
  await tick();
}
// 모든 움직임과 대기를 버린다 (화면을 떠날 때)
export function clear() {
  for (const s of states.values()) for (const w of s.wait) w.res();
  states.clear(); live.clear(); tweens.clear(); timers = [];
}
