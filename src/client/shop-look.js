// 자수정으로 사는 새 세트 세 개 (사용자가 보낸 참고 사진의 분위기만 가져온 새 그림. 상품 이름·글자·문장·배치는 따라 하지 않는다)
//  체리     은빛 카드, 빨간 체리 소다 뚜껑. 톡톡 튀고, 걸 때마다 체리가 굴러간다.
//  판화     검은 바탕에 은빛 판화 무늬(기요셰). 내려앉으면 무늬가 물결처럼 퍼지고, 이기면 붉은 인장이 찍힌다.
//  수정 해골 분홍·보라·파랑 다면체로 깎은 해골 하나. 접으면 수정 조각으로 부서진다.
//  오페라   버건디 벨벳 커튼이 드리운 금빛 무대 (새로 디자인). 꽃잎이 날리고, 이기면 커튼이 열리며 조명이 쏟아진다.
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
// 깅엄(체크무늬): 붉은 띠를 가로·세로로 겹친다 (겹친 칸이 더 진하다)
const gingham = (x0, y0, x1, y1, step, w, col, op) => '<g fill="' + col + '" fill-opacity="' + op + '">'
  + each(Math.floor((x1 - x0) / step), (i) => '<rect x="' + (x0 + i * step) + '" y="' + y0 + '" width="' + w + '" height="' + (y1 - y0) + '"/>')
  + each(Math.floor((y1 - y0) / step), (i) => '<rect x="' + x0 + '" y="' + (y0 + i * step) + '" width="' + (x1 - x0) + '" height="' + w + '"/>') + '</g>';
const capBadge = (cx, cy, s) => '<g transform="translate(' + cx + ' ' + cy + ') scale(' + s + ')"><path d="' + cap(0, 0, 22, 1.7, 21) + '" fill="#E0213A" stroke="#9E1028" stroke-width=".8"/>'
  + '<circle r="17.5" fill="#FFF8F8" stroke="#9E1028" stroke-width=".7"/><circle r="15.4" fill="none" stroke="#E0213A" stroke-width=".6" stroke-dasharray="1.2 1.6"/>' + cherryAt(0, 1, 1.25) + '</g>';

/* ───────── 판화 ───────── */
// 기요셰 장미 무늬: 타원 n 개를 돌려 겹친다
const rosette = (cx, cy, rx, ry, n, col, w, op) => '<g fill="none" stroke="' + col + '" stroke-width="' + w + '" stroke-opacity="' + op + '">'
  + each(n, (i) => '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" transform="rotate(' + f2((180 / n) * i) + ' ' + cx + ' ' + cy + ')"/>') + '</g>';
const SEAL = (big) => '<path d="' + cap(50, 50, 40, 2.4, 13) + '" fill="#B3122E"/><circle cx="50" cy="50" r="31" fill="none" stroke="#E8798B" stroke-width="1.6"/><circle cx="50" cy="50" r="27" fill="#9E0E26"/>'
  + rosette(50, 50, 20, 7, big ? 12 : 8, '#E8798B', 1.1, 0.8) + '<circle cx="50" cy="50" r="6" fill="#B3122E" stroke="#F4B6C0" stroke-width="1.2"/>'
  + '<path d="M38 26a28 28 0 0 1 24 0" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="3" stroke-linecap="round"/>';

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

/* ───────── 오페라 ───────── */
// 희극·비극 가면 (금빛, 14×17 안팎). sad 이면 비극
const MASK = (sad) => '<path d="M-7-6Q-7-9.5 0-9.5Q7-9.5 7-6Q7 4.5 0 8.5Q-7 4.5-7-6Z" fill="url(#gGold)" stroke="#7A4A0E" stroke-width=".5"/>'
  + '<g fill="none" stroke="#3A0410" stroke-width="1.2" stroke-linecap="round">' + (sad ? '<path d="M-5-4Q-3.5-2-2-4M2-4Q3.5-2 5-4M-3 4.4Q0 1.6 3 4.4"/>' : '<path d="M-5-3Q-3.5-5.2-2-3M2-3Q3.5-5.2 5-3M-3.4 1.8Q0 5.6 3.4 1.8"/>') + '</g>';
