// 리그마다 다른 테이블: 펠트 색과 무늬, 레일(테두리) 색과 징, 안쪽 선, 가운데 문양.
// 화면의 나머지(바탕·면·글자색과 은은한 무늬)도 고른 리그를 따른다: index.html 의 html[data-league=…] 규칙 (사용자: "너무 하얀색만 있다").
// 홈의 점도 지금 고른 리그의 테이블 색을 따른다(점이 그 테이블로 펼쳐진다). 자수정 리그(8~10)는 늘 어두운 보랏빛 수정 화면이다.
import { LEAGUES } from '../core/leagues.js';

const W = 'rgba(255,255,255,';
const LIGHT = (a) => 'radial-gradient(ellipse 75% 60% at 50% 42%,' + W + a + '),transparent 72%)'; // 가운데를 살짝 밝힌다
const WEDGE = W + '.085)';
// 챌린저 펠트의 별: 자리를 정해 둔 작은 빛 점들 (크기와 밝기를 섞는다)
const starsAt = (list) => list.map(([x, y, r, a]) => 'radial-gradient(circle at ' + x + '% ' + y + '%,rgba(255,255,255,' + a + ') 0 ' + r + 'px,transparent ' + (r + 1.2) + 'px),').join('');
const STARS = [[8, 18, 1.2, .9], [17, 72, 1, .7], [24, 34, 1.4, .8], [31, 86, 1, .6], [39, 12, 1, .7], [46, 63, 1.3, .85], [55, 26, 1, .6], [61, 80, 1.2, .75],
  [68, 44, 1, .65], [74, 14, 1.4, .9], [82, 66, 1, .7], [89, 30, 1.2, .8], [93, 84, 1, .6], [13, 50, 1, .55], [50, 46, .9, .5], [78, 90, 1, .55]]
  .map(([x, y, r, a]) => 'radial-gradient(circle at ' + x + '% ' + y + '%,rgba(255,255,255,' + a + ') 0 ' + r + 'px,transparent ' + (r + 1.2) + 'px),').join('');
