// 조각보 세트 (자수정 3,200 — 가장 비싼 세트): 검은 바탕에 조각 천을 이어 붙인 나비와 색동 띠 (tools/art/jogakbo.py). 납작한 인쇄 그림이다.
// 2026-12-17 사용자: "자수정 3200개짜리 카드 세트 내가 보낸 사진 참고해서(효과에서 나비 이펙트는 넣지말고) 추가해줘. 제일 사람들이 선호하는 스킨이 될 수 있도록"
//   · 카드 그림: "카드 이미지는 3D 같이 하지 말고 내가 보낸 카드처럼" → 그늘 · 윤 · 움직이는 빛 없이 납작하게 둔다 (뒷면 · 앞면 모두 가만히 있다).
//   · 효과에는 나비가 나오지 않는다. 효과의 재료는 둘뿐이다: 색동 띠(일곱 색)와 조각 천.
// 효과도 납작한 단색 면으로 그리되 움직임은 물건답게 한다 (docs/REMAKE.md 의 여섯 가지):
//   띠는 길을 따라 꼬이며 달린다(꼬이는 곳에서 납작해지고 뒤집힌 면은 짙은 색). 조각 천은 뒤집히며 날아가 내려앉아 머문다(크기와 빠르기가 저마다 다르다).
//   띠와 조각 아래에는 바닥에 떨어진 그림자가 따라다닌다. 끝날 때는 흐려지지 않고, 이긴 사람에게 모여들거나 접히듯 작아진다.
// 나눠 줄 때 · 뒤집을 때 카드 아래로 색동 띠가 한 번 지나가고, 걸면 칩 아래에 색동 띠가 깔린다.
// 접으면 카드가 조각조각 풀려 흩어지고, 올인은 일곱 띠가 칩에서 솟아 휘어지고, 이기면 일곱 띠가 팟에서 풀려나와 테이블을 한 바퀴 돌아 이긴 사람에게 감겨든다.
// 소리: 띠 하나에 음 하나 — 일곱 음이 차례로 오르내린다. 테두리: 색동 조각을 이은 가는 고리.
import * as A from '../anim.js';
import * as FX from '../fx.js';
import { Snd } from '../sound.js';
import { ART, MOVE, CHEER, flash, faceFade, later } from '../decks.js';
import { SETS } from '../sets.js';
import { kitCss, now } from './kit.js';

const ID = 'jogakbo', D = 'sets/jogakbo/';
const IMG = { back: D + 'back.webp', ring: D + 'ring.webp' };
// 색동 일곱 색 (tools/art/jogakbo.py 의 BAND) 과 뒤집힌 면의 짙은 색
const COL = ['#E23B2E', '#F27A1A', '#F6BC1F', '#2FA46B', '#19A5AE', '#2D6FD6', '#7C52C8'];
const DARK = ['#B62C21', '#C65F0E', '#CF9A12', '#237F52', '#12828A', '#2157AB', '#6040A2'];
const CREAM = '#F5EAD0';
const { rnd, P2 } = FX;

ART[ID] = { back: '', front: '' }; // 앞면 그림은 kits/fronts.js 가 얹는다. 카드 위에서 움직이는 장식은 두지 않는다

/* ───────── 그리는 도구 ───────── */
const c01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const eOut = (u) => 1 - Math.pow(1 - c01(u), 3);
const eIn = (u) => { u = c01(u); return u * u; };
const eIO = (u) => { u = c01(u); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
const pop = (u) => { u = c01(u); const s = 1.70158; return 1 + (s + 1) * Math.pow(u - 1, 3) + s * Math.pow(u - 1, 2); }; // 살짝 넘쳤다가 제자리로
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };

