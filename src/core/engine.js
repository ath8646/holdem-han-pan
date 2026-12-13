// 노리밋 텍사스 홀덤 규칙. 화면·서버와 무관한 순수 함수이고, 판 상태(hand)는 그대로 JSON 으로 저장할 수 있다.
// 카드는 0..51 정수: 숫자 = (c >> 2) + 2 (2..14, 14 = A), 무늬 = c & 3 (0 ♠, 1 ♥, 2 ♦, 3 ♣).

export const RANKS = '23456789TJQKA';
export const rankOf = (c) => (c >> 2) + 2;
export const suitOf = (c) => c & 3;
export const rankLabel = (r) => (r === 10 ? '10' : RANKS[r - 2]);

export function rng32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function cryptoRng() {
  const buf = new Uint32Array(64);
  let i = 64;
  return () => {
    if (i >= 64) { globalThis.crypto.getRandomValues(buf); i = 0; }
    return buf[i++] / 4294967296;
  };
}

export function newDeck() { const d = []; for (let i = 0; i < 52; i++) d.push(i); return d; }

export function shuffle(a, rng) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}

/* ───────── 족보 판정 ───────── */

const P = [1, 15, 225, 3375, 50625, 759375];
const pack = (cat, a, b, c, d, e) => cat * P[5] + (a | 0) * P[4] + (b | 0) * P[3] + (c | 0) * P[2] + (d | 0) * P[1] + (e | 0);

function straightHi(m) {
  if (m & 0x4000) m |= 2; // A 를 1 로도 쓴다
  for (let hi = 14; hi >= 5; hi--) {
    const need = 31 << (hi - 4);
    if ((m & need) === need) return hi;
  }
  return 0;
}

// 5~7장에서 가장 좋은 5장의 점수. 점수가 크면 이긴다. (2장만 줘도 페어/하이카드로 계산된다)
export function evaluate(cards) {
  const rc = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  let s0 = 0, s1 = 0, s2 = 0, s3 = 0, n0 = 0, n1 = 0, n2 = 0, n3 = 0, mask = 0;
  for (let i = 0; i < cards.length; i++) {
    const c = cards[i], r = (c >> 2) + 2, bit = 1 << r;
    rc[r]++; mask |= bit;
    switch (c & 3) {
      case 0: s0 |= bit; n0++; break;
      case 1: s1 |= bit; n1++; break;
      case 2: s2 |= bit; n2++; break;
      default: s3 |= bit; n3++;
    }
  }
  const fm = n0 >= 5 ? s0 : n1 >= 5 ? s1 : n2 >= 5 ? s2 : n3 >= 5 ? s3 : 0;
  if (fm) { const sh = straightHi(fm); if (sh) return pack(8, sh); }
  let q = 0, t1 = 0, t2 = 0, p1 = 0, p2 = 0;
  for (let r = 14; r >= 2; r--) {
    const n = rc[r];
    if (n === 4) q = r;
    else if (n === 3) { if (!t1) t1 = r; else if (!t2) t2 = r; }
    else if (n === 2) { if (!p1) p1 = r; else if (!p2) p2 = r; }
  }
  const kick = (a, b, n) => { const t = []; for (let r = 14; r >= 2 && t.length < n; r--) if (rc[r] && r !== a && r !== b) t.push(r); return t; };
  if (q) return pack(7, q, kick(q, 0, 1)[0]);
  if (t1 && (t2 || p1)) return pack(6, t1, t2 > p1 ? t2 : p1);
  if (fm) { const t = []; for (let r = 14; r >= 2 && t.length < 5; r--) if (fm & (1 << r)) t.push(r); return pack(5, t[0], t[1], t[2], t[3], t[4]); }
  const sh = straightHi(mask);
  if (sh) return pack(4, sh);
  if (t1) { const k = kick(t1, 0, 2); return pack(3, t1, k[0], k[1]); }
  if (p1 && p2) return pack(2, p1, p2, kick(p1, p2, 1)[0]);
  if (p1) { const k = kick(p1, 0, 3); return pack(1, p1, k[0], k[1], k[2]); }
  const k = kick(0, 0, 5);
  return pack(0, k[0], k[1], k[2], k[3], k[4]);
}

export function decode(score) {
  const cat = Math.floor(score / P[5]);
  let rem = score % P[5];
  const t = [];
  for (let i = 4; i >= 0; i--) { t.push(Math.floor(rem / P[i])); rem %= P[i]; }
  return { cat, t };
}

