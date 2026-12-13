// 자수정으로 사는 새 세트 세 개 (사용자가 보낸 참고 사진의 분위기만 가져온 새 그림. 상품 이름·글자·문장·배치는 따라 하지 않는다)
//  체리     은빛 카드, 빨간 체리 소다 뚜껑. 톡톡 튀고, 걸 때마다 체리가 굴러간다.
//  판화     검은 바탕에 은빛 판화 무늬(기요셰). 내려앉으면 무늬가 물결처럼 퍼지고, 이기면 붉은 인장이 찍힌다.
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

/* ───────── 불사조 ───────── */
// 깃털 한 장: 뿌리 (x,y) 에서 ang(도) 방향으로 len 만큼 뻗고 폭은 w. 끝이 cu 만큼 휘어 불꽃처럼 뾰족해진다. q 를 주면 가운데 깃대를 긋는다
const plumeD = (len, w, cu) => 'M0 0C' + f2(len * 0.28) + ' ' + f2(-w) + ' ' + f2(len * 0.7) + ' ' + f2(-w * 0.85 + cu * 0.5) + ' ' + f2(len) + ' ' + f2(cu)
  + 'C' + f2(len * 0.68) + ' ' + f2(w * 0.3 + cu * 0.5) + ' ' + f2(len * 0.3) + ' ' + f2(w * 0.6) + ' 0 0Z';
const plume = (x, y, ang, len, w, cu, fill, q) => '<g transform="translate(' + f2(x) + ' ' + f2(y) + ') rotate(' + f2(ang) + ')"><path d="' + plumeD(len, w, cu) + '" fill="' + fill + '" stroke="#4A0604" stroke-opacity=".5" stroke-width="' + f2(Math.max(0.22, w * 0.07)) + '"/>'
  + (q ? '<path d="M' + f2(len * 0.08) + ' 0Q' + f2(len * 0.5) + ' ' + f2(cu * 0.2 - w * 0.12) + ' ' + f2(len * 0.88) + ' ' + f2(cu * 0.82) + '" fill="none" stroke="' + q + '" stroke-opacity=".7" stroke-linecap="round" stroke-width="' + f2(Math.max(0.2, w * 0.08)) + '"/>' : '') + '</g>';
// 왼쪽 날개 (뿌리 x,y · 크기 s · 뒷줄 깃털 n 장). 뒷줄은 길고 붉은 불꽃빛, 앞줄은 짧은 금빛, 맨 앞은 작은 덮깃. F·G 는 두 가지 깃털 칠
function phxWing(x, y, s, n, F, G) {
  let g = '';
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    g += plume(x, y, -170 + 74 * t, (27 + 13 * Math.sin(Math.PI * Math.pow(t, 0.8)) + 4 * t) * s, (3.8 + 1.4 * Math.sin(Math.PI * t)) * s, 5.5 * s, F, '#FFE7A0');
  }
  for (let i = 0; i < n - 2; i++) {
    const t = i / (n - 3);
    g += plume(x, y, -160 + 58 * t, (17 + 7 * Math.sin(Math.PI * t)) * s, 3.2 * s, 3.2 * s, G, '#FFF6CC');
  }
  for (let i = 0; i < 4; i++) g += plume(x, y, -148 + 12 * i, (9.5 + 2 * Math.sin((Math.PI * i) / 3)) * s, 2.6 * s, 1.6 * s, G);
  return g;
}
const drop = (x, y, r, fill) => '<path d="M' + f2(x) + ' ' + f2(y - 2.2 * r) + 'C' + f2(x + 1.3 * r) + ' ' + f2(y - 0.6 * r) + ' ' + f2(x + 1.1 * r) + ' ' + f2(y + 1.2 * r) + ' ' + f2(x) + ' ' + f2(y + 1.2 * r)
  + 'C' + f2(x - 1.1 * r) + ' ' + f2(y + 1.2 * r) + ' ' + f2(x - 1.3 * r) + ' ' + f2(y - 0.6 * r) + ' ' + f2(x) + ' ' + f2(y - 2.2 * r) + 'Z" fill="' + fill + '"/>';