// 조각 천 한 장: 납작한 단색에 납작한 무늬 하나 (물방울 · 줄 · 바둑판 · 꽃 · 민무늬). 뒤집힌 면은 같은 색의 짙은 쪽
function cloth(ci, pr, flip) {
  return FX.made('jg' + ci + (flip ? 'x' : pr), 48, 48, (g) => {
    g.fillStyle = flip ? DARK[ci] : COL[ci];
    rr(g, 1, 1, 46, 46, 5); g.fill();
    if (flip || pr === 'plain') return;
    g.save(); rr(g, 1, 1, 46, 46, 5); g.clip();
    const fg = ci === 2 ? COL[0] : CREAM; // 노랑 천에는 빨간 무늬
    g.fillStyle = fg; g.strokeStyle = fg;
    if (pr === 'dots') { for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) { g.beginPath(); g.arc(5 + x * 10 + (y % 2 ? 5 : 0), 5 + y * 9, 2.5, 0, P2); g.fill(); } }
    else if (pr === 'stripes') { g.lineWidth = 3.6; for (let i = -6; i < 8; i++) { g.beginPath(); g.moveTo(i * 9.5, -2); g.lineTo(i * 9.5 + 28, 50); g.stroke(); } }
    else if (pr === 'check') { g.fillStyle = DARK[ci]; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if ((x + y) % 2 === 0) g.fillRect(x * 12, y * 12, 12, 12); }
    else if (pr === 'flower') {
      for (let i = 0; i < 6; i++) { const a = (i / 6) * P2; g.beginPath(); g.arc(24 + Math.cos(a) * 9.5, 24 + Math.sin(a) * 9.5, 6.6, 0, P2); g.fill(); }
      g.fillStyle = ci === 2 ? CREAM : COL[2]; g.beginPath(); g.arc(24, 24, 5, 0, P2); g.fill();
    }
    g.restore();
  });
}
const PIECE = [[0, 'flower'], [1, 'dots'], [2, 'stripes'], [3, 'dots'], [4, 'stripes'], [5, 'flower'], [6, 'dots'], [0, 'check'], [4, 'plain'], [2, 'dots'], [5, 'stripes'], [3, 'check'], [1, 'plain'], [6, 'flower']];
const piece = (i) => { const [ci, pr] = PIECE[((i % PIECE.length) + PIECE.length) % PIECE.length]; return { f: cloth(ci, pr, false), b: cloth(ci, pr, true) }; };
const SQ = () => FX.made('jgSq', 12, 12, (g) => { g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, 12, 12); });

