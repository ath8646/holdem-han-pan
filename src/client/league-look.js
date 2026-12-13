// 리그 세트(브론즈 … 챌린저): 그 리그에 오르면 받는 세트. 카드는 심플하게, 리그가 높을수록 훨씬 화려하게 (사용자 요청).
//  브론즈  청동판에 문양 하나. 움직임은 기본 카드 그대로.
//  실버    은빛 결과 징. 내려앉을 때 은빛 고리.
//  골드    와인빛 바탕에 금 격자와 금박 테. 금빛이 가끔 훑고 지나가고, 금화가 튄다.
//  플래티넘 백금 결 위에 남색 메달. 빛이 자주 훑고, 별빛이 번뜩인다.
//  다이아  보석처럼 깎은 면과 무지갯빛 테. 별이 반짝이고, 내려앉으면 보석 조각이 튄다.
//  마스터  검은 바탕에 금빛 햇살과 금테. 둘레가 금빛으로 빛나고, 빛살이 핀다.
//  그랜드마스터 석류빛 물결과 장밋빛 금테. 물결이 퍼지고 불씨가 날아오른다.
//  챌린저  별이 뜬 밤하늘에 오로라가 흐르고 유성이 지나간다. 둘레 빛이 하늘빛과 보랏빛으로 번갈아 바뀐다.
// 문양은 그 리그 테이블 가운데의 문양(themes.js MARKS)과 같다. 여기는 색·그림·칩·테두리, 움직임은 decks.js, 효과는 sets.js, 소리는 sound.js.
import { MARKS } from './themes.js';

// lv: 화려함 단계 · ring: 고리 색 · fx: 조각 색 · glow: 둘레 빛(없으면 null) · flash: 번쩍이는 색 · cheer: 이긴 카드가 튀어 오르는 높이
export const LG = [
  { id: 'lg_bronze', lv: 0, ring: '#D08C4A', fx: ['#E8A462', '#FFD9AE', '#B87333'], glow: null, flash: '#FFE3C2' },
  { id: 'lg_silver', lv: 1, ring: '#D5DBE2', fx: ['#FFFFFF', '#D5DBE2', '#9AA3AD'], glow: null, flash: '#FFFFFF' },
  { id: 'lg_gold', lv: 2, ring: '#F7CF52', fx: ['#F7CF52', '#FFF1B8', '#FFFFFF'], glow: 'rgba(245,197,66,.5)', flash: '#FFF1B8' },
  { id: 'lg_platinum', lv: 3, ring: '#E8EEF8', fx: ['#FFFFFF', '#A9C0F5', '#E8EEF8'], glow: 'rgba(169,192,245,.6)', flash: '#FFFFFF' },
  { id: 'lg_diamond', lv: 4, ring: '#A6ECFF', fx: ['#A6ECFF', '#D8C8FF', '#FFFFFF', '#FFC2E2'], glow: 'rgba(166,236,255,.65)', flash: '#E6F7FF' },
  { id: 'lg_master', lv: 5, ring: '#E9C866', fx: ['#F5D76E', '#FFF1B8', '#FFFFFF'], glow: 'rgba(233,200,102,.7)', flash: '#FFF1B8' },
  { id: 'lg_grandmaster', lv: 6, ring: '#FF9DB0', fx: ['#FF9DB0', '#FFC9A8', '#FFE6DC', '#FF7A7A'], glow: 'rgba(255,140,160,.65)', flash: '#FFD9DE' },
  { id: 'lg_challenger', lv: 7, ring: '#7CF2FF', fx: ['#7CF2FF', '#B9A6FF', '#FFFFFF', '#7CFFD4'], glow: 'rgba(124,242,255,.7)', flash: '#E8FBFF' },
];
export const lgOf = (id) => LG.find((l) => l.id === id) || null;
export const raysOf = (lv) => (lv >= 7 ? 'raysC' : lv === 6 ? 'raysR' : 'rays'); // 빛살 색: 마스터 금빛 · 그랜드마스터 장밋빛 · 챌린저 하늘빛

/* ───────── 카드 그림 (100×140) ───────── */
const svg = (body) => '<svg class="art" viewBox="0 0 100 140" aria-hidden="true">' + body + '</svg>';
// 리그 문양 (64×64 선 그림)을 (x,y) 에 s 배로
const emb = (i, x, y, s, col, w) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ') translate(-32 -32)" fill="none" stroke="' + col + '" stroke-width="' + w + '" stroke-linejoin="round" stroke-linecap="round">' + MARKS[i].replace(/currentColor/g, col) + '</g>';
const frame = (k, col, w, rx, op) => '<rect x="' + k + '" y="' + k + '" width="' + (100 - 2 * k) + '" height="' + (140 - 2 * k) + '" rx="' + rx + '" stroke="' + col + '" stroke-width="' + w + '"' + (op != null ? ' stroke-opacity="' + op + '"' : '') + '/>';
const each = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const at4 = (k, f) => [[k, k], [100 - k, k], [k, 140 - k], [100 - k, 140 - k]].map(([x, y], i) => f(x, y, i)).join('');
const dia = (x, y, r) => '<path d="M' + x + ' ' + (y - r) + 'l' + r + ' ' + r + '-' + r + ' ' + r + '-' + r + '-' + r + 'z"/>';
const star4 = (x, y, r) => '<path d="M' + x + ' ' + (y - r) + 'Q' + x + ' ' + y + ' ' + (x + r) + ' ' + y + 'Q' + x + ' ' + y + ' ' + x + ' ' + (y + r) + 'Q' + x + ' ' + y + ' ' + (x - r) + ' ' + y + 'Q' + x + ' ' + y + ' ' + x + ' ' + (y - r) + 'z"/>';
const tw = (k) => '<i class="tw t' + k + '"></i>';
// 금테 모서리 ㄱ자 (마스터)
const brackets = (k, L, col, w) => '<g fill="none" stroke="' + col + '" stroke-width="' + w + '" stroke-linecap="round">' + at4(k, (x, y, i) => {
  const sx = i % 2 ? -1 : 1, sy = i > 1 ? -1 : 1;
  return '<path d="M' + x + ' ' + (y + sy * L) + 'V' + y + 'H' + (x + sx * L) + '"/>';
}) + '</g>';
// 밤하늘의 별 (자리를 정해 둔다)
const NIGHT = [[12, 14, 1.1, .9], [27, 26, .8, .7], [41, 11, 1, .8], [63, 17, .9, .7], [81, 10, 1.2, .9], [90, 30, .8, .6], [16, 44, .9, .7], [84, 52, 1, .8], [9, 78, .8, .6], [92, 88, 1.1, .8],
  [20, 104, 1, .7], [33, 122, .8, .6], [55, 130, 1, .8], [74, 118, .9, .7], [88, 128, .8, .6], [70, 100, .7, .5], [30, 92, .7, .5], [58, 40, .7, .5], [43, 108, .6, .5], [12, 126, 1, .8]];