// 점수를 만든 실제 5장 (쇼다운에서 들어 올릴 카드)
export function best5(cards, score) {
  const { cat, t } = decode(score);
  const out = [];
  const cnt = [0, 0, 0, 0];
  for (const c of cards) cnt[c & 3]++;
  const fs = cnt.findIndex((n) => n >= 5);
  const take = (r, n, suit) => {
    if (r === 1) r = 14;
    let k = 0;
    for (const c of cards) {
      if (k >= n) break;
      if (rankOf(c) === r && (suit == null || suitOf(c) === suit) && !out.includes(c)) { out.push(c); k++; }
    }
  };
  switch (cat) {
    case 8: for (let r = t[0]; r > t[0] - 5; r--) take(r, 1, fs); break;
    case 7: take(t[0], 4); take(t[1], 1); break;
    case 6: take(t[0], 3); take(t[1], 2); break;
    case 5: for (let i = 0; i < 5; i++) take(t[i], 1, fs); break;
    case 4: for (let r = t[0]; r > t[0] - 5; r--) take(r, 1); break;
    case 3: take(t[0], 3); take(t[1], 1); take(t[2], 1); break;
    case 2: take(t[0], 2); take(t[1], 2); take(t[2], 1); break;
    case 1: take(t[0], 2); take(t[1], 1); take(t[2], 1); take(t[3], 1); break;
    default: for (let i = 0; i < 5; i++) if (t[i]) take(t[i], 1);
  }
  return out;
}

const CAT_KO = ['하이카드', '원페어', '투페어', '트리플', '스트레이트', '플러시', '풀하우스', '포카드', '스트레이트 플러시'];
export function handName(score) {
  const { cat, t } = decode(score);
  return cat === 8 && t[0] === 14 ? '로열 플러시' : CAT_KO[cat];
}

/* ───────── 한 판 진행 ───────── */

const alive = (h) => h.players.filter((p) => p.inHand && !p.folded);
export const potTotal = (h) => h.players.reduce((s, p) => s + p.bet, h.pot);

function nextIn(h, i) {
  for (let k = 0; k < h.n; k++) { i = (i + 1) % h.n; if (h.players[i].inHand) return i; }
  return -1;
}

function needsAction(h, p) {
  if (!p.inHand || p.folded || p.allIn) return false;
  let others = 0, canAct = false, maxOther = 0;
  for (const o of h.players) {
    if (o === p || !o.inHand || o.folded) continue;
    others++;
    if (!o.allIn) canAct = true;
    if (o.bet > maxOther) maxOther = o.bet;
  }
  if (!others) return false;
  if (!canAct) return p.bet < Math.min(h.currentBet, maxOther); // 상대가 전부 올인이면 받을 금액이 있을 때만
  return !p.acted || p.bet < h.currentBet;
}

function findNext(h, from, inclusive) {
  for (let k = inclusive ? 0 : 1; k <= h.n; k++) {
    const i = (from + k) % h.n;
    if (needsAction(h, h.players[i])) return i;
  }
  return -1;
}

function put(p, amount) {
  p.stack -= amount; p.bet += amount; p.total += amount;
  if (p.stack === 0) p.allIn = true;
}

