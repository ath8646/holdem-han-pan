// 1단계 세트 (종이학 30 · 눈꽃 60): 뒷면만 새로 칠한 그림으로 바꾼다 (tools/art/tier1.py). 움직임 · 효과 · 소리는 decks.js · sets.js · sound.js 그대로.
// 값이 가장 싼 단계라 뒷면은 움직이지 않는다 (docs/REMAKE.md 단계표).
import { ART } from '../decks.js';
import { kitCss } from './kit.js';

for (const id of ['crane', 'frost']) {
  const prev = ART[id] || {};
  ART[id] = { back: '', front: prev.front || '' };
}
kitCss('tier1', (u) =>
  '.card.dk-crane{--cb:url("' + u('sets/crane/back.webp') + '") center/100% 100% no-repeat #C8372D}'
  + '.card.dk-frost{--cb:url("' + u('sets/frost/back.webp') + '") center/100% 100% no-repeat #1B5F96}');
