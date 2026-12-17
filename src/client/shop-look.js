// 자수정으로 사는 새 세트 세 개 (사용자가 보낸 참고 사진의 분위기만 가져온 새 그림. 상품 이름·글자·문장·배치는 따라 하지 않는다)
//  체리     은빛 카드, 빨간 체리 소다 뚜껑. 톡톡 튀고, 걸 때마다 체리가 굴러간다.
//  판화     검은 바탕에 은빛 판화 무늬(기요셰). 내려앉으면 무늬가 물결처럼 퍼지고, 이기면 은 메달이 꾹 찍힌다.
//  수정 해골 분홍·보라·파랑 다면체로 깎은 해골 하나. 접으면 수정 조각으로 부서진다.
//  오페라   버건디 벨벳 커튼이 드리운 금빛 무대 (새로 디자인). 꽃잎이 날리고, 이기면 커튼이 열리며 조명이 쏟아진다.
//  불사조   불길 위로 날개를 펼친 금빛 불사조 (새로 디자인). 불씨가 날리고, 접으면 불타 재가 되고, 이기면 불사조가 날개를 펼치며 떠오른다.
//  리볼버   강철 과녁 한가운데를 총알이 꿰뚫은 카드 (앞뒤가 정말 뚫려 있다). 접으면 총에 맞고, 올인은 탄창이 돌다 한 발, 이기면 총알이 연달아 박힌다.
// 여기는 그림·색·칩·캐릭터 테두리·이펙트 조각 모양, 움직임은 decks.js, 효과는 sets.js, 소리는 sound.js.

const svg = (body, vb) => '<svg class="art" viewBox="' + (vb || '0 0 100 140') + '" aria-hidden="true">' + body + '</svg>';
const f2 = (v) => Math.round(v * 100) / 100;
const pts = (a) => a.map((p) => f2(p[0]) + ',' + f2(p[1])).join(' ');
const each = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const frame = (k, col, w, rx, op) => '<rect x="' + k + '" y="' + k + '" width="' + (100 - 2 * k) + '" height="' + (140 - 2 * k) + '" rx="' + rx + '" fill="none" stroke="' + col + '" stroke-width="' + w + '"' + (op != null ? ' stroke-opacity="' + op + '"' : '') + '/>';
const tw = (k) => '<i class="tw t' + k + '"></i>';
const uri = (s) => 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" ' + s.slice(5)) + '")';

/* ───────── 체리 ───────── */
// 체리 한 쌍 (20×22 안에서): 열매 둘 · 꼭지 둘 · 잎 하나 · 반짝임
const CHERRY = (red, dark, leaf) => '<path d="M6.2 12.4C7 8 9 4.2 12.2 2.2M14.2 13.4C13.8 9.4 13 5.6 12.2 2.2" fill="none" stroke="#6B5A2A" stroke-width="1.1" stroke-linecap="round"/>'
  + '<path d="M12.2 2.4C14.2 0 18.2 .2 19.4 1.6C17.4 4 14 4 12.2 2.4Z" fill="' + leaf + '"/>'
  + '<circle cx="6" cy="15.6" r="4.6" fill="' + red + '"/><circle cx="14.4" cy="16.4" r="4.6" fill="' + red + '"/>'
  + '<path d="M2 17.2a4.6 4.6 0 0 0 8.4 1.4a5 5 0 0 1-8.4-1.4ZM10.2 18a4.6 4.6 0 0 0 8.6 1.4a5 5 0 0 1-8.6-1.4Z" fill="' + dark + '"/>'
  + '<circle cx="4.4" cy="13.8" r="1.2" fill="#fff" fill-opacity=".85"/><circle cx="12.8" cy="14.6" r="1.2" fill="#fff" fill-opacity=".85"/>';
const cherryAt = (x, y, s) => '<g transform="translate(' + f2(x - 10 * s) + ' ' + f2(y - 11 * s) + ') scale(' + s + ')">' + CHERRY('#E0213A', '#9E1028', '#3DAA5C') + '</g>';
// 병뚜껑 테두리 (물결 n 개)
function cap(cx, cy, R, a, n) {
  let d = '';
  for (let i = 0, m = n * 8; i <= m; i++) {
    const t = (i / m) * Math.PI * 2, r = R + a * Math.cos(n * t);
    d += (i ? 'L' : 'M') + f2(cx + r * Math.cos(t)) + ' ' + f2(cy + r * Math.sin(t));
  }
  return d + 'Z';
}
const capBadge = (cx, cy, s) => '<g transform="translate(' + cx + ' ' + cy + ') scale(' + s + ')"><path d="' + cap(0, 0, 22, 1.7, 21) + '" fill="#E0213A" stroke="#9E1028" stroke-width=".8"/>'
  + '<circle r="17.5" fill="#FFF8F8" stroke="#9E1028" stroke-width=".7"/><circle r="15.4" fill="none" stroke="#E0213A" stroke-width=".6" stroke-dasharray="1.2 1.6"/>' + cherryAt(0, 1, 1.25) + '</g>';