// 조각 천들을 그린다 (T: 효과가 시작한 뒤 ms). 조각마다:
//   t0 에 (x0,y0) 을 떠나 dur 동안 뒤집히며 날아가 (x1,y1) 에 내려앉는다 (h: 솟는 높이 — 높이 뜰수록 그림자가 멀어지고 옅어진다)
//   → 머문다 → out 이 있으면 그리로 모여들고(작아지며), end 가 있으면 그때 접히듯 작아져 사라진다. grow: 떠날 때 작게 시작해 커진다
function drawPatches(g, list, T) {
  for (let pass = 0; pass < 2; pass++) for (const p of list) {
    if (T < p.t0) continue;
    let x, y, z = 0, sc = 1, ar = 1, rot, side = 1;
    const e = (T - p.t0) / p.dur;
    if (e < 1) { // 나는 중
      const m = eOut(e), c = Math.cos(P2 * p.spin * e);
      x = p.x0 + (p.x1 - p.x0) * m; y = p.y0 + (p.y1 - p.y0) * m; z = p.h * 4 * e * (1 - e);
      side = c; ar = Math.max(0.12, Math.abs(c)); rot = p.r0 + (p.r1 - p.r0) * m;
      sc = (p.grow ? 0.3 + 0.7 * Math.min(1, e / 0.25) : 1) * (1 + z / 320);
    } else if (p.out && T >= p.out.t) { // 모여든다
      const e2 = (T - p.out.t) / p.out.dur, m = eIn(e2), c = Math.cos(P2 * e2);
      if (e2 >= 1) continue;
      x = p.x1 + (p.out.x - p.x1) * m; y = p.y1 + (p.out.y - p.y1) * m; z = p.out.h * 4 * e2 * (1 - e2);
      side = c; ar = Math.max(0.12, Math.abs(c)); rot = p.r1 + e2 * 1.3; sc = 1 - 0.62 * m;
    } else { // 내려앉아 있다 (닿을 때 한 번 눌렸다 편다)
      x = p.x1; y = p.y1; rot = p.r1; sc = 1 + 0.08 * Math.sin(Math.PI * c01((T - p.t0 - p.dur) / 150));
      if (p.end != null && T >= p.end) { const e3 = (T - p.end) / 170; if (e3 >= 1) continue; sc *= 1 - eIn(e3); }
    }
    const S = p.s * sc;
    if (S < 0.6) continue;
    g.save();
    if (pass === 0) { // 바닥에 떨어진 그림자
      g.translate(x + 1.5 + z * 0.32, y + 2.5 + z * 0.1); g.rotate(rot); g.scale(1, ar);
      g.fillStyle = 'rgba(0,0,0,' + (0.27 - 0.13 * Math.min(1, z / 70)).toFixed(3) + ')';
      rr(g, -S / 2, -S / 2, S, S, S * 0.1); g.fill();
    } else {
      const sp = side >= 0 ? p.f : p.b;
      g.translate(x, y - z); g.rotate(rot); g.scale(1, ar);
      g.drawImage(sp.cv, -S / 2, -S / 2, S, S);
    }
    g.restore();
  }
}
const dress = (list) => { for (const p of list) Object.assign(p, piece(p.i)); return list; };
// 조각 천만 나오는 효과 (ms: 실제로 걸리는 시간)
function patches(L, list, ms, o) {
  dress(list);
  return FX.draw(L, ms / (FX.FXT.f || 1), (g, u) => drawPatches(g, list, u * ms), { z: o?.z ?? 5, delay: o?.delay, blend: 'source-over' });
}