// 몸 · 머리 · 볏 · 꼬리 (어깨가 0,0). B 는 몸 칠, T 는 꼬리 칠. 꼬리 끝마다 금테 두른 눈 무늬
const PHX_TAIL = [[114, 31, 2.8, 7.5], [66, 31, 2.8, -7.5], [101, 37, 3.1, 5], [79, 37, 3.1, -5], [90, 40, 3.4, 0]];
function phxBody(B, T) {
  const eye = ([a, l, w, cu]) => {
    const r = (a * Math.PI) / 180, lx = l * 0.8, ly = cu * 0.62, px = Math.cos(r) * lx - Math.sin(r) * ly, py = 13 + Math.sin(r) * lx + Math.cos(r) * ly;
    return '<ellipse cx="' + f2(px) + '" cy="' + f2(py) + '" rx="' + f2(w * 0.5) + '" ry="' + f2(w * 0.78) + '" transform="rotate(' + f2(a - 90) + ' ' + f2(px) + ' ' + f2(py) + ')" fill="#7A0A08" stroke="#FFE07A" stroke-width=".55"/>';
  };
  const arcs = [[-1.6, -7], [1.6, -7], [-3, -3.5], [0, -3.5], [3, -3.5], [-3, 0], [0, 0], [3, 0], [-1.6, 3.5], [1.6, 3.5], [0, 7]];
  return PHX_TAIL.map(([a, l, w, cu]) => plume(0, 13, a, l, w, cu, T, '#FFE7A0')).join('') + PHX_TAIL.map(eye).join('')
    + '<path d="M0-17C5.2-11 6.4 1 0 16C-6.4 1-5.2-11 0-17Z" fill="' + B + '" stroke="#5A0A04" stroke-opacity=".5" stroke-width=".35"/>'
    + '<path d="' + arcs.map(([x, y]) => 'M' + f2(x - 1.5) + ' ' + y + 'Q' + x + ' ' + f2(y + 1.8) + ' ' + f2(x + 1.5) + ' ' + y).join('') + '" fill="none" stroke="#B3360C" stroke-opacity=".55" stroke-width=".4"/>'
    + '<path d="M-2.6-15C-3.4-18-2.8-21.5 0-23.6C2.8-21.5 3.4-18 2.6-15Z" fill="' + B + '"/>'
    + '<circle cx="0" cy="-22.4" r="3.9" fill="' + B + '" stroke="#5A0A04" stroke-opacity=".5" stroke-width=".35"/>'
    + '<path d="M-3.2-23.2L-8.4-21.2-3.4-20.4Z" fill="#B8360C"/><circle cx="-1.3" cy="-23.2" r=".8" fill="#2A0404"/><circle cx="-1.55" cy="-23.45" r=".28" fill="#fff"/>'
    + '<path d="M1.6-25C3-30 6.2-32.6 8.6-36.4M.6-25.8C1-31.4 2.8-35 4-39M2.6-23.8C5.4-26.8 9-27.8 12-30.6" fill="none" stroke="#FFD25A" stroke-width=".7" stroke-linecap="round"/>'
    + drop(8.6, -36.6, 1, '#FFE07A') + drop(4, -39.2, 1, '#FFE07A') + drop(12, -30.8, 0.9, '#FFE07A');
}
// 카드 뒷면의 해무리 (천천히 숨 쉬는 빛과 가는 빛살)
const phxHalo = (x, y, r) => '<circle class="phg" cx="' + x + '" cy="' + y + '" r="' + (r + 6) + '" fill="url(#gPhH)"/>'
  + '<path d="' + each(40, (i) => { const a = (i / 40) * Math.PI * 2, r0 = r + 2, r1 = r + (i % 2 ? 4.5 : 7.5); return 'M' + f2(x + Math.cos(a) * r0) + ' ' + f2(y + Math.sin(a) * r0) + 'L' + f2(x + Math.cos(a) * r1) + ' ' + f2(y + Math.sin(a) * r1); }) + '" stroke="#F5B23A" stroke-opacity=".4" stroke-width=".45"/>'
  + '<circle cx="' + x + '" cy="' + y + '" r="' + (r + 1) + '" fill="none" stroke="#F5B23A" stroke-opacity=".45" stroke-width=".5"/>';
// 맨 아래 불길: 바깥은 붉은 혀, 안쪽은 노란 혀
function phxFire(y0) {
  const T = [[14, 11, -1.5], [24, 16, 1.5], [34, 12, -1], [44, 18, 1.2], [56, 18, -1.2], [66, 12, 1], [76, 16, -1.5], [86, 11, 1.5]];
  const tongue = (x, h, sk, w) => 'M' + f2(x - w) + ' ' + y0 + 'C' + f2(x - w) + ' ' + f2(y0 - h * 0.45) + ' ' + f2(x - w * 0.2 + sk) + ' ' + f2(y0 - h * 0.6) + ' ' + f2(x + sk * 2) + ' ' + f2(y0 - h)
    + 'C' + f2(x + w * 0.5 + sk) + ' ' + f2(y0 - h * 0.5) + ' ' + f2(x + w) + ' ' + f2(y0 - h * 0.4) + ' ' + f2(x + w) + ' ' + y0 + 'Z';
  return '<path d="' + T.map(([x, h, sk]) => tongue(x, h, sk, 6.4)).join('') + '" fill="url(#gPhV)"/><path d="' + T.map(([x, h, sk]) => tongue(x, h * 0.55, sk * 0.6, 3.4)).join('') + '" fill="#FFE38A" fill-opacity=".85"/>';
}
const PHX_EMBERS = [[16, 22, 0.9, 0.8], [84, 20, 0.8, 0.7], [30, 14, 0.6, 0.6], [70, 15, 0.7, 0.65], [12, 44, 0.6, 0.5], [88, 46, 0.7, 0.55], [20, 86, 0.9, 0.7], [80, 88, 0.8, 0.75], [26, 100, 0.6, 0.6], [74, 102, 0.7, 0.6], [36, 94, 0.5, 0.5], [64, 95, 0.55, 0.55]];
const PHX_BIRD = (s) => phxWing(47, 61, s, 8, 'url(#gPhF)', 'url(#gPhG)') + '<g transform="translate(100 0) scale(-1 1)">' + phxWing(47, 61, s, 8, 'url(#gPhF)', 'url(#gPhG)') + '</g><g transform="translate(50 61)">' + phxBody('url(#gPhB)', 'url(#gPhT)') + '</g>';
// 이펙트용 불사조: 날개 둘과 몸을 따로 그리고, 셋 다 어깨(0,0)를 기준점으로 삼아 같은 크기로 키워 붙인다 (sets.js 의 phoenixUp)
const PHX_DEFS = '<defs><linearGradient id="f"><stop offset="0" stop-color="#7A0A08"/><stop offset=".34" stop-color="#D8300E"/><stop offset=".62" stop-color="#FF7A1A"/><stop offset=".86" stop-color="#FFC23A"/><stop offset="1" stop-color="#FFF6CC"/></linearGradient>'
  + '<linearGradient id="g"><stop offset="0" stop-color="#C0400C"/><stop offset=".45" stop-color="#FF9A1F"/><stop offset=".8" stop-color="#FFDC6A"/><stop offset="1" stop-color="#FFFBE0"/></linearGradient>'
  + '<linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF8D6"/><stop offset=".35" stop-color="#FFC83A"/><stop offset=".72" stop-color="#FF7A1A"/><stop offset="1" stop-color="#C02A0C"/></linearGradient>'
  + '<linearGradient id="t"><stop offset="0" stop-color="#FFE38A"/><stop offset=".4" stop-color="#FF8A1F"/><stop offset=".78" stop-color="#E0340E"/><stop offset="1" stop-color="#8A0E08"/></linearGradient></defs>';