const night = '<g fill="#fff">' + NIGHT.map(([x, y, r, a]) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill-opacity="' + a + '"/>').join('') + '</g>';

export const LG_ART = {
  lg_bronze: {
    back: svg(frame(6.5, '#5E3416', 1.6, 6, 0.55) + frame(10, '#FFE3C2', 1, 4, 0.35)
      + '<circle cx="50" cy="70" r="21" fill="#5E3416" fill-opacity=".2" stroke="#FFE3C2" stroke-opacity=".6" stroke-width="1.4"/>' + emb(0, 50, 73, 0.62, '#FFEBD4', 4.6)),
    front: svg(frame(5, '#C8813F', 1.3, 7, 0.6) + emb(0, 81, 21, 0.27, '#B8722F', 7)),
  },
  lg_silver: {
    back: svg(each(26, (i) => '<path d="M' + (i * 10 - 70) + ' 0l74 140" stroke="#fff" stroke-opacity=".2" stroke-width=".8"/>') + '<path d="M-10 54L72-10h24L-10 84z" fill="#fff" fill-opacity=".2"/>'
      + frame(5.5, '#5F6976', 1.6, 7, 0.75) + frame(9, '#FFFFFF', 1, 4.5, 0.8) + '<g fill="#5F6976">' + at4(13.5, (x, y) => '<circle cx="' + x + '" cy="' + y + '" r="1.7"/>') + '</g>'
      + '<circle cx="50" cy="70" r="24" fill="#fff" fill-opacity=".35"/>' + emb(1, 50, 70, 0.74, '#3E4A57', 3.6)),
    front: svg(frame(4.5, '#9AA3AD', 1.3, 8) + frame(7, '#DDE2E8', 0.8, 6) + emb(1, 81, 22, 0.3, '#6C7682', 5.5)),
  },
  lg_gold: {
    back: svg(each(16, (i) => '<path d="M' + (i * 14 - 90) + ' 0l81 140M' + (i * 14 - 10) + ' 0l-81 140" stroke="#F2D57E" stroke-opacity=".16" stroke-width=".8"/>')
      + frame(5, 'url(#gGold)', 2.2, 7.5) + frame(9.5, '#F2D57E', 0.9, 4.5, 0.5) + '<g fill="#F5C542">' + at4(14, (x, y) => dia(x, y, 3)) + '</g>'
      + '<circle cx="50" cy="70" r="24" fill="#6E1626" stroke="url(#gGold)" stroke-width="2"/>' + emb(2, 50, 70, 0.72, 'url(#gGold)', 3.8)),
    front: svg(frame(4.5, 'url(#gGold)', 1.6, 8) + '<g fill="#E0B640">' + at4(10, (x, y) => dia(x, y, 1.8)) + '</g>' + emb(2, 81, 22, 0.3, '#C9992E', 5.5)),
  },
  lg_platinum: {
    back: svg('<path d="M-10 62L82-10h24L-10 96z" fill="#fff" fill-opacity=".3"/>' + frame(5, '#2B4A9B', 1.6, 7.5, 0.8) + frame(8.5, '#FFFFFF', 1, 5, 0.9)
      + '<g fill="#2B4A9B">' + at4(14, (x, y) => star4(x, y, 3.2)) + '</g>'
      + '<circle cx="50" cy="70" r="29" stroke="#8A96A8" stroke-width=".8"/><circle cx="50" cy="70" r="26" fill="#2B4A9B" stroke="#FFFFFF" stroke-width="1.8"/>' + emb(3, 50, 70, 0.72, '#EEF2F7', 3.6)) + tw(1),
    front: svg(frame(4.5, '#2B4A9B', 1.3, 8, 0.6) + frame(7, '#C5CDD8', 0.8, 6) + emb(3, 81, 22, 0.3, '#2B4A9B', 5)),
  },
  lg_diamond: {
    back: svg('<g stroke="#fff" stroke-opacity=".5" stroke-width=".8">' + [[0, 0], [50, 0], [100, 0], [100, 70], [100, 140], [50, 140], [0, 140], [0, 70]].map(([x, y]) => '<path d="M50 70L' + x + ' ' + y + '"/>').join('') + '</g>'
      + frame(4.5, 'url(#gPrism)', 2.4, 8) + frame(9, '#FFFFFF', 0.8, 4.5, 0.85)
      + '<path d="M50 43l23.4 13.5v27L50 97 26.6 83.5v-27z" fill="#5A3FB0" stroke="#fff" stroke-width="1.8"/>' + emb(4, 50, 70, 0.66, '#FFFFFF', 3.6)) + tw(1) + tw(2) + tw(3),
    front: svg(frame(4, 'url(#gPrism)', 1.8, 8.5) + emb(4, 81, 22, 0.3, '#6A4FD0', 5)) + tw(4),
  },
  lg_master: {
    back: svg('<g fill="#D4AF37" fill-opacity=".13">' + each(24, (i) => '<path d="M50 68L48.6-10h2.8z" transform="rotate(' + i * 15 + ' 50 68)"/>') + '</g>'
      + frame(5, 'url(#gGold)', 2.2, 7.5) + frame(9.5, '#D4AF37', 0.8, 4.5, 0.55) + brackets(13, 9, 'url(#gGold)', 1.6)
      + '<circle cx="50" cy="69" r="29.5" stroke="#D4AF37" stroke-opacity=".7" stroke-dasharray="1 3.2"/><circle cx="50" cy="69" r="26" fill="#0E0E10" stroke="url(#gGold)" stroke-width="2"/>' + emb(5, 50, 69, 0.7, 'url(#gGold)', 3.6))
      + tw(1) + tw(2) + tw(3),
    front: svg(frame(4.5, 'url(#gGold)', 1.8, 8) + frame(8, '#D4AF37', 0.7, 6, 0.4) + brackets(11, 6, '#D4AF37', 1.1) + emb(5, 81, 23, 0.32, '#B8891E', 5)) + tw(4),
  },
  lg_grandmaster: {
    back: '<i class="rp"></i>' + svg(each(10, (i) => '<circle cx="50" cy="70" r="' + (8 + i * 7.5) + '" stroke="#F6BEB4" stroke-opacity=".13" stroke-width=".8"/>')
      + frame(5, 'url(#gRose)', 2.2, 7.5) + frame(9.5, '#F6D3C8', 0.8, 4.5, 0.45)
      + '<g fill="none" stroke="url(#gRose)" stroke-width="1.3" stroke-linecap="round">' + at4(9, (x, y, i) => {
        const sx = i % 2 ? -1 : 1, sy = i > 1 ? -1 : 1;
        return '<path d="M' + x + ' ' + (y + sy * 18) + 'c' + [0, -sy * 10, sx * 8, -sy * 18, sx * 18, -sy * 18].join(' ') + '"/><path d="M' + (x + sx * 4) + ' ' + (y + sy * 14) + 'c' + [0, -sy * 6, sx * 4, -sy * 10, sx * 10, -sy * 10].join(' ') + '"/>';
      }) + '</g>'
      + '<circle cx="50" cy="70" r="26" fill="#2A0812" stroke="url(#gRose)" stroke-width="2.2"/>' + emb(6, 50, 71, 0.74, 'url(#gRose)', 3.4))
      + '<i class="em e1"></i><i class="em e2"></i><i class="em e3"></i><i class="em e4"></i>' + tw(1) + tw(2),
    front: svg(frame(4.5, 'url(#gRose)', 1.8, 8) + emb(6, 81, 23, 0.32, '#B0665A', 5)) + '<i class="em e1"></i>',
  },
  lg_challenger: {
    back: '<i class="au"></i>' + svg(night + frame(4.5, 'url(#gAur)', 2.4, 8) + frame(9, '#9FB3FF', 0.8, 4.5, 0.5)
      + '<circle cx="50" cy="69" r="26" fill="#0B1233" fill-opacity=".82" stroke="url(#gAur)" stroke-width="2.2"/>' + emb(7, 50, 70, 0.72, '#E8F6FF', 3.4))
      + tw(1) + tw(2) + tw(3) + tw(4) + '<i class="ss"></i>',
    front: svg(frame(4, 'url(#gAur)', 2, 8.5) + emb(7, 81, 23, 0.32, '#4A3FC8', 5) + '<g fill="#6A5CFF">' + star4(66, 12, 2) + star4(93, 40, 1.6) + star4(10, 96, 1.8) + '</g>') + tw(4),
  },
};

/* ───────── 색 (카드 · 칩 · 캐릭터 테두리) ───────── */
// 반짝이는 별 하나의 자리: [left %, top %, 크기 px, 늦춤 s, 색]
const TW = {
  lg_platinum: [[78, 12, 14, 0, '#FFFFFF']],
  lg_diamond: [[16, 14, 13, 0, '#FFFFFF'], [80, 24, 10, 0.8, '#E6DDFF'], [74, 80, 12, 1.5, '#DDF6FF'], [86, 12, 9, 0.4, '#B9A6FF']],
  lg_master: [[15, 15, 14, 0, '#FFF1B8'], [80, 12, 11, 0.7, '#FFFFFF'], [72, 80, 13, 1.4, '#F5D76E'], [56, 7, 9, 0.4, '#E9C866']],
  lg_grandmaster: [[18, 14, 12, 0, '#FFE6DC'], [78, 82, 11, 1.1, '#FFC9A8']],
  lg_challenger: [[14, 14, 12, 0, '#FFFFFF'], [82, 18, 10, 0.6, '#B9F8FF'], [76, 76, 12, 1.2, '#D8CCFF'], [62, 6, 9, 0.3, '#B9A6FF']],
};
const twCss = (id) => (TW[id] || []).map(([x, y, px, d, c], i) => '.dk-' + id + ' .tw.t' + (i + 1) + '{left:' + x + '%;top:' + y + '%;width:' + px + 'px;height:' + px + 'px;background:' + c + ';animation-delay:' + d + 's}').join('');
// 칩 다섯 단계: [바탕, 무늬, 옆면, 테두리, 안쪽 고리, 글자]
const CHIPS = {
  lg_bronze: [['#F6E4CF', '#9A5E2B', '#CDB59A', 'rgba(60,34,14,.5)', 'rgba(154,94,43,.45)', '#3B2414'], ['#E2B07E', '#FFF4E6', '#A9784A', 'rgba(60,34,14,.55)', 'rgba(255,244,230,.7)', '#3B2414'],
    ['#B87333', '#FFE3C2', '#7E4C1F', 'rgba(60,34,14,.65)', 'rgba(255,227,194,.55)', '#FFF4E6'], ['#6E4220', '#F0C08E', '#3E2410', 'rgba(240,192,142,.35)', 'rgba(240,192,142,.6)', '#FFF4E6'], ['#3E2410', '#E0A060', '#1E1008', 'rgba(224,160,96,.45)', '#E0A060', '#FFE3C2']],
  lg_silver: [['#FFFFFF', '#6C7682', '#C9D0D8', 'rgba(30,40,52,.45)', 'rgba(108,118,130,.45)', '#1E2834'], ['#D5DBE2', '#FFFFFF', '#9AA3AD', 'rgba(30,40,52,.5)', 'rgba(255,255,255,.85)', '#1E2834'],
    ['#8E98A4', '#FFFFFF', '#5F6976', 'rgba(30,40,52,.6)', 'rgba(255,255,255,.6)', '#FFFFFF'], ['#3E4A57', '#D5DBE2', '#232B34', 'rgba(213,219,226,.35)', 'rgba(213,219,226,.6)', '#FFFFFF'], ['#1F2730', '#E1E5EA', '#0D1116', 'rgba(225,229,234,.45)', '#58BEE0', '#FFFFFF']],
  lg_gold: [['#FFF8E1', '#C9992E', '#E0CFA0', 'rgba(90,58,8,.45)', 'rgba(201,153,46,.55)', '#4A3206'], ['#F2D57E', '#FFFFFF', '#C9A54A', 'rgba(90,58,8,.5)', 'rgba(255,255,255,.8)', '#4A3206'],
    ['#A3283B', '#F2D57E', '#6E1626', 'rgba(60,10,20,.6)', 'rgba(242,213,126,.7)', '#FFF3C4'], ['#5E1220', '#F7CF52', '#330810', 'rgba(247,207,82,.4)', 'rgba(247,207,82,.75)', '#FFF3C4'], ['#1E0A0E', '#F7CF52', '#5A3A08', '#000', '#FFE58A', '#FFE58A']],
  lg_platinum: [['#FFFFFF', '#2B4A9B', '#CFD6E2', 'rgba(16,26,51,.45)', 'rgba(43,74,155,.4)', '#101A33'], ['#DCE3EC', '#FFFFFF', '#A9B4C4', 'rgba(16,26,51,.5)', 'rgba(255,255,255,.9)', '#101A33'],
    ['#2B4A9B', '#E8EEF8', '#182C63', 'rgba(16,26,51,.6)', 'rgba(232,238,248,.65)', '#FFFFFF'], ['#172447', '#C5CDD8', '#0A1228', 'rgba(197,205,216,.4)', 'rgba(197,205,216,.7)', '#FFFFFF'], ['#0B1226', '#F4F6F9', '#000', 'rgba(244,246,249,.5)', '#A9C0F5', '#FFFFFF']],
  lg_diamond: [['#F2FBFF', '#6A4FD0', '#C9DDEB', 'rgba(26,18,56,.45)', 'rgba(106,79,208,.45)', '#1A1238'], ['#BFE6FF', '#FFFFFF', '#86B9D8', 'rgba(26,18,56,.5)', 'rgba(255,255,255,.9)', '#1A1238'],
    ['#8C6BFF', '#E6F7FF', '#5A3FB0', 'rgba(26,18,56,.6)', 'rgba(230,247,255,.7)', '#FFFFFF'], ['#3A2380', '#8FDBF7', '#1E1048', 'rgba(143,219,247,.45)', 'rgba(143,219,247,.75)', '#FFFFFF'], ['#140A33', '#A6ECFF', '#000', '#000', '#D8C8FF', '#FFFFFF']],
  lg_master: [['#F7F3E8', '#18181B', '#CFC7B2', 'rgba(24,24,27,.5)', 'rgba(212,175,55,.6)', '#18181B'], ['#E2C254', '#18181B', '#A8872A', 'rgba(24,24,27,.55)', 'rgba(24,24,27,.4)', '#18181B'],
    ['#3A3A40', '#E2C254', '#1E1E22', 'rgba(0,0,0,.6)', 'rgba(226,194,84,.7)', '#F5E6A6'], ['#18181B', '#D4AF37', '#000', 'rgba(212,175,55,.45)', 'rgba(212,175,55,.85)', '#F5E6A6'], ['#E9C866', '#111114', '#7A5A12', '#000', '#111114', '#111114']],
  lg_grandmaster: [['#FFF3F0', '#8E1230', '#E0C9C3', 'rgba(36,9,15,.45)', 'rgba(142,18,48,.45)', '#24090F'], ['#F6D3C8', '#FFFFFF', '#C9A196', 'rgba(36,9,15,.5)', 'rgba(255,255,255,.85)', '#24090F'],
    ['#C98B7B', '#4A0E1E', '#8A5A4E', 'rgba(36,9,15,.6)', 'rgba(74,14,30,.45)', '#24090F'], ['#4A0E1E', '#F6BEB4', '#24060E', 'rgba(246,190,180,.4)', 'rgba(255,157,176,.75)', '#FFF0EA'], ['#24060E', '#FF9DB0', '#000', '#000', '#F6D3C8', '#FFE6DC']],
  lg_challenger: [['#F4F7FF', '#3A3FB8', '#CCD3EE', 'rgba(11,18,51,.45)', 'rgba(124,242,255,.6)', '#0B1233'], ['#9FB3FF', '#FFFFFF', '#6F80CC', 'rgba(11,18,51,.5)', 'rgba(255,255,255,.9)', '#0B1233'],
    ['#3A3FB8', '#7CF2FF', '#1E2270', 'rgba(11,18,51,.6)', 'rgba(124,242,255,.7)', '#FFFFFF'], ['#141A4A', '#B9A6FF', '#070A22', 'rgba(185,166,255,.45)', 'rgba(124,242,255,.8)', '#FFFFFF'], ['#070A1C', '#7CF2FF', '#000', '#000', '#B9A6FF', '#E8F6FF']],
};
// 칩 가운데의 표시 (18×18 안의 모양): 갈매기 · 겹갈매기 · 마름모 · 네 갈래 별 · 보석 · 왕관 · 날개 왕관 · 다섯 갈래 별
const SYM = {
  lg_bronze: ['M9 3L17 11L14.2 13.8L9 8.6L3.8 13.8L1 11Z', '#E0A060'],
  lg_silver: ['M9 1L17 8.5L14.4 11L9 6L3.6 11L1 8.5ZM9 8L17 15.5L14.4 18L9 13L3.6 18L1 15.5Z', 'linear-gradient(#FFFFFF,#AEB8C4)'],
  lg_gold: ['M9 1L16 9L9 17L2 9Z', 'linear-gradient(#FFF6CF,#F7CF52 55%,#C08A12)'],
  lg_platinum: ['M9 0L11 7L18 9L11 11L9 18L7 11L0 9L7 7Z', 'linear-gradient(#FFFFFF,#C5CDD8)'],
  lg_diamond: ['M4 2H14L18 7L9 17L0 7Z', 'linear-gradient(135deg,#FFFFFF,#A6ECFF 40%,#C8B8FF)'],
  lg_master: ['M1 15L0 4L5 8L9 1L13 8L18 4L17 15Z', 'linear-gradient(#FFF6CF,#E9C866 55%,#9A6A08)'],
  lg_grandmaster: ['M5.5 15L4.5 6L7.5 9L9 4L10.5 9L13.5 6L12.5 15ZM4 13.5L0 7.5L1 12L3.5 15ZM14 13.5L18 7.5L17 12L14.5 15Z', 'linear-gradient(#FFE6DC,#FF9DB0 55%,#C98B7B)'],
  lg_challenger: ['M9 0.5L11.5 6.5L18 7L13 11.2L14.6 17.5L9 14L3.4 17.5L5 11.2L0 7L6.5 6.5Z', 'linear-gradient(135deg,#FFFFFF,#7CF2FF 45%,#B9A6FF)'],
};
// 카드 색: --cf 앞면 바탕 · --ci 글자 · --cr 빨간 무늬 · --ce 앞면 테 · --cb 뒷면 바탕 · --cbe 뒷면 테 · --cbs 덱 옆면
const CARD = {
  lg_bronze: '--cf:#FFFBF5;--ci:#2A1A0E;--cr:#B8322A;--ce:#C8813F;--cb:linear-gradient(150deg,#ECB27A,#C27A3A 48%,#8E5527);--cbe:#5E3416;--cbs:#5E3416',
  lg_silver: '--cf:#FFFFFF;--ci:#16202B;--cr:#C42B3E;--ce:#A9B2BC;--cb:linear-gradient(150deg,#FBFCFD,#CDD3DA 48%,#959FAB);--cbe:#6C7682;--cbs:#5F6976',
  lg_gold: '--cf:linear-gradient(160deg,#FFFDF6,#F6EDD5);--ci:#1E1408;--cr:#B3122E;--ce:#D4A537;--cb:radial-gradient(circle at 50% 45%,#B83246,#8E1F30 60%,#5E1220);--cbe:#E0B640;--cbs:#5E1220',
  lg_platinum: '--cf:linear-gradient(160deg,#FFFFFF,#EEF2F8);--ci:#101A33;--cr:#C21F43;--ce:#8A96A8;--cb:repeating-linear-gradient(0deg,rgba(255,255,255,.22) 0 1px,transparent 1px 3px),linear-gradient(160deg,#FFFFFF,#DCE3EC 45%,#AEB9C8);--cbe:#2B4A9B;--cbs:#1E3470',
  lg_diamond: '--cf:linear-gradient(160deg,#FFFFFF 40%,#F1ECFF);--ci:#1A1238;--cr:#D4245A;--ce:#B9A6FF;--cb:radial-gradient(circle at 50% 50%,rgba(255,255,255,.55),transparent 60%),conic-gradient(from 22.5deg at 50% 50%,#EAF8FF 0 12.5%,#BFE6FF 0 25%,#E6DDFF 0 37.5%,#9ED8FF 0 50%,#F2FBFF 0 62.5%,#C8B8FF 0 75%,#DDF4FF 0 87.5%,#A9C8FF 0);--cbe:#8C6BFF;--cbs:#5A3FB0',
  lg_master: '--cf:linear-gradient(160deg,#FFFDF5,#F1E7CC);--ci:#141210;--cr:#B0122C;--ce:#D4AF37;--cb:radial-gradient(circle at 50% 46%,#2A2A30,#141417 60%,#0A0A0C);--cbe:#E9C866;--cbs:#3A2A08',
  lg_grandmaster: '--cf:linear-gradient(160deg,#FFF9F7,#F8E4DE);--ci:#24090F;--cr:#C2183A;--ce:#C98B7B;--cb:radial-gradient(circle at 50% 46%,#7A1A30,#4A0E1E 55%,#24060E);--cbe:#E7A898;--cbs:#24060E',
  lg_challenger: '--cf:linear-gradient(165deg,#FFFFFF,#EEF2FF 60%,#E6FBFF);--ci:#0B1233;--cr:#D61F5C;--ce:#7CF2FF;--cb:linear-gradient(170deg,#0B1233,#1A1660 52%,#0B1233);--cbe:#9FB3FF;--cbs:#060A22',
};
// 캐릭터 둘레의 테두리 (index.html 의 .avf 와 같은 짜임: --fb 고리 무늬, ::after·b 는 장식)
const FRAME = {
  lg_bronze: '.avf[data-set=lg_bronze]{--fb:conic-gradient(#F6C994,#B87333 25%,#E9AE72 50%,#8E5527 75%,#F6C994);box-shadow:0 0 0 calc(.7px*var(--k)) rgba(94,52,22,.5)}',
  lg_silver: '.avf[data-set=lg_silver]{--fb:conic-gradient(#FFFFFF,#C9D0D8 20%,#8E98A4 35%,#F4F6F8 50%,#AAB3BE 70%,#FFFFFF 85%,#C9D0D8);box-shadow:0 0 0 calc(.7px*var(--k)) rgba(30,40,52,.45)}',
  lg_gold: '.avf[data-set=lg_gold]{--fb:conic-gradient(#FFF6CF,#F7CF52 15%,#B8860B 30%,#F7CF52 45%,#FFF6CF 55%,#E0A526 75%,#FFF6CF);box-shadow:0 0 0 calc(.7px*var(--k)) rgba(90,58,8,.5),0 0 calc(5px*var(--k)) rgba(245,197,66,.45)}.avf[data-set=lg_gold]::before{animation:avfSpin 12s linear infinite}',
  lg_platinum: '.avf[data-set=lg_platinum]{--fb:conic-gradient(#FFFFFF,#C5CDD8 12%,#2B4A9B 16%,#C5CDD8 20%,#FFFFFF 50%,#C5CDD8 62%,#2B4A9B 66%,#C5CDD8 70%,#FFFFFF);box-shadow:0 0 calc(6px*var(--k)) calc(1px*var(--k)) rgba(169,192,245,.6)}.avf[data-set=lg_platinum]::before{animation:avfSpin 7s linear infinite}'
    + '.avf[data-set=lg_platinum]::after{left:86%;top:10%;width:calc(11px*var(--k));height:calc(11px*var(--k));transform:translate(-50%,-50%);background:radial-gradient(circle,#FFFFFF 25%,#C5D6FF);clip-path:polygon(50% 0,58% 42%,100% 50%,58% 58%,50% 100%,42% 58%,0 50%,42% 42%);animation:avfTw 2.4s ease-in-out infinite}',
  lg_diamond: '.avf[data-set=lg_diamond]{--fw:calc(4px*var(--k));--fb:conic-gradient(#A6ECFF,#D8C8FF,#FFC2E2,#FFF4B8,#A6FFE0,#A6ECFF);box-shadow:0 0 calc(7px*var(--k)) calc(1.5px*var(--k)) rgba(166,236,255,.6)}.avf[data-set=lg_diamond]::before{animation:avfSpin 6s linear infinite}'
    + '.avf[data-set=lg_diamond] b{inset:0}.avf[data-set=lg_diamond] b::before,.avf[data-set=lg_diamond] b::after,.avf[data-set=lg_diamond]::after{width:calc(9px*var(--k));height:calc(9px*var(--k));transform:translate(-50%,-50%);background:radial-gradient(circle,#FFFFFF 25%,#D8C8FF);clip-path:polygon(50% 0,58% 42%,100% 50%,58% 58%,50% 100%,42% 58%,0 50%,42% 42%);animation:avfTw 2.2s ease-in-out infinite}'
    + '.avf[data-set=lg_diamond]::after{left:84%;top:8%}.avf[data-set=lg_diamond] b::before{left:-4%;top:40%;animation-delay:-.7s}.avf[data-set=lg_diamond] b::after{left:30%;top:98%;animation-delay:-1.4s}',
  lg_master: '.avf[data-set=lg_master]{--fw:calc(4.2px*var(--k));--fb:radial-gradient(farthest-side,#111114 calc(100% - var(--fw)*.62),transparent calc(100% - var(--fw)*.62 + .5px)),conic-gradient(#FFF6CF,#E9C866 15%,#8A6212 30%,#E9C866 45%,#FFF6CF 55%,#D4AF37 75%,#FFF6CF);box-shadow:0 0 0 calc(.8px*var(--k)) rgba(58,42,8,.6),0 0 calc(9px*var(--k)) calc(2px*var(--k)) rgba(233,200,102,.6)}'
    + '.avf[data-set=lg_master]::before{animation:avfSpin 9s linear infinite}.avf[data-set=lg_master] b{inset:0}'
    + '.avf[data-set=lg_master] b::before,.avf[data-set=lg_master] b::after{width:calc(8px*var(--k));height:calc(14px*var(--k));top:74%;background:linear-gradient(#FFF6CF,#D4AF37);border-radius:50% 50% 50% 50%/60% 60% 40% 40%}'
    + '.avf[data-set=lg_master] b::before{left:2%;transform:translate(-50%,-50%) rotate(-34deg)}.avf[data-set=lg_master] b::after{left:98%;transform:translate(-50%,-50%) rotate(34deg)}'
    + '.avf[data-set=lg_master]::after{left:50%;top:100%;width:calc(10px*var(--k));height:calc(10px*var(--k));transform:translate(-50%,-50%);background:radial-gradient(circle,#FFFFFF 20%,#E9C866);clip-path:polygon(50% 0,58% 42%,100% 50%,58% 58%,50% 100%,42% 58%,0 50%,42% 42%);animation:avfTw 2.4s ease-in-out infinite}',
  lg_grandmaster: '.avf[data-set=lg_grandmaster]{--fw:calc(4.2px*var(--k));--fb:conic-gradient(#FFE6DC,#FF9DB0 15%,#8E1230 30%,#F2B8A6 45%,#FFE6DC 55%,#C98B7B 75%,#FFE6DC);box-shadow:0 0 0 calc(.8px*var(--k)) rgba(36,9,15,.6),0 0 calc(9px*var(--k)) calc(2px*var(--k)) rgba(255,120,150,.55)}'
    + '.avf[data-set=lg_grandmaster]::before{animation:avfSpin 10s linear infinite}.avf[data-set=lg_grandmaster] b{inset:0}'
    + '.avf[data-set=lg_grandmaster] b::before,.avf[data-set=lg_grandmaster] b::after{width:calc(13px*var(--k));height:calc(17px*var(--k));top:46%;background:linear-gradient(#FFE6DC,#FF9DB0 60%,#C98B7B);clip-path:polygon(100% 10%,60% 0,20% 18%,0 50%,22% 46%,8% 74%,34% 62%,30% 92%,62% 70%,100% 60%)}'
    + '.avf[data-set=lg_grandmaster] b::before{left:-8%;transform:translate(-50%,-50%) scaleX(-1)}.avf[data-set=lg_grandmaster] b::after{left:108%;transform:translate(-50%,-50%)}'
    + '.avf[data-set=lg_grandmaster]::after{left:50%;top:-2%;width:calc(5px*var(--k));height:calc(5px*var(--k));border-radius:50%;transform:translate(-50%,-50%);background:#FFD3B0;box-shadow:0 0 calc(5px*var(--k)) calc(2px*var(--k)) rgba(255,120,100,.8);animation:avfBlink 1.8s ease-in-out infinite}',
  lg_challenger: '.avf[data-set=lg_challenger]{--fw:calc(4.4px*var(--k));--fb:conic-gradient(#7CF2FF,#B9A6FF 25%,#7CFFD4 50%,#FFB3EE 70%,#7CF2FF);box-shadow:0 0 calc(10px*var(--k)) calc(2px*var(--k)) rgba(124,242,255,.6);animation:lgHue 4s ease-in-out infinite}'
    + '.avf[data-set=lg_challenger]::before{animation:avfSpin 4s linear infinite}.avf[data-set=lg_challenger] b{inset:calc(-4px*var(--k));animation:avfSpin 6s linear infinite reverse}'
    + '.avf[data-set=lg_challenger] b::before{left:50%;top:0;width:calc(7px*var(--k));height:calc(7px*var(--k));transform:translate(-50%,-50%);background:radial-gradient(circle,#FFFFFF 30%,#7CF2FF);clip-path:polygon(50% 0,61% 39%,100% 50%,61% 61%,50% 100%,39% 61%,0 50%,39% 39%);filter:drop-shadow(0 0 2px #7CF2FF)}'
    + '.avf[data-set=lg_challenger] b::after{left:50%;top:100%;width:calc(5px*var(--k));height:calc(5px*var(--k));border-radius:50%;transform:translate(-50%,-50%);background:#E6DDFF;box-shadow:0 0 calc(4px*var(--k)) #B9A6FF}'
    + '.avf[data-set=lg_challenger]::after{left:86%;top:12%;width:calc(10px*var(--k));height:calc(10px*var(--k));transform:translate(-50%,-50%);background:radial-gradient(circle,#FFFFFF 20%,#B9F8FF);clip-path:polygon(50% 0,58% 42%,100% 50%,58% 58%,50% 100%,42% 58%,0 50%,42% 42%);animation:avfTw 1.8s ease-in-out infinite}',
};
// 카드에 붙는 움직이는 장식: 빛이 훑기(골드 이상) · 둘레 빛(플래티넘 이상) · 반짝이는 별 · 불씨와 물결(그랜드마스터) · 오로라와 유성(챌린저)
const SHEEN = { lg_gold: [5.2, 0.45, 'rgba(255,240,190,'], lg_platinum: [4.2, 0.55, 'rgba(255,255,255,'], lg_diamond: [3.8, 0.5, 'rgba(230,220,255,'], lg_master: [3.2, 0.6, 'rgba(255,240,190,'], lg_grandmaster: [3.4, 0.45, 'rgba(255,214,200,'], lg_challenger: [3, 0.4, 'rgba(200,250,255,'] };
function cardCss(id) {
  const L = lgOf(id), d = '.card.dk-' + id; // .card 를 붙여 기본 카드(.card)의 색보다 앞서게 한다 (이 스타일은 본 스타일보다 먼저 놓일 수 있다)
  let css = d + '{' + CARD[id] + '}' + d + '.fl .cf::before{background:' + L.flash + '}';
  const sh = SHEEN[id];
  if (sh) css += d + ' .cf.back::after' + (L.lv >= 4 ? ',' + d + ' .cf.front::after' : '') + '{content:"";position:absolute;inset:-10% -70%;background:linear-gradient(105deg,transparent 42%,' + sh[2] + (sh[1] * 0.6) + ') 48%,' + sh[2] + sh[1] + ') 50%,' + sh[2] + (sh[1] * 0.6) + ') 52%,transparent 58%);transform:translateX(-62%);animation:sheen ' + sh[0] + 's ease-in-out infinite;pointer-events:none}'
    + (L.lv >= 4 ? d + ' .cf.front::after{opacity:.45;animation-duration:' + (sh[0] * 1.6) + 's}' : '') + d + '.sh .cf::after{animation:sheen1 .75s ease-out 1}';
  if (L.glow) css += d + ' .cf{box-shadow:0 0 0 1.5px var(--ce),0 0 ' + (6 + L.lv * 1.6) + 'px ' + (L.lv >= 5 ? 2 : 1) + 'px ' + L.glow + '}' + d + ' .cf.back{box-shadow:0 0 0 1.5px var(--cbe),0 0 ' + (7 + L.lv * 1.8) + 'px ' + (L.lv >= 5 ? 2 : 1) + 'px ' + L.glow + '}'
    + d + '.deck .back{box-shadow:0 0 0 1.5px var(--cbe),0 5px 0 0 var(--cbs),0 5px 0 1.5px var(--cbe),0 0 ' + (10 + L.lv * 2) + 'px 2px ' + L.glow + '}';
  if (TW[id]) css += d + ' .tw{position:absolute;clip-path:polygon(50% 0,58% 42%,100% 50%,58% 58%,50% 100%,42% 58%,0 50%,42% 42%);animation:tw ' + (2.6 - L.lv * 0.1).toFixed(2) + 's ease-in-out infinite;pointer-events:none;z-index:1}' + twCss(id);
  return css;
}
const chipCss = (id) => CHIPS[id].map(([c, m, dd, o, r, t], i) => '.chip.ck-' + id + '.t' + i + '{--c:' + c + ';--m:' + m + ';--d:' + dd + ';--o:' + o + ';--r:' + r + ';--t:' + t + (i === 4 ? ';--p:45deg' : '') + '}').join('')
  + '.chip.chip.ck-' + id + '::before{width:18px;height:18px;opacity:' + (lgOf(id).lv >= 2 ? 1 : 0.55) + ';background:' + SYM[id][1] + ';clip-path:path("' + SYM[id][0] + '")}'
  + '.chip.chip.ck-' + id + '.n::before{opacity:.3}'; // 금액이 적힌 칩은 표시를 흐리게 해서 숫자가 읽히게
const GLOWCHIP = {
  lg_gold: '.ck-lg_gold.t4{box-shadow:0 0 0 1px #000,0 0 0 2.5px #F7CF52,0 6px 0 0 var(--d),0 6px 0 2.5px #8A5A00,0 0 10px 2px rgba(255,214,102,.55)}',
  lg_platinum: '.ck-lg_platinum.t3,.ck-lg_platinum.t4{box-shadow:0 0 0 1px var(--o),0 6px 0 0 var(--d),0 6px 0 1px var(--o),0 0 9px 1px rgba(169,192,245,.55)}',
  lg_diamond: '.ck-lg_diamond.t3{box-shadow:0 0 0 1px var(--o),0 6px 0 0 var(--d),0 6px 0 1px var(--o),0 0 9px 1px rgba(166,236,255,.5)}.ck-lg_diamond.t4{box-shadow:0 0 0 1px #000,0 0 0 2.5px #8FDBF7,0 6px 0 0 var(--d),0 6px 0 2.5px #3A2380,0 0 14px 3px rgba(185,166,255,.6)}',
  lg_master: '.ck-lg_master.t3{box-shadow:0 0 0 1px var(--o),0 6px 0 0 var(--d),0 6px 0 1px var(--o),0 0 9px 1px rgba(233,200,102,.5)}.ck-lg_master.t4{box-shadow:0 0 0 1px #000,0 0 0 2.5px #111114,0 0 0 3.5px #E9C866,0 6px 0 0 var(--d),0 6px 0 3.5px #5A3A08,0 0 16px 4px rgba(233,200,102,.7)}',
  lg_grandmaster: '.ck-lg_grandmaster.t3{box-shadow:0 0 0 1px var(--o),0 6px 0 0 var(--d),0 6px 0 1px var(--o),0 0 9px 1px rgba(255,140,160,.5)}.ck-lg_grandmaster.t4{box-shadow:0 0 0 1px #000,0 0 0 2.5px #C98B7B,0 6px 0 0 var(--d),0 6px 0 2.5px #4A0E1E,0 0 15px 3px rgba(255,120,150,.65)}',
  lg_challenger: '.ck-lg_challenger.t3{box-shadow:0 0 0 1px var(--o),0 6px 0 0 var(--d),0 6px 0 1px var(--o),0 0 10px 2px rgba(124,242,255,.5)}.ck-lg_challenger.t4{box-shadow:0 0 0 1px #000,0 0 0 2.5px #7CF2FF,0 6px 0 0 var(--d),0 6px 0 2.5px #3A3FB8,0 0 16px 4px rgba(124,242,255,.6),0 0 26px 6px rgba(185,166,255,.35);animation:lgChipHue 4s ease-in-out infinite}',
};

// 리그 세트의 스타일 한 덩어리 (decks.js 가 처음 불릴 때 한 번 붙인다)
export const LG_CSS = LG.map((L) => cardCss(L.id) + chipCss(L.id) + (GLOWCHIP[L.id] || '') + FRAME[L.id]).join('')
  // 그랜드마스터: 가운데서 퍼지는 물결과 날아오르는 불씨
  + '.dk-lg_grandmaster .rp{position:absolute;left:50%;top:50%;width:60%;aspect-ratio:1;margin:-30% 0 0 -30%;border-radius:50%;border:1.5px solid rgba(255,190,200,.55);animation:lgRp 2.8s ease-out infinite;pointer-events:none}'
  // 불씨: 카드 높이만 한 투명한 띠를 띠 높이의 % 로 올려서, 카드 크기와 상관없이 카드 위까지 날아오르게 한다
  + '.dk-lg_grandmaster .em{position:absolute;left:22%;top:0;width:8%;height:100%;animation:lgEm 2.6s ease-in infinite;pointer-events:none;z-index:1}'
  + '.dk-lg_grandmaster .em::after{content:"";position:absolute;left:50%;bottom:4%;width:4px;height:4px;margin-left:-2px;border-radius:50%;background:#FFD3B0;box-shadow:0 0 5px 2px rgba(255,110,90,.8)}'
  + '.dk-lg_grandmaster .em.e2{left:44%;animation-delay:.9s;animation-duration:3.1s}.dk-lg_grandmaster .em.e3{left:66%;animation-delay:1.6s}.dk-lg_grandmaster .em.e4{left:82%;animation-delay:.4s;animation-duration:2.9s}'
  + '.dk-lg_grandmaster .front .em{left:80%}.dk-lg_grandmaster .front .em::after{background:#FFB3A0}'
  + '@keyframes lgRp{0%{transform:scale(.25);opacity:.9}100%{transform:scale(1.9);opacity:0}}'
  + '@keyframes lgEm{0%{transform:translate(0,0);opacity:0}15%{opacity:1}100%{transform:translate(40%,-82%);opacity:0}}'
  // 챌린저: 흐르는 오로라, 지나가는 유성, 하늘빛 ↔ 보랏빛으로 바뀌는 둘레 빛
  + '.dk-lg_challenger .au{position:absolute;inset:-30% -80%;background:linear-gradient(100deg,transparent 32%,rgba(80,255,210,.26) 42%,rgba(150,110,255,.3) 52%,rgba(124,242,255,.22) 60%,transparent 72%);animation:lgAu 7s ease-in-out infinite alternate;pointer-events:none}'
  // 유성: 카드 크기에 맞춘 상자(.ss)를 상자 크기의 % 로 옮기고, 꼬리(::after)는 그 방향으로 눕혀 둔다
  + '.dk-lg_challenger .ss{position:absolute;left:34%;top:4%;width:60%;height:45%;animation:lgSs 4.2s ease-in infinite;pointer-events:none;z-index:1}'
  + '.dk-lg_challenger .ss::after{content:"";position:absolute;right:0;top:0;width:70%;height:1.6px;border-radius:2px;background:linear-gradient(90deg,transparent,rgba(185,248,255,.7) 60%,#FFFFFF);transform-origin:100% 50%;transform:rotate(133deg)}'
  + '.card.dk-lg_challenger .cf.front{box-shadow:0 0 0 1.5px #7CF2FF,0 0 14px 2px rgba(124,242,255,.5),0 0 24px 4px rgba(185,166,255,.3)}'
  + '.card.dk-lg_challenger .cf.back{box-shadow:0 0 0 1.5px var(--cbe),0 0 18px 2px rgba(124,242,255,.6),0 0 30px 5px rgba(185,166,255,.35)}'
  + '@keyframes lgAu{from{transform:translateX(-14%) skewX(-8deg)}to{transform:translateX(14%) skewX(8deg)}}'
  + '@keyframes lgSs{0%,62%{transform:translate(0,0);opacity:0}67%{opacity:1}84%{transform:translate(-60%,60%);opacity:0}100%{opacity:0}}'
  + '@keyframes lgHue{0%,100%{box-shadow:0 0 calc(10px*var(--k)) calc(2px*var(--k)) rgba(124,242,255,.6)}50%{box-shadow:0 0 calc(10px*var(--k)) calc(2px*var(--k)) rgba(185,166,255,.7)}}'
  + '@keyframes lgChipHue{0%,100%{filter:none}50%{filter:hue-rotate(40deg)}}'
  // 리그 세트의 이펙트 조각: 번뜩이는 별빛 · 불씨 · 유성
  + '.fx-glint{width:30px;height:30px;margin:-15px 0 0 -15px;background:radial-gradient(circle,#fff 18%,var(--c) 40%,transparent 70%);clip-path:polygon(50% 0,55% 45%,100% 50%,55% 55%,50% 100%,45% 55%,0 50%,45% 45%)}'
  + '.fx-ember{width:6px;height:6px;margin:-3px 0 0 -3px;border-radius:50%;background:#FFE3C8;box-shadow:0 0 6px 3px var(--c)}'
  // 빛살: 그랜드마스터는 장밋빛, 챌린저는 하늘빛·보랏빛 (마스터는 기본 금빛 .fx-rays)
  + '.fx-raysR,.fx-raysC{width:100px;height:100px;margin:-50px 0 0 -50px}'
  + '.fx-raysR::before,.fx-raysC::before{content:"";position:absolute;inset:0;border-radius:50%;-webkit-mask:radial-gradient(circle,#000 18%,rgba(0,0,0,.6) 42%,transparent 70%);mask:radial-gradient(circle,#000 18%,rgba(0,0,0,.6) 42%,transparent 70%);animation:turn 5s linear infinite}'
  + '.fx-raysR::after,.fx-raysC::after{content:"";position:absolute;inset:0;border-radius:50%}'
  + '.fx-raysR::before{background:repeating-conic-gradient(from 0deg,rgba(255,170,160,.85) 0 7deg,rgba(255,170,160,0) 9deg 22.5deg)}.fx-raysR::after{background:radial-gradient(circle,rgba(255,236,228,.95),rgba(255,140,150,.45) 26%,transparent 52%)}'
  + '.fx-raysC::before{background:repeating-conic-gradient(from 0deg,rgba(150,240,255,.85) 0 6deg,rgba(150,240,255,0) 8deg 15deg,rgba(195,176,255,.8) 15deg 21deg,rgba(195,176,255,0) 23deg 30deg);animation-duration:3.6s}.fx-raysC::after{background:radial-gradient(circle,rgba(240,252,255,.95),rgba(124,242,255,.45) 26%,transparent 52%)}'
  + '.fx-meteor{width:60px;height:2.5px;margin:-1.25px 0 0 -60px;border-radius:2px;transform-origin:100% 50%;background:linear-gradient(90deg,transparent,var(--c) 70%,#fff);box-shadow:0 0 6px var(--c)}';
