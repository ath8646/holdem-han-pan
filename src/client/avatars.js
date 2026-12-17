// 캐릭터 얼굴. 48×48 안에 도형 몇 개로 직접 그린 그림이라 이미지 파일이 없다.
const eyes = (y, dx) => { const d = dx || 5.5; return '<ellipse cx="' + (24 - d) + '" cy="' + y + '" rx="1.9" ry="2.3" fill="#111114"/><ellipse cx="' + (24 + d) + '" cy="' + y + '" rx="1.9" ry="2.3" fill="#111114"/>'; };
const blush = (y, c) => '<circle cx="13.6" cy="' + y + '" r="2.6" fill="' + (c || '#F58CA0') + '" opacity=".55"/><circle cx="34.4" cy="' + y + '" r="2.6" fill="' + (c || '#F58CA0') + '" opacity=".55"/>';
const smile = (y) => '<path d="M21.6 ' + y + 'q2.4 2.2 4.8 0" fill="none" stroke="#111114" stroke-width="1.4" stroke-linecap="round"/>';
const line = 'fill="none" stroke="#111114" stroke-width="1.2" stroke-linecap="round"';

const ART = {
  potato: ['#F3E9D2', '<ellipse cx="24" cy="28" rx="15" ry="13" fill="#DDB77C"/><circle cx="13.5" cy="22.5" r="1.1" fill="#C39A5B"/><circle cx="35" cy="35" r="1.2" fill="#C39A5B"/><circle cx="31.5" cy="19" r=".9" fill="#C39A5B"/><path d="M24 15c0-3 1.500-5 4.500-5.500 0 3-1.500 5-4.500 5.500z" fill="#00996A"/><path d="M24 15c0-2.400-1.200-4-3.600-4.400 0 2.400 1.200 4 3.600 4.400z" fill="#35B787"/>' + eyes(27) + blush(31.5, '#F08A6B') + smile(31)],
  cat: ['#FFE7CC', '<path d="M10.500 19 11 6.500 20.500 13z" fill="#F2A154"/><path d="M37.500 19 37 6.500 27.500 13z" fill="#F2A154"/><path d="M12.800 15.500 13 10l4.200 3z" fill="#FFC9C2"/><path d="M35.200 15.500 35 10l-4.200 3z" fill="#FFC9C2"/><ellipse cx="24" cy="27.500" rx="14.500" ry="13" fill="#F2A154"/><path d="M24 15v4M20 15.600l.8 3.200M28 15.600l-.8 3.200" stroke="#D98232" stroke-width="1.500" stroke-linecap="round"/>' + eyes(26) + blush(30.5) + '<path d="M22.800 28.900h2.400L24 30.300z" fill="#E8697D"/><path d="M24 30.300q-1.500 2-3 .6M24 30.300q1.500 2 3 .6" ' + line + '/><path d="M8.500 28.500l4.500.8M8.500 32l4.500-.6M39.500 28.500l-4.500.8M39.500 32l-4.500-.6" stroke="#111114" stroke-width=".9" stroke-linecap="round" opacity=".55"/>'],
  dog: ['#EDE7FF', '<ellipse cx="10.500" cy="25" rx="4.500" ry="9" fill="#A8683A" transform="rotate(12 10.500 25)"/><ellipse cx="37.500" cy="25" rx="4.500" ry="9" fill="#A8683A" transform="rotate(-12 37.500 25)"/><circle cx="24" cy="27" r="13.500" fill="#F2D6AE"/><ellipse cx="29.800" cy="24.500" rx="4.800" ry="5.400" fill="#D9A566"/><ellipse cx="24" cy="32" rx="5.500" ry="4" fill="#fff"/>' + eyes(25) + blush(30) + '<ellipse cx="24" cy="30.300" rx="2" ry="1.500" fill="#111114"/><path d="M22.800 33.300h2.400v1.600a1.200 1.200 0 01-2.400 0z" fill="#F08AA3"/>'],
  bear: ['#EFE0CF', '<circle cx="12.500" cy="15" r="5.500" fill="#8A5A3C"/><circle cx="35.500" cy="15" r="5.500" fill="#8A5A3C"/><circle cx="12.500" cy="15" r="2.600" fill="#C99A74"/><circle cx="35.500" cy="15" r="2.600" fill="#C99A74"/><circle cx="24" cy="27" r="14" fill="#8A5A3C"/><ellipse cx="24" cy="31.500" rx="6" ry="4.600" fill="#EBD2B4"/>' + eyes(24.8) + blush(29.5, '#F2A08F') + '<ellipse cx="24" cy="29.800" rx="2" ry="1.400" fill="#111114"/><path d="M24 31.200v1M22.300 33.200q1.700 1.300 3.400 0" ' + line + '/>'],
  rabbit: ['#FFE3EC', '<ellipse cx="17" cy="11.500" rx="4" ry="9.500" fill="#fff" stroke="#E9D5DC"/><ellipse cx="31" cy="11.500" rx="4" ry="9.500" fill="#fff" stroke="#E9D5DC"/><ellipse cx="17" cy="12" rx="1.800" ry="6.500" fill="#FFB8C9"/><ellipse cx="31" cy="12" rx="1.800" ry="6.500" fill="#FFB8C9"/><ellipse cx="24" cy="30" rx="13.500" ry="12" fill="#fff" stroke="#E9D5DC"/>' + eyes(28.5) + blush(32.5) + '<ellipse cx="24" cy="31.200" rx="1.300" ry="1" fill="#F08AA3"/><path d="M24 32.200q-1.400 1.800-2.800.5M24 32.200q1.400 1.800 2.800.5" ' + line + '/>'],
  chick: ['#FFF4BF', '<path d="M24 13.800c-1.500-2-1-4 .5-5.500M24 13.800c.5-2.500 2.500-3.500 4.500-3.500" stroke="#F0B90B" stroke-width="1.800" fill="none" stroke-linecap="round"/><circle cx="24" cy="27.500" r="14" fill="#FFD84A"/>' + eyes(25.5, 6) + blush(30, '#F5A04A') + '<path d="M21.400 28.800h5.200L24 32.400z" fill="#F28C28"/>'],
  frog: ['#DDF3D6', '<circle cx="15.500" cy="15.500" r="6.200" fill="#62BD69"/><circle cx="32.500" cy="15.500" r="6.200" fill="#62BD69"/><ellipse cx="24" cy="29" rx="15.500" ry="12" fill="#62BD69"/><circle cx="15.500" cy="15.500" r="3.600" fill="#fff"/><circle cx="32.500" cy="15.500" r="3.600" fill="#fff"/><circle cx="16" cy="16" r="1.700" fill="#111114"/><circle cx="32" cy="16" r="1.700" fill="#111114"/>' + blush(30) + '<path d="M15.500 30.500q8.500 5.500 17 0" fill="none" stroke="#111114" stroke-width="1.500" stroke-linecap="round"/>'],
  fox: ['#FFE9D6', '<path d="M9.500 20 10 5.500 21 13z" fill="#EE7F36"/><path d="M38.500 20 38 5.500 27 13z" fill="#EE7F36"/><path d="M11.400 11.600 10.400 6.400l3.700 2.700z" fill="#3A2A22"/><path d="M36.600 11.600 37.600 6.400l-3.700 2.700z" fill="#3A2A22"/><path d="M9.500 24c0-8 6.500-12.500 14.500-12.500S38.500 16 38.500 24c0 9-7 16-14.500 16S9.500 33 9.500 24z" fill="#EE7F36"/><path d="M9.800 26.500c4 0 8.200 3 14.200 12.500C16 38.500 10.500 33 9.800 26.500z" fill="#fff"/><path d="M38.200 26.500c-4 0-8.200 3-14.200 12.500 8-.5 13.500-6 14.200-12.500z" fill="#fff"/>' + eyes(24.5, 6) + '<ellipse cx="24" cy="36.200" rx="2" ry="1.500" fill="#111114"/>'],
  panda: ['#E3F1EA', '<circle cx="12.500" cy="14.500" r="5.500" fill="#111114"/><circle cx="35.500" cy="14.500" r="5.500" fill="#111114"/><circle cx="24" cy="27" r="14" fill="#fff" stroke="#D9E2DD"/><ellipse cx="18" cy="26" rx="4" ry="4.800" fill="#111114" transform="rotate(18 18 26)"/><ellipse cx="30" cy="26" rx="4" ry="4.800" fill="#111114" transform="rotate(-18 30 26)"/><circle cx="18.600" cy="25.600" r="1.500" fill="#fff"/><circle cx="29.400" cy="25.600" r="1.500" fill="#fff"/>' + blush(32) + '<ellipse cx="24" cy="31" rx="1.800" ry="1.200" fill="#111114"/>' + smile(33)],
  penguin: ['#DCEBFF', '<circle cx="24" cy="27" r="14.500" fill="#2D3340"/><path d="M24 19.500c2-2.500 8-2 9.500 2.500s-1 13.500-9.500 15.500c-8.500-2-11-11-9.500-15.500s7.500-5 9.500-2.500z" fill="#fff"/>' + eyes(25.500, 5) + blush(30) + '<path d="M21.500 28.800h5L24 31.800z" fill="#F5A524"/>'],
  ghost: ['#E8E2FF', '<path d="M10.500 39V23.500C10.500 15.500 16.500 10 24 10s13.500 5.500 13.500 13.500V39l-4.500-3.500-4.500 3.500-4.500-3.500-4.500 3.500-4.500-3.500z" fill="#fff" stroke="#D6CEF5" stroke-linejoin="round"/>' + eyes(23, 5) + blush(27.500, '#C9A8F5') + '<ellipse cx="24" cy="29.500" rx="1.700" ry="2.100" fill="#111114"/>'],
  robot: ['#DFE7EA', '<path d="M24 14V9.500" stroke="#6F7D86" stroke-width="2" stroke-linecap="round"/><circle cx="24" cy="7.800" r="2.500" fill="#00996A"/><rect x="6.500" y="23" width="4" height="8" rx="2" fill="#6F7D86"/><rect x="37.500" y="23" width="4" height="8" rx="2" fill="#6F7D86"/><rect x="10" y="14" width="28" height="25" rx="8" fill="#AEBBC3"/><rect x="14" y="19.500" width="20" height="10.500" rx="5.250" fill="#2D3340"/><circle cx="19.500" cy="24.750" r="2.200" fill="#3FE0A5"/><circle cx="28.500" cy="24.750" r="2.200" fill="#3FE0A5"/><path d="M19.500 34.500h9" stroke="#6F7D86" stroke-width="2" stroke-linecap="round"/>'],
};