// cfg: { n, seats: [{ seat, stack } | null], button(직전 버튼 자리), sb, bb, unit, handNo }
// deck 을 주면 그 순서대로 쓴다(끝에서부터 뽑는다). 시험·데모용.
export function startHand(cfg, rng, deck) {
  const n = cfg.n;
  const players = [];
  for (let i = 0; i < n; i++) players.push({ seat: i, inHand: false, folded: true, allIn: false, stack: 0, bet: 0, total: 0, acted: false, level: 0, hole: null, start: 0 });
  let live = 0;
  for (const s of cfg.seats) {
    if (!s || !(s.stack > 0)) continue;
    const p = players[s.seat];
    p.inHand = true; p.folded = false; p.stack = s.stack; p.start = s.stack; live++;
  }
  if (live < 2) return null;
  let b = cfg.button;
  do { b = (b + 1) % n; } while (!players[b].inHand);
  const h = {
    n, handNo: cfg.handNo, sb: cfg.sb, bb: cfg.bb, unit: cfg.unit || cfg.sb, players,
    deck: deck ? deck.slice() : shuffle(newDeck(), rng), board: [], street: 0, pot: 0,
    currentBet: 0, lastRaise: cfg.bb, raises: 0, toAct: -1, button: b, sbSeat: -1, bbSeat: -1,
    done: false, pfAggressor: -1, revealed: false, ante: cfg.ante || 0,
  };
  if (live === 2) { h.sbSeat = b; h.bbSeat = nextIn(h, b); } else { h.sbSeat = nextIn(h, b); h.bbSeat = nextIn(h, h.sbSeat); }
  const ev = [{ t: 'hand', handNo: h.handNo, button: b, sbSeat: h.sbSeat, bbSeat: h.bbSeat }];
  // 앤티 (높은 리그): 블라인드 전에 판에 든 모두가 같은 만큼을 팟에 바로 넣는다. 거는 돈(bet)이 아니라 팟에 들어간 돈이라 콜 금액에는 들지 않는다.
  if (h.ante > 0) {
    const from = [];
    for (const p of players) {
      if (!p.inHand) continue;
      const a = Math.min(h.ante, p.stack);
      if (!(a > 0)) continue;
      p.stack -= a; p.total += a; h.pot += a;
      if (p.stack === 0) p.allIn = true;
      from.push({ seat: p.seat, amount: a, stack: p.stack, allIn: p.allIn });
    }
    ev.push({ t: 'ante', from, pot: h.pot });
  }
  for (const [seat, amt, kind] of [[h.sbSeat, h.sb, 'sb'], [h.bbSeat, h.bb, 'bb']]) {
    const p = players[seat], a = Math.min(amt, p.stack);
    put(p, a);
    ev.push({ t: 'blind', seat, kind, amount: a, bet: p.bet, stack: p.stack, allIn: p.allIn });
  }
  h.currentBet = h.bb;
  const order = [];
  for (let k = 0, i = b; k < live; k++) { i = nextIn(h, i); order.push(i); }
  for (const s of order) players[s].hole = [];
  for (let r = 0; r < 2; r++) for (const s of order) players[s].hole.push(h.deck.pop());
  ev.push({ t: 'deal', order, holes: order.map((s) => players[s].hole.slice()) });
  h.toAct = findNext(h, live === 2 ? h.sbSeat : nextIn(h, h.bbSeat), true);
  if (h.toAct < 0) advance(h, ev);
  return { hand: h, events: ev };
}

// 지금 차례인 사람이 할 수 있는 일
export function legal(h) {
  const p = h.players[h.toAct];
  let canAct = false, maxOther = 0;
  for (const o of h.players) {
    if (o === p || !o.inHand || o.folded) continue;
    if (!o.allIn) canAct = true;
    if (o.bet > maxOther) maxOther = o.bet;
  }
  const target = canAct ? h.currentBet : Math.min(h.currentBet, maxOther);
  const owe = Math.max(0, target - p.bet);
  const toCall = Math.min(owe, p.stack);
  const maxTo = p.bet + p.stack;
  const reopened = !p.acted || h.currentBet - p.level >= h.lastRaise; // 덜 찬 올인만 받았으면 다시 올릴 수 없다
  const canRaise = canAct && reopened && maxTo > h.currentBet && p.stack > toCall;
  return {
    seat: p.seat, toCall, canCheck: owe === 0, canRaise,
    minTo: Math.min(h.currentBet + h.lastRaise, maxTo), maxTo,
    currentBet: h.currentBet, bet: p.bet, stack: p.stack, pot: potTotal(h), street: h.street,
  };
}

