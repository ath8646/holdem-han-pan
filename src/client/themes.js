// 리그마다 다른 테이블: 펠트 색과 무늬, 레일(테두리) 색과 징, 안쪽 선, 가운데 문양. 화면의 나머지는 무채색 그대로 둔다.
// 홈의 점도 지금 고른 리그의 테이블 색을 따른다(점이 그 테이블로 펼쳐진다).
import { LEAGUES } from '../core/leagues.js';

const W = 'rgba(255,255,255,';
const LIGHT = (a) => 'radial-gradient(ellipse 75% 60% at 50% 42%,' + W + a + '),transparent 72%)'; // 가운데를 살짝 밝힌다
const WEDGE = W + '.085)';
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
];

// 가운데 문양 (선으로만 그린다): 갈매기 하나 → 원 안의 둘 → 두 겹 원 안의 셋 → 나침반 별 → 육각 안의 보석 → 월계수를 두른 왕관
const TICKS = Array.from({ length: 8 }, (_, i) => '<path transform="rotate(' + i * 45 + ' 32 32)" d="M32 3v5"/>').join('');
const MARKS = [
  '<path d="M17 41l15-15 15 15"/>',
  '<circle cx="32" cy="32" r="28"/><path d="M19 35l13-13 13 13M19 46l13-13 13 13"/>',
  '<circle cx="32" cy="32" r="29"/><circle cx="32" cy="32" r="25" stroke-width="1"/><path d="M20 30l12-11 12 11M20 38l12-11 12 11M20 46l12-11 12 11"/>',
  '<circle cx="32" cy="32" r="24"/>' + TICKS + '<path d="M32 13l4.800 14.200L51 32l-14.200 4.800L32 51l-4.800-14.200L13 32l14.200-4.800z"/>',
  '<path d="M32 2l26 15v30L32 62 6 47V17z"/><path d="M22 21h20l8 9-18 22-18-22z"/><path d="M14 30h36M27 21l-4 9 9 22 9-22-4-9"/>',
  '<path d="M17 43l-3-19 11 8 7-13 7 13 11-8-3 19z"/><path d="M18 49h28"/><path d="M9 18C4 33 10 50 25 59M55 18c5 15-1 32-16 41"/><path d="M7 30l6 1M9 41l6-1M15 51l5-3M57 30l-6 1M55 41l-6-1M49 51l-5-3"/><circle cx="32" cy="9" r="1.600" fill="currentColor"/>',
];
export const mark = (i) => '<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linejoin="round" stroke-linecap="round">' + (MARKS[i] || MARKS[0]) + '</svg>';
// 목록에 쓰는 작은 테이블 표시 (펠트 색 원 + 레일 색 테두리)
export const swatch = (i) => { const t = THEMES[i] || THEMES[0]; return '<i class="sw" style="background:' + t.felt + ';box-shadow:0 0 0 1.5px ' + t.hi + ',0 0 0 4px ' + t.rail + '"></i>'; };

// 점을 칠하는 데 드는 색만 (첫 화면을 그리기 전에 <head> 의 스크립트가 이 값으로 점을 칠한다)
export const paintOf = (i) => { const t = THEMES[i] || THEMES[0]; return { '--accent': t.felt, '--on-accent': t.on, '--rail': t.rail, '--rail-hi': t.hi }; };

export function applyTheme(i) {
  const t = THEMES[i] || THEMES[0], r = document.documentElement;
  const set = (k, v) => r.style.setProperty(k, v);
  set('--accent', t.felt); set('--on-accent', t.on); set('--rail', t.rail); set('--rail-hi', t.hi);
  set('--felt-line', t.line); set('--felt-line2', t.line2); set('--ls1', t.ls1); set('--ls2', t.ls2);
  set('--felt-tex', t.tex); set('--felt-mark', t.mark); set('--chip-hi', t.chip); set('--stud', t.stud);
  r.dataset.league = LEAGUES[i] ? LEAGUES[i].id : LEAGUES[0].id;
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