/* ───────── 꾸미기 (모자 · 안경 · 목 장식) ─────────
   목록과 값은 src/core/gear.js. 한 번 사면 어느 캐릭터에나 쓰므로, 캐릭터마다 생김새에 맞는 자리를 적어 두고 거기에 맞춰 그린다.
   그림은 캐릭터와 같은 납작한 그림이다 (그늘 · 윤 없음). 48×48 좌표:
   e: 눈 [y, 두 눈 사이의 절반, 크기]   h: 머리 [모자 밑선 y, 크기]   m: 콧수염 y   n: 턱 바로 아래 y */
const AN = {
  potato: { e: [27, 5.5, 1], h: [18.2, 0.98], m: 30.3, n: 40.6 },
  cat: { e: [26, 5.5, 1], h: [16.6, 0.92], m: 31.3, n: 40.2 },
  dog: { e: [25, 5.5, 1], h: [15.8, 1], m: 32.5, n: 40.2 },
  bear: { e: [24.8, 5.5, 1], h: [15.2, 0.98], m: 32.1, n: 40.6 },
  rabbit: { e: [28.5, 5.5, 1], h: [20.4, 0.96], m: 32.9, n: 41.6 },
  chick: { e: [25.5, 6, 1], h: [15.8, 1], m: 28.3, n: 41.2 },
  frog: { e: [15.8, 8.5, 1.12], h: [11.2, 1.12], m: 28.2, n: 40.6 }, //   눈이 머리 위에 솟아 있다: 모자는 두 눈 위에 얹힌다
  fox: { e: [24.5, 6, 1], h: [14.6, 0.9], m: 38.1, n: 39.6 }, //          코가 얼굴 맨 아래에 있다
  panda: { e: [25.8, 5.7, 1.12], h: [15.2, 0.98], m: 32.7, n: 40.6 },
  penguin: { e: [25.5, 5, 0.95], h: [14.8, 1.02], m: 28.2, n: 41.2 },
  ghost: { e: [23, 5, 0.95], h: [12.6, 0.94], m: 26.4, n: 38.8 },
  robot: { e: [24.75, 4.5, 0.9], h: [15.4, 1.1], m: 32.5, n: 39.2 },
};
const INK = '#111114';
const f = (n) => String(Math.round(n * 100) / 100);
const star = (R) => { let d = ''; for (let i = 0; i < 10; i++) { const a = ((-90 + i * 36) * Math.PI) / 180, q = i % 2 ? R * 0.5 : R; d += (i ? 'L' : 'M') + f(q * Math.cos(a)) + ' ' + f(q * Math.sin(a)); } return d + 'z'; };