// action: { type: 'fold' | 'check' | 'call' | 'raise', to, muck } — 규칙에 안 맞는 요청은 가장 가까운 합법 행동으로 바꾼다.
// 체크가 공짜인데 접으면 체크로 바꾼다 (시간 초과·나가는 사람·AI). 다만 사람이 카드를 일부러 던졌으면(muck) 그대로 접는다.
export function act(h, a) {
  const ev = [];
  const p = h.players[h.toAct], seat = p.seat, L = legal(h);
  let type = a && a.type;
  if (type === 'raise' && !L.canRaise) type = 'call';
  if (type === 'call' && L.toCall === 0) type = 'check';
  if (type === 'check' && !L.canCheck) type = 'fold';
  if (type === 'fold' && L.canCheck && !(a && a.muck === true)) type = 'check';
  if (type !== 'fold' && type !== 'check' && type !== 'call' && type !== 'raise') type = L.canCheck ? 'check' : 'fold';
  if (type === 'fold') {
    p.folded = true;
    ev.push({ t: 'act', seat, kind: 'fold' });
  } else if (type === 'check') {
    ev.push({ t: 'act', seat, kind: 'check' });
  } else if (type === 'call') {
    put(p, L.toCall);
    ev.push({ t: 'act', seat, kind: 'call', add: L.toCall, bet: p.bet, stack: p.stack, allIn: p.allIn });
  } else {
    let to = Math.round((Number(a.to) || 0) / h.unit) * h.unit;
    to = Math.max(L.minTo, Math.min(L.maxTo, to));
    const add = to - p.bet, size = to - h.currentBet, opening = h.currentBet === 0;
    put(p, add);
    if (size >= h.lastRaise) h.lastRaise = size;
    h.currentBet = to; h.raises++;
    if (h.street === 0) h.pfAggressor = seat;
    h.aggr = seat; // 이번 라운드에 마지막으로 걸거나 올린 사람 (AI 가 '이야기'를 이어 가는 데 쓴다)
    ev.push({ t: 'act', seat, kind: opening ? 'bet' : 'raise', add, to, bet: p.bet, stack: p.stack, allIn: p.allIn });
  }
  p.acted = true; p.level = h.currentBet;
  if (alive(h).length === 1) { settle(h, ev, false); return ev; }
  const nx = findNext(h, seat, false);
  if (nx >= 0) h.toAct = nx; else { h.toAct = -1; advance(h, ev); }
  return ev;
}

function refund(h, ev) {
  let top = null, second = 0;
  for (const p of h.players) {
    if (!p.inHand || !p.bet) continue;
    if (!top || p.bet > top.bet) { if (top && top.bet > second) second = top.bet; top = p; }
    else if (p.bet > second) second = p.bet;
  }
  if (top && !top.folded && top.bet > second) {
    const r = top.bet - second;
    top.bet -= r; top.total -= r; top.stack += r; top.allIn = false;
    ev.push({ t: 'refund', seat: top.seat, amount: r, bet: top.bet, stack: top.stack });
  }
}

function collect(h, ev) {
  refund(h, ev);
  const from = [];
  for (const p of h.players) if (p.bet > 0) { from.push({ seat: p.seat, amount: p.bet }); h.pot += p.bet; p.bet = 0; }
  if (from.length) ev.push({ t: 'collect', from, pot: h.pot });
}

function dealStreet(h, ev) {
  h.prevAggr = h.aggr ?? -1; h.aggr = -1; // 지난 라운드에 마지막으로 건 사람
  h.street++;
  h.deck.pop(); // 번 카드
  const cards = [];
  for (let i = 0, k = h.street === 1 ? 3 : 1; i < k; i++) { const c = h.deck.pop(); cards.push(c); h.board.push(c); }
  ev.push({ t: 'street', street: h.street, cards, board: h.board.slice() });
}

function advance(h, ev) {
  collect(h, ev);
  if (h.street === 3) return settle(h, ev, true);
  if (alive(h).filter((p) => !p.allIn).length <= 1) {
    // 더 걸 사람이 없다: 패를 공개하고 끝까지 깐다
    h.revealed = true;
    ev.push({ t: 'reveal', hands: alive(h).map((p) => ({ seat: p.seat, cards: p.hole.slice() })) });
    while (h.street < 3) dealStreet(h, ev);
    return settle(h, ev, true);
  }
  dealStreet(h, ev);
  for (const p of h.players) { p.acted = false; p.level = 0; }
  h.currentBet = 0; h.lastRaise = h.bb; h.raises = 0;
  h.toAct = findNext(h, h.button, false);
  if (h.toAct < 0) advance(h, ev);
}

function buildPots(h) {
  const ps = h.players.filter((p) => p.inHand && p.total > 0);
  const levels = [...new Set(ps.filter((p) => !p.folded).map((p) => p.total))].sort((a, b) => a - b);
  const pots = [];
  let prev = 0, sum = 0;
  for (const L of levels) {
    let amount = 0;
    for (const p of ps) amount += Math.min(p.total, L) - Math.min(p.total, prev);
    if (amount > 0) { pots.push({ amount, eligible: ps.filter((p) => !p.folded && p.total >= L).map((p) => p.seat) }); sum += amount; }
    prev = L;
  }
  if (pots.length && sum < h.pot) pots[pots.length - 1].amount += h.pot - sum;
  return pots;
}

