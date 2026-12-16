// 메인 팟 · 사이드 팟 · 무승부를 화면에 알기 쉽게 보여 주기 위한 계산 (2026-12-16 사용자: "둘 다 비긴 것인지 잘 구분이 안 가")
// 화면(table.js)과 시험(test/core.test.mjs)만 쓴다. 서버의 팟 나누기는 engine.js 의 buildPots 가 하고,
// splitPots 는 그와 똑같은 규칙이다 (시험 21 이 무작위 판 수천 개로 둘이 같은지 확인한다).

// 누가 얼마를 냈고(total) 누가 접었는지(folded)로 팟을 나눈다.
// 접지 않은 사람들이 낸 금액마다 한 층이 되고, 각 층에는 그만큼 낸 사람(접은 사람 포함)의 돈이 들어간다.
// 그 층을 가져갈 수 있는 사람은 접지 않았고 그 층까지 낸 사람이다. 맞아떨어지지 않는 나머지는 마지막 팟에 더한다.
export function splitPots(list, pot) {
  const ps = list.filter((p) => p.total > 0);
  const levels = [...new Set(ps.filter((p) => !p.folded).map((p) => p.total))].sort((a, b) => a - b);
  const pots = [];
  let prev = 0, sum = 0;
  for (const L of levels) {
    let amount = 0;
    for (const p of ps) amount += Math.min(p.total, L) - Math.min(p.total, prev);
    if (amount > 0) { pots.push({ amount, eligible: ps.filter((p) => !p.folded && p.total >= L).map((p) => p.seat) }); sum += amount; }
    prev = L;
  }
  if (pots.length && sum < pot) pots[pots.length - 1].amount += pot - sum;
  return pots;
}

// 판이 흘러가는 동안 자리마다 팟에 낸 금액: 앤티는 바로, 베팅은 거리마다 모일 때(collect) 더한다.
// (돌려받은 칩은 모이기 전에 빠지므로 collect 의 금액이 그 거리에 실제로 낸 금액이다)
export function paidAdd(paid, e) {
  if (e.t === 'ante' || e.t === 'collect') for (const f of e.from) paid[f.seat] = (paid[f.seat] || 0) + f.amount;
  return paid;
}

// 팟 이름: 하나면 그냥 「팟」, 둘이면 메인 · 사이드, 더 많으면 사이드에 번호를 붙인다
export function potNames(n) {
  if (n <= 1) return ['팟'];
  if (n === 2) return ['메인 팟', '사이드 팟'];
  return ['메인 팟', ...Array.from({ length: n - 1 }, (_, i) => '사이드 팟 ' + (i + 1))];
}
// 같은 이름의 짧은 꼴 (가운데 팟 글자와 이긴 사람 위 숫자에 붙인다)
export const potTags = (n) => potNames(n).map((s, i) => (n <= 1 ? '' : i === 0 ? '메인' : s.replace('사이드 팟', '사이드')));

// 큰 승리 효과를 받을 한 사람: 팟을 혼자 가져간 사람 가운데 그 판에서 가장 많이 번 사람 (번 칩 = 받은 칩 − 낸 칩).
// 낸 금액을 모르면(판 도중에 들어왔을 때) 받은 칩으로 견준다. 비긴 팟만 가져갔거나 번 칩이 없으면 효과를 받지 않는다.
// 같으면 앞의 팟(메인 팟 쪽) 사람. pot 은 그 사람이 혼자 가져간 팟 가운데 가장 큰 팟의 순서.
export function topWinner(pots, paid) {
  const won = {}, solo = {};
  pots.forEach((p, i) => {
    for (const w of p.winners) won[w.seat] = (won[w.seat] || 0) + w.amount;
    if (p.winners.length === 1) (solo[p.winners[0].seat] = solo[p.winners[0].seat] || []).push(i);
  });
  let best = null;
  for (const k of Object.keys(solo)) {
    const seat = +k, net = won[seat] - (paid ? paid[seat] || 0 : 0), first = solo[seat][0];
    if (net <= 0) continue;
    if (!best || net > best.net || (net === best.net && first < best.first)) {
      const pot = solo[seat].reduce((a, i) => (pots[i].amount > pots[a].amount ? i : a), solo[seat][0]);
      best = { seat, pot, won: won[seat], net, first };
    }
  }
  return best && { seat: best.seat, pot: best.pot, won: best.won, net: best.net };
}

// 받침이 있으면 a, 없으면 b (은/는, 을/를, 이라/라 …). 숫자는 읽는 소리로 본다: 0 영 · 1 일 · 3 삼 · 6 육 · 7 칠 · 8 팔
export function josa(word, a, b) {
  const ch = String(word).trim().slice(-1), code = ch.charCodeAt(0);
  const has = code >= 0xac00 && code <= 0xd7a3 ? (code - 0xac00) % 28 !== 0 : '013678'.includes(ch);
  return has ? a : b;
}