// 머리: [높이, 그림]. (0,0) = 머리 꼭대기에 닿는 밑선 한가운데, 위쪽이 −y, 너비 10 = 머리 반너비.
// 높이는 밑선 위로 솟는 길이다: 머리가 높은 캐릭터(유령 · 여우)에서는 동그라미 밖으로 나가지 않게 그만큼 줄여 그린다.
const HEAD = {
  cap: [11.7, '<path d="M-9.3 1C-9.3-6.4-5.2-10.4 0-10.4S9.3-6.4 9.3 1z" fill="#2D6FD6"/><path d="M-11.6 .2Q0 6.8 11.6 .2 0 2.9-11.6 .2z" fill="#1E4FA3"/><circle cy="-10.3" r="1.25" fill="#1E4FA3"/><path d="M0-7.3c-1.5 1.5-3.2 2.6-3.2 4.3 0 1.1.8 1.8 1.7 1.8.6 0 1.1-.3 1.3-.7-.1.9-.3 1.5-.8 1.900h2c-.5-.4-.7-1-.8-1.900.2.4.7.7 1.300.7.9 0 1.700-.7 1.700-1.800 0-1.700-1.700-2.800-3.200-4.300z" fill="#F5EAD0"/>'],
  beanie: [15.1, '<path d="M-9.9 1.4C-9.9-7-5.4-11.3 0-11.3S9.9-7 9.9 1.4z" fill="#E23B2E"/><rect x="-10.7" y="-2.3" width="21.4" height="4.7" rx="2.35" fill="#F5EAD0"/><path d="M-6.4-1.700v3.500M-3.200-1.700v3.500M0-1.700v3.500M3.200-1.700v3.500M6.400-1.700v3.500" stroke="#D8CBAA" stroke-width=".9" stroke-linecap="round"/><circle cy="-12.300" r="2.700" fill="#F5EAD0"/>'],
  party: [15.9, '<path d="M-6.700 .9L0-13.300 6.700 .9Q0 2.900-6.700 .9z" fill="#7C52C8"/><path d="M-5-2.800L4.300-.300 5.500 2.100-6 0zM-2.900-7.200L2.300-5.900 3.400-3.600-3.900-5.200z" fill="#F6BC1F"/><circle cy="-13.500" r="2.250" fill="#EA5C86"/>'],
  straw: [9.4, '<ellipse cy=".7" rx="14.6" ry="3.2" fill="#E2B34F"/><path d="M-7.800 .4C-7.800-6.200-4.300-9.200 0-9.200S7.800-6.200 7.800 .4Q0 2.400-7.800 .4z" fill="#F0CD72"/><path d="M-7.750-2.500Q0-.6 7.750-2.500V.3Q0 2.300-7.750 .3z" fill="#2F6B4F"/>'],
  chef: [15, '<g fill="#fff" stroke="#D9D2C2" stroke-width=".8"><circle cx="-5.300" cy="-7.600" r="4.500"/><circle cx="5.300" cy="-7.600" r="4.500"/><circle cy="-9.600" r="5.200"/><path d="M-7.300-6.200h14.600V.6Q0 2.300-7.300 .6z"/></g><path d="M-6.200-6.200h12.400" stroke="#fff" stroke-width="2.400"/><path d="M-7.300-1.900Q0-.3 7.300-1.900" fill="none" stroke="#D9D2C2" stroke-width=".8"/>'],
  fedora: [10, '<ellipse cy=".6" rx="12.900" ry="2.900" fill="#2B2B33"/><path d="M-7.500 .3C-8.100-4.900-6.900-9.400-3.600-9.700-2-9.850-1-8.800 0-8.800S2-9.850 3.600-9.700C6.900-9.400 8.100-4.900 7.500 .3Q0 2-7.500 .3z" fill="#3D3D47"/><path d="M-7.650-2.400Q0-.7 7.650-2.400V.1Q0 1.800-7.650 .1z" fill="' + INK + '"/>'],
  visor: [2.8, '<path d="M-11.900 3.500Q0-.6 11.900 3.500C10.500 7.700 5.600 9.200 0 9.200S-10.500 7.700-11.900 3.500z" fill="#19A56B" fill-opacity=".62"/><path d="M-11.700 4C-10.200 7.600-5.500 9.200 0 9.200S10.200 7.600 11.700 4" fill="none" stroke="#0C6B45" stroke-width="1.100" stroke-linecap="round"/><path d="M-10.400 1.300Q0-2.700 10.400 1.300V3.900Q0-.1-10.400 3.900z" fill="#0C6B45"/>'],
  cowboy: [10.2, '<path d="M-15.400-2.600C-13 2.700-7 4 0 4s13-1.300 15.400-6.600C12.900-.8 10.200-.2 7.600-.2H-7.600C-10.200-.2-12.900-.8-15.400-2.600z" fill="#7A4B2C"/><path d="M-7.300 .4C-8.200-5.600-7.600-10-4.400-10-2.600-10-1.800-8.500 0-8.500S2.600-10 4.400-10C7.600-10 8.200-5.600 7.300 .4Q0 2.200-7.300 .4z" fill="#9A6239"/><path d="M-7.500-2.200Q0-.4 7.500-2.200V.1Q0 1.900-7.500 .1z" fill="#3A2A22"/>'],
};
// 얼굴: (0,0) = 두 눈 사이(콧수염은 입 위). x = 눈까지의 거리, s = 크기
const two = (x, one) => one(-x) + one(x);
const at = (cx, s, dy) => 'transform="translate(' + f(cx) + ' ' + (dy || 0) + ') scale(' + f(s) + ')"';
const bridge = (x, w, y, up, color, sw) => '<path d="M' + f(-x + w) + ' ' + y + 'Q0 ' + f(y - up) + ' ' + f(x - w) + ' ' + y + '" fill="none" stroke="' + color + '" stroke-width="' + sw + '"/>';
const STAR_OUT = star(5.3), STAR_IN = star(3.1);
const FACE = {
  round: (x, s) => two(x, (cx) => '<circle cx="' + f(cx) + '" r="' + f(4 * s) + '" fill="#fff" fill-opacity=".3" stroke="' + INK + '" stroke-width="1.2"/>') + bridge(x, 4 * s, -0.6, 1.6, INK, 1.2),
  stache: (x, s) => '<path ' + at(0, s) + ' d="M0-.7C-1.300-2.100-3.700-2.200-5.100-.9-5.900-.1-6.900 .1-7.800-.4-7.300 1.700-5.300 2.800-3.300 2.200-1.900 1.800-.7 .8 0-.2 .7 .8 1.900 1.800 3.300 2.200 5.300 2.800 7.300 1.700 7.800-.4 6.900 .1 5.900-.1 5.100-.9 3.700-2.200 1.300-2.100 0-.7z" fill="#3A2A22"/>',
  sun: (x, s) => two(x, (cx) => '<rect x="' + f(cx - 4.1 * s) + '" y="' + f(-2.9 * s) + '" width="' + f(8.2 * s) + '" height="' + f(5.8 * s) + '" rx="' + f(2.3 * s) + '" fill="' + INK + '"/>')
    + bridge(x, 4 * s, -1.3, 1.3, INK, 1.3)
    + '<path d="M' + f(-x - 4 * s) + ' -1.4l-3.300-1.300M' + f(x + 4 * s) + ' -1.4l3.300-1.300" stroke="' + INK + '" stroke-width="1.2" stroke-linecap="round"/>'
    + two(x, (cx) => '<path d="M' + f(cx - 2.2 * s) + ' ' + f(-0.6 * s) + 'l' + f(1.9 * s) + ' ' + f(-1.1 * s) + '" stroke="#fff" stroke-width=".9" stroke-linecap="round" opacity=".75"/>'),
  patch: (x, s) => '<path d="M-12.800-4.600L12.800-.4" stroke="' + INK + '" stroke-width="1.1" stroke-linecap="round"/><path ' + at(-x, s) + ' d="M-3.800-3h7.600v2.700C3.800 2.500 2.100 4.100 0 4.100S-3.800 2.500-3.800-.3z" fill="' + INK + '"/>',
  heart: (x, s) => two(x, (cx) => '<path ' + at(cx, s, 0.3) + ' d="M0 3.900C-5.800-.3-4.300-4.600-2.100-4.600-1-4.600-.3-3.900 0-3c.3-.9 1-1.600 2.100-1.600C4.300-4.600 5.800-.3 0 3.900z" fill="#EA5C86"/><path ' + at(cx, s, 0.3) + ' d="M-2.500-2.900l1.100-.6" stroke="#fff" stroke-width=".9" stroke-linecap="round" opacity=".8"/>')
    + bridge(x, 3.2 * s, -1.4, 1, '#B93A63', 1.2),
  star: (x, s) => bridge(x, 3 * s, -0.4, 1.2, '#C98F0A', 1.3) + two(x, (cx) => '<path ' + at(cx, s, 0.2) + ' d="' + STAR_OUT + '" fill="#F6BC1F"/><path ' + at(cx, s, 0.2) + ' d="' + STAR_IN + '" fill="' + INK + '"/>'),
};
// 목: (0,0) = 턱 바로 아래 한가운데
const NECK = {
  bow: '<path d="M-.7 0L-6.900-3.400v6.800zM.7 0l6.200-3.400v6.800z" fill="#E23B2E"/><rect x="-1.700" y="-1.800" width="3.400" height="3.600" rx="1.100" fill="#B62C21"/>',
  scarf: '<path d="M-13.500-2.200Q0 2.600 13.500-2.200V2.200Q0 7-13.500 2.200z" fill="#E23B2E"/><path d="M-9.500-.3l-.9 4.100M-4.600 1l-.4 4.200M4.600 1l.4 4.200M9.500-.3l.9 4.100" stroke="#F5EAD0" stroke-width="1.500"/><path d="M5.600 3.400l1.500 6.400 4-.9-1.800-6.300z" fill="#C42F24"/>',
  tie: '<path d="M-7-3.100L-1.500-.500-4.500 3zM7-3.100L1.500-.500 4.500 3z" fill="#fff" stroke="#D9D2C2" stroke-width=".7" stroke-linejoin="round"/><path d="M-2.300-1.100h4.600l-1 2.700h-2.600z" fill="#1E4FA3"/><path d="M-1.300 1.600h2.600l2.100 6.200L0 10.600-3.400 7.800z" fill="#2D6FD6"/>',
  chain: '<path d="M-9.600-3.300Q0 5.800 9.600-3.300" fill="none" stroke="#D99A12" stroke-width="2.300" stroke-linecap="round" stroke-dasharray=".1 2.900"/><path transform="translate(0 3.600) scale(.26)" d="M0-10C-5-5-11-1-11 5c0 3.500 2.600 6 5.700 6 1.800 0 3.400-.8 4.400-2.100-.2 2.900-1.100 4.800-2.700 6.100h7.200c-1.600-1.300-2.500-3.200-2.700-6.100 1 1.300 2.600 2.100 4.400 2.100 3.100 0 5.700-2.500 5.700-6 0-6-6-10-11-15z" fill="#D99A12"/>',
};
// 그림이 있는 꾸미기 (목록 src/core/gear.js 와 같아야 한다: 시험에서 맞춰 본다)
export const GEAR_ART = { head: Object.keys(HEAD), face: Object.keys(FACE), neck: Object.keys(NECK) };