// 색동 띠 한 가닥: 길 P(s) (s 는 0~1) 의 s0~s1 구간을 폭 w 로 그린다. 띠는 길을 따라 꼬인다 — 꼬이는 곳에서 납작해지고 뒤집힌 면은 짙은 색.
// shadow 가 0 보다 크면 그만큼 떨어진 바닥 그림자만 그린다. 양 끝은 가늘어진다.
function strip(g, P, s0, s1, w, ci, tw, ph, shadow) {
  if (s1 - s0 < 0.004) return;
  const n = Math.max(8, Math.ceil((s1 - s0) * 90)), pts = [];
  for (let i = 0; i <= n; i++) pts.push(P(s0 + ((s1 - s0) * i) / n));
  let run = null;
  const flush = () => {
    if (run && run.l.length > 1) {
      g.beginPath(); g.moveTo(run.l[0][0], run.l[0][1]);
      for (let i = 1; i < run.l.length; i++) g.lineTo(run.l[i][0], run.l[i][1]);
      for (let i = run.r.length - 1; i >= 0; i--) g.lineTo(run.r[i][0], run.r[i][1]);
      g.closePath(); g.fillStyle = shadow ? 'rgba(0,0,0,.2)' : run.side ? COL[ci] : DARK[ci]; g.fill();
    }
    run = null;
  };
  for (let i = 0; i <= n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)], dx = b.x - a.x, dy = b.y - a.y, dl = Math.hypot(dx, dy) || 1, v = i / n;
    const c = Math.cos(ph + (s0 + (s1 - s0) * v) * tw), side = c >= 0, taper = Math.pow(Math.min(1, v / 0.1, (1 - v) / 0.14), 0.7), hw = 0.5 * w * taper * Math.max(0.1, Math.abs(c));
    const px = pts[i].x + shadow * 0.6, py = pts[i].y + shadow, nx = -dy / dl, ny = dx / dl;
    if (run && run.side !== side) { run.l.push([px, py]); run.r.push([px, py]); flush(); } // 꼬이는 곳: 한 점으로 모였다가 뒤집힌 면이 이어진다
    if (!run) run = { side, l: [[px, py]], r: [[px, py]] };
    run.l.push([px + nx * hw, py + ny * hw]); run.r.push([px - nx * hw, py - ny * hw]);
  }
  flush();
}
// 바느질 선 (끊어진 크림색 선)이 타원을 따라 간다
function stitch(g, cx, cy, rx, ry, a0, a1, k, ccw) {
  if (Math.abs(a1 - a0) < 0.03) return;
  g.save(); g.setLineDash([5 * k, 4.2 * k]); g.lineCap = 'butt'; g.lineWidth = 1.5 * k; g.strokeStyle = CREAM; g.globalAlpha = 0.9;
  g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, a0, a1, !!ccw); g.stroke(); g.restore();
}
// 색동 띠 한 줄 (일곱 조각, 너비가 조금씩 다르다): 왼쪽부터 차례로 돋고, 잠깐 머물다, 오른쪽부터 접혀 들어간다.
// 가운데 (x, y) · 온 너비 w · 두께 h · r 기울기(라디안). o.idx: 쓸 조각만 고른다
const WD = [7.5, 4.5, 8.5, 5, 9, 5.5, 7];
function band(L, x, y, w, h, ms, o) {
  const idx = o?.idx || [0, 1, 2, 3, 4, 5, 6], n = idx.length, gap = Math.max(1, h * 0.24), sum = idx.reduce((a, i) => a + WD[i], 0), unit = (w - gap * (n - 1)) / sum, step = o?.step ?? 24;
  return FX.draw(L, ms / (FX.FXT.f || 1), (g, u) => {
    const T = u * ms;
    let px = -w / 2;
    g.save(); g.translate(x, y); g.rotate(o?.r || 0);
    for (let j = 0; j < n; j++) {
      const sw = WD[idx[j]] * unit, tin = (T - j * step) / 130, tout = (T - (ms - 200) - (n - 1 - j) * 14) / 110;
      if (tin > 0 && tout < 1) {
        const sy = pop(tin), sx = 1 - eIn(tout);
        g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(px + 1, (-h / 2) * sy + Math.max(1.5, h * 0.4), sw * sx, h * sy);
        g.fillStyle = COL[idx[j]]; g.fillRect(px, (-h / 2) * sy, sw * sx, h * sy);
      }
      px += sw + gap;
    }
    g.restore();
  }, { z: o?.z ?? 4, delay: o?.delay, blend: 'source-over' });
}
// 작은 색 조각 하나가 톡 튀었다 작아진다 (칩이 닿을 때)
const chipDot = (L, x, y, s, ci) => FX.spawn(L, { sp: SQ(), color: COL[ci], x, y, vx: rnd(-30, 30), vy: rnd(-70, -30), ay: 260, s, s1: 0, se: 'in', r: rnd(0, P2), vr: rnd(-6, 6), o: 1, fi: 0.02, fo: 0.98, life: 360, blend: 'source-over', z: 6 });
// 카드 아래 가장자리 바로 밑 (기울어진 카드도 따라간다)
const under = (x, y, w, deg) => { const r = ((deg || 0) * Math.PI) / 180; return { x: x - Math.sin(r) * 0.77 * w, y: y + Math.cos(r) * 0.77 * w, r }; };

