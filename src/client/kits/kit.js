// 세트 묶음(kit)이 함께 쓰는 작은 도구.
// 세트마다 파일 하나(kits/<세트>.js)가 decks.js 의 ART·MOVE·CHEER, sets.js 의 SETS, sound.js 의 Snd.skin 에 자기 것을 넣는다.
import { assetUrl } from '../fx.js';

// 세트의 CSS 를 문서에 한 번 붙인다. css(u) 의 u(경로) 는 그림 파일의 주소(버전 붙음).
export function kitCss(id, css) {
  if (typeof document === 'undefined' || document.getElementById('kit-' + id)) return;
  const st = document.createElement('style');
  st.id = 'kit-' + id;
  st.textContent = css(assetUrl);
  document.head.appendChild(st);
}

import * as A from '../anim.js';
export const pick = (a) => a[Math.floor(Math.random() * a.length)];
// 카드 위 한 점(카드 단위: 가로 0~100, 세로 0~140)을 효과 레이어 좌표로
export function onCard(el, u, v) {
  const s = A.st(el), a = (s.r * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a), dx = (u - 50) * s.s, dy = (v - 70) * s.s;
  return { x: s.x + dx * c - dy * n, y: s.y + dx * n + dy * c };
}
// 카드 하나의 지금 모습 (w: 너비 px)
export const now = (el) => { const s = A.st(el); return { x: s.x, y: s.y, s: s.s, r: s.r, w: 100 * s.s }; };
// 점 목록 → SVG 경로
export const pathD = (pts) => 'M' + pts.map(([x, y]) => x + ' ' + y).join('L') + 'Z';
// SVG 를 CSS url() 로
export const svgUri = (inner, vb) => 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + vb + '">' + inner + '</svg>') + '")';