/* ───────── 판화 ───────── */
// 기요셰 장미 무늬: 타원 n 개를 돌려 겹친다
const rosette = (cx, cy, rx, ry, n, col, w, op) => '<g fill="none" stroke="' + col + '" stroke-width="' + w + '" stroke-opacity="' + op + '">'
  + each(n, (i) => '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" transform="rotate(' + f2((180 / n) * i) + ' ' + cx + ' ' + cy + ')"/>') + '</g>';

/* ───────── 수정 해골 ───────── */
// 다면체로 깎은 해골 하나 (100×100 안에서, 앞을 본다)
const SK = { P1: '#FFB3E2', P2: '#FF6EC7', V1: '#D2B0FF', V2: '#A66BFF', V3: '#7A45E0', B1: '#A6E2FF', B2: '#5EC8FF', B3: '#3A8BFF', L: '#F6EEFF' };
const SKULL_FACETS = [
  [[50, 14], [34, 18], [38, 30], SK.P1], [[50, 14], [38, 30], [50, 40], SK.V1], [[50, 14], [50, 40], [62, 30], SK.P2], [[50, 14], [62, 30], [66, 18], SK.B1],
  [[34, 18], [24, 30], [38, 30], SK.V2], [[66, 18], [62, 30], [76, 30], SK.V3], [[24, 30], [22, 46], [30, 48], SK.B2], [[24, 30], [30, 48], [38, 30], SK.P2],
  [[38, 30], [30, 48], [50, 40], SK.L], [[62, 30], [50, 40], [70, 48], SK.P1], [[62, 30], [70, 48], [76, 30], SK.P2], [[76, 30], [70, 48], [78, 46], SK.B2],
  [[22, 46], [26, 60], [30, 48], SK.V2], [[78, 46], [70, 48], [74, 60], SK.V2], [[30, 48], [26, 60], [32, 66], SK.B3], [[70, 48], [74, 60], [68, 66], SK.B3],
  [[30, 48], [50, 40], [50, 58], SK.V1], [[70, 48], [50, 40], [50, 58], SK.B1], [[30, 48], [50, 58], [32, 66], SK.P1], [[70, 48], [50, 58], [68, 66], SK.V1],
  [[32, 66], [50, 58], [42, 70], SK.V2], [[68, 66], [50, 58], [58, 70], SK.P2], [[42, 70], [50, 58], [58, 70], SK.L],
  [[32, 66], [34, 78], [42, 70], SK.P2], [[68, 66], [58, 70], [66, 78], SK.B2], [[42, 70], [34, 78], [42, 84], SK.V3], [[58, 70], [66, 78], [58, 84], SK.V3],
  [[42, 70], [42, 84], [58, 84], SK.V1], [[42, 70], [58, 84], [58, 70], SK.P1],
];
const SKULL_OUT = [[50, 14], [34, 18], [24, 30], [22, 46], [26, 60], [32, 66], [34, 78], [42, 84], [58, 84], [66, 78], [68, 66], [74, 60], [78, 46], [76, 30], [66, 18]];
const skullBody = (eyes) => SKULL_FACETS.map(([a, b, c, col]) => '<polygon points="' + pts([a, b, c]) + '" fill="' + col + '"/>').join('')
  + '<g fill="none" stroke="#fff" stroke-opacity=".45" stroke-width=".5" stroke-linejoin="round">' + SKULL_FACETS.map(([a, b, c]) => '<polygon points="' + pts([a, b, c]) + '"/>').join('') + '</g>'
  + '<polygon points="' + pts(SKULL_OUT) + '" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="1.1" stroke-linejoin="round"/>'
  + '<g fill="#140B2E"><polygon points="31,50 38,46 45,50 45,58 38,62 31,58"/><polygon points="69,50 62,46 55,50 55,58 62,62 69,58"/><polygon points="50,60 46.5,68 53.5,68"/></g>'
  + '<g stroke="#140B2E" stroke-width="1.1" stroke-linecap="round"><path d="M45.5 74v8M50 74v8.6M54.5 74v8"/><path d="M42.5 78h15" stroke-width=".8"/></g>'
  + (eyes ? '<circle cx="40.5" cy="52" r="1.6" fill="' + SK.P1 + '"/><circle cx="59.5" cy="52" r="1.6" fill="' + SK.B1 + '"/>' : '');