/* ───────── 카드의 움직임 ───────── */
MOVE[ID] = {
  // 납작하게 미끄러져 와 내려앉으면, 카드 아래로 색동 띠가 한 번 지나간다
  deal(el, t, c) {
    const L = c.layer, w = c.w, sm = c.small;
    A.set(el, { r: t.r - c.d * 24 });
    const p = A.fly(el, { x: t.x, y: t.y, s: t.s }, { cfg: { k: 150, c: 19 }, lift: 0.14, bounce: -0.3 * t.s,
      onLand: () => {
        if (!sm && !c.mute) Snd.card(ID, 'land');
        if (!L || c.plain || sm) return;
        const u = under(t.x, t.y, w, t.r);
        band(L, u.x, u.y, 0.8 * w, Math.max(2.5, 0.045 * w), 520, { step: 15, r: u.r, z: 3 });
      } });
    A.to(el, { r: t.r }, { k: 90, c: 14 });
    return p;
  },
  // 뒤집을 때도 띠가 한 번
  flip(el, c) {
    flash(el);
    A.kick(el, { s: 1.08 * c.k });
    if (!c.plain && c.layer && !c.small) { const u = under(c.x, c.y, c.w, A.st(el).r); band(c.layer, u.x, u.y, 0.8 * c.w, Math.max(2.5, 0.045 * c.w), 460, { step: 13, r: u.r, z: 3 }); }
    return A.to(el, { ry: 180 }, { k: 190, c: 18 });
  },
};
// 이긴 카드: 튀어 오르고, 조각 천 다섯이 뒤집히며 흩어져 내려앉았다가 접혀 사라진다
CHEER[ID] = (el, c) => {
  flash(el);
  A.kick(el, { y: -9 * c.w, s: 1.9 * c.k });
  if (!c.layer) return;
  const w = c.w, k = w / 100, i0 = (Math.random() * 14) | 0, list = [];
  for (let j = 0; j < 5; j++) {
    const an = -Math.PI / 2 + (j - 2) * 0.52 + rnd(-0.15, 0.15), far = rnd(0.75, 1.15) * w;
    list.push({ i: i0 + j, grow: true, x0: c.x, y0: c.y - 0.3 * w, x1: c.x + Math.cos(an) * far, y1: c.y - 0.2 * w + Math.sin(an) * far * 0.75, t0: j * 34, dur: rnd(380, 520), h: rnd(26, 46) * k, s: rnd(0.16, 0.25) * w, spin: 1, r0: rnd(0, P2), r1: rnd(-0.6, 0.6), end: 780 + j * 34 });
  }
  patches(c.layer, list, 1150, { z: 7 });
};