const masks = (x, y, s) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><g transform="translate(-5 -1) rotate(-14)">' + MASK(false) + '</g><g transform="translate(6 2) rotate(14)">' + MASK(true) + '</g></g>';
// 무대: 금테 아치 안에 어두운 무대, 조명, 양쪽으로 묶인 벨벳 커튼, 위의 주름 장식
const STAGE = '<path d="M16 126V54Q16 22 50 22Q84 22 84 54V126Z" fill="#1C0509"/>'
  + '<ellipse cx="50" cy="104" rx="30" ry="22" fill="url(#gSpot)"/><path d="M50 26L33 120H67Z" fill="#FFE9A8" fill-opacity=".08"/>'
  + masks(50, 96, 1.15)
  + '<path d="M16 54Q16 22 50 22Q40 34 33 60Q29 78 27 90Q25 104 28 126H16Z" fill="url(#gVel)"/><path d="M84 54Q84 22 50 22Q60 34 67 60Q71 78 73 90Q75 104 72 126H84Z" fill="url(#gVel)"/>'
  + '<g fill="none" stroke="#2E030C" stroke-opacity=".45" stroke-width=".7"><path d="M20 44Q23 84 20 126M24 34Q28 74 23 126M80 44Q77 84 80 126M76 34Q72 74 77 126"/></g>'
  + '<g fill="url(#gGold)"><circle cx="27.5" cy="90" r="2.4"/><circle cx="72.5" cy="90" r="2.4"/><path d="M26.4 92h2.2l.6 7h-3.4z M71.4 92h2.2l.6 7h-3.4z"/></g>'
  + '<path d="M21.1 34Q29.2 22 50 22Q70.8 22 78.9 34Q71.7 41 64.4 34Q57.2 41 50 34Q42.8 41 35.6 34Q28.3 41 21.1 34Z" fill="url(#gVel)"/><path d="M21.1 34Q28.3 41 35.6 34Q42.8 41 50 34Q57.2 41 64.4 34Q71.7 41 78.9 34" fill="none" stroke="url(#gGold)" stroke-width="1"/>'
  + '<path d="M16 126H84" stroke="url(#gGold)" stroke-width="1.4"/><g fill="#FFE9A8">' + [26, 38, 50, 62, 74].map((x) => '<circle cx="' + x + '" cy="123.4" r="1"/>').join('') + '</g>'
  + '<path d="M13 129V54Q13 18 50 18Q87 18 87 54V129" fill="none" stroke="url(#gGold)" stroke-width="2.2"/><path d="M18 129V55Q18 24 50 24Q82 24 82 55V129" fill="none" stroke="#E9C47A" stroke-opacity=".6" stroke-width=".5"/>'
  + '<path d="M50 9.5l1.4 3.1 3.4.3-2.6 2.2.8 3.3L50 16.6l-3 1.8.8-3.3-2.6-2.2 3.4-.3z" fill="url(#gGold)"/>';
// 효과 조각: 벨벳 커튼 한 폭(60×140), 장미 한 송이
const CURTAIN_G = '<defs><linearGradient id="v" x1="0" x2="1"><stop offset="0" stop-color="#4A0716"/><stop offset=".4" stop-color="#A8223C"/><stop offset=".7" stop-color="#7A1028"/><stop offset="1" stop-color="#3E0512"/></linearGradient></defs>'
  + [0, 12, 24, 36, 48].map((x) => '<rect x="' + x + '" y="0" width="12.5" height="132" fill="url(#v)"/>').join('')
  + '<path d="M0 128Q6 136 12 128Q18 136 24 128Q30 136 36 128Q42 136 48 128Q54 136 60 128V140H0Z" fill="#7A1028"/><path d="M0 128Q6 136 12 128Q18 136 24 128Q30 136 36 128Q42 136 48 128Q54 136 60 128" fill="none" stroke="#F2D28A" stroke-width="2"/>'
  + '<path d="M0 0H60V6H0Z" fill="#E9C47A"/><path d="M0 6H60" stroke="#7A4A0E" stroke-width=".6"/>';