const skullAt = (x, y, s, eyes) => '<g transform="translate(' + f2(x - 50 * s) + ' ' + f2(y - 49 * s) + ') scale(' + s + ')">' + skullBody(eyes) + '</g>';
// 낮은 다면체 바탕: 삼각형 격자를 분홍·보라·파랑으로 옅게 칠한다
const hash = (i) => (((i + 7) * 2654435761) >>> 0) % 1000 / 1000;
function facets(x0, y0, cols, rows, cw, ch, colors, o0, o1) {
  let s = '';
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = x0 + c * cw, y = y0 + r * ch, k = r * cols + c, flip = (r + c) % 2;
    const A = [x, y], B = [x + cw, y], C = [x + cw, y + ch], D = [x, y + ch];
    const t1 = flip ? [A, B, C] : [A, B, D], t2 = flip ? [A, C, D] : [B, C, D];
    [t1, t2].forEach((t, j) => { const h = hash(k * 2 + j); s += '<polygon points="' + pts(t) + '" fill="' + colors[Math.floor(h * colors.length)] + '" fill-opacity="' + f2(o0 + (o1 - o0) * hash(k * 7 + j * 3)) + '"/>'; });
  }
  return s;
}


/* ───────── 불사조 ───────── */
// 깃털 한 장: 뿌리 (x,y) 에서 ang(도) 방향으로 len 만큼 뻗고 폭은 w. 끝이 cu 만큼 휘어 불꽃처럼 뾰족해진다. q 를 주면 가운데 깃대를 긋는다
const plumeD = (len, w, cu) => 'M0 0C' + f2(len * 0.28) + ' ' + f2(-w) + ' ' + f2(len * 0.7) + ' ' + f2(-w * 0.85 + cu * 0.5) + ' ' + f2(len) + ' ' + f2(cu)
  + 'C' + f2(len * 0.68) + ' ' + f2(w * 0.3 + cu * 0.5) + ' ' + f2(len * 0.3) + ' ' + f2(w * 0.6) + ' 0 0Z';
const plume = (x, y, ang, len, w, cu, fill, q) => '<g transform="translate(' + f2(x) + ' ' + f2(y) + ') rotate(' + f2(ang) + ')"><path d="' + plumeD(len, w, cu) + '" fill="' + fill + '" stroke="#4A0604" stroke-opacity=".5" stroke-width="' + f2(Math.max(0.22, w * 0.07)) + '"/>'
  + (q ? '<path d="M' + f2(len * 0.08) + ' 0Q' + f2(len * 0.5) + ' ' + f2(cu * 0.2 - w * 0.12) + ' ' + f2(len * 0.88) + ' ' + f2(cu * 0.82) + '" fill="none" stroke="' + q + '" stroke-opacity=".7" stroke-linecap="round" stroke-width="' + f2(Math.max(0.2, w * 0.08)) + '"/>' : '') + '</g>';

/* ───────── 리볼버: 그림 · 효과는 kits/gun.js ───────── */
const starPoly = (n, r0, r1) => 'polygon(' + Array.from({ length: n * 2 }, (_, i) => { const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? r1 : r0; return f2(50 + Math.cos(a) * r) + '% ' + f2(50 + Math.sin(a) * r) + '%'; }).join(',') + ')';

