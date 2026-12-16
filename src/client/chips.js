// 칩은 숫자가 아니라 물건이다. 더미(Pile)마다 실제 칩 목록을 들고 있고, 옮길 때는 그 칩이 그대로 날아간다.
// 딱 맞는 칩이 없으면 큰 칩을 깨서 거슬러 주고(split), 잔칩이 너무 쌓이면 큰 칩으로 바꿔 준다(tidy).
import * as A from './anim.js';
import { Snd } from './sound.js';

// 칩 다섯 가지는 10 · 50 · 100 · 500 · 1천 · 5천 … 으로 이어지는 값에서 가장 작은 칩(UNIT)부터 다섯 개를 쓴다.
// 리그가 바뀌면 setUnit 으로 값만 바꾼다 (브론즈: 10·50·100·500·1천, 실버: 50·100·500·1천·5천).
const FROM1 = [100, 50, 10, 5, 1], FROM5 = [100, 20, 10, 2, 1]; // 가장 작은 칩이 1로 시작할 때 / 5로 시작할 때의 배수
export let UNIT = 10;
export let DENOMS = FROM1.map((k) => k * UNIT); // 큰 칩부터
let DOWN = {}, UP = {};
export function setUnit(u) {
  const lead = Math.round(u / 10 ** Math.floor(Math.log10(u) + 1e-9));
  UNIT = u; DENOMS = (lead === 5 ? FROM5 : FROM1).map((k) => k * u); DOWN = {}; UP = {};
  for (let i = 0; i < 4; i++) { const big = DENOMS[i], small = DENOMS[i + 1]; DOWN[big] = [small, big / small]; UP[small] = [big, big / small]; }
}
setUnit(10);
export const tierOf = (v) => 4 - DENOMS.indexOf(v); // 0 = 가장 작은 칩 … 4 = 가장 큰 칩
// 칩 위에 적는 짧은 값: 100, 500, 1천, 5천, 1만, 10만, 100만, 1천만, 1억 …
export function chipLabel(v) {
  if (v < 1000) return String(v);
  if (v < 10000) return v / 1000 + '천';
  if (v < 10000000) return v / 10000 + '만';
  if (v < 100000000) return v / 10000000 + '천만';
  return v / 100000000 + '억';
}
const BASE = 40; // 칩 요소의 기준 지름(px). 더미마다 scale 로 크기를 맞춘다.
let seq = 0;

// 새로 받은 칩을 "사람이 쌓은 것처럼" 나눈다: 잔칩을 조금씩 섞는다.
export function niceBreak(amount) {
  const asc = DENOMS.slice().reverse(), out = [];
  let a = Math.floor(amount / UNIT) * UNIT;
  for (let i = 0; i < 4; i++) {
    const v = asc[i], next = asc[i + 1];
    let n = (a % next) / v;
    if (a - n * v >= next * 2) n += next / v;
    for (let k = 0; k < n; k++) out.push(v);
    a -= n * v;
  }
  for (let k = 0; k < a / asc[4]; k++) out.push(asc[4]);
  return out;
}

// 상대가 거는 칩용: 개수가 적게 나오도록 큰 칩 위주로 나눈다.
export function compactBreak(amount) {
  const [d4, d3, d2, d1, d0] = DENOMS, out = [];
  let a = Math.floor(amount / UNIT) * UNIT;
  const put = (v, n) => { for (let i = 0; i < n; i++) out.push(v); a -= v * n; };
  if (a >= d4 * 3) put(d4, Math.floor((a - d4) / d4));
  put(d3, Math.floor(a / d3) - (a % d3 === 0 && a >= d3 * 2 ? 1 : 0));
  put(d2, Math.floor(a / d2) - (a % d2 === 0 && a >= d2 * 2 ? 1 : 0));
  put(d1, Math.floor(a / d1));
  put(d0, Math.floor(a / d0));
  return out;
}