// 캐릭터 위에 덮어 그릴 꾸미기 (목 → 얼굴 → 머리 순서). 모르는 꾸미기는 그리지 않는다 (새 서버 · 옛 화면)
function gearArt(skin, g) {
  const a = AN[skin], nk = NECK[g.neck], fc = FACE[g.face], hd = HEAD[g.head];
  let s = '';
  if (nk) s += '<g transform="translate(24 ' + a.n + ')">' + nk + '</g>';
  if (fc) s += '<g transform="translate(24 ' + (g.face === 'stache' ? a.m : a.e[0]) + ')">' + fc(a.e[1], a.e[2]) + '</g>';
  if (hd) s += '<g transform="translate(24 ' + a.h[0] + ') scale(' + f(Math.min(a.h[1], (a.h[0] - 1.2) / hd[0])) + ')">' + hd[1] + '</g>';
  return s;
}

// gear: { head, face, neck } (없으면 꾸미지 않은 얼굴). 그림은 동그라미 안에만 보인다 (.avt 가 둥글게 자른다)
export function avatar(id, gear) {
  const k = ART[id] ? id : 'potato', a = ART[k];
  return '<svg class="avt" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="24" fill="' + a[0] + '"/>' + a[1] + (gear ? gearArt(k, gear) : '') + '</svg>';
}
