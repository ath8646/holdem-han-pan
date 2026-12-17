// 캐릭터 목록. 값은 골드(게임 재화)이고, 서버와 화면이 같은 목록을 쓴다.
// 캐릭터와 세트는 모습만 바꾼다. 카드나 승패에는 아무 영향이 없다 (2026-12-15 카드 운을 뺐다).
export const SKINS = [
  { id: 'potato', name: '감자', price: 0 },
  { id: 'cat', name: '고양이', price: 2000 },
  { id: 'dog', name: '강아지', price: 2000 },
  { id: 'bear', name: '곰', price: 8000 },
  { id: 'rabbit', name: '토끼', price: 8000 },
  { id: 'chick', name: '병아리', price: 30000 },
  { id: 'frog', name: '개구리', price: 30000 },
  { id: 'fox', name: '여우', price: 100000 },
  { id: 'panda', name: '판다', price: 400000 },
  { id: 'penguin', name: '펭귄', price: 400000 },
  { id: 'ghost', name: '유령', price: 1500000 },
  { id: 'robot', name: '로봇', price: 6000000 },
];
export const skinOf = (id) => SKINS.find((s) => s.id === id) || SKINS[0];

// 세트(카드 스킨 + 칩 + 효과). 내가 든 패·칩·효과는 모두에게 내 세트로 보이고, 테이블 가운데 카드(덱·보드)는 각자 자기 세트로 보인다.
// 그림과 움직임은 src/client/decks.js, 효과는 src/client/sets.js 에 있다 (리그 세트의 색과 그림은 src/client/league-look.js).
// 화면의 순서도 이 순서다: 기본 → 리그 세트(브론즈 … 챌린저) → 상점 세트(값 순서) → 왕관.
// price: 세트 값은 자수정이다 (캐릭터는 골드). 자수정은 리그에 처음 오를 때, 하루의 첫 승리, 판에서 칩을 딸 때(leagues.js 의 winGems) 받는다.
// top: 팔지 않는 세트. 왕관은 랭킹 1등(관리자 제외)만 쓸 수 있고, 1등이 바뀌면 새 1등에게 넘어간다. 관리자는 모든 세트와 캐릭터를 늘 쓸 수 있다.
// league: 리그 세트. 그 리그에 오르면 받는다(팔지 않는다). 리그가 높을수록 훨씬 화려하다.
// since: 상점에 나온 날(한국 시간). 나온 지 두 주 동안 상점 칸에 「새 세트」가 붙는다.
export const DECKS = [
  { id: 'classic', name: '기본', price: 0, desc: '기본 카드예요.' },
  { id: 'lg_bronze', name: '브론즈', price: 0, league: 0, desc: '브론즈 리그에서 받는 청동빛 세트예요.' },
  { id: 'lg_silver', name: '실버', price: 0, league: 1, desc: '실버 리그에 오르면 받아요. 은빛 결이 은은하게 빛나요.' },
  { id: 'lg_gold', name: '골드', price: 0, league: 2, desc: '골드 리그에 오르면 받아요. 금박 위로 빛이 지나가요.' },
  { id: 'lg_platinum', name: '플래티넘', price: 0, league: 3, desc: '플래티넘 리그에 오르면 받아요. 백금 결 위에 별빛이 반짝여요.' },
  { id: 'lg_diamond', name: '다이아', price: 0, league: 4, desc: '다이아 리그에 오르면 받아요. 보석 면이 무지갯빛으로 빛나요.' },
  { id: 'lg_master', name: '마스터', price: 0, league: 5, desc: '마스터 리그에 오르면 받아요. 검은 바탕에 금빛 햇살이 퍼져요.' },
  { id: 'lg_grandmaster', name: '그랜드마스터', price: 0, league: 6, desc: '그랜드마스터 리그에 오르면 받아요. 석류빛 물결 위로 불씨가 날려요.' },
  { id: 'lg_challenger', name: '챌린저', price: 0, league: 7, desc: '챌린저 리그에 오르면 받아요. 성운 속에서 은하가 돌고, 이기면 오로라와 유성우가 쏟아져요.' },
  { id: 'crane', name: '종이학', price: 30, desc: '붉은 종이학을 그린 카드예요. 접으면 종이학으로 접혀 날아가요.' },
  { id: 'frost', name: '눈꽃', price: 60, desc: '서리가 낀 얼음 카드예요. 접으면 얼었다가 부서져요.' },
  { id: 'cherry', name: '체리', price: 90, desc: '빨강·하양 체크 천에 체리 병뚜껑을 단 카드예요. 걸면 체리가 굴러가고, 접으면 탄산처럼 터져요.' },
  { id: 'firefly', name: '반딧불', price: 120, desc: '밤 숲의 반딧불 카드예요. 접으면 불빛으로 흩어져요.' },
  { id: 'bolt', name: '번개', price: 200, desc: '먹구름 속 금빛 번개 카드예요. 접으면 번개를 맞고 덱으로 빨려 들어가요.' },
  { id: 'gear', name: '톱니바퀴', price: 300, desc: '놋쇠 톱니바퀴 카드예요. 접으면 톱니에 감겨 들어가요.' },
  { id: 'engrave', name: '판화', price: 450, desc: '검은 바탕에 은빛 판화 무늬를 겹겹이 새긴 카드예요. 이기면 은 메달이 꾹 찍혀요.' },
  { id: 'najeon', name: '자개', price: 600, desc: '검은 옻칠에 자개를 박은 카드예요. 접으면 자개 꽃잎으로 흩어져요.' },
  { id: 'opera', name: '오페라', price: 750, desc: '버건디 커튼과 금빛 무대를 그린 카드예요. 이기면 커튼이 열리고 조명이 쏟아져요.' },
  { id: 'skull', name: '수정 해골', price: 900, desc: '분홍·보라·파랑 수정으로 깎은 해골 카드예요. 접으면 수정 조각으로 부서져요.' },
  { id: 'hole', name: '블랙홀', price: 1200, desc: '가운데가 뚫린 블랙홀 카드예요. 접으면 블랙홀로 빨려 들어가요.' },
  { id: 'phoenix', name: '불사조', price: 1200, desc: '불길로 이루어진 불사조가 날개를 편 카드예요. 접으면 불타 재가 되고, 이기면 불사조가 날아올라요.' },
  { id: 'gun', name: '리볼버', price: 1200, desc: '강철 과녁 가운데에 총알 구멍이 뚫린 카드예요. 접으면 총에 맞고, 이기면 총알이 연달아 박혀요.' },
  { id: 'moon', name: '월광', price: 1200, desc: '흰 진주빛에 은 넝쿨을 새긴 카드예요. 안개 속에서 나타나고, 접으면 은빛 연기가 되고, 이기면 보름달이 떠올라요.' },
  { id: 'jogakbo', name: '조각보', price: 3200, since: '2026-12-17', desc: '검은 바탕에 조각 천을 이어 붙인 나비와 색동 띠를 그린 카드예요. 접으면 조각조각 풀리고, 이기면 색동 띠가 테이블을 한 바퀴 돌아요.' },
  { id: 'crown', name: '왕관', price: 0, top: true, desc: '랭킹 1등만 쓰는 세트예요. 1등이 바뀌면 새 1등에게 넘어가요.' },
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
// 고른 세트를 지금 쓸 수 있는지: 리그 세트는 그 리그에 올라 있어야 한다
export const canWearDeck = (id, league) => { const d = DECKS.find((x) => x.id === id); return !!d && (d.league == null || d.league <= (Number(league) | 0)); };
