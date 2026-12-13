// 캐릭터 목록. 값은 골드(게임 재화)이고, 서버와 화면이 같은 목록을 쓴다.
// luck: 시작 패를 두 벌 받아 좋은 쪽을 갖는 판의 비율(최대 10%). 화면에는 캐릭터별 숫자를 보여 주지 않고,
// 상점에 "비싼 캐릭터일수록 카드 운이 아주 조금 좋아진다"는 안내만 둔다. AI 에게는 적용하지 않는다.
export const SKINS = [
  { id: 'potato', name: '감자', price: 0, luck: 0 },
  { id: 'cat', name: '고양이', price: 2000, luck: 0.01 },
  { id: 'dog', name: '강아지', price: 2000, luck: 0.01 },
  { id: 'bear', name: '곰', price: 8000, luck: 0.02 },
  { id: 'rabbit', name: '토끼', price: 8000, luck: 0.02 },
  { id: 'chick', name: '병아리', price: 30000, luck: 0.03 },
  { id: 'frog', name: '개구리', price: 30000, luck: 0.03 },
  { id: 'fox', name: '여우', price: 100000, luck: 0.05 },
  { id: 'panda', name: '판다', price: 400000, luck: 0.06 },
  { id: 'penguin', name: '펭귄', price: 400000, luck: 0.06 },
  { id: 'ghost', name: '유령', price: 1500000, luck: 0.08 },
  { id: 'robot', name: '로봇', price: 6000000, luck: 0.1 },
];
export const skinOf = (id) => SKINS.find((s) => s.id === id) || SKINS[0];