import * as FX from '../fx.js';
// 유리 조각: 가운데 (x,y) · 가로 w · 세로 h(px) · 기울기 r(도) 인 판을 삼각형 조각으로 나눠 깨지는 점(o.at, 판 안의 px)에서 멀어지게 튕긴다.
// o.img: 조각에 입힐 그림(카드 뒷면 · 해골 등, fx.js 그림), o.tint: 유리 색들, o.n: [가로, 세로] 칸, o.life, o.v: 튕기는 세기(px/s), o.g: 중력
export function shards(L, x, y, w, h, o) {
  const [nx, ny] = o.n || [4, 5], rot = ((o.r || 0) * Math.PI) / 180, life = o.life || 900, k = o.k || 1, at = o.at || { x: 0, y: 0 };
  const P = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const edge = i === 0 || j === 0 || i === nx || j === ny;
    P.push([(i / nx - 0.5) * w + (edge ? 0 : FX.rnd(-0.3, 0.3) * (w / nx)), (j / ny - 0.5) * h + (edge ? 0 : FX.rnd(-0.3, 0.3) * (h / ny))]);
  }
  const id = (i, j) => j * (nx + 1) + i, list = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const a = P[id(i, j)], b = P[id(i + 1, j)], c = P[id(i + 1, j + 1)], d = P[id(i, j + 1)];
    for (const t of Math.random() < 0.5 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]) {
      const cx = (t[0][0] + t[1][0] + t[2][0]) / 3, cy = (t[0][1] + t[1][1] + t[2][1]) / 3, dx = cx - at.x, dy = cy - at.y, l = Math.hypot(dx, dy) || 1, sp = (o.v || 260) * FX.rnd(0.6, 1.3) * k * (0.6 + 0.6 * Math.min(1, 40 / l));
      list.push({ v: t.map(([px, py]) => [px - cx, py - cy]), cx, cy, vx: (dx / l) * sp, vy: (dy / l) * sp - FX.rnd(40, 160) * k, w: FX.rnd(-9, 9), tint: o.tint ? o.tint[list.length % o.tint.length] : null, d: FX.rnd(0, o.spread || 60) });
    }
  }
  const G = (o.g ?? 900) * k, img = o.img;
  return FX.draw(L, life, (g, u) => {
    const T = u * life;
    for (const s of list) {
      const t = Math.max(0, T - s.d) / 1000;
      if (T < s.d && o.hold) continue;
      const px = s.cx + s.vx * t, py = s.cy + s.vy * t + 0.5 * G * t * t, a = s.w * t, al = Math.max(0, 1 - Math.max(0, u - 0.55) / 0.45);
      g.save(); g.globalAlpha = al;
      g.translate(x, y); g.rotate(rot); g.translate(px, py); g.rotate(a);
      g.beginPath(); g.moveTo(s.v[0][0], s.v[0][1]); g.lineTo(s.v[1][0], s.v[1][1]); g.lineTo(s.v[2][0], s.v[2][1]); g.closePath();
      if (img && img.ok) {
        g.save(); g.clip(); g.drawImage(img.cv, -w / 2 - s.cx, -h / 2 - s.cy, w, h);
        if (o.glass !== false) { const gr = g.createLinearGradient(s.v[0][0], s.v[0][1], s.v[2][0], s.v[2][1]); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(0.5, s.tint || 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fill(); }
        g.restore();
      }
      else { const gr = g.createLinearGradient(s.v[0][0], s.v[0][1], s.v[1][0], s.v[1][1]); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, s.tint || 'rgba(220,230,255,.5)'); g.fillStyle = gr; g.fill(); }
      g.strokeStyle = o.edge || 'rgba(255,255,255,.9)'; g.lineWidth = o.lw || 1.2; g.stroke();
      g.restore();
    }
  }, { z: o.z ?? 5, delay: o.delay });
}
// 금: 판(가운데 x,y · w·h · r도) 위에 깨지는 점에서 금이 번져 나간다 (ms 동안)
export function cracks(L, x, y, w, h, o) {
  const rot = ((o.r || 0) * Math.PI) / 180, at = o.at || { x: 0, y: 0 }, lines = [];
  for (let i = 0; i < (o.n || 9); i++) {
    let a = (i / (o.n || 9)) * Math.PI * 2 + FX.rnd(-0.3, 0.3), px = at.x, py = at.y; const pts = [[px, py]], L2 = Math.max(w, h) * FX.rnd(0.35, 0.7);
    for (let s = 0; s < 6; s++) { a += FX.rnd(-0.5, 0.5); px += (Math.cos(a) * L2) / 6; py += (Math.sin(a) * L2) / 6; pts.push([Math.max(-w / 2, Math.min(w / 2, px)), Math.max(-h / 2, Math.min(h / 2, py))]); }
    lines.push(pts);
  }
  return FX.draw(L, o.life || 400, (g, u) => {
    const e = Math.min(1, u / 0.7);
    g.save(); g.translate(x, y); g.rotate(rot); g.lineCap = 'round';
    for (const p of lines) {
      const m = Math.max(1, Math.round(e * (p.length - 1)));
      g.beginPath(); g.moveTo(p[0][0], p[0][1]); for (let i = 1; i <= m; i++) g.lineTo(p[i][0], p[i][1]);
      g.strokeStyle = o.color || 'rgba(255,255,255,.95)'; g.lineWidth = o.w || 1.4; g.stroke();
    }
    g.restore();
  }, { z: o.z ?? 6, delay: o.delay, blend: o.blend });
}
// 빛살: (x,y) 에서 n 갈래 빛이 돌며 퍼진다 (r: 길이 px)
export function rays(L, x, y, r, o) {
  const n = o.n || 12, cols = o.colors || ['rgba(255,255,255,.8)'];
  return FX.draw(L, o.life || 700, (g, u) => {
    const e = 1 - Math.pow(1 - Math.min(1, u / 0.4), 3), al = u > 0.6 ? (1 - u) / 0.4 : 1, R = r * (0.4 + 0.6 * e), turn = (o.spin ?? 0.6) * u;
    g.globalAlpha = al;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + turn, wd = (o.width ?? 0.09) * (i % 2 ? 0.6 : 1);
      const gr = g.createRadialGradient(x, y, 0, x, y, R); gr.addColorStop(0, cols[i % cols.length]); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(x, y); g.arc(x, y, R * (i % 2 ? 0.75 : 1), a - wd, a + wd); g.closePath(); g.fill();
    }
  }, { z: o.z ?? 1, delay: o.delay, blend: 'lighter' });
}
// '#RRGGBB' → 'rgba(r,g,b,a)'
export const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + Math.max(0, Math.min(1, a)).toFixed(3) + ')'; };
// 혜성: (x0,y0) 에서 (x1,y1) 로 머리가 날아가고 꼬리가 길게 따라온다. o: color · len(꼬리 px) · w(머리 반지름 px) · life · delay · travel(0~1, 날아가는 비율) · dust(가루 함수)
export function comet(L, x0, y0, x1, y1, o) {
  const life = o.life || 700, col = o.color || '#7CF2FF', len = o.len || 90, w = o.w || 4, trav = o.travel || 0.85, ease = o.ease || ((u) => 1 - Math.pow(1 - u, 2.2));
  const dx = x1 - x0, dy = y1 - y0, D = Math.hypot(dx, dy) || 1, ux = dx / D, uy = dy / D, nx = -uy, ny = ux;
  let last = 0;
  return FX.draw(L, life, (g, u) => {
    const e = ease(Math.min(1, u / trav)), hx = x0 + dx * e, hy = y0 + dy * e, fade = u > trav ? Math.max(0, 1 - (u - trav) / (1 - trav)) : Math.min(1, u / 0.06);
    const tl = Math.min(len, D * e + w), tx = hx - ux * tl, ty = hy - uy * tl;
    if (o.dust && e - last > 0.04) { last = e; o.dust(hx - ux * w, hy - uy * w); }
    g.globalCompositeOperation = 'source-over';
    const gr = g.createLinearGradient(hx, hy, tx, ty); gr.addColorStop(0, rgba('#FFFFFF', 0.95 * fade)); gr.addColorStop(0.12, rgba(col, 0.85 * fade)); gr.addColorStop(1, rgba(col, 0));
    g.fillStyle = gr; g.beginPath(); g.moveTo(hx + nx * w, hy + ny * w); g.quadraticCurveTo(hx - ux * tl * 0.4 + nx * w * 0.5, hy - uy * tl * 0.4 + ny * w * 0.5, tx, ty); g.quadraticCurveTo(hx - ux * tl * 0.4 - nx * w * 0.5, hy - uy * tl * 0.4 - ny * w * 0.5, hx - nx * w, hy - ny * w); g.closePath(); g.fill();
    g.globalCompositeOperation = 'lighter';
    const R = w * (o.halo || 3.4), rg = g.createRadialGradient(hx, hy, 0, hx, hy, R); rg.addColorStop(0, rgba('#FFFFFF', fade)); rg.addColorStop(0.3, rgba(col, 0.75 * fade)); rg.addColorStop(1, rgba(col, 0));
    g.fillStyle = rg; g.fillRect(hx - R, hy - R, 2 * R, 2 * R);
  }, { z: o.z ?? 6, delay: o.delay });
}