// tex: 펠트 무늬 · ls1·ls2: 안쪽 선 두 줄의 모양 · stud: 레일에 박힌 징의 색(없으면 transparent)
export const THEMES = [
  // 브론즈: 초록 펠트 + 나무 레일. 무늬 없이 깔끔하게.
  { felt: '#00996A', on: '#111114', rail: '#8A5A34', hi: '#C99561', line: 'rgba(17,17,20,.16)', line2: 'transparent', ls1: 'solid', ls2: 'solid', mark: 'rgba(17,17,20,.10)', chip: '#00C386', stud: 'transparent',
    tex: LIGHT('.12') },
  // 실버: 청록 펠트에 가는 사선 줄무늬 + 은빛 레일과 징
  { felt: '#1F7A9C', on: '#FFFFFF', rail: '#9AA3AD', hi: '#E1E5EA', line: W + '.26)', line2: 'transparent', ls1: 'solid', ls2: 'solid', mark: W + '.14)', chip: '#58BEE0', stud: 'rgba(38,50,62,.5)',
    tex: 'repeating-linear-gradient(118deg,' + W + '.05) 0 1.5px,transparent 1.5px 13px),' + LIGHT('.10') },
  // 골드: 와인색 펠트에 마름모 격자 + 금빛 레일과 금 징, 안쪽 선은 실선과 점선
  { felt: '#A3283B', on: '#FFFFFF', rail: '#C9992E', hi: '#F2D57E', line: W + '.28)', line2: W + '.2)', ls1: 'solid', ls2: 'dashed', mark: W + '.14)', chip: '#F2D57E', stud: '#FFF3C4',
    tex: 'repeating-linear-gradient(60deg,' + W + '.055) 0 1px,transparent 1px 22px),repeating-linear-gradient(-60deg,' + W + '.055) 0 1px,transparent 1px 22px),' + LIGHT('.08') },
  // 플래티넘: 남색 펠트에 결이 난 금속 같은 가로줄과 비스듬한 빛 + 백금 레일
  { felt: '#2B4A9B', on: '#FFFFFF', rail: '#C5CDD8', hi: '#F4F6F9', line: W + '.3)', line2: W + '.18)', ls1: 'solid', ls2: 'solid', mark: W + '.15)', chip: '#A9C0F5', stud: 'rgba(30,52,112,.55)',
    tex: 'linear-gradient(118deg,transparent 30%,' + W + '.11) 50%,transparent 70%),repeating-linear-gradient(0deg,' + W + '.04) 0 1px,transparent 1px 6px)' },
  // 다이아: 보라 펠트를 보석처럼 여덟 면으로 깎고 + 얼음빛 레일과 흰 징
  { felt: '#5A3FB0', on: '#FFFFFF', rail: '#7FD0F0', hi: '#D8F3FC', line: W + '.32)', line2: W + '.24)', ls1: 'solid', ls2: 'dotted', mark: W + '.17)', chip: '#8FDBF7', stud: '#FFFFFF',
    tex: 'conic-gradient(from 22.5deg at 50% 50%,' + WEDGE + ' 0 12.5%,transparent 0 25%,' + WEDGE + ' 0 37.5%,transparent 0 50%,' + WEDGE + ' 0 62.5%,transparent 0 75%,' + WEDGE + ' 0 87.5%,transparent 0)' },
  // 마스터: 검은 펠트 가운데에서 퍼지는 금빛 햇살 + 금 레일과 검은 징, 금선 두 줄
  { felt: '#18181B', on: '#FFFFFF', rail: '#D4AF37', hi: '#F5E6A6', line: 'rgba(212,175,55,.6)', line2: 'rgba(212,175,55,.32)', ls1: 'solid', ls2: 'solid', mark: 'rgba(212,175,55,.3)', chip: '#E2C254', stud: 'rgba(24,24,27,.75)',
    tex: 'radial-gradient(ellipse 85% 75% at 50% 50%,transparent 22%,#18181B 80%),repeating-conic-gradient(from 0deg at 50% 50%,rgba(212,175,55,.14) 0 1.5deg,transparent 1.5deg 12deg)' },
  // 그랜드마스터: 깊은 석류빛 펠트에 가운데서 번지는 물결 같은 동심원 + 로즈골드 레일과 루비빛 징, 장밋빛 선은 실선과 점선
  { felt: '#4A0E1E', on: '#FFFFFF', rail: '#C98B7B', hi: '#F6D3C8', line: 'rgba(246,190,180,.5)', line2: 'rgba(246,190,180,.26)', ls1: 'solid', ls2: 'dashed', mark: 'rgba(246,190,180,.32)', chip: '#FF9DB0', stud: '#8E1230',
    tex: 'radial-gradient(ellipse 85% 75% at 50% 50%,transparent 30%,rgba(30,4,12,.55) 85%),repeating-radial-gradient(ellipse at 50% 50%,rgba(255,190,200,.075) 0 1px,transparent 1px 15px),' + LIGHT('.07') },
  // 챌린저: 별이 뿌려진 한밤의 펠트에 오로라가 비스듬히 흐르고 + 은하빛 레일과 흰 징, 하늘빛 실선과 보랏빛 점선
  { felt: '#0B1233', on: '#FFFFFF', rail: '#9FB3FF', hi: '#E8EDFF', line: 'rgba(150,230,255,.5)', line2: 'rgba(190,160,255,.34)', ls1: 'solid', ls2: 'dotted', mark: 'rgba(160,220,255,.32)', chip: '#7CF2FF', stud: '#FFFFFF',
    tex: STARS + 'linear-gradient(160deg,transparent 28%,rgba(80,255,210,.1) 44%,rgba(150,110,255,.12) 58%,transparent 74%),' + LIGHT('.06') },
  // ── 자수정 리그: 펠트가 보랏빛 수정이다 (골드 리그와 한눈에 다르게) ──
  // Geode(원석): 깨 놓은 정동처럼 가운데에서 결정이 뻗고, 바깥은 거친 돌. 짙은 보라 돌 레일 + 연보라 결정 징
  { felt: '#3B1466', on: '#FFFFFF', rail: '#2A0E4A', hi: '#C9A3FF', line: 'rgba(214,180,255,.42)', line2: 'rgba(214,180,255,.22)', ls1: 'solid', ls2: 'dashed', mark: 'rgba(226,200,255,.3)', chip: '#C9A3FF', stud: '#E8D4FF',
    tex: 'radial-gradient(ellipse 80% 70% at 50% 50%,transparent 40%,rgba(18,4,34,.6) 92%),repeating-conic-gradient(from 6deg at 50% 50%,rgba(226,200,255,.13) 0 4deg,rgba(150,90,230,.06) 4deg 11deg,transparent 11deg 20deg),' + LIGHT('.14') },
  // Cathedral(결정의 성당): 기둥처럼 선 결정 + 스테인드글라스 빛, 윤이 나는 자수정 레일과 흰 징, 금빛 안쪽 선
  { felt: '#2E0F57', on: '#FFFFFF', rail: '#6B2FB3', hi: '#E2C8FF', line: 'rgba(255,214,140,.5)', line2: 'rgba(226,200,255,.3)', ls1: 'solid', ls2: 'dotted', mark: 'rgba(255,224,170,.28)', chip: '#E2C8FF', stud: '#FFFFFF',
    tex: 'radial-gradient(ellipse 85% 75% at 50% 50%,transparent 30%,rgba(12,3,28,.55) 90%),repeating-linear-gradient(90deg,rgba(226,200,255,.09) 0 2px,transparent 2px 9px,rgba(180,120,255,.05) 9px 15px,transparent 15px 24px),linear-gradient(180deg,rgba(255,200,120,.1),transparent 40%,rgba(120,200,255,.08)),' + LIGHT('.08') },
  // Empyrean(가장 높은 하늘): 위에서 쏟아지는 빛살과 별, 빛나는 라일락 레일과 금빛 징, 금빛 실선
  { felt: '#1A0B3D', on: '#FFFFFF', rail: '#B48CFF', hi: '#FFF4FF', line: 'rgba(255,226,150,.6)', line2: 'rgba(226,200,255,.36)', ls1: 'solid', ls2: 'solid', mark: 'rgba(255,232,170,.34)', chip: '#FFE29A', stud: '#FFD98A',
    tex: starsAt([[12, 22, 1.1, .8], [22, 70, 1, .6], [34, 30, 1.3, .8], [44, 84, 1, .5], [58, 18, 1.2, .9], [66, 64, 1, .6], [77, 28, 1.3, .8], [88, 74, 1, .6], [93, 40, 1, .7], [6, 56, 1, .5]])
      + 'radial-gradient(ellipse 60% 55% at 50% 50%,rgba(255,236,180,.16),transparent 70%),repeating-conic-gradient(from 0deg at 50% 50%,rgba(255,236,190,.09) 0 2deg,transparent 2deg 15deg)' },
];