const CURTAIN = '<svg viewBox="0 0 60 140">' + CURTAIN_G + '</svg>', CURTAIN_R = '<svg viewBox="0 0 60 140"><g transform="translate(60 0) scale(-1 1)">' + CURTAIN_G + '</g></svg>';
const ROSE = '<svg viewBox="0 0 20 20"><path d="M10 18c-1-2-4-3-6-2 1-2 3-3 5-2" fill="#2F7A3A"/><circle cx="10" cy="9" r="7" fill="#B3122E"/><path d="M10 4c3 0 5 2 5 5s-2 5-5 5-4-2-4-4 2-3 3-3 2 1 2 2-1 1.5-2 1.5" fill="none" stroke="#5E0716" stroke-width="1.3" stroke-linecap="round"/><path d="M6 6c1-2 3-3 5-2" fill="none" stroke="#E0485E" stroke-width="1" stroke-linecap="round"/></svg>';

/* ───────── 카드 그림 ───────── */
export const NEW_ART = {
  cherry: {
    back: svg(gingham(12, 12, 88, 128, 8, 4, '#E0213A', 0.13) + frame(5.5, '#9E1028', 1.6, 7, 0.8) + frame(9, '#FFFFFF', 1.2, 5)
      + capBadge(50, 70, 1) + '<g fill="#fff">' + [[18, 18], [82, 122]].map(([x, y]) => '<path d="M' + x + ' ' + (y - 3.2) + 'Q' + x + ' ' + y + ' ' + (x + 3.2) + ' ' + y + 'Q' + x + ' ' + y + ' ' + x + ' ' + (y + 3.2) + 'Q' + x + ' ' + y + ' ' + (x - 3.2) + ' ' + y + 'Q' + x + ' ' + y + ' ' + x + ' ' + (y - 3.2) + 'z"/>').join('') + '</g>'),
    front: svg(frame(4.5, '#E0213A', 1, 8, 0.55) + capBadge(81, 22, 0.3)),
  },
  engrave: {
    back: svg(frame(5, 'url(#gSilv)', 1.6, 7.5) + frame(8.5, '#C9CED6', 0.6, 5, 0.7) + frame(12, '#C9CED6', 3.4, 3, 0.5).replace('stroke-width="3.4"', 'stroke-width="3.4" stroke-dasharray=".5 1.1"')
      + rosette(50, 70, 30, 12, 30, '#E3E7EC', 0.45, 0.55) + rosette(50, 70, 17, 6.5, 18, '#FFFFFF', 0.45, 0.7)
      + '<circle cx="50" cy="70" r="33" fill="none" stroke="#C9CED6" stroke-width=".5" stroke-opacity=".6"/><circle cx="50" cy="70" r="35" fill="none" stroke="#C9CED6" stroke-width=".4" stroke-opacity=".45" stroke-dasharray=".6 1"/>'
      + '<circle cx="50" cy="70" r="6.5" fill="url(#gSilv)"/><path d="M50 65.2L51.3 68.7 54.8 70 51.3 71.3 50 74.8 48.7 71.3 45.2 70 48.7 68.7Z" fill="#0E0E10"/>'
      + [[21, 22], [79, 22], [21, 118], [79, 118]].map(([x, y]) => rosette(x, y, 7, 2.6, 8, '#C9CED6', 0.4, 0.7)).join('')) + tw(1),
    front: svg(frame(4.5, '#2A2A2E', 0.8, 8, 0.75) + frame(6.6, '#2A2A2E', 1.6, 6.5, 0.35).replace('stroke-width="1.6"', 'stroke-width="1.6" stroke-dasharray=".45 .9"') + rosette(81, 22, 7.5, 2.8, 10, '#2A2A2E', 0.45, 0.85) + '<circle cx="81" cy="22" r="1.6" fill="#B3122E"/>'),
  },
  opera: {
    back: svg(frame(4.5, 'url(#gGold)', 1.8, 7.5) + frame(8, '#E9C47A', 0.5, 5, 0.55) + STAGE + '<g fill="url(#gGold)">' + [[9, 9], [91, 9], [9, 131], [91, 131]].map(([x, y]) => '<path d="M' + x + ' ' + (y - 2.6) + 'l2.6 2.6-2.6 2.6-2.6-2.6z"/>').join('') + '</g>') + tw(1),
    front: svg(frame(4.5, '#7A1328', 0.9, 8, 0.7) + frame(6.8, '#C9A24A', 0.6, 6.5, 0.8)
      + '<path d="M75 31V21Q75 13 81 13Q87 13 87 21V31Z" fill="#7A1328"/><path d="M75 31V21Q75 13 81 13Q87 13 87 21V31" fill="none" stroke="url(#gGold)" stroke-width="1.2"/><path d="M81 18.5l.9 1.9 2.1.2-1.6 1.4.5 2-1.9-1.1-1.9 1.1.5-2-1.6-1.4 2.1-.2z" fill="#F2D28A"/>'),
  },
  skull: {
    back: svg(facets(4, 4, 5, 7, 18.4, 18.86, [SK.P2, SK.V2, SK.B2, SK.V3], 0.06, 0.26) + frame(4.5, 'url(#gSkull)', 2.2, 8) + frame(8, '#FFFFFF', 0.5, 5, 0.45)
      + '<circle cx="50" cy="70" r="30" fill="#140B2E" fill-opacity=".55"/>' + skullAt(50, 70, 0.62, true)) + tw(1) + tw(2) + tw(3),
    front: svg(facets(4, 4, 2, 2, 9, 9, [SK.P2, SK.V2, SK.B2], 0.12, 0.3) + facets(78, 114, 2, 2, 9, 9, [SK.B2, SK.V2, SK.P2], 0.12, 0.3)
      + frame(4, 'url(#gSkull)', 1.6, 8.5) + skullAt(81, 23, 0.2, false)) + tw(4),
  },
};

