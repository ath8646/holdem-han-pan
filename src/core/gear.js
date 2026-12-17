// 꾸미기: 캐릭터에 씌우는 모자 · 안경 · 목 장식. 값은 자수정(게임 재화)이고, 서버와 화면이 같은 목록을 쓴다.
// 한 번 사면 어느 캐릭터에나 쓴다. 칸(slot)마다 하나씩, 세 칸을 같이 쓸 수 있다. 모습만 바꾸고 카드나 승패에는 아무 영향이 없다.
// 그림은 src/client/avatars.js 에 있다 (캐릭터마다 머리 · 눈 · 턱 자리에 맞춰 그린다).
// 화면의 순서도 이 순서다: 칸마다 값이 싼 것부터.
export const SLOTS = ['head', 'face', 'neck'];
export const GEAR = [
  { id: 'cap', slot: 'head', name: '캡 모자', price: 15 },
  { id: 'beanie', slot: 'head', name: '비니', price: 20 },
  { id: 'party', slot: 'head', name: '고깔모자', price: 25 },
  { id: 'straw', slot: 'head', name: '밀짚모자', price: 40 },
  { id: 'chef', slot: 'head', name: '요리사 모자', price: 60 },
  { id: 'fedora', slot: 'head', name: '중절모', price: 90 },
  { id: 'visor', slot: 'head', name: '딜러 챙', price: 120 },
  { id: 'cowboy', slot: 'head', name: '카우보이 모자', price: 150 },
  { id: 'round', slot: 'face', name: '동그란 안경', price: 15 },
  { id: 'stache', slot: 'face', name: '콧수염', price: 30 },
  { id: 'sun', slot: 'face', name: '선글라스', price: 40 },
  { id: 'patch', slot: 'face', name: '안대', price: 50 },
  { id: 'heart', slot: 'face', name: '하트 선글라스', price: 80 },
  { id: 'star', slot: 'face', name: '별 선글라스', price: 120 },
  { id: 'bow', slot: 'neck', name: '나비넥타이', price: 20 },
  { id: 'scarf', slot: 'neck', name: '목도리', price: 35 },
  { id: 'tie', slot: 'neck', name: '넥타이', price: 50 },
  { id: 'chain', slot: 'neck', name: '금목걸이', price: 200 },
];
export const gearOf = (id) => GEAR.find((g) => g.id === id) || null;
export const gearIn = (slot) => GEAR.filter((g) => g.slot === slot);

// 쓰고 있는 꾸미기를 깨끗하게: 아는 칸 · 아는 꾸미기 · 칸이 맞는 것만 남긴다. owned 를 주면 가진 것만.
// 하나도 없으면 null (자리 · 목록에 빈 값을 싣지 않는다)
export function wornGear(worn, owned) {
  const o = {};
  let n = 0;
  if (worn && typeof worn === 'object') {
    for (const s of SLOTS) {
      const id = worn[s], g = typeof id === 'string' ? gearOf(id) : null;
      if (g && g.slot === s && (!owned || owned.includes(id))) { o[s] = id; n++; }
    }
  }
  return n ? o : null;
}
// 가진 꾸미기 목록: 아는 것만, GEAR 순서로
export const ownedGear = (bought) => { const has = new Set(Array.isArray(bought) ? bought : []); return GEAR.filter((g) => has.has(g.id)).map((g) => g.id); };

// AI 의 꾸미기: 높은 리그일수록 자주 꾸민다(브론즈 여덟에 하나 … 챌린저 열에 여섯). 꾸민 자리가 사람뿐이면 AI 인 게 티가 난다.
// 대개 하나, 가끔 둘, 드물게 셋. 그 리그에서 살 만한 값까지만 고르고, 싼 것을 더 자주 고른다.
const BOT_P = [0.12, 0.18, 0.25, 0.32, 0.4, 0.48, 0.55, 0.62];
const BOT_CAP = [40, 60, 90, 120, 150, 200, 200, 200];
const SLOT_W = { head: 9, face: 8, neck: 3 };
export function botGear(league, rng) {
  const lg = Math.max(0, Math.min(BOT_P.length - 1, Number(league) | 0));
  if (rng() >= BOT_P[lg]) return null;
  const x = rng(), n = x < 0.7 ? 1 : x < 0.95 ? 2 : 3;
  const left = SLOTS.slice(), o = {};
  for (let k = 0; k < n && left.length; k++) {
    // 칸을 비중대로 하나 뽑는다
    let t = rng() * left.reduce((a, s) => a + SLOT_W[s], 0), i = 0;
    while (i < left.length - 1 && (t -= SLOT_W[left[i]]) >= 0) i++;
    const slot = left.splice(i, 1)[0];
    const ok = gearIn(slot).filter((g) => g.price <= BOT_CAP[lg]);
    if (!ok.length) continue;
    // 값이 쌀수록 자주: 비중 1 / (값 + 20)
    let u = rng() * ok.reduce((a, g) => a + 1 / (g.price + 20), 0), j = 0;
    while (j < ok.length - 1 && (u -= 1 / (ok[j].price + 20)) >= 0) j++;
    o[slot] = ok[j].id;
  }
  return wornGear(o);
}