const PHX_WL = '<svg viewBox="-50 -50 54 62">' + PHX_DEFS + phxWing(-3, 0, 1, 10, 'url(#f)', 'url(#g)') + '</svg>';
const PHX_WR = '<svg viewBox="-4 -50 54 62">' + PHX_DEFS + '<g transform="scale(-1 1)">' + phxWing(-3, 0, 1, 10, 'url(#f)', 'url(#g)') + '</g></svg>';
const PHX_B = '<svg viewBox="-24 -44 48 104">' + PHX_DEFS + phxBody('url(#b)', 'url(#t)') + '</svg>';
const FLAME_D = 'M20 1C23 11 33 17 35 30C37 44 30 58 20 58C10 58 3 47 5 34C6 26 11 21 13 15C14 21 16 25 19 26C17 17 17 9 20 1Z';

/* ───────── 리볼버 ───────── */
// 총알 구멍: 들쭉날쭉한 가장자리 점 n 개 (seed 로 모양이 정해진다). 카드는 가운데 (50,70) 이 이 모양대로 앞뒤 모두 뚫린다
const holeAt = (cx, cy, r, n, jit, seed) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + 0.3, rr = r * (1 - jit + 2 * jit * hash(i * 7 + seed)); return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]; });
const polyD = (P) => 'M' + P.map((q) => f2(q[0]) + ' ' + f2(q[1])).join('L') + 'Z';
const GUN_HOLE = holeAt(50, 70, 5.4, 16, 0.18, 3);
// 구멍 가장자리에서 바깥으로 말려 찢어진 조각 (빛이 왼쪽 위에서 와서 그쪽을 보는 조각이 밝다)
function petalsAt(P, cx, cy, out, light, dark) {
  let g = '';
  for (let i = 0; i < P.length; i += 2) {
    const a = P[i], b = P[(i + 1) % P.length], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], ang = Math.atan2(m[1] - cy, m[0] - cx), o = out * (0.7 + 0.6 * hash(i + 11));
    const lit = 0.5 + 0.5 * Math.cos(ang - Math.PI * 1.25);
    g += '<path d="' + polyD([a, [m[0] + Math.cos(ang) * o, m[1] + Math.sin(ang) * o], b]) + '" fill="' + (lit > 0.5 ? light : dark) + '" fill-opacity="' + f2(0.55 + 0.4 * Math.abs(lit - 0.5) * 2) + '"/>';
  }
  return g;
}
// 구멍에서 사방으로 뻗는 금: 어두운 선과 그 옆의 밝은 선. 몇 갈래는 중간에서 한 번 더 갈라진다
function cracksAt(cx, cy, r0, n, len, w, seed) {
  let d = '';
  for (let i = 0; i < n; i++) {
    let a = (i / n) * Math.PI * 2 + hash(i + seed) * 0.6, r = r0, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    const L = len * (0.55 + 0.45 * hash(i * 3 + seed));
    let seg = 'M' + f2(x) + ' ' + f2(y);
    for (let s = 1; s <= 4; s++) {
      a += (hash(i * 5 + s + seed) - 0.5) * 0.5; r += L / 4;
      x = cx + Math.cos(a) * r; y = cy + Math.sin(a) * r;
      seg += 'L' + f2(x) + ' ' + f2(y);
      if (s === 2 && hash(i + 40 + seed) > 0.45) { const b = a + (hash(i + 50) > 0.5 ? 0.6 : -0.6); d += 'M' + f2(x) + ' ' + f2(y) + 'L' + f2(x + Math.cos(b) * L * 0.3) + ' ' + f2(y + Math.sin(b) * L * 0.3); }
    }
    d += seg;
  }
  return '<path d="' + d + '" fill="none" stroke="#06080A" stroke-opacity=".8" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>'
    + '<path d="' + d + '" fill="none" stroke="#C3CAD2" stroke-opacity=".3" stroke-width="' + f2(w * 0.55) + '" transform="translate(.35 .35)"/>';
}
// 강철판의 가는 결 · 놋쇠로 새긴 과녁(고리 넷, 점수, 십자선)
const GUN_BRUSH = '<path d="' + each(98, (i) => 'M0 ' + f2(1.4 * (i + 1)) + 'H100') + '" stroke="#fff" stroke-opacity=".028" stroke-width=".5"/>';
const gunTarget = (cx, cy) => [33, 26.5, 20, 13.5].map((r) => '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="url(#gBrass)" stroke-width=".75"/><circle cx="' + cx + '" cy="' + cy + '" r="' + f2(r - 1.1) + '" fill="none" stroke="#C9A24A" stroke-opacity=".45" stroke-width=".25"/>').join('')
  + '<path d="M14 ' + cy + 'H' + f2(cx - 13.5) + 'M' + f2(cx + 13.5) + ' ' + cy + 'H86M' + cx + ' ' + f2(cy - 38) + 'V' + f2(cy - 13.5) + 'M' + cx + ' ' + f2(cy + 13.5) + 'V' + f2(cy + 38) + '" stroke="#C9A24A" stroke-opacity=".6" stroke-width=".4"/>'
  + [[29.75, '7'], [23.25, '8'], [16.75, '9']].map(([dd, n]) => [cx + dd, cx - dd].map((x) => '<text x="' + f2(x) + '" y="' + f2(cy - 1.4) + '" font-size="3.1" font-weight="700" text-anchor="middle" fill="#D9B45A" fill-opacity=".8" font-family="Pretendard,system-ui,sans-serif">' + n + '</text>').join('')).join('');
