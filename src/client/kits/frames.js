// 세트의 캐릭터 테두리는 가는 동그란 고리와 그 움직임(돌기·고리를 따라 도는 것)만 둔다 (2026-12-16 사용자).
//  · "세트 테두리는 좋은데 동그란 테두리 효과만 남겨줘. 불사조는 이상한 날개 꼬리 달지 말고 불 효과, 다른 카드들도"
//  · "전체적으로 테두리가 너무 눈에 띄어서 신경 쓰여, 전부 간략화해 줘. 월광 같은 건 지금이 예뻐"
//  · "검은 테두리로 감싸진 사람은 자기 시간이 남은 걸 확인을 못 해"
// 그림 고리는 tools/art/thinring.py 로 가늘게 다듬었다(월광은 그대로). 고리 밖으로 붙던 장식과 둘레 빛(box-shadow)은 뺀다.
// 차례인 자리는 테두리를 옅게 해서 남은 시간 고리(.tring)가 어떤 테두리 위에서도 보이게 한다.
// 다른 묶음이 넣은 테두리 장식을 덮어써야 해서 kits/index.js 에서 가장 나중에 불러 온다.
import { kitCss } from './kit.js';

const NOT_MOON = '.avf[data-set]:not([data-set=moon])';
kitCss('frames', () => ''
  + '.avf[data-set]::after{display:none!important}'
  + '.avf[data-set] b::before,.avf[data-set] b::after{display:none!important}'
  + '.avf[data-set=frost] b{display:none!important}' // 눈꽃: b 가 반짝이 별이었다
  + '.avf[data-set=phoenix]::before{display:none!important}' // 불사조: 날개 편 새 그림은 빼고 불 고리만 (불 고리는 돌면서 일렁인다)
  + '.avf[data-set=phoenix] b{animation:avfSpin 7s linear infinite,pxRing 1.7s ease-in-out infinite!important}'
  + '@keyframes pxRing{0%,100%{filter:brightness(1)}50%{filter:brightness(1.22)}}'
  // 고리를 따라 도는 것은 고리의 움직임이라 남긴다: 월광의 넋, 챌린저의 별
  + '.avf[data-set=moon] b::before,.avf[data-set=lg_challenger] b::before{display:block!important}'
  // 둘레 빛을 빼고, 색 고리(리그·왕관·종이학·눈꽃)는 가늘게
  + NOT_MOON + '{box-shadow:none!important;--fw:calc(2.2px*var(--k))!important}'
  // 차례인 자리: 테두리를 옅게, 남은 시간 고리는 바탕색 테를 둘러 어떤 테두리 위에서도 또렷하게
  + '.seat.timed .avf{opacity:.32}'
  + '.tring{filter:drop-shadow(0 0 calc(1.2px*var(--k)) var(--surface)) drop-shadow(0 0 calc(.6px*var(--k)) var(--surface))}');