/* ───────── 이펙트 조각 모양 (decks.js · sets.js 의 part/burst 종류) ───────── */
const CHERRY_URI = uri('<svg viewBox="0 0 20 22">' + CHERRY('#E0213A', '#9E1028', '#3DAA5C') + '</svg>');
const ROSETTE_URI = uri('<svg viewBox="0 0 100 100">' + rosette(50, 50, 46, 18, 36, '#FFFFFF', 0.6, 0.85) + rosette(50, 50, 26, 10, 20, '#E3E7EC', 0.6, 0.9) + '<circle cx="50" cy="50" r="48" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width=".6" stroke-dasharray="1 1.6"/></svg>');
const SEAL_URI = uri('<svg viewBox="0 0 100 100">' + SEAL(true) + '</svg>');
const SKULL_URI = uri('<svg viewBox="0 0 100 100">' + skullBody(true) + '</svg>');
const CURTAIN_URI = uri(CURTAIN), CURTAIN_R_URI = uri(CURTAIN_R), ROSE_URI = uri(ROSE);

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
  skull: [['#FFFFFF', '#A66BFF', '#D9D2EA', 'rgba(20,11,46,.45)', 'rgba(166,107,255,.5)', '#140B2E'], ['#FFB3E2', '#FFFFFF', '#D47FB4', 'rgba(20,11,46,.5)', 'rgba(255,255,255,.85)', '#140B2E'],
    ['#7A45E0', '#A6E2FF', '#4A2296', 'rgba(20,11,46,.6)', 'rgba(166,226,255,.7)', '#FFFFFF'], ['#1E1046', '#FF9ED8', '#0B0620', 'rgba(255,158,216,.4)', 'rgba(94,200,255,.7)', '#FFFFFF'], ['#0B0620', '#5EC8FF', '#000', '#000', '#FF6EC7', '#FFFFFF']],
};
const CARD = {
  cherry: '--cf:linear-gradient(165deg,#FFFFFF,#FBF4F5);--ci:#1E1416;--cr:#D7193A;--ce:#E9A9B3;--cb:linear-gradient(155deg,#FAFBFC,#DCDFE6 52%,#B9BEC9);--cbe:#9E1028;--cbs:#8A909C',
  engrave: '--cf:linear-gradient(160deg,#FFFDF6,#F4EDDA);--ci:#0E0E10;--cr:#A3102A;--ce:#2A2A2E;--cb:radial-gradient(circle at 50% 48%,#1E1E23,#0E0E10 66%);--cbe:#C9CED6;--cbs:#050506',
  opera: '--cf:linear-gradient(160deg,#FFFDF7,#F6EEDF);--ci:#1A0E10;--cr:#B0122C;--ce:#C9A24A;--cb:linear-gradient(180deg,#4A0A18,#6E1226 50%,#3E0712);--cbe:#E9C47A;--cbs:#2A040C',
  skull: '--cf:linear-gradient(165deg,#FFFFFF 40%,#F6F0FF);--ci:#1A0E3A;--cr:#D61F7A;--ce:#C59BFF;--cb:linear-gradient(160deg,#1E1046,#140B2E 55%,#0B0620);--cbe:#C59BFF;--cbs:#0B0620',
};
const TW = {
  engrave: [[62, 42, 10, 0, '#FFFFFF']], // 가운데 장미 무늬 위에서 반짝
  opera: [[46, 7, 8, 0, '#FFF1C2']], // 아치 꼭대기 별에서 반짝
  skull: [[16, 14, 12, 0, '#FFB3E2'], [80, 22, 10, 0.7, '#A6E2FF'], [76, 80, 12, 1.4, '#D2B0FF'], [86, 12, 9, 0.4, '#FFB3E2']],
};
const STAR = 'polygon(50% 0,58% 42%,100% 50%,58% 58%,50% 100%,42% 58%,0 50%,42% 42%)';
const FRAME = {
  // 빨강·하양 줄무늬 사탕 테두리에 체리가 대롱대롱
  cherry: '.avf[data-set=cherry]{--fb:repeating-conic-gradient(#E0213A 0 15deg,#FFFFFF 15deg 30deg);box-shadow:0 0 0 calc(.7px*var(--k)) rgba(90,10,22,.55)}.avf[data-set=cherry]::before{animation:avfSpin 18s linear infinite}'
    + '.avf[data-set=cherry]::after{left:50%;top:100%;width:calc(13px*var(--k));height:calc(14px*var(--k));transform:translate(-50%,-30%);transform-origin:50% 0;background:' + CHERRY_URI + ' center/contain no-repeat;animation:chSwing 2.4s ease-in-out infinite}',
  // 은빛 기요셰 고리, 붉은 인장 하나
  engrave: '.avf[data-set=engrave]{--fw:calc(4px*var(--k));--fb:radial-gradient(farthest-side,#0E0E10 calc(100% - var(--fw)*.7),transparent calc(100% - var(--fw)*.7 + .5px)),repeating-conic-gradient(#F4F6F8 0 2deg,#8E96A0 2deg 4deg);box-shadow:0 0 0 calc(.8px*var(--k)) rgba(14,14,16,.7)}'
    + '.avf[data-set=engrave]::after{left:86%;top:86%;width:calc(12px*var(--k));height:calc(12px*var(--k));transform:translate(-50%,-50%);background:' + SEAL_URI + ' center/contain no-repeat}',
  // 금테를 두른 버건디 벨벳 고리, 아래에 장미 한 송이
  opera: '.avf[data-set=opera]{--fw:calc(4.2px*var(--k));--fb:radial-gradient(farthest-side,#7A1328 calc(100% - var(--fw)*.68),transparent calc(100% - var(--fw)*.68 + .5px)),conic-gradient(#FFF6CF,#E9C47A 20%,#9A6A18 40%,#F2D28A 60%,#B8913E 80%,#FFF6CF);box-shadow:0 0 0 calc(.8px*var(--k)) rgba(58,6,16,.6),0 0 calc(6px*var(--k)) rgba(233,196,122,.45)}'
    + '.avf[data-set=opera]::after{left:84%;top:86%;width:calc(13px*var(--k));height:calc(13px*var(--k));transform:translate(-50%,-50%) rotate(-20deg);background:' + ROSE_URI + ' center/contain no-repeat}',
  // 다면체로 깎은 수정 고리, 양옆에 수정 조각
  skull: '.avf[data-set=skull]{--fw:calc(4.2px*var(--k));--fb:conic-gradient(#FFB3E2 0 45deg,#A66BFF 0 90deg,#5EC8FF 0 135deg,#FF6EC7 0 180deg,#7A45E0 0 225deg,#3A8BFF 0 270deg,#FFB3E2 0 315deg,#A66BFF 0);box-shadow:0 0 calc(8px*var(--k)) calc(1.5px*var(--k)) rgba(166,107,255,.6)}'
    + '.avf[data-set=skull]::before{animation:avfSpin 10s linear infinite}.avf[data-set=skull] b{inset:0}'
    + '.avf[data-set=skull] b::before,.avf[data-set=skull] b::after{width:calc(7px*var(--k));height:calc(13px*var(--k));top:50%;background:linear-gradient(135deg,#FFB3E2,#A66BFF 55%,#5EC8FF);clip-path:polygon(50% 0,100% 38%,70% 100%,30% 100%,0 38%)}'
    + '.avf[data-set=skull] b::before{left:-3%;transform:translate(-50%,-50%) rotate(-20deg)}.avf[data-set=skull] b::after{left:103%;transform:translate(-50%,-50%) rotate(20deg)}'
    + '.avf[data-set=skull]::after{left:84%;top:10%;width:calc(9px*var(--k));height:calc(9px*var(--k));transform:translate(-50%,-50%);background:radial-gradient(circle,#FFFFFF 20%,#FFB3E2);clip-path:' + STAR + ';animation:avfTw 2.2s ease-in-out infinite}',
};
const twCss = (id) => (TW[id] || []).map(([x, y, px, d, c], i) => '.dk-' + id + ' .tw.t' + (i + 1) + '{left:' + x + '%;top:' + y + '%;width:' + px + 'px;height:' + px + 'px;background:' + c + ';animation-delay:' + d + 's}').join('');
const cardCss = (id) => {
  const d = '.card.dk-' + id;
  return d + '{' + CARD[id] + '}' + (TW[id] ? d + ' .tw{position:absolute;clip-path:' + STAR + ';animation:tw 2.3s ease-in-out infinite;pointer-events:none;z-index:1}' + twCss(id) : '');
};
const chipCss = (id) => CHIPS[id].map(([c, m, dd, o, r, t], i) => '.chip.ck-' + id + '.t' + i + '{--c:' + c + ';--m:' + m + ';--d:' + dd + ';--o:' + o + ';--r:' + r + ';--t:' + t + (i === 4 ? ';--p:45deg' : '') + '}').join('')
  + '.chip.chip.ck-' + id + '::before{width:18px;height:18px;opacity:1;background:' + SYM[id][2] + ';clip-path:path(' + SYM[id][0] + ',"' + SYM[id][1] + '")}.chip.chip.ck-' + id + '.n::before{opacity:.3}';