// 가운데 문양 (선으로만 그린다): 갈매기 하나 → 원 안의 둘 → 두 겹 원 안의 셋 → 나침반 별 → 육각 안의 보석 → 월계수를 두른 왕관 → 날개 달린 왕관 → 별이 뜬 트로피
const TICKS = Array.from({ length: 8 }, (_, i) => '<path transform="rotate(' + i * 45 + ' 32 32)" d="M32 3v5"/>').join('');
export const MARKS = [
  '<path d="M17 41l15-15 15 15"/>',
  '<circle cx="32" cy="32" r="28"/><path d="M19 35l13-13 13 13M19 46l13-13 13 13"/>',
  '<circle cx="32" cy="32" r="29"/><circle cx="32" cy="32" r="25" stroke-width="1"/><path d="M20 30l12-11 12 11M20 38l12-11 12 11M20 46l12-11 12 11"/>',
  '<circle cx="32" cy="32" r="24"/>' + TICKS + '<path d="M32 13l4.800 14.200L51 32l-14.200 4.800L32 51l-4.800-14.200L13 32l14.200-4.800z"/>',
  '<path d="M32 2l26 15v30L32 62 6 47V17z"/><path d="M22 21h20l8 9-18 22-18-22z"/><path d="M14 30h36M27 21l-4 9 9 22 9-22-4-9"/>',
  '<path d="M17 43l-3-19 11 8 7-13 7 13 11-8-3 19z"/><path d="M18 49h28"/><path d="M9 18C4 33 10 50 25 59M55 18c5 15-1 32-16 41"/><path d="M7 30l6 1M9 41l6-1M15 51l5-3M57 30l-6 1M55 41l-6-1M49 51l-5-3"/><circle cx="32" cy="9" r="1.600" fill="currentColor"/>',
  '<path d="M21 44l-2-17 8 7 5-12 5 12 8-7-2 17z"/><path d="M21 50h22"/><path d="M17 37C10 35 6 30 4 23M17 42C9 42 4 38 1 32M18 47C11 49 6 47 2 42M47 37c7-2 11-7 13-14M47 42c8 0 13-4 16-10M46 47c7 2 12 0 16-5"/><circle cx="32" cy="15" r="1.600" fill="currentColor"/>',
  '<path d="M22 14h20v9c0 8-4 14-10 14s-10-6-10-14z"/><path d="M22 17h-6c0 7 3 11 7 12M42 17h6c0 7-3 11-7 12"/><path d="M32 37v7M26 52h12M28 44h8v8"/><path d="M32 3l1.700 3.500 3.800.500-2.800 2.700.700 3.800-3.400-1.800-3.400 1.800.700-3.800-2.800-2.700 3.800-.500z"/><path d="M9 25l5 1M55 25l-5 1M10 37l5-1M54 37l-5-1"/>',
  // 자수정 리그: 정동(돌 속의 결정 셋) → 결정이 선 성당 창 → 후광과 날개를 단 보석
  '<path d="M9 40C5 26 14 11 30 9c16-2 27 9 26 23-1 15-12 24-26 24C20 56 12 50 9 40z"/><path d="M32 13l6 8v20l-6 5-6-5V21z"/><path d="M26 21h12M32 13v33"/><path d="M19 28l4 5v10l-4 3-4-3V33z"/><path d="M45 28l4 5v10l-4 3-4-3V33z"/>',
  '<path d="M12 58V30C12 17 22 8 32 5c10 3 20 12 20 25v28z"/><path d="M18 58V31c0-9 6-16 14-19 8 3 14 10 14 19v27"/><circle cx="32" cy="27" r="6"/><path d="M32 21v12M26 27h12"/><path d="M32 38l5 6v10l-5 4-5-4V44z"/><path d="M8 58h48"/>',
  '<ellipse cx="32" cy="11" rx="12" ry="3.600"/><path d="M24 24h16l6 8-14 22-14-22z"/><path d="M18 32h28M28 24l-2 8 6 22 6-22-2-8"/><path d="M17 30C11 28 7 23 5 17M17 35C9 35 4 31 2 25M18 40C11 42 6 40 2 35M47 30c6-2 10-7 12-13M47 35c8 0 13-4 15-10M46 40c7 2 12 0 16-5"/><path d="M32 1v4M22 4l2 3M42 4l-2 3"/>',
];
export const mark = (i) => '<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linejoin="round" stroke-linecap="round">' + (MARKS[i] || MARKS[0]) + '</svg>';
// 목록에 쓰는 작은 테이블 표시 (펠트 색 원 + 레일 색 테두리)
export const swatch = (i) => { const t = THEMES[i] || THEMES[0]; return '<i class="sw" style="background:' + t.felt + ';box-shadow:0 0 0 1.5px ' + t.hi + ',0 0 0 4px ' + t.rail + '"></i>'; };