/* ───────── 테이블의 효과 ───────── */
const q = (c) => c.quick || FX.FXT.f || 1;
const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66]; // 띠 하나에 음 하나
SETS[ID] = {
  tint: COL[2],
  // 체크: 색 조각 셋이 톡 · 톡 · 톡
  check(c) {
    const k = c.k;
    band(c.layer, c.at.x, c.at.y - 36 * k, 26 * k, 4 * k, 520, { idx: [0, 2, 5], step: 70, z: 6 });
    Snd.at(0, (t, I) => { [0, 2, 4].forEach((n, i) => I.ping(t + i * 0.07, SCALE[n], 0.028, 0.25)); });
  },
  // 걸기: 칩에서 조각 천 몇 장이 뒤집히며 튀어나와 칩 위쪽 둘레에 내려앉았다가 접혀 사라진다 (크게 걸면 더 많이, 바느질 선이 칩을 한 바퀴)
  //  (금액 표시가 칩 바로 아래에 있어서 아래쪽으로는 보내지 않는다)
  bet(c, big) {
    const L = c.layer, k = c.k, b = c.bet, n = big ? 5 : 3, ms = big ? 900 : 760, i0 = (Math.random() * 14) | 0, list = [];
    Snd.at(0, (t, I) => { [2, 4, 5].forEach((m, i) => I.ping(t + i * 0.05, SCALE[m + (big ? 1 : 0)], 0.032, 0.32)); });
    for (let j = 0; j < n; j++) {
      const al = -Math.PI / 2 + ((j - (n - 1) / 2) / n) * 2.5 + rnd(-0.12, 0.12), far = rnd(20, 30) * k * (big ? 1.15 : 1);
      list.push({ i: i0 + j, grow: true, x0: b.x, y0: b.y, x1: b.x + Math.cos(al) * far, y1: b.y + Math.sin(al) * far * 0.8, t0: j * 36, dur: rnd(300, 400), h: rnd(18, 34) * k, s: rnd(8.5, 12) * k * (big ? 1.15 : 1), spin: 1, r0: rnd(0, P2), r1: rnd(-0.6, 0.6), end: ms - 240 + j * 22 });
    }
    dress(list);
    FX.draw(L, ms, (g, u) => {
      if (big) stitch(g, b.x, b.y, 20 * k, 14 * k, -Math.PI / 2 + P2 * eIO((u - 0.56) / 0.3), -Math.PI / 2 + P2 * eIO((u - 0.02) / 0.3), k);
      drawPatches(g, list, u * ms);
    }, { z: 5, blend: 'source-over' });
  },
  // 접기: 카드가 조각조각 풀려, 뒤집히며 흩어져 내려앉았다가 접히듯 사라진다
  fold(c, els, d, o) {
    const L = c.layer, mine = !!o.mine, ms = 700;
    els.forEach((el, j) => later(j * 70, () => {
      if (!el.isConnected) return;
      const p = now(el), w = p.w, k = Math.max(0.6, w / 100), cols = 2, rows = mine ? 4 : 3, rot = (p.r * Math.PI) / 180, cs = Math.cos(rot), sn = Math.sin(rot), list = [];
      if (mine) faceFade(el, 0, 130); else A.fade(el, 0, 130);
      const i0 = (Math.random() * 14) | 0, pw = w / cols, ph = (w * 1.4) / rows, S = Math.min(pw, ph) * 0.96;
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        const lx = (x + 0.5) * pw - w / 2, ly = (y + 0.5) * ph - w * 0.7, x0 = p.x + lx * cs - ly * sn, y0 = p.y + lx * sn + ly * cs;
        const dx = x0 - p.x, dy = y0 - p.y, dl = Math.hypot(dx, dy) || 1, far = rnd(0.25, 0.62) * w, n = y * cols + x;
        list.push({ i: i0 + n, x0, y0, x1: x0 + (dx / dl) * far + rnd(-4, 4) * k, y1: y0 + (dy / dl) * far * 0.8 + rnd(4, 14) * k, t0: n * 22 + rnd(0, 30), dur: rnd(300, 430), h: rnd(10, 26) * k, s: S, spin: 1, r0: rot, r1: rot + rnd(-0.9, 0.9), end: ms - 230 + rnd(-50, 20) });
      }
      patches(L, list, ms, { z: mine ? 7 : 5 });
    }));
    return 620 + (els.length - 1) * 70;
  },
  // 올인: 일곱 띠가 칩에서 테이블 안쪽으로 부채꼴로 뻗어 나가 휘어지고(꼬리가 끝으로 따라 들어간다), 조각 천이 칩 둘레에 내려앉는다. 바느질 선이 칩을 한 바퀴 두른다
  allin(c) {
    const L = c.layer, k = c.k, b = c.bet, at = c.at || b, ms = 1350;
    Snd.at(0, (t, I) => { I.whoosh(t, 0.5, 0.4, true); SCALE.forEach((f, i) => I.ping(t + 0.04 + i * 0.045, f, 0.045, 0.5)); I.chime(t + 0.42, 2093, 0.55, 1.0); });
    // 안쪽: 캐릭터에서 칩 쪽 (칩은 캐릭터 앞, 테이블 가운데 쪽에 놓인다). 둘이 겹치면 위쪽
    const dx = b.x - at.x, dy = b.y - at.y, a0 = Math.hypot(dx, dy) > 4 ? Math.atan2(dy, dx) : -Math.PI / 2;
    const RB = COL.map((_, i) => {
      const an = a0 + (i - 3) * 0.3 + rnd(-0.05, 0.05), len = rnd(125, 160) * k * (1 - 0.07 * Math.abs(i - 3)), cu = (i % 2 ? 1 : -1) * rnd(10, 20) * k, ux = Math.cos(an), uy = Math.sin(an);
      return { P: (s) => { const w = Math.sin(s * Math.PI) * cu; return { x: b.x + ux * len * s - uy * w, y: b.y + uy * len * s + ux * w }; }, ph: rnd(0, P2), d: Math.abs(i - 3) * 0.022 };
    });
    const i0 = (Math.random() * 14) | 0, list = [];
    for (let j = 0; j < 8; j++) {
      const al = a0 + ((j - 3.5) / 8) * 4.4 + rnd(-0.15, 0.15), far = rnd(34, 58) * k;
      list.push({ i: i0 + j, grow: true, x0: b.x, y0: b.y, x1: b.x + Math.cos(al) * far, y1: b.y + Math.sin(al) * far * 0.85, t0: rnd(30, 220), dur: rnd(380, 520), h: rnd(30, 60) * k, s: rnd(11, 18) * k, spin: 1, r0: rnd(0, P2), r1: rnd(-0.6, 0.6), end: ms - 330 + j * 16 });
    }
    dress(list);
    FX.draw(L, ms, (g, u) => {
      stitch(g, b.x, b.y, 28 * k, 20 * k, -Math.PI / 2 + P2 * eIO((u - 0.6) / 0.26), -Math.PI / 2 + P2 * eIO((u - 0.04) / 0.26), k);
      drawPatches(g, list, u * ms);
      for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 7; i++) {
        const r = RB[i], hs = eOut((u - r.d) / 0.38), ts = eIO((u - r.d - 0.36) / 0.5);
        if (hs > 0 && ts < 1) strip(g, r.P, ts, hs, 9.5 * k, i, 6, r.ph, pass === 0 ? 4 * k : 0);
      }
    }, { z: 5, blend: 'source-over' });
  },
  // 이기면: 일곱 띠가 팟에서 풀려나와 테이블을 한 바퀴 돌아 이긴 사람에게 감겨든다. 조각 천이 팟에서 튀어나와 테이블에 둥글게 내려앉았다가 띠를 따라 모여들고,
  // 바느질 선이 테이블을 한 바퀴 돌았다가 띠가 떠날 때 풀린다. 띠 · 조각 · 선 모두 펠트 안에서만 움직인다.
  win(c) {
    const L = c.layer, a = c.at, k = c.k, R = c.area || { x0: a.x - 160 * k, x1: a.x + 160 * k, y0: a.y - 220 * k, y1: a.y + 220 * k }, Q = q(c);
    const W = R.x1 - R.x0, H = R.y1 - R.y0, cx = (R.x0 + R.x1) / 2, cy = (R.y0 + R.y1) / 2, ms = 2400, life = ms / Q, to = c.bet || a;
    later(c.lag - 80, () => {
      const rx = W * 0.36, ry = H * 0.33, w = Math.max(9 * k, Math.min(W, H) * 0.05), dir = to.x >= cx ? 1 : -1, th0 = Math.atan2(to.y - cy, to.x - cx) + Math.PI;
      const RB = COL.map((_, i) => ({ d: 0.02 + i * 0.012, ph: rnd(0, P2), P: (s) => {
        const th = th0 + (i * P2) / 7 + dir * P2 * 1.1 * s, ro = eOut(s / 0.22), b = eIO((s - 0.68) / 0.32), ox = cx + Math.cos(th) * rx * ro, oy = cy + Math.sin(th) * ry * ro;
        return { x: ox + (to.x - ox) * b, y: oy + (to.y - oy) * b };
      } }));
      const n = c.mine ? 22 : 15, i0 = (Math.random() * 14) | 0, list = [];
      for (let j = 0; j < n; j++) {
        const al = ((j + rnd(-0.3, 0.3)) / n) * P2, f = rnd(0.34, 0.8);
        list.push({ i: i0 + j, grow: true, x0: cx, y0: cy, x1: cx + Math.cos(al) * rx * f, y1: cy + Math.sin(al) * ry * f, t0: rnd(40, 300), dur: rnd(420, 620), h: rnd(40, 90) * k, s: rnd(15, 27) * k * (c.mine ? 1.1 : 1), spin: Math.random() < 0.3 ? 2 : 1, r0: rnd(0, P2), r1: rnd(-0.6, 0.6),
          out: { x: to.x, y: to.y, t: ms * rnd(0.62, 0.8), dur: rnd(360, 520), h: rnd(20, 50) * k } });
      }
      dress(list);
      FX.draw(L, life, (g, u) => {
        stitch(g, cx, cy, rx * 0.8, ry * 0.8, th0 + dir * P2 * eIO((u - 0.64) / 0.22), th0 + dir * P2 * eIO((u - 0.03) / 0.27), k, dir < 0);
        drawPatches(g, list, u * ms);
        for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 7; i++) {
          const r = RB[i], hs = c01((u - r.d) / 0.7), ts = c01((u - r.d - 0.2) / 0.7);
          if (hs > 0 && ts < 1) strip(g, r.P, ts, hs, w, i, 5.5, r.ph, pass === 0 ? 5 * k : 0);
        }
      }, { z: 4, blend: 'source-over' });
      // 띠가 이긴 사람에게 닿는다: 작은 색 조각이 튄다
      for (let i = 0; i < 7; i++) later(life * (0.72 + i * 0.012 + 0.07), () => { for (let j = 0; j < (c.mine ? 3 : 2); j++) chipDot(L, to.x + rnd(-10, 10) * k, to.y + rnd(-8, 6) * k, rnd(6, 10) * k, i); });
    });
  },
  fly: { lift: 0.2, cfg: { k: 140, c: 17 }, stagger: 24, land(c, p, i) { if (i % 2 === 0) chipDot(c.layer, p.x, p.y, 7 * c.k, (i >> 1) % 7); } },
};