function settle(h, ev, showdown) {
  if (!showdown) collect(h, ev);
  const score = {};
  if (showdown) {
    const hands = alive(h).map((p) => {
      const s = evaluate(p.hole.concat(h.board));
      score[p.seat] = s;
      return { seat: p.seat, cards: p.hole.slice(), score: s, name: handName(s), best: best5(p.hole.concat(h.board), s) };
    });
    ev.push({ t: 'showdown', hands, board: h.board.slice() });
  }
  const pots = showdown ? buildPots(h) : [{ amount: h.pot, eligible: alive(h).map((p) => p.seat) }];
  const out = [];
  for (const pot of pots) {
    let best = -1;
    for (const s of pot.eligible) if ((score[s] ?? 0) > best) best = score[s] ?? 0;
    const win = pot.eligible.filter((s) => (score[s] ?? 0) === best);
    // 버튼 왼쪽부터 시계 방향 순서. 나누고 남는 칩은 이 순서대로 하나씩.
    win.sort((a, b) => ((a - h.button - 1 + h.n) % h.n) - ((b - h.button - 1 + h.n) % h.n));
    const share = Math.floor(pot.amount / h.unit / win.length) * h.unit;
    let rem = pot.amount - share * win.length;
    const winners = win.map((seat) => {
      const extra = rem > 0 ? Math.min(h.unit, rem) : 0;
      rem -= extra;
      h.players[seat].stack += share + extra;
      return { seat, amount: share + extra };
    });
    out.push({ amount: pot.amount, eligible: pot.eligible, winners, name: showdown ? handName(best) : null });
  }
  h.pot = 0;
  ev.push({ t: 'award', pots: out, showdown });
  h.done = true; h.toAct = -1;
  ev.push({ t: 'end', stacks: h.players.map((p) => (p.inHand ? p.stack : null)) });
}

/* ───────── 승률 ───────── */

// 내 패만 알 때: 무작위 상대 nOpp 명을 상대로 이길 확률 (비기면 나눠 가진 만큼)
export function equityVsRandom(hole, board, nOpp, iters, rng) {
  const used = new Uint8Array(52);
  for (const c of hole) used[c] = 1;
  for (const c of board) used[c] = 1;
  const pool = [];
  for (let c = 0; c < 52; c++) if (!used[c]) pool.push(c);
  const need = 5 - board.length, draw = need + 2 * nOpp;
  let win = 0;
  for (let it = 0; it < iters; it++) {
    for (let i = 0; i < draw; i++) {
      const j = i + Math.floor(rng() * (pool.length - i));
      const t = pool[i]; pool[i] = pool[j]; pool[j] = t;
    }
    const b = need ? board.concat(pool.slice(0, need)) : board;
    const my = evaluate(hole.concat(b));
    let ties = 0, lost = false;
    for (let o = 0; o < nOpp; o++) {
      const s = evaluate([pool[need + 2 * o], pool[need + 2 * o + 1]].concat(b));
      if (s > my) { lost = true; break; }
      if (s === my) ties++;
    }
    if (!lost) win += 1 / (ties + 1);
  }
  return win / iters;
}

// 모두의 패를 알 때(올인 공개): 남은 카드가 2장 이하면 전부 세고, 그보다 많으면 표본으로 계산한다.
export function equityKnown(holes, board, rng) {
  const used = new Uint8Array(52);
  for (const h of holes) for (const c of h) used[c] = 1;
  for (const c of board) used[c] = 1;
  const pool = [];
  for (let c = 0; c < 52; c++) if (!used[c]) pool.push(c);
  const wins = holes.map(() => 0);
  let total = 0;
  const tally = (b) => {
    let best = -1, n = 0;
    const sc = holes.map((h) => evaluate(h.concat(b)));
    for (const s of sc) { if (s > best) { best = s; n = 1; } else if (s === best) n++; }
    for (let i = 0; i < sc.length; i++) if (sc[i] === best) wins[i] += 1 / n;
    total++;
  };
  const need = 5 - board.length;
  if (need === 0) tally(board);
  else if (need === 1) for (const c of pool) tally(board.concat([c]));
  else if (need === 2) { for (let i = 0; i < pool.length; i++) for (let j = i + 1; j < pool.length; j++) tally(board.concat([pool[i], pool[j]])); }
  else {
    for (let it = 0; it < 1500; it++) {
      for (let i = 0; i < need; i++) { const j = i + Math.floor(rng() * (pool.length - i)); const t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
      tally(board.concat(pool.slice(0, need)));
    }
  }
  return wins.map((w) => w / total);
}