// 총알 한 발 (놋쇠 탄피 + 구리 탄두), 끝이 위를 본다
const CART = '<path d="M-1.5 3.6V-1.4H1.5V3.6Z" fill="url(#gBrass)"/><path d="M-1.85 3.6H1.85V4.5H-1.85Z" fill="#8A5A18"/><path d="M-1.5-1.4C-1.5-3.5-.8-4.9 0-5.5C.8-4.9 1.5-3.5 1.5-1.4Z" fill="#B87333"/><path d="M-.85-1.6C-.85-3.2-.4-4.3 0-4.8" fill="none" stroke="#F4D2AE" stroke-width=".35" stroke-opacity=".85"/>';
const cart = (x, y, a, s) => '<g transform="translate(' + x + ' ' + y + ') rotate(' + a + ') scale(' + s + ')">' + CART + '</g>';
// 이펙트 조각: 총알 구멍(금 간 자국) · 탄피 · 탄창 · 붉은 조준경
const GUN_HOLE_FX = holeAt(30, 30, 5.6, 16, 0.2, 9);
const HOLE_SVG = '<svg viewBox="0 0 60 60"><defs><radialGradient id="s"><stop offset="0" stop-color="#000" stop-opacity=".75"/><stop offset=".45" stop-color="#000" stop-opacity=".35"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient><radialGradient id="h"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#2A2E33"/></radialGradient></defs>'
  + '<circle cx="30" cy="30" r="17" fill="url(#s)"/>' + cracksAt(30, 30, 6, 8, 22, 0.7, 7) + '<circle cx="30" cy="30" r="9" fill="none" stroke="#06080A" stroke-opacity=".5" stroke-width=".8"/>'
  + petalsAt(GUN_HOLE_FX, 30, 30, 3, '#E6EAEE', '#4A525C') + '<path d="' + polyD(GUN_HOLE_FX) + '" fill="url(#h)"/></svg>';
const CASING_SVG = '<svg viewBox="0 0 8 20"><defs><linearGradient id="b"><stop offset="0" stop-color="#7A5212"/><stop offset=".35" stop-color="#F6DC8A"/><stop offset=".7" stop-color="#C9973A"/><stop offset="1" stop-color="#6E4A12"/></linearGradient></defs><rect x="1.2" y="2.6" width="5.6" height="14.6" rx=".9" fill="url(#b)"/><rect x=".6" y="16.4" width="6.8" height="2.4" rx=".6" fill="url(#b)"/><ellipse cx="4" cy="2.8" rx="2.8" ry=".95" fill="#4A2E06"/></svg>';
const CYL_SVG = '<svg viewBox="0 0 60 60"><defs><radialGradient id="m" cx=".38" cy=".32" r=".8"><stop offset="0" stop-color="#C9D0D8"/><stop offset=".5" stop-color="#6A737D"/><stop offset="1" stop-color="#2A2F35"/></radialGradient><radialGradient id="p" cx=".4" cy=".35"><stop offset="0" stop-color="#FFF2C0"/><stop offset=".6" stop-color="#D9B45A"/><stop offset="1" stop-color="#8A5A18"/></radialGradient></defs>'
  + '<circle cx="30" cy="30" r="27" fill="url(#m)" stroke="#1A1E23" stroke-width="1"/>'
  + each(6, (i) => { const a = (i / 6) * Math.PI * 2 - Math.PI / 2 + Math.PI / 6, x = 30 + Math.cos(a) * 27, y = 30 + Math.sin(a) * 27; return '<ellipse cx="' + f2(x) + '" cy="' + f2(y) + '" rx="4" ry="6.5" transform="rotate(' + f2((a * 180) / Math.PI + 90) + ' ' + f2(x) + ' ' + f2(y) + ')" fill="#1A1E23"/>'; })
  + each(6, (i) => { const a = (i / 6) * Math.PI * 2 - Math.PI / 2, x = f2(30 + Math.cos(a) * 15), y = f2(30 + Math.sin(a) * 15); return '<circle cx="' + x + '" cy="' + y + '" r="6.4" fill="#0B0D10"/><circle cx="' + x + '" cy="' + y + '" r="5" fill="url(#p)"/><circle cx="' + x + '" cy="' + y + '" r="1.7" fill="#C9D0D8" stroke="#6A737D" stroke-width=".4"/>'; })
  + '<circle cx="30" cy="30" r="3.6" fill="#0B0D10"/><circle cx="30" cy="30" r="5" fill="none" stroke="#9AA3AD" stroke-width=".8"/></svg>';