Snd.skin(ID, {
  deal: (t, I) => { I.whoosh(t, 0.3, 0.2, true); },
  land: (t, I) => { I.thud(t, 0.3); I.ping(t + 0.01, SCALE[4], 0.026, 0.22); },
  flip: (t, I) => { [2, 4, 5].forEach((n, i) => I.ping(t + i * 0.04, SCALE[n], 0.032, 0.3)); },
  fold: (t, I) => { I.puff(t, 0.8, 0.35); [5, 4, 2, 0].forEach((n, i) => I.ping(t + 0.04 + i * 0.055, SCALE[n], 0.028, 0.3)); }, // 풀려 흩어진다
  win: (t, I) => {
    t += 0.1;
    I.whoosh(t, 0.7, 0.9, true);
    SCALE.forEach((f, i) => I.ping(t + 0.1 + i * 0.085, f, 0.05, 0.7)); // 띠 일곱이 풀려나온다
    [1046.5, 1318.5, 1568].forEach((f, i) => I.chime(t + 1.85 + i * 0.03, f, 0.7, 1.6)); // 이긴 사람에게 감겨든다
    I.shimmer(t + 1.9, [2093, 2637, 3136], 1.1, 0.45);
  },
});

kitCss(ID, (u) =>
  '.card.dk-jogakbo{--cb:url("' + u(IMG.back) + '") center/100% 100% no-repeat #0B0B0D}'
  // 검은 카드: 어두운 화면에서도 가장자리가 보이게 가는 테만 둔다 (빛 · 그늘은 없다)
  + '.card.dk-jogakbo .cf.back{box-shadow:0 0 0 1.5px #3A3A42}.card.dk-jogakbo .cf.front{box-shadow:0 0 0 1.5px var(--ce)}'
  + '.card.dk-jogakbo.deck .back{box-shadow:0 0 0 1.5px #3A3A42,0 5px 0 0 var(--cbs),0 5px 0 1.5px #3A3A42}'
  + '.card.dk-jogakbo.fl .cf::before{background:#F5EAD0}'
  // 테두리: 색동 조각을 이은 가는 고리가 천천히 돈다
  + '.avf[data-set=jogakbo]{--fw:0px;box-shadow:none}'
  + '.avf[data-set=jogakbo]::before{inset:-27%;border-radius:0;background:url("' + u(IMG.ring) + '") center/100% 100% no-repeat;-webkit-mask:none;mask:none;animation:avfSpin 36s linear infinite}'
  + '.avf[data-set=jogakbo] b,.avf[data-set=jogakbo]::after{display:none}');