/* ───────── 카드 그림 ───────── */
export const NEW_ART = {
  cherry: { // 뒷면 · 효과 · 테두리는 kits/cherry.js
    front: svg(frame(4.5, '#E0213A', 1, 8, 0.55) + capBadge(81, 22, 0.3)),
  },
  engrave: { // 뒷면 · 효과 · 테두리는 kits/engrave.js
    front: svg(frame(4.5, '#2A2A2E', 0.8, 8, 0.75) + frame(6.6, '#2A2A2E', 1.6, 6.5, 0.35).replace('stroke-width="1.6"', 'stroke-width="1.6" stroke-dasharray=".45 .9"') + rosette(81, 22, 7.5, 2.8, 10, '#2A2A2E', 0.45, 0.85) + '<circle cx="81" cy="22" r="1.6" fill="#B3122E"/>'),
  },
  opera: { // 뒷면 · 효과 · 테두리는 kits/opera.js
    front: svg(frame(4.5, '#7A1328', 0.9, 8, 0.7) + frame(6.8, '#C9A24A', 0.6, 6.5, 0.8)
      + '<path d="M75 31V21Q75 13 81 13Q87 13 87 21V31Z" fill="#7A1328"/><path d="M75 31V21Q75 13 81 13Q87 13 87 21V31" fill="none" stroke="url(#gGold)" stroke-width="1.2"/><path d="M81 18.5l.9 1.9 2.1.2-1.6 1.4.5 2-1.9-1.1-1.9 1.1.5-2-1.6-1.4 2.1-.2z" fill="#F2D28A"/>'),
  },
  phoenix: { // 뒷면 · 효과는 kits/phoenix.js
    front: svg(frame(4.5, '#C8170E', 0.9, 8, 0.55) + frame(6.8, '#E8A33A', 0.6, 6.5, 0.85)
      + plume(76.5, 31, -66, 17, 3.2, 3, 'url(#gPhF)', '#FFE7A0') + plume(76.5, 31, -38, 11, 2.6, 2, 'url(#gPhG)')),
  },
  skull: { // 뒷면 · 효과 · 테두리는 kits/skull.js
    front: svg(facets(4, 4, 2, 2, 9, 9, [SK.P2, SK.V2, SK.B2], 0.12, 0.3) + facets(78, 114, 2, 2, 9, 9, [SK.B2, SK.V2, SK.P2], 0.12, 0.3)
      + frame(4, 'url(#gSkull)', 1.6, 8.5) + skullAt(81, 23, 0.2, false)) + tw(4),
  },
  moon: { // 뒷면 · 효과 · 테두리는 kits/moon.js. 앞면: 은테 + 오른쪽 위 초승달과 넝쿨 한 줄기
    front: svg(frame(4.5, 'url(#gSilv)', 1.2, 8, 0.9) + frame(6.8, '#C9CFDC', 0.5, 6.5, 0.9)
      + '<path d="M84.4 15.2A7.2 7.2 0 1 0 87.6 27.4A5.6 5.6 0 0 1 84.4 15.2Z" fill="url(#gSilv)" stroke="#8C93A8" stroke-width=".5"/>'
      + '<path d="M73.6 28.6C70 31 66.4 30 66 26.8C65.7 24.6 67.8 23.4 69.2 24.6C70.4 25.7 69.4 27.4 68.2 27" fill="none" stroke="url(#gSilv)" stroke-width="1.1" stroke-linecap="round"/>'
      + '<path d="M71.2 29.8Q68.6 33.6 64.6 33.2Q67.6 30.4 71.2 29.8Z" fill="url(#gSilv)"/>'),
  },
};

/* ───────── 이펙트 조각 모양 (decks.js · sets.js 의 part/burst 종류) ───────── */

