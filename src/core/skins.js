// 캐릭터 목록. 값은 골드(게임 재화)이고, 서버와 화면이 같은 목록을 쓴다.
// luck: 시작 패를 두 벌 받아 좋은 쪽을 갖는 판의 비율(최대 10%). 화면에는 캐릭터별 숫자를 보여 주지 않고,
// 상점에 "비싼 캐릭터일수록 카드 운이 아주 조금 좋아진다"는 안내만 둔다. AI 에게는 적용하지 않는다.
export const SKINS = [
  { id: 'potato', name: '감자', price: 0, luck: 0 },
  { id: 'cat', name: '고양이', price: 20000, luck: 0.01 },
  { id: 'dog', name: '강아지', price: 20000, luck: 0.01 },
  { id: 'bear', name: '곰', price: 80000, luck: 0.02 },
  { id: 'rabbit', name: '토끼', price: 80000, luck: 0.02 },
  { id: 'chick', name: '병아리', price: 300000, luck: 0.03 },
  { id: 'frog', name: '개구리', price: 300000, luck: 0.03 },
  { id: 'fox', name: '여우', price: 1000000, luck: 0.05 },
  { id: 'panda', name: '판다', price: 4000000, luck: 0.06 },
  { id: 'penguin', name: '펭귄', price: 4000000, luck: 0.06 },
  { id: 'ghost', name: '유령', price: 15000000, luck: 0.08 },
  { id: 'robot', name: '로봇', price: 60000000, luck: 0.1 },
];
export const skinOf = (id) => SKINS.find((s) => s.id === id) || SKINS[0];

// 카드 스킨. 산 사람의 화면에서만 카드 그림과 움직임·이펙트·소리가 바뀐다 (다른 사람 화면에는 영향이 없다).
// 그림과 움직임은 src/client/decks.js 에 있다.
export const DECKS = [
  { id: 'classic', name: '기본', price: 0, desc: '군더더기 없는 기본 카드예요.' },
  { id: 'crane', name: '종이학', price: 30000, desc: '종이처럼 팔랑이며 내려앉아요.' },
  { id: 'frost', name: '눈꽃', price: 100000, desc: '얼음 위를 미끄러지듯 들어와요.' },
  { id: 'firefly', name: '반딧불', price: 400000, desc: '둥실 떠서 불빛을 남겨요.' },
  { id: 'bolt', name: '번개', price: 1500000, desc: '지그재그로 번쩍 꽂혀요.' },
  { id: 'gear', name: '톱니바퀴', price: 4000000, desc: '똑딱똑딱 돌다가 철컥 맞물려요.' },
  { id: 'najeon', name: '자개', price: 12000000, desc: '검은 옻칠 위로 자개 빛이 흘러요.' },
  { id: 'hole', name: '블랙홀', price: 40000000, desc: '가운데가 뚫려 있고, 고리가 계속 돌아요.' },
];
export const deckOf = (id) => DECKS.find((d) => d.id === id) || DECKS[0];