// 세트(카드 스킨 + 칩 + 효과). 내가 든 패·칩·효과는 모두에게 내 세트로 보이고, 테이블 가운데 카드(덱·보드)는 각자 자기 세트로 보인다.
// 그림과 움직임은 src/client/decks.js, 효과는 src/client/sets.js 에 있다 (리그 세트의 색과 그림은 src/client/league-look.js).
// 화면의 순서도 이 순서다: 기본 → 리그 세트(브론즈 … 챌린저) → 상점 세트(값 순서) → 왕관.
// price: 세트 값은 자수정이다 (캐릭터는 골드). 리그에 오를 때마다 자수정을 받고, 자수정 리그에서 따기도 한다.
// top: 팔지 않는 세트. 왕관은 랭킹 1등(관리자 제외)만 쓸 수 있고, 1등이 바뀌면 새 1등에게 넘어간다. 관리자는 모든 세트와 캐릭터를 늘 쓸 수 있다.
// league: 리그 세트. 그 리그에 오르면 받는다(팔지 않는다). 리그가 높을수록 훨씬 화려하다.
// luck: 세트의 카드 운. 캐릭터의 운에 더한다(캐릭터보다 훨씬 작다, 최대 2.5%). 자수정 값이 비쌀수록, 높은 리그 세트일수록 크다.
//       상점에는 숫자 대신 "아주 조금"이라는 안내만 둔다.
export const DECKS = [
  { id: 'classic', name: '기본', price: 0, luck: 0, desc: '군더더기 없는 기본 카드예요.' },
  { id: 'lg_bronze', name: '브론즈', price: 0, league: 0, luck: 0.003, desc: '브론즈 리그에서 받는 세트예요. 담백한 청동빛 카드예요.' },
  { id: 'lg_silver', name: '실버', price: 0, league: 1, luck: 0.006, desc: '실버 리그에 오르면 받아요. 은빛 결이 살짝 빛나요.' },
  { id: 'lg_gold', name: '골드', price: 0, league: 2, luck: 0.009, desc: '골드 리그에 오르면 받아요. 금박 위로 빛이 훑고 지나가요.' },
  { id: 'lg_platinum', name: '플래티넘', price: 0, league: 3, luck: 0.012, desc: '플래티넘 리그에 오르면 받아요. 백금 결 위에 별빛이 번뜩여요.' },
  { id: 'lg_diamond', name: '다이아', price: 0, league: 4, luck: 0.015, desc: '다이아 리그에 오르면 받아요. 보석 면이 무지갯빛으로 반짝여요.' },
  { id: 'lg_master', name: '마스터', price: 0, league: 5, luck: 0.018, desc: '마스터 리그에 오르면 받아요. 검은 바탕에 금빛 햇살이 퍼져요.' },
  { id: 'lg_grandmaster', name: '그랜드마스터', price: 0, league: 6, luck: 0.021, desc: '그랜드마스터 리그에 오르면 받아요. 석류빛 물결 위로 불씨가 날아올라요.' },
  { id: 'lg_challenger', name: '챌린저', price: 0, league: 7, luck: 0.025, desc: '챌린저 리그에 오르면 받아요. 별이 뜬 밤하늘에 오로라가 흐르고 유성이 지나가요.' },
  { id: 'crane', name: '종이학', price: 30, luck: 0.004, desc: '종이처럼 팔랑이며 내려앉아요.' },
  { id: 'frost', name: '눈꽃', price: 60, luck: 0.006, desc: '얼음 위를 미끄러지듯 들어와요.' },
  { id: 'cherry', name: '체리', price: 90, luck: 0.008, desc: '은빛 카드에 빨간 체리가 톡 튀어요. 걸 때마다 체리가 굴러요.' },
  { id: 'firefly', name: '반딧불', price: 120, luck: 0.01, desc: '둥실 떠서 불빛을 남겨요.' },
  { id: 'bolt', name: '번개', price: 200, luck: 0.012, desc: '지그재그로 번쩍 꽂혀요.' },
  { id: 'gear', name: '톱니바퀴', price: 300, luck: 0.014, desc: '똑딱똑딱 돌다가 철컥 맞물려요.' },
  { id: 'engrave', name: '판화', price: 450, luck: 0.017, desc: '검은 바탕에 은빛 판화 무늬가 새겨져 있어요. 내려앉을 때 무늬가 물결처럼 퍼지고, 이기면 붉은 인장이 찍혀요.' },
  { id: 'najeon', name: '자개', price: 600, luck: 0.019, desc: '검은 옻칠 위로 자개 빛이 흘러요.' },
  { id: 'opera', name: '오페라', price: 750, luck: 0.02, desc: '버건디 벨벳 커튼이 드리운 금빛 무대예요. 내려앉을 때 장미 꽃잎이 날리고, 이기면 커튼이 열리며 조명이 쏟아져요.' },
  { id: 'skull', name: '수정 해골', price: 900, luck: 0.022, desc: '분홍·보라·파랑 다면체로 깎은 해골이에요. 접으면 수정 조각으로 부서져요.' },
  { id: 'hole', name: '블랙홀', price: 1200, luck: 0.025, desc: '가운데가 뚫려 있고, 고리가 계속 돌아요.' },
  { id: 'phoenix', name: '불사조', price: 1200, luck: 0.025, desc: '불길 위로 금빛 불사조가 날개를 펼친 세트예요. 카드는 불씨를 끌며 날아오고, 접으면 불타 재가 되고, 이기면 불사조가 날개를 펼치며 떠올라요.' },
  { id: 'gun', name: '리볼버', price: 1200, luck: 0.025, desc: '강철 과녁 한가운데를 총알이 꿰뚫은 세트예요. 카드 앞뒤가 정말 뚫려 있어요. 접으면 총에 맞고, 올인하면 탄창이 돌다 한 발, 이기면 총알이 연달아 박혀요.' },
  { id: 'crown', name: '왕관', price: 0, top: true, luck: 0.025, desc: '랭킹 1등만 쓰는 세트예요. 1등이 바뀌면 새 1등에게 넘어가요.' },
];
export const CROWN = 'crown';
export const forSale = (d) => !d.top && d.league == null;
export const deckOf = (id) => DECKS.find((d) => d.id === id) || DECKS[0];
// 상점에서 자수정으로 파는 세트 (값 순서). AI 가 고르는 세트도 이 목록에서 고른다.
export const SHOP_DECKS = DECKS.filter(forSale).filter((d) => d.price > 0).map((d) => d.id);
// 리그 세트: 오른 리그(한 번 오르면 내려가지 않는다)까지의 세트를 모두 가진다
export const leagueDeck = (league) => DECKS.find((d) => d.league === (Number(league) | 0)) || null;
export const leagueDecks = (league) => DECKS.filter((d) => d.league != null && d.league <= (Number(league) | 0)).map((d) => d.id);
// 가진 세트 목록: 산 세트(bought) + 오른 리그까지의 리그 세트 (+ extra). 늘 DECKS 순서(기본 → 리그 → 상점 → 왕관)로 돌려준다.
export function ownedDecks(bought, league, extra) {
  const has = new Set(['classic', ...(bought || []).filter((id) => { const d = DECKS.find((x) => x.id === id); return d && d.league == null && !d.top; }), ...leagueDecks(league), ...(extra || [])]);
  return DECKS.filter((d) => has.has(d.id)).map((d) => d.id);
}
// 고른 세트를 지금 쓸 수 있는지: 리그 세트는 그 리그에 올라 있어야 한다 (처음부터 다시 하면 리그가 0 으로 돌아간다)
export const canWearDeck = (id, league) => { const d = DECKS.find((x) => x.id === id); return !!d && (d.league == null || d.league <= (Number(league) | 0)); };
// 카드 운: 캐릭터의 운 + 세트의 운 (사람에게만)
export const luckOf = (skin, deck) => skinOf(skin).luck + (DECKS.find((d) => d.id === deck) || DECKS[0]).luck;