export class Pile {
  // o: { layer, at(): {x,y} 바닥 칩의 중심, size(): 지름 px, colAt?(v): 고정 열 위치, cap?(v): 그 열이 올라갈 수 있는 높이 px, wmax?(): 더미 전체 폭 한도 px, hmax?(): 열 높이 한도 px, rows, num(숫자 표시), z, one(금액 구분 없이 한 줄로 쌓기),
  //      ck: 이 더미에서 새로 만드는 칩의 스킨(세트 id), own: 들어오는 칩을 이 더미의 스킨으로 바꾼다(내 칩 더미) }
  constructor(o) { Object.assign(this, { rows: 10, gap: 0.14, num: false, z: 0, colAt: null, one: false, ck: 'classic', own: false }, o); this.chips = []; }
  total() { let s = 0; for (const c of this.chips) s += c.v; return s; }
  of(v) { return this.chips.filter((c) => c.v === v); }
  slots() {
    const d = this.size(), rise = d * 0.17, s = d / BASE, out = new Map();
    if (this.colAt) {
      // cap(v): 이 열의 칩이 올라갈 수 있는 높이(px). 넘치면 칩 사이를 좁혀 그 안에 쌓는다 (높은 열이 「내 칩」 숫자를 가리지 않게)
      for (const v of DENOMS) {
        const b = this.colAt(v), cs = this.of(v), cap = this.cap ? Math.max(0, this.cap(v)) : Infinity;
        const r = cs.length > 1 ? Math.min(rise, cap / (cs.length - 1)) : rise;
        cs.forEach((c, i) => out.set(c, { x: b.x, y: b.y - i * r, z: this.z + i, s }));
      }
      return out;
    }
    const a = this.at(), cols = [];
    let step = d * (1 + this.gap);
    if (this.one) { const cs = DENOMS.flatMap((v) => this.of(v)); for (let i = 0; i < cs.length; i += this.rows) cols.push(cs.slice(i, i + this.rows)); }
    else for (const v of DENOMS) { const cs = this.of(v); for (let i = 0; i < cs.length; i += this.rows) cols.push(cs.slice(i, i + this.rows)); }
    // wmax(): 더미가 차지할 수 있는 폭(px). 열이 많아 넘치면 열 사이를 좁혀 겹쳐 세운다 (팟 칩이 양옆 자리의 펼친 패를 덮지 않게)
    const wm = this.wmax ? this.wmax() : Infinity;
    if (cols.length > 1 && (cols.length - 1) * step + d > wm) step = Math.max(d * 0.5, (wm - d) / (cols.length - 1));
    const w = (cols.length - 1) * step;
    // hmax(): 열이 올라갈 수 있는 높이(px). 넘치면 칩 사이를 좁혀 그 안에 쌓는다 (팟 칩이 위의 팟 글자를 덮지 않게)
    const rows = cols.reduce((m, c) => Math.max(m, c.length), 0), hm = this.hmax ? Math.max(0, this.hmax()) : Infinity;
    const r = rows > 1 ? Math.min(rise, hm / (rows - 1)) : rise;
    cols.forEach((col, ci) => col.forEach((c, ri) => out.set(c, { x: a.x - w / 2 + ci * step, y: a.y - ri * r, z: this.z + ci * 16 + ri, s })));
    return out;
  }
}

// 칩의 겉모양 클래스: 금액 단계(t0~t4) + 칩 스킨(ck-세트) + 글자가 긴 칩(w)
export const chipClass = (v, ck) => { const text = chipLabel(v); return 'chip t' + tierOf(v) + (ck && ck !== 'classic' ? ' ck-' + ck : '') + (text.length > 2 ? ' w' : ''); };
function mk(v, ck) {
  const el = document.createElement('i');
  el.className = chipClass(v, ck);
  el.innerHTML = '<b>' + chipLabel(v) + '</b>';
  return el;
}
// 칩의 스킨을 바꾼다 (내 칩 더미에 들어온 칩은 내 스킨이 된다)
export function reskin(c, ck) {
  if (c.ck === ck) return;
  c.ck = ck;
  const n = c.el.classList.contains('n');
  c.el.className = chipClass(c.v, ck) + (n ? ' n' : '');
}

// 칩 하나를 만들어 더미에 넣는다. from 을 주면 그 자리에서 태어나고, 제자리로 보내는 건 place/give 가 한다.
export function add(pile, v, from, ck) {
  ck = ck || pile.ck;
  const c = { el: mk(v, ck), v, pile, ck };
  c.el.classList.toggle('n', pile.num);
  pile.layer.appendChild(c.el);
  pile.chips.push(c);
  if (from) A.set(c.el, from);
  return c;
}

// 칩 하나의 날아가는 상태: wait = 이 더미로 오기로 했지만 아직 떠나지 않았다(떠날 때 자리를 잰다), air = 날아오는 중(맨 위에 그린다).
// trip 은 그 칩의 몇 번째 여행인지: 출발 전에 다른 더미로 옮겨지면 예전 여행은 조용히 그만둔다.
export function place(pile, instant) {
  const sl = pile.slots();
  for (const c of pile.chips) {
    const t = sl.get(c);
    if (instant) { c.wait = c.air = false; c.el.style.zIndex = t.z; A.set(c.el, { x: t.x, y: t.y, s: t.s, o: 1 }); continue; }
    if (c.wait) continue;
    if (!c.air) c.el.style.zIndex = t.z;
    A.to(c.el, { x: t.x, y: t.y, s: t.s }, c.air ? A.st(c.el).cfg.x : undefined);
  }
}
// 앉아 있는 칩들의 겹침 순서를 지금 더미 모양대로 맞춘다 (날아오는 칩은 그대로 맨 위)
function restack(pile) {
  const sl = pile.slots();
  for (const c of pile.chips) if (!c.wait && !c.air) c.el.style.zIndex = sl.get(c).z;
}