/* ───────── 색 (카드 · 칩 · 캐릭터 테두리) ───────── */
// 칩 표시 (18×18): 체리 한 쌍 · 판화 꽃잎 여덟 · 해골
const petals = (n, r, w) => {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, tx = 9 + r * Math.cos(a), ty = 9 + r * Math.sin(a), mx = 9 + (r / 2) * Math.cos(a), my = 9 + (r / 2) * Math.sin(a), px = -Math.sin(a) * w, py = Math.cos(a) * w;
    d += 'M9 9Q' + f2(mx + px) + ' ' + f2(my + py) + ' ' + f2(tx) + ' ' + f2(ty) + 'Q' + f2(mx - px) + ' ' + f2(my - py) + ' 9 9Z';
  }
  return d;
};
const SYM = {
  cherry: ['nonzero', 'M1.2 13a4 4 0 1 0 8 0a4 4 0 1 0-8 0ZM8.8 13.6a4 4 0 1 0 8 0a4 4 0 1 0-8 0ZM4.6 9.6L10 1.8 11 2.4 5.8 10.2ZM12.2 9.8L10.6 2.4 11.6 2.2 13.4 9.6ZM10.8 2.2C12.8 .4 16 .6 17.2 1.8C15.4 3.8 12.6 3.8 10.8 2.2Z', 'linear-gradient(#FF5A6E,#E0213A 60%,#9E1028)'],
  engrave: ['nonzero', petals(8, 8.6, 2.6), 'linear-gradient(135deg,#FFFFFF,#C9CED6 50%,#8E96A0)'],
  opera: ['nonzero', 'M2 17V8.5Q2 1.5 9 1.5Q16 1.5 16 8.5V17H13V9Q13 4.6 9 4.6Q5 4.6 5 9V17Z', 'linear-gradient(#FFF1C2,#E9C47A 55%,#9A6A18)'],
  phoenix: ['nonzero', 'M9 .8C9.7 4.3 14 6.8 14 11.6C14 15 11.8 17.4 9 17.4C6.2 17.4 4 15 4 12C4 9.8 5.1 8.3 6.4 7.5C6.4 9.3 7.2 10.3 8.3 10.5C7.7 7.1 8 3.8 9 .8Z', 'linear-gradient(#FFE38A,#FF8A1F 50%,#C8170E)'],
  gun: ['evenodd', [[9, 9, 8.2], [9, 4.3, 2.05], [13.07, 6.65, 2.05], [13.07, 11.35, 2.05], [9, 13.7, 2.05], [4.93, 11.35, 2.05], [4.93, 6.65, 2.05], [9, 9, 1.1]].map(([x, y, r]) => 'M' + f2(x - r) + ' ' + y + 'a' + r + ' ' + r + ' 0 1 0 ' + f2(2 * r) + ' 0a' + r + ' ' + r + ' 0 1 0 ' + f2(-2 * r) + ' 0Z').join(''), 'linear-gradient(135deg,#F4F6F8,#9AA3AD 50%,#4A525C)'],
  moon: ['nonzero', 'M11.4 1.2A8 8 0 1 0 17 13.4A6.3 6.3 0 0 1 11.4 1.2Z', 'linear-gradient(135deg,#FFFFFF,#C9D0E2 50%,#7E88A6)'],
  // 조각보: 나비 모양 (색은 칩마다 아래 NEW_CSS 에서 — 검은 칩에는 색동 줄, 색 칩에는 검정)
  jogakbo: ['nonzero', 'M9 8.2C7.6 4.4 3.6 2.2 1.2 3.6C0 6.4 2.2 9 5.6 9.4C2.8 10.2 2 13.2 3.6 15.2C6 16.4 8.2 14 9 11.2C9.8 14 12 16.4 14.4 15.2C16 13.2 15.2 10.2 12.4 9.4C15.8 9 18 6.4 16.8 3.6C14.4 2.2 10.4 4.4 9 8.2Z', '#0B0B0D'],
  skull: ['evenodd', 'M9 1C4.4 1 1.6 4.4 1.6 8.4c0 2.4 1 4 2.6 5V17h9.6v-3.6c1.6-1 2.6-2.6 2.6-5C16.4 4.4 13.6 1 9 1ZM4.4 7.6L6.2 6.6 8 7.6V10L6.2 11 4.4 10ZM13.6 7.6L11.8 6.6 10 7.6V10L11.8 11 13.6 10ZM9 11.6L8 13.4H10Z', 'linear-gradient(135deg,#FFB3E2,#A66BFF 50%,#5EC8FF)'],
};
// 칩 다섯 단계: [바탕, 무늬, 옆면, 테두리, 안쪽 고리, 글자]
const CHIPS = {
  cherry: [['#FFFFFF', '#E0213A', '#D5D8DE', 'rgba(60,10,20,.45)', 'rgba(224,33,58,.45)', '#5A0A16'], ['#FFD3D9', '#FFFFFF', '#D9A3AB', 'rgba(60,10,20,.45)', 'rgba(255,255,255,.85)', '#5A0A16'],
    ['#E0213A', '#FFFFFF', '#9E1028', 'rgba(60,10,20,.6)', 'rgba(255,255,255,.7)', '#FFFFFF'], ['#C3C8D2', '#E0213A', '#8A909C', 'rgba(30,34,44,.55)', 'rgba(224,33,58,.65)', '#2A0A10'], ['#6E0A1C', '#FFFFFF', '#3A0410', 'rgba(255,255,255,.35)', '#3DAA5C', '#FFFFFF']],
  engrave: [['#FBF6E9', '#0E0E10', '#D8D0BA', 'rgba(14,14,16,.5)', 'rgba(14,14,16,.3)', '#0E0E10'], ['#D9DDE2', '#0E0E10', '#9EA5AE', 'rgba(14,14,16,.5)', 'rgba(255,255,255,.8)', '#0E0E10'],
    ['#2A2A2E', '#D9DDE2', '#141416', 'rgba(14,14,16,.7)', 'rgba(217,221,226,.6)', '#FBF6E9'], ['#8E0E24', '#FBF6E9', '#560614', 'rgba(14,14,16,.6)', 'rgba(251,246,233,.6)', '#FBF6E9'], ['#0E0E10', '#E3E7EC', '#000', 'rgba(227,231,236,.4)', '#B3122E', '#FBF6E9']],
  opera: [['#FBF4E6', '#7A1328', '#D9CCB4', 'rgba(58,6,16,.5)', 'rgba(122,19,40,.4)', '#3A0610'], ['#E9C47A', '#FFFFFF', '#B8913E', 'rgba(58,6,16,.5)', 'rgba(255,255,255,.8)', '#3A0610'],
    ['#8E1A30', '#F2D28A', '#5A0D1E', 'rgba(40,4,10,.6)', 'rgba(242,210,138,.65)', '#FFF3DA'], ['#3A0610', '#E9C47A', '#1E0207', 'rgba(233,196,122,.4)', 'rgba(233,196,122,.75)', '#FFF3DA'], ['#1A0207', '#F7CF52', '#000', '#000', '#C9182F', '#FFE9A8']],
  phoenix: [['#FFF8EC', '#C8170E', '#E2D2B6', 'rgba(70,10,4,.45)', 'rgba(200,23,14,.4)', '#4A0A04'], ['#F5B23A', '#FFFFFF', '#B97818', 'rgba(70,10,4,.5)', 'rgba(255,255,255,.8)', '#4A0A04'],
    ['#C8170E', '#FFD27A', '#7A0A06', 'rgba(40,4,2,.6)', 'rgba(255,210,122,.65)', '#FFF3DA'], ['#2A0604', '#FF8A1F', '#120201', 'rgba(255,138,31,.4)', 'rgba(255,190,90,.75)', '#FFE7B8'], ['#160201', '#FFB43A', '#000', '#000', '#FF5A1F', '#FFE9A8']],
  gun: [['#F3EEE2', '#2C3138', '#D2CBBB', 'rgba(20,22,26,.45)', 'rgba(44,49,56,.35)', '#1A1E23'], ['#D9B45A', '#FFFFFF', '#A8792A', 'rgba(60,40,10,.5)', 'rgba(255,255,255,.8)', '#2A1C06'],
    ['#5A636E', '#E9EDF1', '#363C44', 'rgba(14,16,19,.6)', 'rgba(233,237,241,.6)', '#FFFFFF'], ['#1E2228', '#D9B45A', '#0B0D10', 'rgba(217,180,90,.4)', 'rgba(217,180,90,.7)', '#F3E3B8'], ['#0B0D10', '#E0B85A', '#000', '#000', '#B3121F', '#FFE9B0']],
  moon: [['#FFFFFF', '#AEB6CC', '#D8DCE6', 'rgba(28,35,64,.4)', 'rgba(174,182,204,.6)', '#1C2340'], ['#DDE3F0', '#FFFFFF', '#A9B1C6', 'rgba(28,35,64,.45)', 'rgba(255,255,255,.85)', '#1C2340'],
    ['#8C96B4', '#F2F4FA', '#5E6784', 'rgba(20,26,50,.55)', 'rgba(242,244,250,.6)', '#FFFFFF'], ['#1C2340', '#D9DEEA', '#0E1226', 'rgba(217,222,234,.4)', 'rgba(217,222,234,.75)', '#F4F6FA'], ['#0B0E1E', '#F2F4FA', '#000', '#000', '#C9D0E2', '#FFFFFF']],
  skull: [['#FFFFFF', '#A66BFF', '#D9D2EA', 'rgba(20,11,46,.45)', 'rgba(166,107,255,.5)', '#140B2E'], ['#FFB3E2', '#FFFFFF', '#D47FB4', 'rgba(20,11,46,.5)', 'rgba(255,255,255,.85)', '#140B2E'],
    ['#7A45E0', '#A6E2FF', '#4A2296', 'rgba(20,11,46,.6)', 'rgba(166,226,255,.7)', '#FFFFFF'], ['#1E1046', '#FF9ED8', '#0B0620', 'rgba(255,158,216,.4)', 'rgba(94,200,255,.7)', '#FFFFFF'], ['#0B0620', '#5EC8FF', '#000', '#000', '#FF6EC7', '#FFFFFF']],
};
// 조각보: 납작한 단색 칩 (크림 · 노랑 · 청록 · 빨강 · 검정). 가장 큰 검은 칩은 둘레가 색동이다 (아래 NEW_CSS)
CHIPS.jogakbo = [['#F5EAD0', '#E23B2E', '#CFC2A0', 'rgba(11,11,13,.55)', 'rgba(226,59,46,.5)', '#0B0B0D'], ['#F6BC1F', '#0B0B0D', '#B98A0C', 'rgba(11,11,13,.55)', 'rgba(11,11,13,.4)', '#0B0B0D'],
  ['#19A5AE', '#F5EAD0', '#0F6F76', 'rgba(11,11,13,.6)', 'rgba(245,234,208,.7)', '#FFFFFF'], ['#E23B2E', '#F5EAD0', '#97241B', 'rgba(11,11,13,.6)', 'rgba(245,234,208,.7)', '#FFFFFF'], ['#0B0B0D', '#F6BC1F', '#000', '#000', '#F5EAD0', '#F5EAD0']];