// 점을 칠하는 데 드는 색만 (첫 화면을 그리기 전에 <head> 의 스크립트가 이 값으로 점을 칠한다)
// league: 화면 전체 테마(html[data-league])도 같이 칠한다
export const paintOf = (i) => { const t = THEMES[i] || THEMES[0]; return { '--accent': t.felt, '--on-accent': t.on, '--rail': t.rail, '--rail-hi': t.hi, league: (LEAGUES[i] || LEAGUES[0]).id }; };

export function applyTheme(i) {
  const t = THEMES[i] || THEMES[0], r = document.documentElement;
  const set = (k, v) => r.style.setProperty(k, v);
  set('--accent', t.felt); set('--on-accent', t.on); set('--rail', t.rail); set('--rail-hi', t.hi);
  set('--felt-line', t.line); set('--felt-line2', t.line2); set('--ls1', t.ls1); set('--ls2', t.ls2);
  set('--felt-tex', t.tex); set('--felt-mark', t.mark); set('--chip-hi', t.chip); set('--stud', t.stud);
  r.dataset.league = LEAGUES[i] ? LEAGUES[i].id : LEAGUES[0].id;
  if (LEAGUES[i] && LEAGUES[i].gem) r.dataset.gem = ''; else delete r.dataset.gem; // 자수정 리그: 화면·칩·테이블이 보랏빛 수정으로
  const m = document.getElementById('feltMark');
  if (m) m.innerHTML = mark(i);
}

// 레일 한가운데를 따라 징을 고르게 박는다. w·h = 펠트 크기, k = 화면 배율, round = 가로 화면의 둥근 테이블
export function studs(svg, w, h, k, round) {
  if (!svg || !w || !h) return;
  const off = 5.5 * k, m = 3 * k, W2 = w + off * 2, H2 = h + off * 2, r = Math.min(round ? 9999 : 92 * k + off, W2 / 2, H2 / 2);
  const per = 2 * (W2 - 2 * r) + 2 * (H2 - 2 * r) + 2 * Math.PI * r, n = Math.max(8, Math.round(per / (17 * k)));
  Object.assign(svg.style, { left: -(off + m) + 'px', top: -(off + m) + 'px', width: W2 + m * 2 + 'px', height: H2 + m * 2 + 'px' });
  const rect = svg.firstElementChild;
  for (const [a, v] of [['x', m], ['y', m], ['width', W2], ['height', H2], ['rx', r], ['stroke-width', 2.6 * k], ['stroke-dasharray', '0 ' + (per / n).toFixed(3)]]) rect.setAttribute(a, typeof v === 'number' ? v.toFixed(2) : v);
}