export function clear(pile) { for (const c of pile.chips) { A.drop(c.el); c.el.remove(); } pile.chips = []; }
export function fill(pile, amount) { clear(pile); for (const v of (pile.compact ? compactBreak : niceBreak)(amount)) add(pile, v); place(pile, true); }
// 더미의 스킨을 정한다. 내 칩 더미처럼 own 이면 이미 있는 칩도 바로 바꾼다.
export function setSkin(pile, ck) { pile.ck = ck || 'classic'; if (pile.own) for (const c of pile.chips) reskin(c, pile.ck); }
// 금액이 어긋나 있으면 조용히 다시 만든다 (재접속·오류 복구)
export function sync(pile, amount) { if (pile.total() !== amount) fill(pile, amount); }

function kill(c) { A.fade(c.el, 0, 140).then(() => { A.drop(c.el); c.el.remove(); }); }

function split(pile, c) {
  const [nv, n] = DOWN[c.v], s = A.st(c.el);
  pile.chips.splice(pile.chips.indexOf(c), 1);
  kill(c);
  for (let i = 0; i < n; i++) add(pile, nv, { x: s.x, y: s.y, s: s.s }, c.ck); // 깬 칩은 원래 칩의 스킨을 따른다
}

// 더미에서 amount 만큼의 칩을 골라 떼어 낸다(요소는 그 자리에 둔다).
export function take(pile, amount) {
  amount = Math.min(amount, pile.total());
  for (let guard = 0; guard < 16; guard++) {
    let rem = amount;
    const picks = [];
    for (const v of DENOMS) {
      const cs = pile.of(v);
      for (let k = Math.min(cs.length, Math.floor(rem / v)); k > 0; k--) { picks.push(cs.pop()); rem -= v; }
    }
    if (rem === 0) { pile.chips = pile.chips.filter((c) => !picks.includes(c)); return picks; }
    const big = pile.chips.filter((c) => !picks.includes(c) && c.v > rem).sort((a, b) => a.v - b.v)[0];
    if (!big) break;
    split(pile, big);
  }
  const t = pile.total(); // 여기까지 오면 어긋난 것: 금액 기준으로 다시 만들고 한 번 더
  fill(pile, t);
  const picks = [];
  let rem = amount;
  for (const v of DENOMS) { const cs = pile.of(v); for (let k = Math.min(cs.length, Math.floor(rem / v)); k > 0; k--) { picks.push(cs.pop()); rem -= v; } }
  pile.chips = pile.chips.filter((c) => !picks.includes(c));
  return picks;
}

// 칩들을 더미에 합친다. 아래 칸에 놓일 칩부터 차례로 날아가 딸깍 소리를 내며 앉는다.
// 갈 칸은 칩이 떠나는 순간에 잰다: 자리마다 조금씩 늦게 보내는 사이에 다른 칩이 들어와 더미 모양(열 수 · 가운데)이 바뀌기 때문이다.
// 처음에 잰 칸으로 보내면 늦게 떠난 칩이 옛 칸에 앉아 팟 칩이 겹쳐 흩어진다 (2026-12-16 사용자: "팟에 쌓여 있는 칩들이 이상해").
export function give(pile, chips, o) {
  o = o || {};
  const trips = new Map();
  for (const c of chips) {
    if (c.el.parentNode !== pile.layer) pile.layer.appendChild(c.el);
    c.pile = pile; pile.chips.push(c);
    c.wait = true; trips.set(c, (c.trip = (c.trip || 0) + 1));
    c.el.classList.toggle('n', pile.num);
  }
  const sl = pile.slots();
  for (const c of pile.chips) {
    if (c.wait) continue; // 아직 떠나지 않은 칩은 떠날 때 다시 잰다
    const t = sl.get(c);
    if (!c.air) c.el.style.zIndex = t.z;
    A.to(c.el, { x: t.x, y: t.y, s: t.s }, c.air ? A.st(c.el).cfg.x : undefined);
  }
  const order = chips.slice().sort((a, b) => sl.get(a).z - sl.get(b).z);
  return Promise.all(order.map((c, i) => {
    const trip = trips.get(c), mine = () => c.trip === trip && c.pile === pile;
    c.el.style.zIndex = 4000 + (seq = (seq + 1) % 900);
    if (o.show) A.wait((o.delay || 0) + i * (o.stagger ?? 34)).then(() => { if (mine()) A.fade(c.el, 1, 90); });
    const aim = () => {
      if (!mine()) return null; // 떠나기 전에 다른 더미로 옮겨졌거나 없어졌다
      const t = pile.slots().get(c);
      if (!t) return null;
      c.wait = false; c.air = true;
      return { x: t.x, y: t.y, s: t.s };
    };
    return A.fly(c.el, aim, {
      delay: (o.delay || 0) + i * (o.stagger ?? 34), lift: o.lift ?? 0.2, cfg: o.cfg,
      onLand: () => {
        if (!mine()) return;
        c.air = false;
        if (pile.own) reskin(c, pile.ck);
        restack(pile);
        if (o.sound !== false) Snd.chip(o.vel ?? 0.8, o.pitch);
        if (o.each) o.each(c, i);
      },
    });
  }));
}