const CARD = {
  cherry: '--cf:linear-gradient(165deg,#FFFFFF,#FBF4F5);--ci:#1E1416;--cr:#D7193A;--ce:#E9A9B3;--cb:linear-gradient(155deg,#FAFBFC,#DCDFE6 52%,#B9BEC9);--cbe:#9E1028;--cbs:#8A909C',
  engrave: '--cf:linear-gradient(160deg,#FFFDF6,#F4EDDA);--ci:#0E0E10;--cr:#A3102A;--ce:#2A2A2E;--cb:radial-gradient(circle at 50% 48%,#1E1E23,#0E0E10 66%);--cbe:#C9CED6;--cbs:#050506',
  opera: '--cf:linear-gradient(160deg,#FFFDF7,#F6EEDF);--ci:#1A0E10;--cr:#B0122C;--ce:#C9A24A;--cb:linear-gradient(180deg,#4A0A18,#6E1226 50%,#3E0712);--cbe:#E9C47A;--cbs:#2A040C',
  phoenix: '--cf:linear-gradient(160deg,#FFFDF5,#FBEEDA);--ci:#1C0B06;--cr:#C8170E;--ce:#E8A33A;--cb:radial-gradient(circle at 50% 44%,#6A1608,#3A0806 48%,#190203);--cbe:#F5B23A;--cbs:#1A0302',
  gun: '--cf:linear-gradient(160deg,#FBFAF6,#ECE8DF);--ci:#15181C;--cr:#B3121F;--ce:transparent;--cb:linear-gradient(155deg,#4A525C,#2C3138 45%,#1A1E23);--cbe:transparent;--cbs:#0E1013',
  moon: '--cf:linear-gradient(165deg,#FFFFFF,#F5F6FA 60%,#EEF0F7);--ci:#1C2340;--cr:#B0284A;--ce:#C3CADB;--cb:#EEF0F6;--cbe:#AEB6CC;--cbs:#7E87A0',
  jogakbo: '--cf:#0B0B0D;--ci:#F5EAD0;--cr:#F2483B;--ce:#3A3A42;--cb:#0B0B0D;--cbe:#3A3A42;--cbs:#000000',
  skull: '--cf:linear-gradient(165deg,#FFFFFF 40%,#F6F0FF);--ci:#1A0E3A;--cr:#D61F7A;--ce:#C59BFF;--cb:linear-gradient(160deg,#1E1046,#140B2E 55%,#0B0620);--cbe:#C59BFF;--cbs:#0B0620',
};
const TW = {
  skull: [0, 0, 0, [86, 12, 9, 0.4, '#FFB3E2']], // 앞면 오른쪽 위 해골 옆에서 반짝 (뒷면 반짝임은 kits/skull.js)
};
const STAR = 'polygon(50% 0,58% 42%,100% 50%,58% 58%,50% 100%,42% 58%,0 50%,42% 42%)';
const FRAME = {
};
const twCss = (id) => (TW[id] || []).map((e, i) => { if (!e) return ''; const [x, y, px, d, c] = e; return '.dk-' + id + ' .tw.t' + (i + 1) + '{left:' + x + '%;top:' + y + '%;width:' + px + 'px;height:' + px + 'px;background:' + c + ';animation-delay:' + d + 's}'; }).join('');
const cardCss = (id) => {
  const d = '.card.dk-' + id;
  return d + '{' + CARD[id] + '}' + (TW[id] ? d + ' .tw{position:absolute;clip-path:' + STAR + ';animation:tw 2.3s ease-in-out infinite;pointer-events:none;z-index:1}' + twCss(id) : '');
};
const chipCss = (id) => CHIPS[id].map(([c, m, dd, o, r, t], i) => '.chip.ck-' + id + '.t' + i + '{--c:' + c + ';--m:' + m + ';--d:' + dd + ';--o:' + o + ';--r:' + r + ';--t:' + t + (i === 4 ? ';--p:45deg' : '') + '}').join('')
  + '.chip.chip.ck-' + id + '::before{width:18px;height:18px;opacity:1;background:' + SYM[id][2] + ';clip-path:path(' + SYM[id][0] + ',"' + SYM[id][1] + '")}.chip.chip.ck-' + id + '.n::before{opacity:.3}';