const RETICLE_SVG = '<svg viewBox="0 0 40 40"><g fill="none" stroke="#000" stroke-opacity=".35" stroke-width="2.8"><circle cx="20" cy="20" r="13"/><circle cx="20" cy="20" r="3.2"/><path d="M20 1V11M20 29V39M1 20H11M29 20H39"/></g><g fill="none" stroke="#FF3B3B" stroke-width="1.6"><circle cx="20" cy="20" r="13"/><circle cx="20" cy="20" r="3.2"/><path d="M20 1V11M20 29V39M1 20H11M29 20H39"/></g><circle cx="20" cy="20" r="1" fill="#FF3B3B"/></svg>';
const starPoly = (n, r0, r1) => 'polygon(' + Array.from({ length: n * 2 }, (_, i) => { const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? r1 : r0; return f2(50 + Math.cos(a) * r) + '% ' + f2(50 + Math.sin(a) * r) + '%'; }).join(',') + ')';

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
  phoenix: {
    back: svg(frame(4.5, 'url(#gGold)', 1.8, 7.5) + frame(8, '#F5B23A', 0.5, 5, 0.5) + phxHalo(50, 56, 21) + phxFire(131) + PHX_BIRD(1.12)
      + PHX_EMBERS.map(([x, y, r, o], i) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + (i % 3 ? '#FFB23A' : '#FFE07A') + '" fill-opacity="' + o + '"/>').join('')
      + drop(13.5, 15, 1.1, 'url(#gGold)') + drop(86.5, 15, 1.1, 'url(#gGold)')) + tw(1) + tw(2) + tw(3),
    front: svg(frame(4.5, '#C8170E', 0.9, 8, 0.55) + frame(6.8, '#E8A33A', 0.6, 6.5, 0.85)
      + plume(76.5, 31, -66, 17, 3.2, 3, 'url(#gPhF)', '#FFE7A0') + plume(76.5, 31, -38, 11, 2.6, 2, 'url(#gPhG)')),
  },
  gun: {
    back: svg(GUN_BRUSH + frame(4.5, 'url(#gBrass)', 1.6, 7.5) + frame(8, '#8A939D', 0.5, 5, 0.55) + gunTarget(50, 70)
      + '<circle cx="50" cy="70" r="14" fill="url(#gScorch)"/>' + cracksAt(50, 70, 5.8, 7, 20, 0.55, 1)
      + '<circle cx="50" cy="70" r="8.6" fill="none" stroke="#06080A" stroke-opacity=".45" stroke-width=".7"/><circle cx="50" cy="70" r="9.2" fill="none" stroke="#B8C0C9" stroke-opacity=".28" stroke-width=".35"/>'
      + petalsAt(GUN_HOLE, 50, 70, 2.6, '#DDE3EA', '#3E454E') + '<path d="' + polyD(GUN_HOLE) + '" fill="#050607"/>'
      + cart(14.5, 16, 135, 1.05) + cart(85.5, 16, 225, 1.05) + cart(14.5, 124, 45, 1.05) + cart(85.5, 124, -45, 1.05)) + tw(1) + tw(2),
    front: svg(frame(4.5, '#2C3138', 0.9, 8, 0.75) + frame(6.8, 'url(#gBrass)', 0.6, 6.5, 0.9)
      + '<circle cx="50" cy="70" r="10" fill="url(#gBurn)"/>' + cracksAt(50, 70, 5.8, 6, 6.5, 0.4, 5) + petalsAt(GUN_HOLE, 50, 70, 1.6, '#FFFFFF', '#B9B2A4') + '<path d="' + polyD(GUN_HOLE) + '" fill="#1A1410"/>'),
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
const PHX_WL_URI = uri(PHX_WL), PHX_WR_URI = uri(PHX_WR), PHX_B_URI = uri(PHX_B);
const FLAME_URI = uri('<svg viewBox="0 0 40 60"><path d="' + FLAME_D + '" fill="#000"/></svg>');
const FEATHER_URI = uri('<svg viewBox="0 0 12 32"><path d="M6 0C9.6 6 11.2 13 10.2 20C9.6 25 7.9 29 6 32C4.1 29 2.4 25 1.8 20C.8 13 2.4 6 6 0Z" fill="#000"/></svg>');
const HOLE_URI = uri(HOLE_SVG), CASING_URI = uri(CASING_SVG), CYL_URI = uri(CYL_SVG), RETICLE_URI = uri(RETICLE_SVG);
const GUN_MASK_URI = uri('<svg viewBox="0 0 100 140"><path fill-rule="evenodd" d="M0 0H100V140H0Z' + polyD(GUN_HOLE) + '" fill="#000"/></svg>');
const WMINI_URI = uri('<svg viewBox="-27 -25 29 29">' + phxWing(0, 0, 0.55, 6, '#000', '#000') + '</svg>');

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
  skull: [['#FFFFFF', '#A66BFF', '#D9D2EA', 'rgba(20,11,46,.45)', 'rgba(166,107,255,.5)', '#140B2E'], ['#FFB3E2', '#FFFFFF', '#D47FB4', 'rgba(20,11,46,.5)', 'rgba(255,255,255,.85)', '#140B2E'],
    ['#7A45E0', '#A6E2FF', '#4A2296', 'rgba(20,11,46,.6)', 'rgba(166,226,255,.7)', '#FFFFFF'], ['#1E1046', '#FF9ED8', '#0B0620', 'rgba(255,158,216,.4)', 'rgba(94,200,255,.7)', '#FFFFFF'], ['#0B0620', '#5EC8FF', '#000', '#000', '#FF6EC7', '#FFFFFF']],
};
const CARD = {
  cherry: '--cf:linear-gradient(165deg,#FFFFFF,#FBF4F5);--ci:#1E1416;--cr:#D7193A;--ce:#E9A9B3;--cb:linear-gradient(155deg,#FAFBFC,#DCDFE6 52%,#B9BEC9);--cbe:#9E1028;--cbs:#8A909C',
  engrave: '--cf:linear-gradient(160deg,#FFFDF6,#F4EDDA);--ci:#0E0E10;--cr:#A3102A;--ce:#2A2A2E;--cb:radial-gradient(circle at 50% 48%,#1E1E23,#0E0E10 66%);--cbe:#C9CED6;--cbs:#050506',
  opera: '--cf:linear-gradient(160deg,#FFFDF7,#F6EEDF);--ci:#1A0E10;--cr:#B0122C;--ce:#C9A24A;--cb:linear-gradient(180deg,#4A0A18,#6E1226 50%,#3E0712);--cbe:#E9C47A;--cbs:#2A040C',
  phoenix: '--cf:linear-gradient(160deg,#FFFDF5,#FBEEDA);--ci:#1C0B06;--cr:#C8170E;--ce:#E8A33A;--cb:radial-gradient(circle at 50% 44%,#6A1608,#3A0806 48%,#190203);--cbe:#F5B23A;--cbs:#1A0302',
  gun: '--cf:linear-gradient(160deg,#FBFAF6,#ECE8DF);--ci:#15181C;--cr:#B3121F;--ce:transparent;--cb:linear-gradient(155deg,#4A525C,#2C3138 45%,#1A1E23);--cbe:transparent;--cbs:#0E1013',
  skull: '--cf:linear-gradient(165deg,#FFFFFF 40%,#F6F0FF);--ci:#1A0E3A;--cr:#D61F7A;--ce:#C59BFF;--cb:linear-gradient(160deg,#1E1046,#140B2E 55%,#0B0620);--cbe:#C59BFF;--cbs:#0B0620',
};
const TW = {
  engrave: [[62, 42, 10, 0, '#FFFFFF']], // 가운데 장미 무늬 위에서 반짝
  opera: [[46, 7, 8, 0, '#FFF1C2']], // 아치 꼭대기 별에서 반짝
  phoenix: [[51, 12, 8, 0, '#FFF1B0'], [12, 25, 8, 0.8, '#FFD25A'], [80, 25, 8, 1.6, '#FFD25A']], // 볏 끝과 두 날개 끝에서 반짝
  gun: [[46.5, 23.9, 7, 0, '#FFF2C0'], [79.5, 47.5, 7, 1.2, '#FFF2C0']], // 놋쇠 과녁 고리 위에서 반짝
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
  // 돌아가는 불꽃 고리, 양옆에 작은 날개, 머리 위에 일렁이는 불꽃 하나
  phoenix: '.avf[data-set=phoenix]{--fw:calc(4.4px*var(--k));--fb:radial-gradient(farthest-side,#2A0604 calc(100% - var(--fw)*.66),transparent calc(100% - var(--fw)*.66 + .5px)),conic-gradient(#FFE07A,#FF8A1F 17%,#C0170E 33%,#FF5A1F 50%,#FFC23A 67%,#E8420E 83%,#FFE07A);box-shadow:0 0 calc(8px*var(--k)) calc(1.5px*var(--k)) rgba(255,106,26,.55)}.avf[data-set=phoenix]::before{animation:avfSpin 5s linear infinite}'
    + '.avf[data-set=phoenix] b{inset:0}.avf[data-set=phoenix] b::before,.avf[data-set=phoenix] b::after{width:calc(17px*var(--k));height:calc(17px*var(--k));top:40%;background:linear-gradient(200deg,#FFF1B0,#FF9A1F 45%,#C0170E);-webkit-mask:' + WMINI_URI + ' center/contain no-repeat;mask:' + WMINI_URI + ' center/contain no-repeat}'
    + '.avf[data-set=phoenix] b::before{left:-4%;transform:translate(-50%,-50%) rotate(-8deg)}.avf[data-set=phoenix] b::after{left:104%;transform:translate(-50%,-50%) scaleX(-1) rotate(-8deg)}'
    + '.avf[data-set=phoenix]::after{left:50%;top:-6%;width:calc(9px*var(--k));height:calc(13px*var(--k));transform:translate(-50%,-50%);transform-origin:50% 80%;background:linear-gradient(to top,#FFE38A,#FF6A1A 55%,#C0170E);-webkit-mask:' + FLAME_URI + ' center/100% 100% no-repeat;mask:' + FLAME_URI + ' center/100% 100% no-repeat;animation:phxFl 1.3s ease-in-out infinite}'
    + '@keyframes phxFl{0%,100%{transform:translate(-50%,-50%) scale(1,1)}50%{transform:translate(-50%,-50%) scale(.9,1.12)}}',
  // 탄띠처럼 총알이 둘러선 고리가 찰칵찰칵 돌고, 오른쪽 아래에 총알 구멍 하나
  gun: '.avf[data-set=gun]{--fw:calc(4.6px*var(--k));--fb:radial-gradient(farthest-side,#1A1E23 calc(100% - var(--fw)*.6),transparent calc(100% - var(--fw)*.6 + .5px)),repeating-conic-gradient(#E0B85A 0 9deg,#8A5A18 9deg 12deg,#2C3138 12deg 20deg);box-shadow:0 0 0 calc(.8px*var(--k)) rgba(10,12,15,.7)}.avf[data-set=gun]::before{animation:avfSpin 9s steps(36) infinite}'
    + '.avf[data-set=gun]::after{left:84%;top:84%;width:calc(14px*var(--k));height:calc(14px*var(--k));transform:translate(-50%,-50%);background:' + HOLE_URI + ' center/contain no-repeat}',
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

export const NEW_CSS = ['cherry', 'engrave', 'opera', 'phoenix', 'gun', 'skull'].map((id) => cardCss(id) + chipCss(id) + FRAME[id]).join('')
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
  // 불사조: 금빛 불길이 훑고, 둘레가 불빛으로 빛나고, 가운데 해무리가 천천히 숨 쉰다
  + '.card.dk-phoenix .cf.back::after{content:"";position:absolute;inset:-10% -70%;background:linear-gradient(105deg,transparent 41%,rgba(255,214,120,.26) 47%,rgba(255,138,40,.24) 52%,transparent 58%);transform:translateX(-62%);animation:sheen 4.6s ease-in-out infinite;pointer-events:none}'
  + '.card.dk-phoenix.sh .cf::after{content:"";position:absolute;inset:-10% -70%;background:linear-gradient(105deg,transparent 42%,rgba(255,226,140,.5) 49%,rgba(255,138,40,.4) 53%,transparent 58%);animation:sheen1 .75s ease-out 1;pointer-events:none}'
  + '.card.dk-phoenix.fl .cf::before{background:#FFB45A}'
  + '.card.dk-phoenix .cf.back{box-shadow:0 0 0 1.5px var(--cbe),0 0 12px 2px rgba(255,106,26,.5)}.card.dk-phoenix .cf.front{box-shadow:0 0 0 1.5px var(--ce),0 0 9px 1px rgba(255,138,31,.38)}'
  + '.card.dk-phoenix.deck .back{box-shadow:0 0 0 1.5px var(--cbe),0 5px 0 0 var(--cbs),0 5px 0 1.5px var(--cbe),0 0 14px 2px rgba(255,106,26,.5)}'
  + '.card.dk-phoenix .phg{animation:phxGlow 2.6s ease-in-out infinite}@keyframes phxGlow{0%,100%{opacity:.7}50%{opacity:1}}'
  + '.chip.ck-phoenix.t4{box-shadow:0 0 0 1px #000,0 0 0 2.5px #FFB43A,0 6px 0 0 var(--d),0 6px 0 2.5px #7A3A06,0 0 12px 3px rgba(255,106,26,.55)}'
  // 이펙트 조각: 불사조 날개(왼쪽·오른쪽)와 몸은 어깨가 기준점 · 불꽃 · 깃털 · 재 · 불빛 빛살
  + '.fx-phxL,.fx-phxR,.fx-phxB{background:center/100% 100% no-repeat;filter:drop-shadow(0 0 6px rgba(255,120,30,.75))}'
  + '.fx-phxL{width:129.6px;height:148.8px;margin:-120px 0 0 -120px;transform-origin:120px 120px;background-image:' + PHX_WL_URI + '}'
  + '.fx-phxR{width:129.6px;height:148.8px;margin:-120px 0 0 -9.6px;transform-origin:9.6px 120px;background-image:' + PHX_WR_URI + '}'
  + '.fx-phxB{width:115.2px;height:249.6px;margin:-105.6px 0 0 -57.6px;transform-origin:57.6px 105.6px;background-image:' + PHX_B_URI + '}'
  + '.fx-flame{width:40px;height:60px;margin:-48px 0 0 -20px;transform-origin:50% 80%;background:radial-gradient(ellipse 42% 32% at 50% 76%,#FFF8DA,rgba(255,214,90,.95) 45%,transparent 78%),linear-gradient(to top,#FFB02E,var(--c) 55%,#8A0E04);-webkit-mask:' + FLAME_URI + ' center/100% 100% no-repeat;mask:' + FLAME_URI + ' center/100% 100% no-repeat}'
  + '.fx-feather{width:9px;height:24px;margin:-12px 0 0 -4.5px;background:linear-gradient(90deg,transparent 45%,rgba(255,240,200,.5) 48% 52%,transparent 55%),linear-gradient(var(--c) 25%,#FFD25A 90%);-webkit-mask:' + FEATHER_URI + ' center/100% 100% no-repeat;mask:' + FEATHER_URI + ' center/100% 100% no-repeat}'
  + '.fx-ash{width:6px;height:5px;margin:-2.5px 0 0 -3px;background:var(--c);clip-path:polygon(0 35%,45% 0,100% 30%,80% 100%,15% 85%)}'
  + '.fx-raysF{width:100px;height:100px;margin:-50px 0 0 -50px}'
  + '.fx-raysF::before{content:"";position:absolute;inset:0;border-radius:50%;background:repeating-conic-gradient(from 0deg,rgba(255,196,96,.9) 0 6deg,rgba(255,196,96,0) 8deg 15deg,rgba(255,110,40,.8) 15deg 20deg,rgba(255,110,40,0) 22deg 30deg);-webkit-mask:radial-gradient(circle,#000 18%,rgba(0,0,0,.6) 42%,transparent 70%);mask:radial-gradient(circle,#000 18%,rgba(0,0,0,.6) 42%,transparent 70%);animation:turn 4s linear infinite}'
  + '.fx-raysF::after{content:"";position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle,rgba(255,246,214,.95),rgba(255,150,60,.5) 26%,transparent 54%)}'
  // 리볼버: 카드 앞뒤 가운데가 총알 구멍 모양대로 정말 뚫린다 (쌓아 둔 덱은 그대로). 강철 빛이 훑고, 뒤집으면 한 번 더
  + '.card.dk-gun:not(.deck) .cf{-webkit-mask:' + GUN_MASK_URI + ' center/100% 100% no-repeat;mask:' + GUN_MASK_URI + ' center/100% 100% no-repeat}'
  + '.card.dk-gun .cf.back::after{content:"";position:absolute;inset:-10% -70%;background:linear-gradient(105deg,transparent 44%,rgba(232,238,244,.2) 50%,transparent 56%);transform:translateX(-62%);animation:sheen 5s ease-in-out infinite;pointer-events:none}'
  + '.card.dk-gun.sh .cf::after{content:"";position:absolute;inset:-10% -70%;background:linear-gradient(105deg,transparent 44%,rgba(240,244,248,.45) 50%,transparent 56%);animation:sheen1 .6s ease-out 1;pointer-events:none}'
  + '.card.dk-gun.fl .cf::before{background:#FFF1C9}'
  + '.chip.ck-gun.t4{box-shadow:0 0 0 1px #000,0 0 0 2.5px #E0B85A,0 6px 0 0 var(--d),0 6px 0 2.5px #6E4A12,0 0 10px 2px rgba(224,184,90,.45)}'
  // 이펙트 조각: 총알 구멍 · 총구 불꽃 · 탄피 · 연기 · 총알 빛줄기 · 탄창 · 조준경
  + '.fx-hole{width:60px;height:60px;margin:-30px 0 0 -30px;background:' + HOLE_URI + ' center/contain no-repeat}'
  + '.fx-boom{width:44px;height:44px;margin:-22px 0 0 -22px;background:radial-gradient(circle,#FFFFFF 0 16%,#FFF1B0 28%,#FFB23A 48%,rgba(255,110,30,0) 70%);clip-path:' + starPoly(10, 50, 20) + '}'
  + '.fx-casing{width:5px;height:12.5px;margin:-6.25px 0 0 -2.5px;background:' + CASING_URI + ' center/contain no-repeat}'
  + '.fx-smoke{width:30px;height:30px;margin:-15px 0 0 -15px;border-radius:50%;background:radial-gradient(circle,rgba(206,211,218,.6),rgba(170,176,184,.28) 45%,transparent 70%)}'
  + '.fx-tracer{width:70px;height:2.4px;margin:-1.2px 0 0 -70px;transform-origin:100% 50%;border-radius:2px;background:linear-gradient(90deg,transparent,rgba(255,226,150,.85) 70%,#fff);box-shadow:0 0 5px rgba(255,200,110,.8)}'
  + '.fx-cyl{width:60px;height:60px;margin:-30px 0 0 -30px;background:' + CYL_URI + ' center/contain no-repeat;filter:drop-shadow(0 3px 4px rgba(0,0,0,.5))}'
  + '.fx-reticle{width:40px;height:40px;margin:-20px 0 0 -20px;background:' + RETICLE_URI + ' center/contain no-repeat}'
  + '.fx-shard{width:8px;height:16px;margin:-8px 0 0 -4px;background:linear-gradient(135deg,#fff,var(--c) 45%);clip-path:polygon(50% 0,100% 35%,65% 100%,20% 85%,0 30%)}';