export function move(from, to, amount, o) {
  if (!(amount > 0)) return Promise.resolve();
  const cs = take(from, amount);
  place(from);
  return give(to, cs, o);
}
export function moveAll(from, to, o) { return move(from, to, from.total(), o); }

// 잔칩이 너무 쌓이면 큰 칩으로 바꾼다 (딜러가 색을 올려 주는 것처럼)
export function tidy(pile) {
  let changed = false;
  for (const v of DENOMS.slice(1).reverse()) {
    const cs = pile.of(v), [nv, ratio] = UP[v];
    const limit = ratio === 2 ? 4 : 9, keep = ratio === 2 ? 2 : 4; // 두 개가 큰 칩 하나인 줄은 더 빨리 바꾼다
    if (cs.length <= limit) continue;
    const groups = Math.floor((cs.length - keep) / ratio);
    if (groups <= 0) continue;
    const gone = cs.slice(cs.length - groups * ratio), s = A.st(gone[0].el);
    pile.chips = pile.chips.filter((c) => !gone.includes(c));
    gone.forEach(kill);
    for (let i = 0; i < groups; i++) { const c = add(pile, nv, { x: s.x, y: s.y, s: s.s, o: 0 }, pile.own ? pile.ck : gone[i * ratio].ck); A.fade(c.el, 1, 160); }
    changed = true;
  }
  if (changed) { place(pile); Snd.chip(0.4, 0.9); }
  return changed;
}

// 한 열을 아래에서 위로 드르륵 훑는다 (차례를 기다리며 만지작거리는 손버릇)
export function riffle(pile, v) {
  const cs = pile.of(v);
  cs.forEach((c, i) => A.wait(i * 26).then(() => { A.kick(c.el, { y: -70 - i * 5 }); Snd.chip(0.3, 0.9 + i * 0.03); }));
  if (cs.length) Snd.buzz(6);
  return cs.length;
}

// 새 스택이 생길 때: 칩이 차례로 나타난다
export function appear(pile, amount) {
  fill(pile, amount);
  const sl = pile.slots();
  pile.chips.slice().sort((a, b) => sl.get(a).z - sl.get(b).z).forEach((c, i) => { A.set(c.el, { o: 0 }); A.wait(i * 18).then(() => A.fade(c.el, 1, 140)); });
}

// 더미에 속하지 않은 칩 하나를 만든다 (교환소 선반에서 꺼낼 때)
export function spawn(layer, v, from, ck) {
  const c = { el: mk(v, ck), v, pile: null, ck: ck || 'classic' };
  c.el.classList.add('n');
  c.el.style.zIndex = 4900;
  layer.appendChild(c.el);
  A.set(c.el, from);
  return c;
}
// 칩을 to 위치로 날려 보낸 뒤 없앤다 (선반으로 돌려보낼 때, 상대가 칩을 가져갈 때). o.each(c, i): 칩이 닿을 때마다
export function discard(chips, to, o) {
  o = o || {};
  chips.forEach((c, i) => {
    c.pile = null;
    c.el.style.zIndex = 4900;
    A.fly(c.el, { x: to(c.v).x, y: to(c.v).y, s: to(c.v).s }, { delay: (o.delay || 0) + i * (o.stagger ?? 22), lift: o.lift ?? 0.16, cfg: o.cfg,
      onLand: () => { if (o.sound !== false) Snd.chip(0.45, 1.1); if (o.each) o.each(c, i); kill(c); } });
  });
}