const SAEKDONG = ['#E23B2E', '#F27A1A', '#F6BC1F', '#2FA46B', '#19A5AE', '#2D6FD6', '#7C52C8']; // 색동 띠의 일곱 색 (tools/art/jogakbo.py 의 BAND)
const stripes7 = (kind, from) => kind + '-gradient(' + from + SAEKDONG.map((c, i) => c + ' ' + (i ? (i * 100 / 7).toFixed(2) + '%' : '0') + ' ' + ((i + 1) * 100 / 7).toFixed(2) + '%').join(',') + ')';
export const NEW_CSS = ['cherry', 'engrave', 'opera', 'phoenix', 'gun', 'skull', 'moon', 'jogakbo'].map((id) => cardCss(id) + chipCss(id) + (FRAME[id] || '')).join('')
  + '.card.dk-cherry.fl .cf::before{background:#FFE3E8}'
  + '.chip.ck-moon.t4{box-shadow:0 0 0 1px #000,0 0 0 2.5px #C9D0E2,0 6px 0 0 var(--d),0 6px 0 2.5px #4A5270,0 0 12px 3px rgba(200,212,240,.55)}'
  + '.chip.ck-skull.t4{box-shadow:0 0 0 1px #000,0 0 0 2.5px #A66BFF,0 6px 0 0 var(--d),0 6px 0 2.5px #4A2296,0 0 12px 3px rgba(166,107,255,.55)}'
  + '.chip.ck-engrave.t4{box-shadow:0 0 0 1px #000,0 0 0 2.5px #C9CED6,0 6px 0 0 var(--d),0 6px 0 2.5px #5A5F66}'
  + '@keyframes chSwing{0%,100%{transform:translate(-50%,-30%) rotate(-12deg)}50%{transform:translate(-50%,-30%) rotate(12deg)}}'
  + '.chip.ck-opera.t4{box-shadow:0 0 0 1px #000,0 0 0 2.5px #E9C47A,0 6px 0 0 var(--d),0 6px 0 2.5px #5A3A08,0 0 10px 2px rgba(247,207,82,.45)}'
  // 불사조: 칩 빛 (카드 · 테두리 · 효과는 kits/phoenix.js)
  + '.chip.ck-phoenix.t4{box-shadow:0 0 0 1px #000,0 0 0 2.5px #FFB43A,0 6px 0 0 var(--d),0 6px 0 2.5px #7A3A06,0 0 12px 3px rgba(255,106,26,.55)}'
  // 리볼버: 카드 앞뒤 가운데가 총알 구멍 모양대로 정말 뚫린다 (쌓아 둔 덱은 그대로). 강철 빛이 훑고, 뒤집으면 한 번 더
  // 조각보: 가장 큰 검은 칩은 둘레가 색동 일곱 색이고 가운데 나비에도 색동 줄이 간다 (그늘 · 빛 없이 납작하게)
  + '.chip.ck-jogakbo.t4{background:radial-gradient(circle,var(--c) 0 54%,transparent 55%),' + stripes7('conic', 'from -90deg,') + '}'
  + '.chip.chip.ck-jogakbo.t4::before{background:' + stripes7('linear', '90deg,') + '}'
  + '.chip.chip.ck-jogakbo.t2::before,.chip.chip.ck-jogakbo.t3::before{background:#F5EAD0}'
  + '.chip.ck-gun.t4{box-shadow:0 0 0 1px #000,0 0 0 2.5px #E0B85A,0 6px 0 0 var(--d),0 6px 0 2.5px #6E4A12,0 0 10px 2px rgba(224,184,90,.45)}';