export const NEW_CSS = ['cherry', 'engrave', 'opera', 'skull'].map((id) => cardCss(id) + chipCss(id) + FRAME[id]).join('')
  // 판화: 은빛이 천천히 훑고 지나가고, 뒤집거나 내려앉을 때 한 번 더
  + '.card.dk-engrave .cf.back::after{content:"";position:absolute;inset:-10% -70%;background:linear-gradient(105deg,transparent 44%,rgba(255,255,255,.22) 50%,transparent 56%);transform:translateX(-62%);animation:sheen 6s ease-in-out infinite;pointer-events:none}'
  + '.card.dk-engrave.sh .cf::after{content:"";position:absolute;inset:-10% -70%;background:linear-gradient(105deg,transparent 44%,rgba(255,255,255,.4) 50%,transparent 56%);animation:sheen1 .75s ease-out 1;pointer-events:none}'
  + '.card.dk-engrave.fl .cf::before{background:#F4F6F8}'
  // 수정 해골: 무지갯빛이 훑고, 둘레가 보랏빛으로 빛난다
  + '.card.dk-skull .cf.back::after{content:"";position:absolute;inset:-10% -70%;background:linear-gradient(105deg,transparent 40%,rgba(255,179,226,.28) 46%,rgba(210,176,255,.36) 50%,rgba(166,226,255,.28) 54%,transparent 60%);transform:translateX(-62%);animation:sheen 4.2s ease-in-out infinite;pointer-events:none}'
  + '.card.dk-skull .cf.back{box-shadow:0 0 0 1.5px var(--cbe),0 0 12px 2px rgba(166,107,255,.5)}.card.dk-skull .cf.front{box-shadow:0 0 0 1.5px var(--ce),0 0 9px 1px rgba(166,107,255,.4)}'
  + '.card.dk-skull.deck .back{box-shadow:0 0 0 1.5px var(--cbe),0 5px 0 0 var(--cbs),0 5px 0 1.5px var(--cbe),0 0 14px 2px rgba(166,107,255,.5)}'
  + '.card.dk-skull.fl .cf::before{background:#F3E6FF}.card.dk-cherry.fl .cf::before{background:#FFE3E8}'
  + '.chip.ck-skull.t4{box-shadow:0 0 0 1px #000,0 0 0 2.5px #A66BFF,0 6px 0 0 var(--d),0 6px 0 2.5px #4A2296,0 0 12px 3px rgba(166,107,255,.55)}'
  + '.chip.ck-engrave.t4{box-shadow:0 0 0 1px #000,0 0 0 2.5px #C9CED6,0 6px 0 0 var(--d),0 6px 0 2.5px #5A5F66}'
  + '@keyframes chSwing{0%,100%{transform:translate(-50%,-30%) rotate(-12deg)}50%{transform:translate(-50%,-30%) rotate(12deg)}}'
  // 이펙트 조각: 체리 · 기요셰 장미 · 붉은 인장 · 수정 해골 · 길쭉한 수정 조각
  + '.fx-cherry{width:18px;height:20px;margin:-10px 0 0 -9px;background:' + CHERRY_URI + ' center/contain no-repeat}'
  + '.fx-rosette{width:100px;height:100px;margin:-50px 0 0 -50px;background:' + ROSETTE_URI + ' center/contain no-repeat}'
  + '.fx-seal{width:60px;height:60px;margin:-30px 0 0 -30px;background:' + SEAL_URI + ' center/contain no-repeat;filter:drop-shadow(0 3px 4px rgba(60,0,10,.45))}'
  + '.fx-skull{width:70px;height:70px;margin:-35px 0 0 -35px;background:' + SKULL_URI + ' center/contain no-repeat;filter:drop-shadow(0 0 8px rgba(166,107,255,.8))}'
  // 오페라: 금빛이 천천히 훑고, 뒤집을 때 한 번 더. 커튼 한 폭 · 장미 한 송이
  + '.card.dk-opera .cf.back::after{content:"";position:absolute;inset:-10% -70%;background:linear-gradient(105deg,transparent 44%,rgba(255,233,168,.22) 50%,transparent 56%);transform:translateX(-62%);animation:sheen 5.4s ease-in-out infinite;pointer-events:none}'
  + '.card.dk-opera.sh .cf::after{content:"";position:absolute;inset:-10% -70%;background:linear-gradient(105deg,transparent 44%,rgba(255,233,168,.45) 50%,transparent 56%);animation:sheen1 .75s ease-out 1;pointer-events:none}'
  + '.card.dk-opera.fl .cf::before{background:#FFE9A8}'
  + '.chip.ck-opera.t4{box-shadow:0 0 0 1px #000,0 0 0 2.5px #E9C47A,0 6px 0 0 var(--d),0 6px 0 2.5px #5A3A08,0 0 10px 2px rgba(247,207,82,.45)}'
  + '.fx-curtain,.fx-curtainR{width:60px;height:140px;margin:-70px 0 0 -30px;background:' + CURTAIN_URI + ' center/100% 100% no-repeat}.fx-curtainR{background-image:' + CURTAIN_R_URI + '}'
  + '.fx-rose{width:18px;height:18px;margin:-9px 0 0 -9px;background:' + ROSE_URI + ' center/contain no-repeat}'
  + '.fx-shard{width:8px;height:16px;margin:-8px 0 0 -4px;background:linear-gradient(135deg,#fff,var(--c) 45%);clip-path:polygon(50% 0,100% 35%,65% 100%,20% 85%,0 30%)}';
