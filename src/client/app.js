// 화면 흐름: 홈(점) → 칩 교환 → 매칭(또는 친구 방) → 테이블, 내 차례의 조작(내 칩을 눌러 건다),
// 리그·상점(캐릭터·카드)·친구(프로필·선물·친구 방)·기록·설정(닉네임·아이디·복구 코드·개발자 도구). 로그인 전에는 첫 화면 → 아이디 → 닉네임 → 비밀번호.
import { tr, lang, setLang, onLang, initLang, applyStatic, LANG_LIST, lgName, skinName, deckName, deckDesc, gearName, handT, dateShort, isMeDefault } from './i18n.js';
import * as A from './anim.js';
import * as C from './chips.js';
import { Snd } from './sound.js';
import * as TB from './table.js';
import { T, P, el, $, fmt, fmtFull } from './table.js';
import { avatar } from './avatars.js';
import { swatch, paintOf } from './themes.js';
import * as D from './decks.js';
import * as SE from './sets.js';
import { RULES } from '../core/room.js';
import { SKINS, skinOf, DECKS, deckOf } from '../core/skins.js';
import { SLOTS, gearOf, gearIn, wornGear } from '../core/gear.js';
import { LEAGUES, FIRST_WIN_GEMS, ATTEND } from '../core/leagues.js';
import { GIFT, normCode, normNick, normRecovery, dayStart } from '../core/social.js';
import { suggestNick } from '../core/names.js';
import { createTutor } from './tutorial.js';

let conn;
// booting: 서버에서 내 정보를 아직 못 받았다. warm: 그동안 이 기기에 남겨 둔 내 정보로 홈을 보여 주고 있다. ready: 받으면 끝나는 약속
// practice: 사이트 안의 연습 페이지 (/practice/) · trial: 그 페이지의 「가입 없이 한 판 해 보기」 — 브론즈 한 판 뒤 로그인 화면으로 간다.
const S = { screen: 'home', busy: false, leaving: false, wantX: false, startGold: 0, msg: '', league: 0, rank: 0, booting: true, warm: false, ready: null, practice: false, trial: false, trialEnd: false };
const show = (node, on) => { node.hidden = !on; };
// PC용 배치를 쓰는 화면인지 (index.html 의 미디어 조건 · table.js 의 가로 배치와 같은 조건) · 마우스로 쓰는 기기인지
const MQ_WIDE = typeof matchMedia === 'function' ? matchMedia('(min-width:900px) and (min-aspect-ratio:5/4)') : null;
const wide = () => !!(MQ_WIDE && MQ_WIDE.matches);
const mouse = () => typeof matchMedia === 'function' && matchMedia('(hover:hover) and (pointer:fine)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const unit = () => T.rules.unit || 100;
const downU = (n) => Math.floor(n / unit()) * unit();
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const online = () => conn.mode === 'online';
// 테이블의 내 자리에 그릴 내 모습: 캐릭터와 쓰고 있는 꾸미기
const myLook = () => { T.skin = conn.me.skin; T.gear = wornGear(conn.me.gear, conn.me.gears); };
// 칩은 골드로 바꾼다 (자수정은 세트를 살 때만 쓴다)
const purse = () => conn.me.gold; //                 칩으로 바꾸는 돈
const backOf = () => conn.me.pending || 0; //        판 도중에 일어나 돌아올 칩

function nope(text) {
  Snd.nope(); Snd.buzz([10, 40, 10]);
  if (text) TB.say(text);
}
function shake(node) {
  if (node.animate && !A.reduced) node.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' }], { duration: 260, easing: 'ease-out' });
}
const ERR = {
  gold: 'err.gold', gems: 'err.gems', bad_buyin: 'err.chips', bad_exchange: 'err.midhand', busy: 'err.busy',
  league_locked: 'err.locked', in_room: 'err.seated',
  bad_pw: 'err.pw', too_many: 'err.pw_lock', auth_busy: 'err.pw_wait',
  pending: 'err.settling',
  free_limit: 'err.free_done', not_broke: 'err.free_broke', seated: 'err.free_seated', attended: 'err.attended',
  no_room: 'err.room_missing', room_full: 'err.room_full', not_friend: 'err.not_friend',
  no_user: 'err.id_missing', self: 'err.id_self', already: 'err.fr_dup', friends_full: 'err.fr_max', no_request: 'err.fr_none',
  cap_send: 'err.gift_sent', cap_recv: 'err.gift_recv', keep: 'err.gift_keep', bad_amount: 'err.amount',
  demo_code: 'err.practice_code', owned: 'err.owned', not_owned: 'err.not_owned',
  taken: 'err.id_taken', bad_username: 'err.id_format', same: 'err.id_same',
  rename_wait: 'err.id_cool', not_admin: 'err.admin',
  bad_nick: 'err.nick_format', nick_taken: 'err.nick_taken', same_nick: 'err.nick_same',
  nick_wait: 'err.nick_cool', bad_code: 'err.recover', bad_password: 'err.pw_short',
};
const errText = (e) => tr(ERR[e && e.code] || 'net.retry', { keep: fmt(GIFT.keep) });
// 테이블 위의 한 줄은 폭이 좁아서, 긴 안내에는 짧은 말을 같이 준다 (TB.say 가 들어가는 쪽을 고른다)
const SHORT = { gold: 'err.gold', bad_buyin: 'err.chips', bad_exchange: 'err.midhand.s', busy: 'err.busy.s', pending: 'err.settling.s', league_locked: 'err.locked.s' };
const errSay = (e) => [errText(e), tr(SHORT[e && e.code] || 'net.shaky')];

/* ───────── 설정 · 홈 · 리그 ───────── */

function applySettings() {
  const s = conn.me.settings;
  Snd.on = !!s.sound; Snd.haptic = !!s.haptic;
  A.setRate(1); // 재생 속도는 늘 보통 (사람과 같은 테이블에서는 빠르게 볼 수 없다. 예전 설정값 speed 는 무시한다)
  $('#btnSnd').classList.toggle('off', !s.sound);
  $('#btnSnd').setAttribute('aria-label', s.sound ? tr('a11y.snd_off') : tr('a11y.snd_on'));
  for (const seg of document.querySelectorAll('.seg[data-set]')) for (const b of seg.children) b.setAttribute('aria-pressed', String(Number(b.dataset.v) === Number(s[seg.dataset.set])));
  TB.setDeck(conn.me.deck);
}

// 앉을 수 있는 리그: 열려 있고 그 리그의 최소 칩만큼 골드가 있어야 한다 (예전에 고른 자수정 리그 번호는 열린 가장 높은 리그로 본다)
const canPlay = (i) => i <= conn.me.league && conn.me.gold >= LEAGUES[i].minBuy;
function pickLeague() {
  let i = clamp(Number(conn.me.settings.league) || 0, 0, conn.me.league);
  while (i > 0 && !canPlay(i)) i--;
  return i;
}
function chooseLeague(i) {
  conn.me.settings.league = i;
  conn.saveSettings();
  renderHome('');
}

function renderHome(msg) {
  if (msg !== undefined) S.msg = msg || '';
  const me = conn.me, back = me.pending || 0, broke = me.gold + back < LEAGUES[0].minBuy; // back: 판 도중에 일어나 그 판이 끝나면 돌아올 칩
  const got = me.gemGot || 0; // 리그에 올라 막 받은 자수정 (한 번 알리고 지운다)
  if (me.league > S.rank) { // 새 리그가 열렸다: 그 리그로 옮겨 앉는다
    S.rank = me.league; me.settings.league = me.league; conn.saveSettings();
    const n = lgName(me.league);
    if (msg === undefined || !msg) S.msg = tr('home.league_up', { name: n, gems: got > 0 ? fmt(got) : '' });
    me.gemGot = 0;
  } else if (got > 0) { // 이미 오른 리그의 몫을 처음 받았다 (자수정이 생긴 뒤 처음 열었을 때)
    if (msg === undefined || !msg) S.msg = tr('home.gems_up', { n: fmt(got) });
    me.gemGot = 0;
  }
  S.league = pickLeague();
  const lg = LEAGUES[S.league];
  if (S.screen !== 'table') TB.setLeague(S.league);
  $('#hGold').textContent = fmtFull(me.gold + back);
  // 자수정: 오늘 첫 승리로 받을 수 있으면 작게 알려 준다 (자수정을 얻는 방법이 홈에서 보이게)
  $('#hGemsHint').textContent = me.firstWin !== false ? tr('home.first_win', { n: FIRST_WIN_GEMS }) : ''; // 이름 아래에 (숫자 옆에 두면 「+20 340」으로 읽힌다)
  $('#hGems').textContent = fmtFull(me.gems || 0);
  $('#hLeague').innerHTML = swatch(S.league) + lgName(S.league) + ' <small class="act">' + tr('act.change') + '</small>';
  $('#hSkin').innerHTML = avatar(me.skin, wornGear(me.gear, me.gears)) + '<span>' + skinName(me.skin) + ' <small>' + tr('home.set_of', { name: deckName(me.deck) }) + '</small></span>';
  $('#hRank').innerHTML = (me.role === 'admin' ? tr('home.admin') + ' ' : me.rank ? (me.rank === 1 ? crownIcon() : '') + tr('rank.nth', { n: fmt(me.rank) }) + ' ' : '') + '<small class="act">' + tr('act.view') + '</small>';
  // 출석: 오늘 받을 칸이 있으면 「3일차 받기」, 받았으면 「오늘 받음 보기」
  { const v = attView(); $('#hAtt').innerHTML = (v.today ? tr('att.row_done') : tr('att.day', { n: v.slot + 1 })) + ' <small class="act">' + tr(v.today ? 'act.view' : 'act.claim') + '</small>'; }
  if (me.champ && !S.champSeen && !msg) { S.champSeen = true; S.msg = tr('home.champ'); } // 1등이 되면 한 번 알려 준다
  if (!me.champ) S.champSeen = false;
  // 무료 골드: 골드가 다 떨어졌을 때 하루 3번까지 (남은 번을 함께 적는다)
  const left = Number.isFinite(me.free) ? me.free : RULES.freeMax;
  show($('#freeBox'), broke);
  $('#btnFree').disabled = left <= 0;
  $('#btnFree').textContent = tr('home.free', { n: fmt(RULES.freeGold) });
  $('#freeLeft').textContent = left > 0 ? tr('home.free_left', { left }) : tr('home.free_tomorrow');
  $('#homeSay').textContent = S.msg || (back > 0 ? tr('home.chips_back', { n: fmt(back) }) : broke ? (left > 0 ? tr('home.broke') : tr('home.free_done')) : tr('home.ask', { league: lgName(S.league) }));
  $('#homeCtx').textContent = tr('home.ctx', { who: online() ? tr('who.nim', { name: me.name }) : tr('home.practice'), blinds: TB.blinds(lg.sb, lg.bb, lg.ante) });
  // 설정: 닉네임은 늘, 아이디·복구 코드·로그아웃은 계정이 있을 때, 「가입하고 기록 남기기」는 사이트의 연습 모드에서
  $('#nickNow').textContent = me.name;
  $('#nameNow').textContent = me.id || '';
  $('#codeNow').textContent = me.recovery ? '' : tr('set.code_none');
  show($('#optId'), online()); show($('#optCode'), online()); show($('#optAcct'), online()); show($('#optDel'), online()); show($('#optJoin'), S.practice && !online());
  show($('#optAdmin'), me.role === 'admin');
  if (conn.keep && S.screen === 'home' && (!S.booting || S.warm)) conn.keep(paintOf(S.league)); // 다음에 열 때 이 화면 그대로 먼저 그린다
}

function renderLeagues() {
  const me = conn.me;
  const row = (l, i) => {
    const open = i <= me.league, now = i === S.league;
    const info = tr('lg.info', { blinds: TB.blinds(l.sb, l.bb, l.ante), min: C.chipLabel(l.minBuy), max: C.chipLabel(l.maxBuy) }) + '<br>' + tr('lg.gem_per', { n: fmt(l.gemPer) });
    const state = !open ? tr('lg.opens_at', { n: fmt(l.entry) }) : !canPlay(i) ? tr('lg.need', { n: fmt(l.minBuy) }) : info;
    return '<li class="' + (now ? 'now' : '') + '">' + swatch(i) + '<span class="fn"><b>' + lgName(i) + (now ? '<i>' + tr('lg.now') + '</i>' : '') + '</b><small>' + state + '</small></span>'
      + (now || !canPlay(i) ? '' : '<button class="txt press" data-lg="' + i + '">' + tr('lg.play_here') + '</button>') + '</li>';
  };
  $('#lgList').innerHTML = LEAGUES.map(row).join('');
}

// 점이 화면을 덮을 만큼 커졌다가 걷히면 테이블이 나온다. 돌아올 때는 거꾸로.
// mid: 테이블을 막 보인 때(점이 아직 화면을 덮고 있을 때) 부른다. 교환 화면을 여기서 열면 테이블이 잠깐 보이지 않는다.
// covered: 돌아올 때 이미 펠트 색이 화면을 덮고 있다(engulf). 덮인 채로 홈의 점으로 접히기만 한다.
async function bloom(open, mid, covered) {
  const b = $('#bloom'), home = $('#home'), table = $('#table');
  if (!open) show(home, true);
  const app = $('#app').getBoundingClientRect(), d = $('#dot').getBoundingClientRect();
  const x = d.left - app.left + d.width / 2, y = d.top - app.top + d.height / 2;
  const big = (farFrom(app, x, y) / 32) * 1.08;
  if (A.reduced) {
    show(table, open); show(home, !open); if (mid) mid();
    if (covered) await A.fade(b, 0, 180);
    show(b, false); b.classList.remove('hold');
    return;
  }
  show(b, true);
  if (open) {
    A.set(b, { x, y, s: 1, o: 1 });
    Snd.bloom();
    A.to(b, { s: big }, { k: 170, c: 24 });
    await A.wait(310);
    show(table, true); show(home, false);
    if (mid) mid();
    await A.fade(b, 0, 140);
  } else {
    A.set(b, { x, y, s: big, o: covered ? 1 : 0 }); // 덮여 있으면 홈의 점을 가운데로 다시 잡아도 보이지 않는다
    if (!covered) await A.fade(b, 1, 140);
    show(table, false);
    A.to(b, { s: 1 }, { k: 170, c: 24 });
    await A.wait(360);
  }
  show(b, false); b.classList.remove('hold');
}
// (x, y)에서 #app 의 가장 먼 모서리까지
const farFrom = (app, x, y) => Math.max(Math.hypot(x, y), Math.hypot(app.width - x, y), Math.hypot(x, app.height - y), Math.hypot(app.width - x, app.height - y));

// 일어날 때 (2026-12-17 사용자: "게임 중 일어나기를 누르면 몇 초 있어야 나가져서 렉인가 싶다 → 화면이 초록색으로 잠식되거나 로딩 중이라고"):
// 누른 곳(매칭 화면이면 가운데 점)에서 펠트 색이 번져 화면을 덮는다. 다 덮이면 돌아온다. 덮는 동안 누른 것은 아래로 가지 않는다.
async function engulf(from) {
  const b = $('#bloom'), app = $('#app').getBoundingClientRect(), r = from && from.getBoundingClientRect();
  const has = r && r.width > 0;
  const x = has ? r.left - app.left + r.width / 2 : app.width / 2, y = has ? r.top - app.top + r.height / 2 : app.height / 2;
  const big = (farFrom(app, x, y) / 32) * 1.08;
  b.classList.add('hold');
  show(b, true);
  if (A.reduced) { A.set(b, { x, y, s: big, o: 0 }); await A.fade(b, 1, 180); return; }
  A.set(b, { x, y, s: has ? Math.max(0.4, r.width / 64) : 0.4, o: 1 });
  Snd.bloom();
  A.to(b, { s: big }, { k: 170, c: 24 });
  await A.wait(330);
}
// 덮인 화면에서 서버를 기다릴 때: 고리와 한 문장 (빨리 끝나면 보이지 않는다)
const LV = { on: false, t: 0 };
function waiting(on, text) {
  const w = $('#leaving');
  clearTimeout(LV.t);
  if (on) {
    $('#leavingSay').textContent = text;
    LV.on = true; show(w, true); void w.offsetWidth; w.classList.add('on');
    return Promise.resolve();
  }
  if (!LV.on) return Promise.resolve();
  LV.on = false; w.classList.remove('on');
  return new Promise((r) => { LV.t = setTimeout(() => { show(w, false); r(); }, 160); });
}

// 아래 가운데 알약 버튼의 글자. 긴 문구는 글자를 조금 줄여 잘리지 않게 한다.
function pill(label, ok) {
  const main = $('#aMain');
  if (main.textContent !== label) main.textContent = label;
  main.classList.toggle('long', label.length > 12);
  main.disabled = !ok; main.style.visibility = '';
}

/* ───────── 칩 교환 (골드 ↔ 칩) ───────── */

const X = { on: false, wait: false, first: true, base: 0, res: null, waitText: '' };
const xMax = () => Math.max(T.rules.maxBuy, X.base);
const xMin = () => T.rules.minBuy;
const xTotal = () => P.stack[0].total();
const xGold = () => purse() - (xTotal() - X.base); // 남는 골드
const rackPos = (v) => { const p = TB.pt(TB.rackChip(v)); return { x: p.x, y: p.y, s: 1.25 }; };

function renderX() {
  const t = xTotal(), left = $('#aLeft');
  $('#xGold').textContent = fmtFull(xGold());
  TB.myTotal(t);
  $('#aRight').style.visibility = 'hidden';
  left.textContent = tr('x.back'); left.style.visibility = X.first && !X.wait ? '' : 'hidden';
  let label, ok = !X.wait;
  if (X.wait) label = X.waitText || tr('x.finding');
  else if (t === 0) { label = X.first ? tr('x.empty') : tr('act.leave'); ok = !X.first; }
  else if (t !== X.base && t < xMin()) { label = tr('x.min', { n: fmt(xMin()) }); ok = false; }
  else label = X.first ? tr('x.sit', { n: fmt(t) }) : t === X.base ? tr('x.keep') : tr('x.cont', { n: fmt(t) });
  pill(label, ok);
}

function openX(first, text, quiet) {
  X.on = true; X.wait = false; X.first = first; X.base = xTotal();
  el.table.classList.add('xmode');
  show(el.xpanel, true);
  // 바로 담기 버튼: 최소 · 중간 · 최대
  const lo = xMin(), hi = T.rules.maxBuy, step = unit() * 10, half = Math.round(hi / 2 / step) * step, mid = half > lo && half < hi ? half : Math.round((lo + hi) / 2 / step) * step; // 가운데 값은 최대의 절반 (50BB): 딱 떨어지는 값
  $('#xCur').textContent = tr('x.gold_left');
  const ante = LEAGUES[T.league].ante ? '<br>' + tr('x.fine_ante', { n: C.chipLabel(LEAGUES[T.league].ante) }) : '';
  // 바이인 범위와 바로 담기 단추는 칩에 적힌 대로 줄여 쓴다 (500 · 1천 · 2천 / 4만 · 12.5만 · 25만): 한 카드 안에서 표기가 섞이지 않게
  $('#xFine').innerHTML = tr('x.range', { min: C.chipLabel(xMin()), max: C.chipLabel(xMax()) }) + ' ' + tr('x.fine') + '<br>' + tr('x.fine_ai') + ante;
  [lo, mid, hi].forEach((v, i) => { const b = $('#xPre').children[i]; b.dataset.a = v; b.textContent = i === 0 ? tr('x.pick_min', { n: C.chipLabel(v) }) : i === 2 ? tr('x.pick_max', { n: C.chipLabel(v) }) : C.chipLabel(v); }); // 양 끝은 최소·최대라고 적는다
  if (el.xpanel.animate && !A.reduced && !quiet) el.xpanel.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.23,1,.32,1)' });
  el.bar.classList.remove('off'); el.presets.classList.add('off');
  TB.layout();
  TB.say(text || (first ? tr('x.ask') : X.base <= 0 ? tr('x.ask_rebuy') : tr('x.ask_add')));
  renderX();
  return new Promise((res) => { X.res = res; });
}
// stay: 교환 화면 모양은 그대로 둔다 (홈으로 돌아가는 동안 테이블이 잠깐 보이지 않게). 화면이 가려진 뒤 dropX 로 치운다.
function hideX(stay) {
  if (!X.on) return;
  X.on = false; X.wait = false;
  if (!stay) dropX();
  $('#aMain').disabled = false;
  if (X.res) { const r = X.res; X.res = null; r(null); }
}
function dropX() {
  el.table.classList.remove('xmode');
  // 매칭 화면으로 넘어가는 중이면 교환 화면이 마저 흐려진 뒤에 숨긴다 (자리가 빨리 잡혀도 툭 사라지지 않게)
  // 아래 버튼 줄도 패널과 함께 흐려진 뒤에 끈다 (그사이 내 차례가 오면 그대로 둔다)
  if (M.on) setTimeout(() => { if (X.on) return; show(el.xpanel, false); if (!K.on) el.bar.classList.add('off'); }, 260);
  else { show(el.xpanel, false); el.bar.classList.add('off'); }
}
function xAdd(v) {
  if (X.wait) return;
  if (xGold() < v) return nope(tr('err.gold'));
  if (xTotal() + v > xMax()) return nope(tr('x.max', { n: fmt(xMax()) }));
  C.give(P.stack[0], [C.spawn(el.Lrail, v, { ...rackPos(v), o: 1 }, T.deck)], { lift: 0.24, vel: 0.9 });
  Snd.buzz(8);
  renderX();
}
function xRemove(v) {
  if (X.wait) return;
  const cs = P.stack[0].of(v);
  if (!cs.length) return nope();
  const c = cs[cs.length - 1];
  P.stack[0].chips.splice(P.stack[0].chips.indexOf(c), 1);
  C.discard([c], rackPos);
  C.place(P.stack[0]);
  Snd.buzz(6);
  renderX();
}
function xSet(amount) {
  if (X.wait) return;
  amount = downU(Math.min(amount, xMax(), X.base + purse()));
  const d = amount - xTotal();
  if (d > 0) {
    C.give(P.stack[0], C.niceBreak(d).map((v) => C.spawn(el.Lrail, v, { ...rackPos(v), o: 1 }, T.deck)), { stagger: 26, lift: 0.24 });
    A.wait(900).then(() => { if (X.on && !X.wait) C.tidy(P.stack[0]); });
  } else if (d < 0) {
    C.discard(C.take(P.stack[0], -d), rackPos);
    C.place(P.stack[0]);
  }
  Snd.buzz(10);
  renderX();
}
// 요청이 실패했을 때: 담아 둔 칩은 그대로 두고 다시 고르게 한다 (msg 는 문장 하나 또는 [긴 문장, 짧은 문장])
function rearmX(msg) {
  X.wait = false;
  if (msg) TB.say(msg);
  renderX();
  return new Promise((res) => { X.res = res; });
}
function xConfirm() {
  if (!X.res || $('#aMain').disabled) return;
  const r = X.res;
  X.res = null;
  r(xTotal());
}

/* ───────── 내 차례 (시간제한 있음) ───────── */

// armed: 체크가 공짜인데 폴드를 한 번 눌렀다 (한 번 더 누르면 접는다)
const K = { on: false, L: null, staged: 0, hist: [], res: null, prev: '', seq: 0, end: 0, wall: 0, miss: 0, armed: false };
// 남은 시간(초). 화면 시계와 실제 시계 가운데 먼저 끝나는 쪽을 따른다.
const secLeft = () => (K.end ? Math.ceil(Math.min((K.end - A.time()) / A.getRate(), K.wall ? K.wall - Date.now() : Infinity) / 1000) : 99);

function renderK() {
  const L = K.L, to = L.bet + K.staged, left = $('#aLeft'), right = $('#aRight');
  let label, ok = true;
  if (!K.staged) label = L.canCheck ? tr('act.check') : (L.toCall >= L.stack ? tr('act.allin_n', { n: fmt(L.toCall) }) : tr('act.call_n', { n: fmt(L.toCall) }));
  else if (to === L.maxTo) label = tr('act.allin_n', { n: fmt(to) });
  else if (K.staged === L.toCall && L.toCall > 0) label = tr('act.call_n', { n: fmt(L.toCall) });
  else if (K.staged < L.toCall) { label = tr('k.more', { n: fmt(L.toCall - K.staged) }); ok = false; }
  else if (to < L.minTo) { label = tr('k.min', { n: fmt(L.minTo) }); ok = false; }
  else label = (L.currentBet > 0 ? tr('act.raise_n', { n: fmt(to) }) : tr('act.bet_n', { n: fmt(to) }));
  const sec = secLeft();
  if (sec <= 10) label += ' · ' + tr('k.sec', { n: Math.max(0, sec) }); // 마지막 10초는 남은 시간을 같이 보여 준다
  pill(label, ok);
  // 폴드는 늘 보인다. 체크가 공짜일 때는 실수로 접지 않게 두 번 눌러야 접힌다 (카드를 던지면 바로 접힌다)
  left.textContent = K.staged ? tr('act.cancel') : K.armed ? tr('act.fold_sure') : tr('act.fold');
  left.style.visibility = '';
  right.textContent = L.currentBet > 0 ? tr('act.raise') : tr('act.bet');
  right.style.visibility = !K.staged && L.canRaise ? '' : 'hidden';
}

function stage(n) {
  const L = K.L;
  n = clamp(downU(n), 0, L.stack);
  if (n === K.staged) return;
  K.staged = n; K.armed = false;
  TB.chipsToBet(T.me, L.bet + n);
  TB.myTotal(L.stack - n);
  TB.label(T.me, n ? fmt(L.bet + n) : K.prev);
  Snd.buzz(8);
  renderK();
}

// 시간이 다 되면 체크할 수 있으면 체크, 아니면 접는다. 두 번 연속이면 자리에서 일어난다.
function timeUp(id) {
  if (!K.on || K.seq !== id) return;
  const L = K.L;
  K.miss++;
  if (K.staged) stage(0);
  T.echo = false;
  kDone({ type: L.canCheck ? 'check' : 'fold' });
  // 진짜 테이블: 한 턴을 그냥 흘려보내면 바로 자리에서 일어나 홈으로 간다 (2026-12-17 사용자). 화면을 꺼 둔 사람은 서버가 같은 규칙으로 일으킨다 (room.js timeout)
  // 혼자 하는 연습 · 가입 없이 해 보기는 기다리는 사람이 없으니 두 번까지 봐준다
  if (K.miss >= (online() ? 1 : 2)) leave(tr(online() ? 'tbl.timeout_out' : 'tbl.timeout_out2'));
}
function tickK(id) {
  if (!K.on || K.seq !== id) return;
  if (K.wall && Date.now() > K.wall) return timeUp(id); // 화면이 느려 시계가 밀렸을 때도 제때 끝낸다
  renderK();
  A.wait(250 * A.getRate()).then(() => tickK(id));
}
function ask(L, ms) {
  K.on = true; K.L = L; K.staged = 0; K.hist = []; K.armed = false;
  K.prev = L.bet ? fmt(L.bet) : '';
  const id = ++K.seq;
  K.end = ms ? A.time() + ms * A.getRate() : 0;
  K.wall = ms && !window.__manualClock ? Date.now() + ms + 1500 : 0;
  el.bar.classList.remove('off');
  el.presets.classList.toggle('off', !L.canRaise);
  TB.say(L.canCheck ? (L.canRaise ? tr('k.ask_open') : tr('k.ask_check')) : L.toCall >= L.stack ? tr('k.ask_allin') : tr('k.ask_call', { n: fmt(L.toCall) }));
  renderK();
  if (ms) { A.wait(ms * A.getRate()).then(() => timeUp(id)); tickK(id); }
  return new Promise((res) => { K.res = res; });
}
function kDone(a) {
  K.on = false; K.end = 0; K.wall = 0;
  el.bar.classList.add('off'); el.presets.classList.add('off');
  $('#aMain').disabled = false;
  const r = K.res;
  K.res = null;
  if (r) r(a);
}
// 앞에 쌓아 둔 칩을 밀어 넣는다. 효과는 내 세트대로 (다른 사람에게도 같은 효과가 보인다)
function shove(kind, allIn) {
  for (const c of P.bet[0].chips) A.kick(c.el, { y: -150, s: 0.4 });
  Snd.chip(1, 0.85); Snd.slide(0.14);
  if (!allIn) Snd.buzz(14);
  TB.actFx(T.me, kind, allIn);
}
function kMain() {
  const L = K.L, to = L.bet + K.staged;
  if (!K.on || $('#aMain').disabled) return;
  if (!K.staged) {
    T.echo = true; K.miss = 0;
    if (L.canCheck) { TB.knock(T.me); TB.actFx(T.me, 'check'); return kDone({ type: 'check' }); }
    TB.chipsToBet(T.me, L.bet + L.toCall, L.toCall >= L.stack);
    TB.myTotal(L.stack - L.toCall);
    Snd.buzz(12);
    TB.actFx(T.me, 'call', L.toCall >= L.stack);
    return kDone({ type: 'call' });
  }
  if (K.staged === L.toCall && L.toCall > 0) { T.echo = true; K.miss = 0; shove('call', L.toCall >= L.stack); return kDone({ type: 'call' }); }
  if (K.staged < L.toCall || (to < L.minTo && to < L.maxTo) || to <= L.currentBet) return nope();
  T.echo = true; K.miss = 0;
  shove(L.currentBet > 0 ? 'raise' : 'bet', to === L.maxTo);
  kDone({ type: 'raise', to });
}
function kFold() {
  if (!K.on) return;
  if (K.staged) return stage(0);
  if (K.L.canCheck && !K.armed) { // 공짜로 체크할 수 있다: 한 번 더 눌러야 접는다
    K.armed = true; Snd.tap();
    TB.say([tr('k.fold_free'), tr('k.fold_again')]);
    return renderK();
  }
  T.echo = true; K.miss = 0;
  TB.foldCards(T.me); Snd.fold();
  kDone({ type: 'fold', muck: K.L.canCheck });
}
// 카드를 위로 던져 접었다 (애니메이션은 table.js 가 이미 했다). 일부러 던진 것이니 체크가 공짜여도 접는다.
function kThrow() {
  if (!K.on) return;
  if (K.staged) stage(0); // 앞에 꺼내 둔 칩은 돌려놓는다
  T.echo = true; K.miss = 0;
  kDone({ type: 'fold', muck: K.L.canCheck });
}
function potTo(f) {
  const L = K.L, u = unit();
  return clamp(Math.ceil((L.currentBet + f * (L.pot + L.toCall)) / u) * u, L.minTo, L.maxTo);
}
function kPreset(p) {
  const L = K.L;
  if (!K.on || !L.canRaise) return;
  K.hist = [];
  stage((p === 'min' ? L.minTo : p === 'all' ? L.maxTo : potTo(p === 'half' ? 0.5 : 1)) - L.bet);
}
function colTap(v) {
  Snd.unlock();
  if (X.on) return xRemove(v);
  if (K.on && K.L.canRaise) {
    if (K.staged + v > K.L.stack) { K.hist = []; return stage(K.L.stack); }
    K.hist.push(v);
    return stage(K.staged + v);
  }
  C.riffle(P.stack[0], v);
}

/* ───────── 시트 ───────── */

let sheet = null;
function openSheet(id) {
  closeSheet(true);
  const sh = $('#' + id), sc = $('#scrim');
  sheet = sh;
  show(sc, true); show(sh, true);
  sh.scrollTop = 0;
  if (sc.animate) sc.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
  if (wide()) {
    // PC: 가운데 창. 제자리에서 살짝 커지며 나타난다 (아래에서 길게 올라오지 않는다)
    if (A.reduced) { A.set(sh, { y: 0, s: 1, o: 1 }); return; }
    A.set(sh, { y: 10, s: 0.98, o: 0 });
    A.to(sh, { y: 0, s: 1 }, A.FLAT); A.fade(sh, 1, 160);
    return;
  }
  A.set(sh, { y: sh.offsetHeight + 20, s: 1, o: 1 });
  A.to(sh, { y: 0 }, A.FLAT);
}
function closeSheet(now) {
  const sh = sheet;
  if (!sh) return;
  sheet = null;
  show($('#scrim'), false);
  if (!now && S.screen === 'home') setTimeout(askTut, 320); // 복구 코드 시트를 닫으면 (가입하고 처음) 홀덤 배우기를 묻는다
  if (now || A.reduced) { show(sh, false); return; }
  if (wide()) { A.fade(sh, 0, 130); A.to(sh, { y: 6 }, A.FLAT); A.wait(140).then(() => { if (sheet !== sh) show(sh, false); }); return; } // PC: 가운데 창은 제자리에서 사라진다
  A.to(sh, { y: sh.offsetHeight + 20 }, A.FLAT);
  A.wait(240).then(() => { if (sheet !== sh) show(sh, false); });
}
// 목록을 불러오는 동안 자리를 잡아 두는 회색 줄 (av: 친구처럼 얼굴 자리가 있는 줄, 아니면 기록처럼 리그 색 점과 숫자 자리)
// 클래스 이름은 다른 곳(테이블 좌석의 .av 등)과 겹치지 않게 ph- 로 시작한다
const skel = (n, av) => ('<li class="skel" aria-hidden="true">' + (av ? '<i class="ph-face"></i>' : '<i class="sw"></i>')
  + '<span class="fn"><b>&nbsp;</b><small>&nbsp;</small></span>' + (av ? '' : '<b class="res">&nbsp;</b>') + '</li>').repeat(n);
// 목록을 채운다. 같은 내용이면 그대로 두고 (깜빡이지 않게), 회색 줄이 진짜 줄로 바뀔 때만 짧게 나타나게 한다.
const shown = new WeakMap();
function fill(ul, html) {
  const was = shown.get(ul);
  if (was === html) return;
  shown.set(ul, html);
  ul.innerHTML = html;
  if (was && was.includes('class="skel"') && !html.includes('class="skel"') && ul.animate && !A.reduced) ul.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
}
function buildGuide() {
  const rows = [[tr('hand.9'), 'As Ks Qs Js Ts', 5], [tr('hand.8'), '9h 8h 7h 6h 5h', 5], [tr('hand.7'), 'Qs Qh Qd Qc 4s', 4], [tr('hand.6'), 'Js Jh Jd 8c 8s', 5], [tr('hand.5'), 'Ad Jd 8d 6d 3d', 5], [tr('hand.4'), 'Ts 9h 8d 7c 6s', 5], [tr('hand.3'), '7s 7h 7d Kc 2s', 3], [tr('hand.2'), 'As Ah 9d 9c 5s', 4], [tr('hand.1'), 'Ks Kh Jd 8c 3s', 2], [tr('hand.0'), 'As Jh 9d 6c 3s', 1]];
  $('#ranks').innerHTML = rows.map(([name, cards, n]) => '<li><span class="nm">' + name + '</span><span class="mini">' + cards.split(' ').map((c, i) => {
    const s = 'shdc'.indexOf(c[1]);
    return '<span class="' + (s === 1 || s === 2 ? 'red' : '') + (i >= n ? ' dim' : '') + '">' + (c[0] === 'T' ? '10' : c[0]) + '<svg viewBox="0 0 24 24"><use href="#s' + s + '"/></svg></span>';
  }).join('') + '</span></li>').join('');
}

/* ───────── 랭킹 (관리자 제외, 골드 순 · 1등은 왕관 세트) ───────── */

const crownIcon = () => '<svg class="crn" viewBox="22 34 56 54" role="img" aria-label="' + tr('rank.first') + '">' + D.CROWN_G + '</svg>';
const RK = { data: null, err: null, busy: false };
const rankOpen = () => !!sheet && sheet.id === 'shRank';
const rankRow = (x) => '<li class="' + (x.rank === 1 ? 'top' : '') + (x.me ? ' me' : '') + '"><span class="no">' + (x.rank === 1 ? crownIcon() : fmt(x.rank)) + '</span>' + avatar(x.skin, x.gear)
  + '<span class="fn"><b>' + esc(x.name) + (x.me && !isMeDefault(x.name) ? '<small class="tag">' + tr('me.tag') + '</small>' : '') + '</b><small class="tier">' + swatch(x.league) + lgName(x.league) + '</small></span><b class="res">' + fmtFull(x.gold) + '</b></li>';
function renderRank() {
  const d = RK.data, me = conn.me;
  $('#rankSub').textContent = RK.err ? errText(RK.err) : tr('rank.sub', { demo: !!(d && d.demo), admin: me.role === 'admin', rank: d && d.me ? fmt(d.me.rank) : '' });
  const out = d && d.me && !d.top.some((x) => x.me) ? '<li class="gap">⋯</li>' + rankRow({ rank: d.me.rank, gold: d.me.gold, name: me.name, skin: me.skin, gear: wornGear(me.gear, me.gears), league: me.league, me: true }) : '';
  fill($('#rankList'), d ? (d.top.length ? d.top.map(rankRow).join('') + out : '<li class="none">' + tr('rank.none') + '</li>') : RK.err ? '' : skel(6, true));
}
async function loadRank() {
  if (RK.busy) return;
  RK.busy = true;
  try {
    RK.data = await conn.ranking(); RK.err = null;
    if (RK.data.me && RK.data.me.rank !== conn.me.rank) { conn.me.rank = RK.data.me.rank; renderHome(); }
  } catch (e) { if (!RK.data) RK.err = e; }
  RK.busy = false;
  if (rankOpen()) renderRank();
}
function openRank() {
  const c = conn.rankCached ? conn.rankCached() : null;
  if (c && !RK.data) RK.data = c;
  RK.err = null;
  renderRank();
  openSheet('shRank');
  return loadRank();
}

/* ───────── 상점 (골드로 캐릭터 · 자수정으로 꾸미기와 카드 세트) ───────── */

// mine: 홈의 「내 캐릭터」에서 열었다 — 가진 것만 보여 주고 바꿔 쓰게 한다 (사는 곳은 상점)
// tab: skin(캐릭터) · gear(꾸미기) · deck(세트).  grp: 세트 묶음 (buy 자수정 세트 · gift 받는 세트 · own 내 세트).  slot: 꾸미기 칸 (head · face · neck)
// sel: 탭마다 고른 것. 꾸미기는 칸마다 고른다 ('' = 없음). 고르기만 해서는 바뀌지 않고, 아래 단추를 눌러야 사거나 바꾼다.
const SH = { tab: 'skin', grp: 'buy', slot: 'head', sel: { skin: 'potato', deck: 'classic', gear: { head: '', face: '', neck: '' } }, busy: false, mine: false };
const DECK_GROUPS = ['buy', 'gift', 'own'];
const NEW_DAYS = 14; // 새로 나온 세트에 「새 세트」를 붙여 두는 날 수
const deckGroup = (d) => (d.top || d.league != null || !d.price ? 'gift' : 'buy');
const isNew = (d) => !!d.since && Date.now() - Date.parse(d.since + 'T00:00:00+09:00') < NEW_DAYS * 86400000;
const myGears = () => conn.me.gears || [];
const worn = () => wornGear(conn.me.gear, myGears()) || {}; // 지금 쓰고 있는 꾸미기
const NONE = { id: '', none: true, price: 0 }; // 꾸미기 탭의 「없음」 칸
function shopItems() {
  const me = conn.me;
  if (SH.tab === 'skin') return SH.mine ? SKINS.filter((x) => me.skins.includes(x.id)) : SKINS;
  if (SH.tab === 'gear') { const l = gearIn(SH.slot); return [NONE].concat(SH.mine ? l.filter((g) => myGears().includes(g.id)) : l); }
  if (SH.mine || SH.grp === 'own') return DECKS.filter((x) => me.decks.includes(x.id));
  return DECKS.filter((x) => deckGroup(x) === SH.grp);
}
const selId = () => (SH.tab === 'gear' ? SH.sel.gear[SH.slot] : SH.sel[SH.tab]);
const setSel = (id) => { if (SH.tab === 'gear') SH.sel.gear[SH.slot] = id; else SH.sel[SH.tab] = id; };
const usingId = () => (SH.tab === 'skin' ? conn.me.skin : SH.tab === 'deck' ? conn.me.deck : worn()[SH.slot] || '');
const ownsId = (id) => (SH.tab === 'skin' ? conn.me.skins.includes(id) : SH.tab === 'deck' ? conn.me.decks.includes(id) : !id || myGears().includes(id));
const itemName = (s) => (SH.tab === 'skin' ? skinName(s.id) : SH.tab === 'deck' ? deckName(s.id) : s.none ? tr('shop.none') : gearName(s.id));
// 꾸미기를 고른 대로 걸쳐 본 모습: 쓰고 있는 것 위에 칸마다 고른 것을 덮는다 ('' 는 그 칸을 비운다)
function tryOn(slot, id) {
  const g = { ...worn() };
  for (const k of SLOTS) { const v = slot === k ? id : SH.tab === 'gear' ? SH.sel.gear[k] : undefined; if (v === '') delete g[k]; else if (v) g[k] = v; }
  return g;
}
// 고른 세트가 실제로 움직이는 모습: 카드를 나눠 뒤집고, 그 세트의 칩을 쌓은 뒤 올인 효과를 보여 준다
function playDeck() {
  if (SH.tab !== 'deck') return;
  const st = $('#deckStage'), id = SH.sel.deck;
  D.demo(st, id);
  const run = st.dataset.run, alive = () => st.dataset.run === run && st.isConnected && SH.tab === 'deck';
  A.wait(1350).then(() => {
    if (!alive()) return;
    const lc = st.firstElementChild, W = st.clientWidth, H = st.clientHeight, x = W * 0.87, y = H * 0.62, k = 0.62;
    C.DENOMS.slice().reverse().forEach((v, i) => A.wait(i * 70).then(() => {
      if (!alive()) return;
      const n = document.createElement('i');
      n.className = C.chipClass(v, id);
      n.style.zIndex = 20 + i;
      lc.appendChild(n);
      A.set(n, { x, y: y - 60, s: k, o: 0 }); A.fade(n, 1, 90);
      A.fly(n, { x, y: y - i * 40 * k * 0.17 }, { lift: 0.18, onLand: () => Snd.chip(0.6) });
    }));
    const fx = (o) => ({ layer: st.lastElementChild, at: { x, y }, bet: { x, y: y - 14 }, k: 0.72, hi: getComputedStyle(document.documentElement).getPropertyValue('--chip-hi').trim(), ...o });
    A.wait(5 * 70 + 380).then(() => { if (alive()) SE.allin(id, fx()); });
    // 이어서 첫 장을 접고(폴드 효과), 남은 두 장이 이긴 카드처럼 기뻐하며 칩 쪽에서 이겼을 때의 효과가 터진다
    const cards = () => [...lc.querySelectorAll('.card')].filter((n) => !n.classList.contains('deck'));
    A.wait(5 * 70 + 1500).then(() => {
      const c0 = cards()[0];
      if (!alive() || !c0) return;
      const s = A.st(c0), ms = SE.fold(id, fx({ at: { x: s.x, y: s.y } }), [c0], { x: W * 0.11, y: H / 2, s: s.s * 0.9, w: 100 * s.s * 0.9 }, { mine: true });
      A.wait(ms + 40).then(() => { A.drop(c0); c0.remove(); });
    });
    A.wait(5 * 70 + 2300).then(() => {
      if (!alive()) return;
      SE.win(id, fx({ area: { x0: 0, y0: 0, x1: W, y1: H }, mine: false, big: true, lag: 120 }));
      D.cheer(id, cards().slice(-2), { layer: st.lastElementChild });
    });
  });
}
// 칸 하나의 그림: 캐릭터는 내 꾸미기를 쓴 모습으로, 꾸미기는 내 캐릭터가 그것을 써 본 모습으로, 세트는 카드 석 장과 칩으로
const tileArt = (s) => (SH.tab === 'deck' ? D.deckPreview(s.id, '<i class="' + C.chipClass(C.DENOMS[0], s.id) + '"></i>') : SH.tab === 'gear' ? avatar(conn.me.skin, tryOn(SH.slot, s.id)) : avatar(s.id, worn()));
// 묶음 고르기 줄: 세트 탭(상점)에는 세 묶음과 개수, 꾸미기 탭에는 세 칸. 캐릭터 탭과 「내 캐릭터」의 세트 탭에는 없다.
function buildGroups() {
  const g = $('#shopGrp'), me = conn.me;
  let h = '';
  if (SH.tab === 'gear') h = SLOTS.map((k) => '<button data-v="' + k + '" aria-pressed="' + (k === SH.slot) + '">' + tr('gear.slot.' + k) + '</button>').join('');
  else if (SH.tab === 'deck' && !SH.mine) {
    const n = { buy: DECKS.filter((d) => deckGroup(d) === 'buy').length, gift: DECKS.filter((d) => deckGroup(d) === 'gift').length, own: me.decks.length };
    h = DECK_GROUPS.map((k) => '<button data-v="' + k + '" aria-pressed="' + (k === SH.grp) + '">' + tr('shop.grp_' + k) + '<small>' + n[k] + '</small></button>').join('');
  }
  g.innerHTML = h;
  show(g, !!h);
}
function buildShop() {
  const g = $('#shop'), deck = SH.tab === 'deck', items = shopItems();
  // 고른 것이 이 목록에 없으면(다른 묶음의 세트를 쓰는 중) 고른 것은 그대로 두고 칸만 눌리지 않은 채로 둔다. 「내 캐릭터」에서는 쓰는 것으로 맞춘다.
  if (SH.tab !== 'gear' && SH.mine && !items.some((x) => x.id === SH.sel[SH.tab])) SH.sel[SH.tab] = usingId();
  if (SH.tab === 'gear' && !items.some((x) => x.id === SH.sel.gear[SH.slot])) SH.sel.gear[SH.slot] = usingId();
  const title = SH.mine ? tr('shop.mine') : tr('shop.title');
  $('#shShop').setAttribute('aria-label', title);
  $('#shopSay').textContent = title;
  show($('#shopMore'), SH.mine);
  g.classList.toggle('decks', deck);
  g.innerHTML = items.map((s) => '<button class="sk press" data-id="' + s.id + '" aria-label="' + esc(itemName(s)) + '">' + tileArt(s) + '<b>' + esc(itemName(s)) + '</b><span class="lb"></span>' + (deck && !SH.mine && isNew(s) ? '<i class="new">' + tr('shop.new_set') + '</i>' : '') + '</button>').join('');
  for (const b of $('#shopTab').children) b.setAttribute('aria-pressed', String(b.dataset.v === SH.tab));
  buildGroups();
  show($('#deckStage'), deck);
  show($('#lookStage'), !deck);
  // 넘기는 단추는 넘길 것이 둘 이상일 때만
  show($('#shopPrev'), items.length > 1); show($('#shopNext'), items.length > 1);
  fitNames();
  pinPad();
}
// 칸이 좁은 폰에서는 긴 이름(그랜드마스터 등)만 글자를 조금 줄여 잘리지 않게 한다 (시트가 보인 뒤에 잰다)
function fitNames() {
  requestAnimationFrame(() => {
    for (const b of document.querySelectorAll('#shop .sk > b')) {
      b.style.fontSize = '';
      for (const f of [12, 11, 10]) if (b.scrollWidth > b.clientWidth) b.style.fontSize = f + 'px';
    }
  });
}
// 위에 붙은 고정 칸과 아래 단추 줄의 높이만큼 목록의 스크롤 여백을 둔다: 넘기는 단추로 고른 칸이 그 밑에 가려지지 않게
function pinPad() {
  requestAnimationFrame(() => {
    const sh = $('#shShop'), pin = $('#shopPin'), foot = sh.querySelector('.stick');
    if (!pin.offsetParent) return;
    sh.style.scrollPaddingTop = pin.offsetHeight + 12 + 'px';
    sh.style.scrollPaddingBottom = (foot ? foot.offsetHeight : 0) + 12 + 'px';
  });
}
// 세트를 설명하는 한 줄: 어떤 그림인지와 대표 효과. 캐릭터와 세트는 모습만 바꾸고 카드에는 아무 영향이 없다.
// 고른 세트·캐릭터·꾸미기의 값: 이미 가졌어도 얼마짜리인지 설명 맨 앞에 적는다 (리그 세트·왕관·기본은 값이 없어서 설명이 대신한다)
const deckPrice = (s) => (s.top || s.league != null || !s.price ? '' : tr('shop.deck_price', { n: fmt(s.price) }) + ' ');
const deckNote = (s) => deckPrice(s) + deckDesc(s.id) + ' ' + tr('shop.seen');
// 캐릭터 값은 칩에 적는 대로 줄여 쓴다 (2천 · 3만 · 150만): 한 목록에 30,000 과 10만 이 섞이지 않게
const skinNote = (s) => tr('shop.skin_note', { name: skinName(s.id), price: s.price ? C.chipLabel(s.price) : '' });
const gearNote = (s) => (s.none ? tr(SH.mine && shopItems().length < 2 ? 'shop.gear_empty' : 'shop.gear_none') : tr('shop.gear_note', { name: gearName(s.id), n: fmt(s.price) }));
const shopNote = (s) => (SH.tab === 'deck' ? deckNote(s) : SH.tab === 'gear' ? gearNote(s) : skinNote(s)); // 내 돈은 설명 문장에 붙이지 않고 제목 줄 오른쪽에 따로 (#shopBal)
// 설명은 두 줄까지만 보인다. 넘치면 「더 보기」가 붙고, 누르면 다 보인다 (다른 것을 고르면 다시 접힌다).
function setNote(text) {
  const n = $('#shopSub'), sp = n.firstElementChild;
  if (sp.textContent !== text) { sp.textContent = text; n.setAttribute('aria-expanded', 'false'); }
  requestAnimationFrame(() => { if (n.getAttribute('aria-expanded') !== 'true') n.classList.toggle('cut', sp.scrollHeight > sp.clientHeight + 1); });
}
// 고른 것(없으면 쓰고 있는 것)의 정보: 목록에 없어도 미리보기와 단추는 그것을 보여 준다
function shopPicked() {
  const id = selId();
  if (SH.tab === 'gear') return (id && gearOf(id)) || NONE;
  return (SH.tab === 'deck' ? DECKS : SKINS).find((x) => x.id === id) || shopItems()[0];
}
function renderShop(msg) {
  const me = conn.me, deck = SH.tab === 'deck', gear = SH.tab === 'gear', using = usingId(), s = shopPicked(), own = ownsId(s.id), go = $('#shopGo');
  setNote(msg || shopNote(s));
  $('#shopBal').textContent = SH.mine ? '' : SH.tab === 'skin' ? tr('shop.bal_gold', { n: fmtFull(me.gold) }) : tr('shop.bal_gems', { n: fmtFull(me.gems || 0) });
  // 큰 미리보기: 캐릭터 탭은 고른 캐릭터가 내 꾸미기를 쓴 모습, 꾸미기 탭은 내 캐릭터가 고른 꾸미기를 걸쳐 본 모습
  if (!deck) { const html = gear ? avatar(me.skin, tryOn()) : avatar(s.id, worn()), st = $('#lookStage'); if (st.dataset.h !== html) { st.dataset.h = html; st.innerHTML = html; } }
  // 바뀐 칸만 고친다 (전부 다시 쓰면 휴대폰에서 목록 전체가 다시 그려지며 깜빡인다)
  const items = shopItems();
  for (const b of $('#shop').querySelectorAll('.sk')) {
    const k = items.find((x) => x.id === b.dataset.id), on = String(k.id === s.id), has = ownsId(k.id);
    if (b.getAttribute('aria-pressed') !== on) b.setAttribute('aria-pressed', on);
    const label = using === k.id ? tr('shop.using') : k.none ? '' : has ? (SH.mine ? '' : tr('shop.owned')) : k.top ? tr('shop.champ_only') : k.league != null ? tr('shop.league_reward') : SH.tab === 'skin' ? tr('shop.gold_n', { n: C.chipLabel(k.price) }) : tr('shop.gems_n', { n: fmt(k.price) });
    const sp = b.querySelector('.lb');
    if (sp.textContent !== label) sp.textContent = label;
    // 꾸미기 탭의 칸은 다른 칸에서 고른 것까지 걸친 모습으로 그린다 (칸을 바꿔 가며 맞춰 볼 수 있게)
    if (gear) { const html = tileArt(k); if (b.dataset.h !== html) { b.dataset.h = html; b.querySelector('svg').outerHTML = html; } }
  }
  const money = SH.tab === 'skin' ? me.gold : me.gems || 0; // 캐릭터는 골드, 꾸미기와 세트는 자수정
  let text, off = false;
  if (gear && s.none) { const w = worn()[SH.slot]; text = w ? tr('shop.gear_off', { name: gearName(w) }) : tr('shop.gear_bare'); off = !w; }
  else if (using === s.id) { text = tr('shop.in_use'); off = true; }
  else if (own) text = deck ? tr('shop.use_deck', { name: deckName(s.id) }) : gear ? tr('shop.use_gear', { name: gearName(s.id) }) : tr('shop.use_skin', { name: skinName(s.id) });
  else if (s.top) { text = tr('shop.champ_how'); off = true; }
  else if (s.league != null) { text = tr('shop.league_how', { league: lgName(s.league) }); off = true; }
  else if (money < s.price) { text = SH.tab === 'skin' ? tr('shop.short_gold', { n: fmt(s.price - money) }) : tr('shop.short_gems', { n: fmt(s.price - money) }); off = true; }
  else text = SH.tab === 'skin' ? tr('shop.buy_gold', { n: C.chipLabel(s.price) }) : tr('shop.buy_gems', { n: fmt(s.price) });
  go.textContent = text;
  go.disabled = SH.busy || off;
}
const shopSeed = () => ({ skin: conn.me.skin, deck: conn.me.deck, gear: { head: worn().head || '', face: worn().face || '', neck: worn().neck || '' } });
function openShop(tab) { SH.mine = false; if (tab) SH.tab = tab; SH.grp = 'buy'; SH.slot = 'head'; SH.sel = shopSeed(); SH.busy = false; buildShop(); renderShop(); openSheet('shShop'); fitNames(); pinPad(); playDeck(); }
// 홈의 「내 캐릭터」: 가진 캐릭터 · 꾸미기 · 세트만 보여 주고 바꿔 쓸 수 있다
function openMine() { SH.mine = true; SH.tab = 'skin'; SH.slot = 'head'; SH.sel = shopSeed(); SH.busy = false; buildShop(); renderShop(); openSheet('shShop'); fitNames(); pinPad(); }
// 칸을 고른다 (누르거나, 미리보기의 넘기는 단추로). 넘겨서 고른 칸은 목록에서 보이는 곳으로 데려온다.
function shopPick(id, reveal) {
  setSel(id);
  Snd.unlock(); Snd.tap();
  renderShop(); playDeck();
  if (reveal) { const b = [...$('#shop').querySelectorAll('.sk')].find((x) => x.dataset.id === id); if (b) b.scrollIntoView({ block: 'nearest', behavior: A.reduced ? 'auto' : 'smooth' }); }
}
// 미리보기의 앞 · 뒤 단추: 지금 목록에서 옆의 것으로 넘긴다 (끝에서는 처음으로 돈다)
function shopStep(d) {
  const l = shopItems();
  if (l.length < 2) return;
  const i = l.findIndex((x) => x.id === selId());
  shopPick(l[i < 0 ? (d > 0 ? 0 : l.length - 1) : (i + d + l.length) % l.length].id, true);
}
async function shopGo() {
  const me = conn.me, kind = SH.tab, s = shopPicked();
  if (SH.busy || !s) return;
  const takeOff = kind === 'gear' && s.none, was = takeOff ? worn()[SH.slot] : '';
  if (takeOff ? !was : usingId() === s.id) return;
  SH.busy = true; renderShop();
  let msg = '';
  try {
    if (takeOff) { await conn.wear('gear', '', SH.slot); Snd.tap(); msg = tr('shop.gear_off_done', { name: gearName(was) }); }
    else if (ownsId(s.id)) { await conn.wear(kind, s.id); Snd.tap(); msg = kind === 'skin' ? tr('shop.switched_skin', { name: skinName(s.id) }) : kind === 'deck' ? tr('shop.switched_deck', { name: deckName(s.id) }) : tr('shop.switched_gear', { name: gearName(s.id) }); }
    else {
      await conn.buy(kind, s.id); Snd.win(); Snd.buzz([15, 30, 15]);
      msg = kind === 'skin' ? tr('shop.bought_skin', { name: skinName(s.id), gold: fmtFull(me.gold) }) : kind === 'deck' ? tr('shop.bought_deck', { name: deckName(s.id), gems: fmtFull(me.gems || 0) }) : tr('shop.bought_gear', { name: gearName(s.id), gems: fmtFull(me.gems || 0) });
    }
  } catch (e) { msg = errText(e); Snd.nope(); }
  SH.busy = false;
  myLook(); TB.setDeck(me.deck);
  if (SH.mine || kind === 'deck') buildShop(); // 가진 목록 · 묶음의 개수가 바뀐다
  renderShop(msg); renderHome();
}

/* ───────── 친구 · 프로필 · 선물 · 친구 방 ───────── */

const F = { data: null, busy: false, to: '', amt: 0, note: '', cut: false, failed: false };
// 친구 목록의 한 줄: id = 아이디(친구 동작에 쓴다), name = 닉네임(화면에 보인다)
const friendOf = (id) => (F.data ? F.data.list.find((f) => (f.id || f.name) === id) : null);
const nameOf = (id) => { const f = friendOf(id); return f ? f.name : id; };
const tier = (i) => '<em class="tier">' + swatch(i || 0) + lgName(i) + '</em>';
function friendRow(f) {
  const n = esc(f.name), id = esc(f.id || f.name);
  const st = f.state === 'in' ? tr('fr.st_in') : f.state === 'out' ? tr('fr.st_out') : f.room ? tr('fr.st_room') : ''; // 그냥 친구는 아랫줄이 없다 (친구 목록에서 「친구」라고 다시 적지 않는다)
  const btn = (act, text, cls) => '<button class="txt press' + (cls ? ' ' + cls : '') + '" data-act="' + act + '" data-name="' + id + '">' + text + '</button>';
  const who = avatar(f.skin, f.gear) + '<span class="fn"><b>' + n + (f.state === 'friend' ? tier(f.league) : '') + '</b>' + (st ? '<small>' + st + '</small>' : '') + '</span>';
  if (f.state !== 'friend') return '<li>' + who + (f.state === 'in' ? btn('accept', tr('act.accept'), 'yes') + btn('remove', tr('act.decline'), 'no') : btn('remove', tr('act.cancel'), 'no')) + '</li>'; // 수락은 채운 단추, 거절·취소는 조용한 글자
  return '<li><button class="fbtn press" data-act="profile" data-name="' + id + '" aria-label="' + tr('a11y.profile', { name: n }) + '">' + who + '</button>' + (f.room ? btn('join', tr('fr.join')) : '') + '</li>';
}
function renderFriends() {
  const d = F.data;
  $('#frSub').textContent = F.note || (!d ? (F.failed ? '' : tr('fr.loading')) : d.demo ? tr('fr.demo') : tr('fr.sub', { n: fmt(d.gift.left) }));
  fill($('#frList'), !d ? (F.failed ? '' : skel(2, true)) : d.list.length ? d.list.map(friendRow).join('') : '<li class="none">' + tr('fr.none') + '</li>');
}
async function loadFriends() {
  try { F.data = await conn.friends(); F.failed = false; } catch (e) { F.failed = true; $('#frErr').textContent = errText(e); }
  renderFriends();
}
function openFriends(note) {
  F.note = note || ''; F.busy = false; F.failed = false;
  $('#frErr').textContent = '';
  renderFriends();
  openSheet('shFriends');
  return loadFriends();
}
// 친구 시트 안의 동작 하나를 실행한다. 실패하면 이유를 시트에 적는다.
async function friendDo(fn, note, errAt) {
  if (F.busy) return;
  F.busy = true;
  const err = $(errAt || '#frErr');
  err.textContent = '';
  try { await fn(); F.note = note || ''; await loadFriends(); } catch (e) { err.textContent = errText(e); Snd.nope(); }
  F.busy = false;
}
// 방 만들기 (2026-12-16 사용자: "방 만들 때 비공개 방, 공개 방 구분해서"): 고른 종류는 다음에 열 때도 그대로
const RM = { kind: 'open' };
const ROOM_SUB = {
  open: 'room.sub_open',
  private: 'room.sub_private',
};
function renderRoom() {
  for (const b of $('#roomKind').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.v === RM.kind));
  $('#roomSub').textContent = tr(ROOM_SUB[RM.kind]);
  $('#roomGo').textContent = RM.kind === 'open' ? tr('room.make_open') : tr('room.make_private');
}
function openRoom() { renderRoom(); openSheet('shRoom'); }
const joinFriend = (name, errAt) => friendDo(async () => { const r = await conn.peek({ friend: name }); closeSheet(true); enter({ friend: name, league: r.league }); }, '', errAt);
function friendAct(act, name) {
  Snd.tap();
  if (act === 'accept') return friendDo(() => conn.friendAccept(name), tr('fr.now_friends', { name: nameOf(name) }));
  if (act === 'remove') return friendDo(() => conn.friendRemove(name));
  if (act === 'profile') return openProfile(name);
  if (act === 'join') return joinFriend(name);
}
function friendAdd() {
  const inp = $('#frId'), u = inp.value.trim().toLowerCase();
  if (!u) return;
  if (online() && !/^[a-z0-9_]{3,16}$/.test(u)) { $('#frErr').textContent = tr(ERR.bad_username); return; }
  friendDo(async () => { await conn.friendAdd(u); inp.value = ''; }, tr('fr.sent', { id: u }));
}
function joinByCode() {
  const code = normCode($('#frCode').value);
  if (!code) { $('#frErr').textContent = tr('fr.code_len'); return; }
  friendDo(async () => { const r = await conn.peek({ code }); $('#frCode').value = ''; closeSheet(true); enter({ code, league: r.league }); });
}

// 친구 프로필: 캐릭터, 최고 리그, 전적. 선물·같이 하기·친구 끊기는 여기서 한다.
function renderProfile(err) {
  const f = friendOf(F.to);
  if (!f) return;
  const st = f.stats || {};
  $('#fpAv').innerHTML = avatar(f.skin, f.gear);
  $('#fpName').textContent = f.name;
  $('#fpTier').innerHTML = tr('fr.best_league') + tier(f.league) + (f.room ? '<br>' + tr('fr.st_room') : ''); // 지금 상태는 제 줄에
  $('#fpStats').innerHTML = statRows(st, f.id || f.name) + '<li class="go"><span>' + tr('fr.recent') + '</span><button class="lbtn" id="fpHist">' + tr('act.view') + '</button></li>';
  $('#fpErr').textContent = err || '';
  show($('#fpJoin'), !!f.room);
  $('#fpCut').textContent = F.cut ? tr('fr.cut_again') : tr('fr.cut');
}
function openProfile(name) { F.to = name; F.cut = false; F.busy = false; renderProfile(); openSheet('shFriend'); }
async function profileCut() {
  if (!F.cut) { F.cut = true; return renderProfile(); }
  const id = F.to, name = nameOf(id);
  try { await conn.friendRemove(id); openFriends(tr('fr.cut_done', { name })); } catch (e) { F.cut = false; renderProfile(errText(e)); }
}

function renderGift(err) {
  const d = F.data, left = d ? d.gift.left : GIFT.send;
  $('#giftSay').textContent = tr('gift.to', { name: nameOf(F.to) });
  $('#giftSub').textContent = d && d.demo ? tr('gift.demo') : tr('gift.sub', { left: fmt(left), gold: fmtFull(conn.me.gold), recv: fmt(GIFT.recv) });
  $('#giftErr').textContent = err || '';
  $('#giftAmt').innerHTML = GIFT.options.map((v) => '<button data-v="' + v + '" aria-pressed="' + (v === F.amt) + '"' + (v > left ? ' disabled' : '') + '>' + fmt(v) + '</button>').join('');
  const go = $('#giftGo');
  go.textContent = left < GIFT.options[0] ? tr('gift.done_today') : tr('gift.send_n', { n: fmt(F.amt) });
  go.disabled = F.busy || F.amt > left;
}
function openGift() {
  const left = F.data ? F.data.gift.left : GIFT.send;
  F.busy = false;
  F.amt = GIFT.options.filter((v) => v <= left).slice(0, 2).pop() || GIFT.options[0];
  renderGift();
  openSheet('shGift');
}
async function giftGo() {
  if (F.busy) return;
  F.busy = true; renderGift();
  try {
    const r = await conn.gift(F.to, F.amt);
    if (F.data) F.data.gift.left = r.left;
    Snd.win(); Snd.buzz([15, 30, 15]);
    F.busy = false;
    renderHome();
    openFriends(tr('gift.sent', { name: nameOf(F.to), n: fmt(F.amt), left: fmt(r.left) }));
  } catch (e) { F.busy = false; Snd.nope(); renderGift(errText(e)); }
}

// 초대 링크: 받은 사람이 열면 로그인(가입) 뒤에 이 방의 바이인 화면으로 바로 간다 (takeInvite · useInvite). 주소에는 방 코드만 싣는다
const roomLink = (code) => new URL((lang() === 'ko' ? '/' : '/' + lang() + '/') + '?room=' + code, location.origin).href;
// 공유 단추 (2026-12-17 사용자: "게임 방 들어올 수 있는 링크 만들 수 있도록(게임방에서 공유 버튼 추가하고 클릭해서)")
//  휴대폰: 기기의 공유 창(카카오톡 · 메시지 …). PC 나 공유 창이 없는 브라우저: 링크를 복사하고 알린다
async function shareRoom() {
  if (!T.code || !online()) return;
  Snd.tap();
  const code = T.code, url = roomLink(code);
  const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  if (touch && navigator.share) {
    try { await navigator.share({ title: tr('meta.title'), text: tr('room.share_text', { code }), url }); return; } catch (e) { if (e && e.name === 'AbortError') return; /* 공유 창을 못 열었다: 복사해 둔다 */ }
  }
  try { await navigator.clipboard.writeText(url); TB.toast(tr('room.link_copied')); } catch (e) { TB.toast(tr('room.link_fail', { code })); }
}
// 초대 링크(?room=방 코드)로 왔다: 코드를 챙겨 두고 주소에서는 지운다 (새로 고치거나 뒤로가기로 돌아왔을 때 또 들어가려 하지 않게).
// 예전 화면에서 스크립트가 다 받아지기 전에 단추를 눌러 주소에 붙었던 폼 값(?username=…&password=…)도 같이 지운다 (이제는 붙지 않는다: 폼의 onsubmit)
function takeInvite() {
  try {
    const u = new URL(location.href), junk = ['room', 'username', 'nickname', 'recovery', 'password'].filter((k) => u.searchParams.has(k));
    if (!junk.length) return;
    const code = normCode(u.searchParams.get('room'));
    for (const k of junk) u.searchParams.delete(k);
    history.replaceState(null, '', u.pathname + u.search + u.hash);
    if (code && online()) S.invite = code;
  } catch (e) { /* 주소를 읽지 못하면 초대 없이 연다 */ }
}
// 홈이 한가해지면(로그인 · 가입이 끝나고 시트가 닫혔을 때) 초대받은 방으로: 방이 있는지 보고 바이인 화면을 연다. 없으면 홈에 알린다
async function useInvite() {
  const code = S.invite;
  if (!code || sheet || S.busy || S.booting || S.screen !== 'home' || !online()) return false;
  S.invite = '';
  try { const r = await conn.peek({ code }); if (S.screen === 'home' && !sheet && !S.busy) enter({ code, league: r.league }); } catch (e) { Snd.nope(); if (S.screen === 'home') renderHome(e.code === 'no_room' ? tr('room.invite_gone') : errText(e)); }
  return true;
}

async function copyCode() {
  if (!T.code) return;
  Snd.tap();
  try { await navigator.clipboard.writeText(T.code); if (!K.on && !X.on) TB.say(tr('room.copied', { code: T.code })); } catch (e) { if (!K.on && !X.on) TB.say(tr('room.code_is', { code: T.code })); }
}

/* ───────── 기록 (내가 한 경기) ───────── */

// 이 기기에 남겨 둔 기록을 먼저 보여 주고, 서버에서 새로 받으면 달라진 경우에만 다시 그린다.
// 남겨 둔 기록이 없으면 회색 줄로 자리를 잡아 둔다. 테이블에서 일어나면 새 경기가 생기니 미리 받아 둔다.
const H = { list: null, err: null, dirty: false, busy: false };
// 지금까지의 전적 줄: 아이디(친구 프로필에서만) · 친 판 · 이긴 판 · 가장 큰 팟 · 최고 족보
const statRows = (st, id) => (id ? [[tr('set.id'), id]] : []).concat([[tr('stat.hands'), st.hands ? tr('stat.n_hands', { n: fmt(st.hands) }) : tr('stat.none')], [tr('stat.wins'), st.hands ? tr('stat.n_hands', { n: fmt(st.wins || 0) }) : tr('stat.none')],
  [tr('stat.big'), st.big ? tr('stat.chips', { n: fmt(st.big) }) : tr('stat.none')], [tr('stat.best'), st.bestName ? handT(st.bestName) : tr('stat.none')]])
  .map(([k, v]) => '<li><span>' + k + '</span><span>' + esc(v) + '</span></li>').join('');
const oldGem = (i) => !LEAGUES[i || 0]; // 예전 자수정 리그(8~10)의 기록: 결과가 자수정이다
const histRow = (g) => '<li>' + swatch(g.league) + '<span class="fn"><b>' + dateShort(g.at) + '</b><small>' + esc(tr('hist.row', { league: oldGem(g.league) ? tr('hist.old_gem') : lgName(g.league), friends: !!g.friends, hands: g.hands, best: g.best ? handT(g.best) : '' })) + '</small></span>'
  + '<b class="res' + (g.net < 0 ? ' down' : '') + '">' + (oldGem(g.league) ? tr('home.gems') + ' ' : '') + (g.net > 0 ? '+' : g.net < 0 ? '−' : '') + fmt(Math.abs(g.net)) + '</b></li>';
const histOpen = () => !!sheet && sheet.id === 'shHist';
function renderHist() {
  const st = conn.me.stats;
  $('#histSub').textContent = H.err ? errText(H.err) : st.hands ? '' : tr('hist.none');
  fill($('#histStats'), st.hands ? statRows(st) : '');
  // 목록을 아직 모르면: 한 판이라도 했으면 회색 줄, 아니면 빈 목록
  fill($('#histList'), H.list ? H.list.map(histRow).join('') : st.hands && !H.err ? skel(3) : '');
}
async function loadHist() {
  if (H.busy) return;
  H.busy = true;
  try { H.list = (await conn.history()).list || []; H.err = null; H.dirty = false; } catch (e) { if (!H.list) H.err = e; }
  H.busy = false;
  if (histOpen()) renderHist();
}
function openHist() {
  const c = conn.histCached ? conn.histCached() : null;
  H.list = c ? c.list : null; H.err = null;
  renderHist();
  openSheet('shHist');
  if (c && !H.dirty && Date.now() - c.at < 15000) return; // 방금 받아 둔 기록이면 다시 묻지 않는다
  if (H.busy) return; // 미리 받는 중: 받으면 이 시트를 다시 그린다
  return loadHist();
}
// 기록을 미리 받아 둔다 (시트를 열면 바로 보이게). 온라인에서만: 연습 모드는 기기 안에 있어서 늘 바로 나온다
function prefetchHist() { if (online() && conn.me.stats.hands) loadHist(); }

/* ───────── 친구의 최근 경기 (친구 프로필 → 최근 경기 보기) ───────── */

// 내 기록 창과 같은 줄을 쓴다. 받는 동안에는 회색 줄, 받은 뒤에는 목록이나 「아직 없어요」.
const FH = { to: '', list: null, err: null, demo: false };
const fhOpen = () => !!sheet && sheet.id === 'shFHist';
function renderFHist() {
  $('#fhSay').textContent = tr('fh.title', { name: nameOf(FH.to) });
  const none = !!FH.list && !FH.list.length;
  $('#fhSub').textContent = FH.err ? errText(FH.err) : none ? tr('fh.none') : FH.demo ? tr('fh.demo') : '';
  show($('#fhSub'), !!$('#fhSub').textContent);
  fill($('#fhList'), FH.list ? FH.list.map(histRow).join('') : FH.err ? '' : skel(3));
}
async function openFHist() {
  const to = F.to;
  FH.to = to; FH.list = null; FH.err = null; FH.demo = false;
  renderFHist();
  openSheet('shFHist');
  try { const r = await conn.friendHistory(to); if (FH.to !== to) return; FH.list = r.list || []; FH.demo = !!r.demo; } catch (e) { if (FH.to !== to) return; FH.err = e; }
  if (fhOpen()) renderFHist();
}

/* ───────── 출석 체크 (7일 출석부) ───────── */

// 하루(한국 시간)에 한 번, 다음 칸을 받는다. 빠진 날이 있어도 이어서 받고, 일곱 칸을 채우면 1일차로 돌아간다.
// 칸과 보상은 서버가 정한다 (src/core/leagues.js 의 ATTEND). 화면은 받은 칸 수(n)와 오늘 받았는지만 안다.
const AT = { busy: false, got: null, err: '', at: 0 };
// 오늘 받았는지: 서버가 알려 준 날(day)이 지났으면 다시 받을 수 있다 (자정을 넘겨 켜 둔 화면)
const attToday = () => { const a = conn.me.att; return !!(a && a.today && (a.day == null || a.day === dayStart(Date.now()))); };
// 화면에 그릴 한 바퀴: got = 이 바퀴에서 받은 칸 수 · slot = 오늘 칸 (받았든, 받을 차례든)
function attView() {
  const n = Math.max(0, Number(conn.me.att && conn.me.att.n) || 0), today = attToday() && n > 0;
  const got = today ? ((n + ATTEND.length - 1) % ATTEND.length) + 1 : n % ATTEND.length;
  return { today, got, slot: today ? got - 1 : got };
}
const attPrize = (i) => { const p = ATTEND[i % ATTEND.length]; return { gems: !!p.gems, n: fmt(p.gems || p.gold) }; };
const ATT_ONE = ATTEND.every((p) => p.gems) || ATTEND.every((p) => p.gold); // 보상이 한 가지 재화뿐이면 칸마다 이름을 되풀이하지 않고 안내 줄에서 한 번만 말한다
const ATT_TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.6 4.6L19 7.5"/></svg>';
function renderAtt() {
  const v = attView();
  $('#attSay').textContent = AT.got ? tr('att.say_got', attPrize(AT.got.slot)) : v.today ? tr('att.say_done') : tr('att.say_go', { n: v.slot + 1 });
  $('#attSub').textContent = !v.today ? tr(ATT_ONE && ATTEND[0].gems ? 'att.sub_gems' : 'att.sub') : v.got >= ATTEND.length ? tr('att.sub_wrap') : tr('att.sub_next', Object.assign({ day: v.slot + 2 }, attPrize(v.slot + 1)));
  fill($('#attGrid'), ATTEND.map((_, i) => {
    const p = attPrize(i), done = i < v.got, now = i === v.slot;
    return '<li class="' + (done ? 'done' : '') + (now ? ' now' : '') + (AT.got && AT.got.slot === i ? ' just' : '') + '" aria-label="' + esc(tr('att.cell', Object.assign({ day: i + 1, done, now }, p))) + '"><small>' + (done ? ATT_TICK : '') + tr('att.day', { n: i + 1 }) + '</small><b>+' + p.n + '</b>' + (ATT_ONE ? '' : '<span>' + tr(p.gems ? 'att.gems' : 'att.gold') + '</span>') + '</li>';
  }).join(''));
  $('#attErr').textContent = AT.err || '';
  const go = $('#attGo');
  show(go, !v.today);
  go.textContent = tr('att.go', attPrize(v.slot));
  go.disabled = AT.busy;
  $('#attClose').className = (v.today ? 'pill' : 'txt') + ' press'; // 받은 뒤에는 닫기가 이 창의 하나뿐인 단추다
}
// 창 안에서 막 받았을 때는 창의 높이와 안내 줄의 높이를 그대로 붙잡아 둔다: 칸들이 제자리에 있어야 방금 받은 칸의 표시가 눈에 들어온다
const attHold = (on) => { const sh = $('#shAtt'), sub = $('#attSub'); sh.style.minHeight = on ? sh.offsetHeight + 'px' : ''; sub.style.minHeight = on ? sub.offsetHeight + 'px' : ''; };
function openAtt() { AT.busy = false; AT.got = null; AT.err = ''; attHold(false); renderAtt(); openSheet('shAtt'); }
// 닫기: 받자마자 같은 자리에 온 「닫기」가 겹쳐 눌려 결과도 못 보고 닫히지 않게, 받은 직후 잠깐은 듣지 않는다
function attClose() { if (Date.now() - AT.at < 500) return; closeSheet(); }
async function attGo() {
  if (AT.busy || attView().today) return;
  AT.busy = true; AT.err = ''; renderAtt(); // 누르자마자 눌린 표시 (서버 답을 기다리지 않는다)
  try {
    const r = await conn.attend();
    attHold(true);
    AT.got = r.got; AT.at = Date.now();
    Snd.win(); Snd.buzz([15, 30, 15]);
  } catch (e) {
    // 다른 기기에서 이미 받았다: 받은 것으로 그리고, 칸 수를 서버에서 다시 받는다
    if (e.code === 'attended') { if (conn.refresh) await conn.refresh().catch(() => {}); } else { AT.err = errText(e); Snd.nope(); }
  }
  AT.busy = false;
  renderHome();
  renderAtt();
}

/* ───────── 설정: 닉네임 · 아이디 · 복구 코드 · 개발자 도구 ───────── */

function openSettings() { codeArmed = false; $('#btnCode').textContent = tr('code.new'); openSheet('shSet'); }
function openName() {
  $('#nameIn').value = ''; $('#nameErr').textContent = '';
  $('#nameSub').textContent = tr('idn.sub', { id: conn.me.id });
  openSheet('shName');
  $('#nameIn').focus();
}
// 계정 삭제 (2026-12-16 사용자: "계정 삭제 버튼도 추가해줘. 삭제할 때는 비밀번호 입력하고 인증돼야 삭제되도록"):
// 비밀번호를 넣으면 서버가 그 비밀번호로 한 번 더 로그인해 보고, 맞을 때만 계정과 모든 기록을 지운다. 지우면 로그인 첫 화면으로 간다.
function openDel() {
  $('#delIn').value = ''; $('#delErr').textContent = '';
  openSheet('shDel');
  $('#delIn').focus();
}
let delBusy = false;
async function delGo() {
  const pw = $('#delIn').value, err = $('#delErr'), go = $('#delGo');
  if (delBusy) return;
  Snd.unlock();
  err.textContent = '';
  if (!pw) { err.textContent = tr('del.need_pw'); Snd.nope(); $('#delIn').focus(); return; }
  delBusy = true; go.disabled = true; go.textContent = tr('st.checking');
  try {
    await conn.deleteAccount(pw);
    $('#delIn').value = '';
    closeSheet(true); TU.asked = false; $('#authId').value = ''; F.data = null; H.list = null; H.dirty = false; AU.trial = false;
    showAuth(tr('del.done'));
  } catch (e) { err.textContent = errText(e); Snd.nope(); $('#delIn').select(); }
  delBusy = false; go.disabled = false; go.textContent = tr('del.go');
}
let nameBusy = false;
async function nameGo() {
  const u = $('#nameIn').value.trim().toLowerCase(), err = $('#nameErr');
  if (nameBusy) return;
  err.textContent = '';
  if (!/^[a-z0-9_]{3,16}$/.test(u)) { err.textContent = tr(ERR.bad_username); return; }
  nameBusy = true;
  try { await conn.rename(u); Snd.tap(); renderHome(); openSettings(); } catch (e) { err.textContent = errText(e); Snd.nope(); }
  nameBusy = false;
}
// 닉네임: 테이블·랭킹·친구 목록에 보이는 이름
function openNick() {
  const n = conn.me.name;
  $('#nickIn').value = ''; $('#nickErr').textContent = '';
  $('#nickSub').textContent = tr('nick.sub', { name: n, online: online() });
  openSheet('shNick');
  $('#nickIn').focus();
}
let nickBusy = false;
async function nickGo() {
  const n = normNick($('#nickIn').value), err = $('#nickErr');
  if (nickBusy) return;
  err.textContent = '';
  if (!n) { err.textContent = tr(ERR.bad_nick); return; }
  nickBusy = true;
  try { await conn.nickname(n); Snd.tap(); renderHome(); openSettings(); } catch (e) { err.textContent = errText(e); Snd.nope(); }
  nickBusy = false;
}
// 복구 코드: 비밀번호를 잊었을 때 쓴다. 가입할 때 하나 받고, 설정에서 새로 만들 수 있다 (전 코드는 그때부터 못 쓴다). 코드는 한 번만 보여 준다.
let codeArmed = false;
function openCode(code, note) {
  $('#codeVal').textContent = code;
  $('#codeSub').textContent = note || tr('code.sub');
  $('#codeErr').textContent = '';
  $('#codeCopy').textContent = tr('act.copy');
  openSheet('shCode');
}
async function codeNew() {
  if (!codeArmed && conn.me.recovery) { codeArmed = true; $('#btnCode').textContent = tr('code.again'); Snd.tap(); return; } // 전 코드를 못 쓰게 되니 한 번 더 묻는다
  codeArmed = false; $('#btnCode').textContent = tr('code.new');
  try { const c = await conn.recoveryNew(); renderHome(); openCode(c, tr('code.fresh')); } catch (e) { Snd.nope(); $('#codeNow').textContent = errText(e); }
}
async function copyRecovery() {
  try { await navigator.clipboard.writeText($('#codeVal').textContent); $('#codeCopy').textContent = tr('act.copied'); Snd.tap(); } catch (e) { $('#codeErr').textContent = tr('code.copy_fail'); }
}

// cur: 바꿀 돈 (gold 골드 · gem 자수정)
const AD = { who: null, mode: 'add', cur: 'gold', busy: false };
function renderAdmin(err) {
  const w = AD.who;
  $('#admWho').textContent = w ? tr('adm.who', { name: w.nick && w.nick !== w.name ? w.nick + '(' + w.name + ')' : w.name, gold: fmtFull(w.gold), gems: fmtFull(w.gems || 0), league: lgName(w.league), hands: (w.stats && w.stats.hands) || 0 }) : tr('adm.hint');
  for (const b of $('#admMode').children) b.setAttribute('aria-pressed', String(b.dataset.v === AD.mode));
  for (const b of $('#admCur').children) b.setAttribute('aria-pressed', String(b.dataset.v === AD.cur));
  $('#admSay').textContent = AD.cur === 'gem' ? tr('adm.gems') : tr('adm.gold');
  $('#admAmtL').textContent = AD.cur === 'gem' ? tr('adm.amt_gems') : tr('adm.amt_gold');
  $('#admErr').textContent = err || '';
}
function openAdmin() { AD.who = null; AD.mode = 'add'; AD.cur = 'gold'; AD.busy = false; $('#admId').value = ''; $('#admAmt').value = ''; renderAdmin(); openSheet('shAdmin'); }
async function adminFind() {
  const u = $('#admId').value.trim().toLowerCase();
  if (!u || AD.busy) return;
  AD.busy = true;
  try { AD.who = await conn.adminFind(u); renderAdmin(); } catch (e) { AD.who = null; renderAdmin(errText(e)); }
  AD.busy = false;
}
async function adminApply() {
  const amount = Number($('#admAmt').value.replace(/[^0-9]/g, ''));
  if (AD.busy) return;
  if (!AD.who) return renderAdmin(tr('adm.find_first'));
  if (!Number.isFinite(amount) || (AD.mode !== 'set' && amount <= 0)) return renderAdmin(tr(ERR.bad_amount));
  AD.busy = true;
  try {
    const r = await conn.adminGold(AD.who.name, AD.mode, amount, AD.cur);
    if (AD.cur === 'gem') AD.who.gems = r.after; else AD.who.gold = r.after;
    $('#admAmt').value = '';
    Snd.tap();
    renderAdmin();
    $('#admWho').textContent += ' (' + fmtFull(r.before) + ' → ' + fmtFull(r.after) + ')';
    if (AD.who.name === conn.me.name && conn.refresh) { await conn.refresh(); renderHome(); }
  } catch (e) { renderAdmin(errText(e)); }
  AD.busy = false;
}

/* ───────── 들어가기 · 나가기 ───────── */

async function toHome(msg) {
  const xs = X.on;
  C.discard(P.stack[0].chips.splice(0), rackPos, { stagger: 8, sound: false });
  hideX(true);
  await A.wait(200);
  TB.reset();
  await bloom(false);
  if (xs) dropX();
  matchEnd();
  S.screen = 'home'; S.busy = false;
  renderHome(msg || '');
}

/* ───────── 홀덤 배우기 (튜토리얼) ───────── */
// 2026-12-16 사용자: "처음 가입했을 때 홀덤 규칙 자세하게 알려 주는 튜토리얼" — 연습 한 판 따라 하기 · 끝까지 하면 자수정 20 · 가입한 사람만 · 건너뛰면 보상 없음.
// 가입하고 처음(서버의 tut 이 null)이면 홈에서 한 번 묻는다. 설정의 「홀덤 배우기」로 언제든 다시 할 수 있다 (보상은 처음 한 번).
const TU = { run: null, asked: false, got: 0 };
function askTut() {
  if (S.invite) { useInvite(); return; } // 초대 링크로 왔으면 방이 먼저다 (홀덤 배우기는 다음에 묻는다)
  if (TU.asked || TU.run || sheet || S.busy || S.booting || S.trial || S.screen !== 'home' || !online() || conn.me.tut !== null) return;
  TU.asked = true;
  openSheet('shTut');
}
async function tutSkip() {
  closeSheet();
  try { await conn.tutorial(false); } catch (e) { /* 다음에 다시 묻는다 */ TU.asked = false; }
  renderHome(tr('tut.skip_note'));
}
async function tutStart() {
  closeSheet(true);
  if (S.busy || S.screen !== 'home' || TU.run) return;
  Snd.unlock();
  S.busy = true; TU.got = 0;
  myLook();
  TB.reset(); TB.setLeague(0); T.me = 0;
  const keep = { send: T.send, onEnd: T.onEnd, timed: T.timed, canThrow: T.canThrow };
  T.onEnd = null; T.timed = false; T.canThrow = () => false;
  el.table.classList.add('tut');
  const tutor = createTutor({
    TB, T, A, me: conn.me,
    mode: (m) => { el.table.dataset.tut = m || ''; },
    guide: () => openSheet('shGuide'),
    finish: async () => { const r = await conn.tutorial(true); TU.got = r.got || 0; if (TU.got) Snd.win(true); return r; },
  });
  TU.run = tutor;
  await bloom(true, () => TB.layout());
  S.screen = 'table'; S.busy = false;
  let end = 'quit';
  try { end = await tutor.run(); } catch (e) { console.error(e); }
  TU.run = null;
  if (K.on) kDone(null);
  Object.assign(T, keep);
  el.table.classList.remove('tut'); el.table.dataset.tut = '';
  closeSheet(true);
  S.busy = true;
  await toHome(end !== 'done' ? tr('tut.again_note') : TU.got ? tr('tut.got', { n: TU.got }) : tr('tut.go_real'));
}

// target: 없으면 내 리그의 아무나 만나는 테이블, { create } 친구 방 만들기, { code } 코드로 들어가기, { friend } 친구가 있는 방으로.
// 친구 방에 들어갈 때는 그 방의 리그(target.league)를 따른다.
// 가입 없이 한 판: 교환 화면 없이 브론즈 리그에 바로 앉는다 (칩은 최대 바이인)
async function trialEnter() {
  if (S.busy || S.screen !== 'home') return;
  Snd.unlock();
  const lg = 0, L = LEAGUES[lg];
  S.busy = true; S.wantX = false; S.startGold = purse(); S.lg = lg; K.miss = 0;
  document.documentElement.classList.add('trial');
  myLook();
  TB.reset(); TB.setLeague(lg); T.me = 0;
  await bloom(true, () => TB.layout()); // 테이블이 보이자마자 자리를 잡는다
  S.screen = 'table';
  TB.say(tr('trial.say'));
  try {
    const r = await conn.match(L.maxBuy, { league: lg });
    if (r.view) TB.push([{ t: 'sync', view: r.view }]);
    conn.ready();
  } catch (e) { trialDone(true); return; }
  S.busy = false;
}
// 한 판이 끝났다 (또는 나가기를 눌렀다): 칩을 치우고 로그인(가입) 화면으로 간다
async function trialDone(now) {
  if (S.trialEnd) return;
  S.trialEnd = true;
  if (K.on) kDone(null);
  try { await conn.leave(); } catch (e) { /* 연습 테이블은 이 기기 안에만 있다 */ }
  if (!now) { TB.say(tr('trial.done')); await A.wait(1800); }
  // 연습 페이지를 방문 기록에 남기지 않는다: 가입하고 나서 뒤로가기를 눌렀을 때 연습 테이블로 돌아가지 않게
  location.replace(new URL('../#trial', location.href).href);
}

/* ───────── 매칭 대기 ───────── */
// 2026-12-16 사용자: 사람 하나와 AI 다섯이 치는 테이블에 들어가면 「이번 판이 끝나면 앉아요」와 나 혼자인 빈 테이블이 떠서 AI 라는 게 티 난다
// → 매칭 잡을 때 매칭 대기 화면. 게임 시작은 칩을 고른 뒤부터 자리가 잡힐 때까지 이 화면으로 기다린다.
// 판 도중이라 줄을 섰으면 판이 끝나 자리에 앉을 때까지 이어지고(테이블은 앉은 뒤에 보인다), 바로 앉으면 잠깐 보였다가 테이블로 바뀐다.
// 코드 · 친구로 들어간 방이 꽉 차 줄을 섰을 때도 같은 화면으로 기다린다 (「자리가 나길 기다리고 있어요」).
// 움직임 (2026-12-16 사용자: "매칭 애니메이션 좀 더 매끄럽게"): 모두 transform · opacity 만 쓴다.
//  들어올 때 — 교환 화면이 사라지는 동안 점이 살짝 커지며 나타나고, 고리 · 아래 글자가 뒤따른다(CSS transition).
//  기다릴 때 — 꼬리가 흐려지는 고리가 일정하게 돈다(합성 층에서 돌아 화면이 바빠도 끊기지 않는다).
//  잡혔을 때 — 점이 펠트 자리로 커지며 사라지고, 그 자리에 펠트가 살짝 커지며 나타난 뒤 카드 · 칩 · 아래 패널이 뒤따른다.
const M = { on: false, t0: 0, timer: 0, ask: false, stop: false, queued: false, done: '', bye: '', closing: false, anims: [], seq: 0 };
const OUT = 'cubic-bezier(.23,1,.32,1)', SETTLE = 'cubic-bezier(.32,.72,0,1)';
function matchOn(title, stopText, done, bye) {
  const m = $('#match');
  if (M.anims.length) { M.seq++; for (const a of M.anims.splice(0)) a.cancel(); } // 테이블로 걷던 중이면 그만두고 매칭 화면을 그대로 쓴다
  if (!M.on) { M.t0 = Date.now(); M.stop = false; }
  M.on = true; M.queued = false; M.done = done; M.bye = bye || tr('match.canceled');
  $('#mStop').textContent = stopText; $('#mStop').disabled = false; $('#mSub').hidden = false;
  m.style.top = el.stage.offsetTop + 'px';
  el.table.classList.add('mmode');
  if (m.hidden) { show(m, true); m.classList.remove('on'); void m.offsetWidth; } // 처음 그린 모습(작고 투명)에서 시작해야 커지며 나타난다
  m.classList.add('on');
  sayIn(title);
  tickMatch();
  clearInterval(M.timer); M.timer = setInterval(tickMatch, 1000);
}
// 위 문장을 바꾸며 살짝 떠오르게 한다 (같은 문장이면 그대로)
function sayIn(text) {
  const key = Array.isArray(text) ? text.join('\n') : text;
  if (!key || el.say.dataset.k === key) return;
  TB.say(text, true);
  if (!A.reduced && el.say.animate) el.say.animate([{ opacity: 0, transform: 'translateY(5px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: OUT });
}
function tickMatch() {
  const s = Math.max(0, Math.floor((Date.now() - M.t0) / 1000));
  $('#mTime').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
// 자리를 잡았다: 매칭 화면을 걷고 테이블을 보인다. 너무 빨리 잡혀도 점이 나타나 고리가 한 바퀴쯤 돈 뒤에 넘어간다.
async function matchOff(say) {
  if (!M.on || M.closing) return;
  M.closing = true;
  const rest = 1000 - (Date.now() - M.t0);
  if (rest > 0) await A.wait(rest);
  M.closing = false;
  if (!M.on) return; // 그사이 취소했다
  M.on = false; M.queued = false; M.ask = false; clearInterval(M.timer);
  $('#mStop').disabled = true; $('#mSub').hidden = true; // 매칭됐으면 「자리가 나면…」은 지운다
  // 「매칭됐어요」를 보인다. 다만 이미 내 차례면 테이블이 미뤄 둔 물음(「체크할까요, 걸까요?」)을 보인다
  const g = TB.heldSay();
  sayIn(K.on && g ? g : say || g || '');
  await matchReveal();
  const later = TB.heldSay(); // 걷는 동안 테이블이 미뤄 둔 문장 (판이 벌써 움직였다)
  if (later) TB.say(later);
}
// 점이 테이블이 된다: 고리 · 시간 · 글자를 먼저 걷고, 점이 펠트 자리로 커지며 사라지는 동안 펠트 · 자리가 나타나고(펠트는 살짝 커지며),
// 그 위의 카드 · 칩 · 아래 패널이 뒤따른다. 자리 · 카드의 위치는 건드리지 않는다(펠트만 커진다): 그동안 놓이는 카드가 어긋나지 않게.
function matchReveal() {
  const m = $('#match'), dot = $('.m-dot', m), id = ++M.seq;
  const done = () => {
    if (M.seq !== id) return;
    el.table.classList.add('m-still'); // 걷은 뒤 CSS 로 되돌아갈 때 다시 사라졌다 나타나지 않게
    el.table.classList.remove('mmode');
    m.classList.remove('on'); show(m, false);
    void el.table.offsetWidth;
    for (const a of M.anims.splice(0)) a.cancel();
    requestAnimationFrame(() => el.table.classList.remove('m-still'));
  };
  if (A.reduced || !dot.animate) { done(); return Promise.resolve(); }
  const f = el.felt.getBoundingClientRect(), d = dot.getBoundingClientRect();
  const dx = f.left + f.width / 2 - (d.left + d.width / 2), dy = f.top + f.height / 2 - (d.top + d.height / 2);
  const s = Math.max(1, (0.9 * Math.min(f.width, f.height)) / Math.max(1, d.width)); // 펠트 레일 안쪽까지만 커진다
  const go = (node, frames, o) => { M.anims.push(node.animate(frames, { fill: 'both', ...o })); };
  for (const n of m.querySelectorAll('.m-spin, .m-time, .m-suit, .m-sub, .m-stop')) go(n, [{ opacity: getComputedStyle(n).opacity }, { opacity: 0 }], { duration: 150, easing: 'ease-out' });
  // 점이 커지며 흐려지는 동안 같은 자리에서 펠트가 나타난다 (두 모습이 겹쳐 머무는 때가 짧게)
  go(dot, [{ transform: 'none' }, { transform: 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) scale(' + s.toFixed(3) + ')' }], { duration: 520, easing: SETTLE });
  go(dot, [{ opacity: 1 }, { opacity: 0 }], { duration: 230, delay: 150, easing: 'ease-out' });
  go(el.stage, [{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 150, easing: 'ease-out' });
  go(el.felt, [{ transform: 'scale(.97)' }, { transform: 'none' }], { duration: 480, delay: 150, easing: OUT });
  // PC: 기다리는 동안 문장은 가운데 판의 왼쪽 끝에, 테이블이 나오면 펠트의 왼쪽 끝에 있다. 펠트가 펼쳐지는 동안 문장도 그 자리로 옮겨 간다 (끝나고 한 번에 튀지 않게).
  if (el.table.dataset.mode === 'land') {
    const sayEl = $('#say'), shift = parseFloat(getComputedStyle(sayEl).paddingLeft) - 0.14 * parseFloat(el.table.style.getPropertyValue('--tw'));
    if (shift > 1) go(sayEl, [{ transform: 'none' }, { transform: 'translateX(' + (-shift).toFixed(1) + 'px)' }], { duration: 480, delay: 150, easing: OUT });
  }
  [el.Lcards, el.Lstage, el.Lfx, el.Lrail, el.panel].forEach((n, i) => go(n, [{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 340 + i * 24, easing: 'ease-out' }));
  return Promise.all(M.anims.map((a) => a.finished.catch(() => {}))).then(done);
}
// 매칭 화면을 바로 치운다 (홈으로 가는 길 · 오류 · 취소). 걷는 중이던 움직임도 멈춘다.
function matchEnd() {
  M.on = false; M.queued = false; M.ask = false; M.closing = false; M.seq++; clearInterval(M.timer);
  for (const a of M.anims.splice(0)) a.cancel();
  const m = $('#match');
  m.classList.remove('on'); show(m, false);
  el.table.classList.remove('mmode');
  TB.heldSay();
}
// 매칭 취소. 서버에 묻는 중이면 답이 온 뒤에 일어난다 (답이 오기 전에 화면만 나가면 잡힌 자리가 그대로 남는다)
function matchStop() {
  if (!M.on || M.stop) return;
  Snd.tap();
  if (M.ask) { M.stop = true; $('#mStop').disabled = true; $('#mStop').textContent = tr('match.canceling'); return; }
  leave(M.bye);
}

async function enter(target) {
  Snd.unlock();
  // 서버에서 내 정보를 받기 전: 점만 있는 시작 화면이면 누르지 않은 셈 치고, 남겨 둔 정보로 그린 홈이면 받을 때까지 기다렸다가 들어간다
  if (S.booting) { if (!S.warm || !(await S.ready)) return; }
  if (S.busy || S.screen !== 'home') return;
  const lg = target && target.league != null ? clamp(Number(target.league) || 0, 0, LEAGUES.length - 1) : S.league;
  const have = purse();
  if (have < LEAGUES[lg].minBuy && backOf() > 0) { renderHome(tr(ERR.pending)); waitBack(1500); return; } // 앞 판의 칩이 돌아오면 앉을 수 있다
  if (have < LEAGUES[lg].minBuy) {
    shake($('#dot')); Snd.nope();
    renderHome(conn.me.gold < LEAGUES[0].minBuy ? tr('home.need_free') : tr('home.need_gold', { league: lgName(lg), n: fmt(LEAGUES[lg].minBuy) }));
    return;
  }
  S.busy = true; S.wantX = false; S.startGold = have; S.lg = lg; K.miss = 0;
  $('#btnX').setAttribute('aria-pressed', 'false');
  myLook();
  TB.reset();
  TB.setLeague(lg);
  T.me = 0;
  X.waitText = !target ? tr('x.finding') : target.create ? (target.open ? tr('room.making_open') : tr('room.making_private')) : tr('room.entering');
  // 테이블이 보이자마자(점이 아직 덮고 있을 때) 교환 화면으로 바꿔 둔다: 테이블이 잠깐 보였다 바뀌지 않게
  el.table.classList.add('xmode');
  let pick = null;
  await bloom(true, () => { pick = openX(true, !target ? '' : target.create ? (target.open ? tr('x.ask_open') : tr('x.ask_private')) : target.code ? tr('x.ask_room') : tr('x.ask_friend'), true); });
  S.screen = 'table';
  const matching = !target; // 게임 시작: 칩을 고르면 자리가 잡힐 때까지 매칭 대기 화면
  let amount = await pick;
  for (;;) {
    if (amount == null) { if (S.screen === 'table' && !S.leaving) await toHome(); return; }
    X.wait = true; renderX();
    if (matching) matchOn(tr('match.waiting'), tr('match.cancel'), tr('match.found'), tr('match.canceled')); else TB.say(X.waitText);
    M.ask = M.on;
    try {
      const r = await conn.match(amount, { ...(target || {}), league: lg });
      M.ask = false;
      hideX();
      if (M.stop) { leave(tr('match.canceled')); return; } // 기다리는 동안 취소를 눌렀다: 잡힌 자리(줄)에서 바로 일어난다
      if (r.view) {
        TB.push([{ t: 'sync', view: r.view }]);
        // 판 도중에 앉았으면(이번 판에 패가 없다) 이번 판은 지켜보고 다음 판부터 한다
        const watch = r.view.hand && !r.view.hand.mine;
        const said = target && target.create && r.code ? (target.open ? [tr('room.made_open_long'), tr('room.made_open')] : [tr('room.code_tell', { code: r.code }), tr('room.code_is', { code: r.code })]) : watch ? [tr('tbl.join_next_long'), tr('tbl.join_next')] : matching ? tr('match.found') : tr('tbl.seated');
        if (M.on) matchOff(said); else TB.say(said);
      } else if (M.on) M.queued = true; // 판 도중이고 빈자리가 없어 줄을 섰다: 판이 끝나 자리에 앉을 때까지 매칭 화면이 이어진다
      else { matchOn(tr('match.queue'), tr('match.stop'), tr('tbl.seated'), tr('match.gave_up')); M.queued = true; } // 코드 · 친구로 들어간 방이 꽉 찼다
      conn.ready();
      break;
    } catch (e) {
      M.ask = false;
      const stop = M.stop;
      matchEnd();
      if (stop) { await toHome(tr('match.canceled')); return; }
      if (['no_room', 'room_full', 'not_friend', 'demo_code', 'league_locked'].includes(e.code)) { await toHome(errText(e)); return; }
      amount = await rearmX(errSay(e));
    }
  }
  S.busy = false;
}

async function leave(msg) {
  if (S.trial) { trialDone(true); return; } // 체험: 나가면 바로 로그인 화면
  if (S.leaving || S.screen !== 'table') return;
  S.leaving = true;
  closeSheet(true);
  if (K.on) kDone(null);
  hideX();
  const matching = M.on, from = matching ? $('#match .m-dot') : $('#btnLeave');
  const to = TB.pt($('#btnLeave'));
  C.discard(P.stack[0].chips.splice(0), () => ({ x: to.x, y: to.y, s: 0.5 }), { stagger: 10, sound: false });
  Snd.slide(0.3);
  TB.cancel();
  // 서버에 일어난다고 알리는 동안 펠트 색이 화면을 덮는다. 판 도중이면 서버가 남은 판을 바로 굴려 칩이 돌아올 때까지 몇 초(4초까지) 기다린다.
  // 답이 아주 늦으면(10초) 기다리지 않고 홈으로 간다: 내 정보는 홈에서 다시 받는다 (waitBack)
  let done = false;
  const gone = conn.leave().catch(() => { /* 연결이 끊겨도 화면은 홈으로 돌아간다 */ }).finally(() => { done = true; });
  await engulf(from);
  TB.reset(); show($('#table'), false); matchEnd(); // 덮인 아래에서 테이블(매칭 화면이었으면 그것도)을 치운다
  if (!done) A.wait(150).then(() => { if (!done && S.leaving) waiting(true, matching ? tr('leave.canceling') : tr('leave.leaving')); });
  await Promise.race([gone, new Promise((r) => setTimeout(r, 10000))]);
  await waiting(false);
  S.wantX = false;
  const back = backOf(), d = purse() + back - S.startGold; // 아직 판에 걸려 돌아오는 칩도 내 것으로 센다
  // 홈을 덮인 아래에서 먼저 그려 두고 점으로 접는다 (테이블 화면인 채로 그려서 리그 색은 접힌 뒤에 바뀐다)
  renderHome(msg || (back > 0 ? tr('home.chips_back', { n: fmt(back) }) : d > 0 ? tr('home.up', { n: fmt(d) }) : d < 0 ? tr('home.down', { n: fmt(-d) }) : tr('home.even')));
  await bloom(false, null, true);
  S.screen = 'home'; S.leaving = false; S.busy = false;
  renderHome();
  H.dirty = true; // 방금 한 경기가 기록에 더해진다
  waitBack(back > 0 ? 2000 : 3000);
}

// 일어난 뒤 내 정보를 다시 받는다. 판 도중에 일어나 칩이 아직 판에 걸려 있으면 돌아올 때까지 몇 초마다 다시 본다 (최대 1분 반).
let backTimer = 0;
function waitBack(ms, tries = 0) {
  clearTimeout(backTimer);
  if (!conn.refresh) return;
  backTimer = setTimeout(() => conn.refresh().then(() => {
    const done = !(conn.me.pending > 0);
    if (S.screen === 'home') renderHome(done && tries ? tr('home.back_ok') : undefined);
    if (histOpen()) renderHist();
    prefetchHist();
    if (!done && tries < 30) waitBack(3000, tries + 1);
  }).catch(() => { if (tries < 30) waitBack(4000, tries + 1); }), ms);
}

// 판이 끝날 때: 칩이 떨어졌거나 교환을 눌러 뒀으면 교환소를 연다
async function onEnd() {
  const s = T.seats[T.me];
  if (S.trial) { if (s) trialDone(false); return; } // 체험은 한 판만
  if (!s || S.leaving) return;
  if (s.stack > 0 && !S.wantX) return;
  if (s.stack <= 0 && purse() < xMin()) {
    TB.say(tr('home.all_gone')); await A.wait(1200);
    leave(conn.me.gold < LEAGUES[0].minBuy ? (conn.me.free > 0 ? tr('home.broke_free') : tr('home.broke_tomorrow')) : tr('home.short_league'));
    return;
  }
  S.wantX = false;
  $('#btnX').setAttribute('aria-pressed', 'false');
  X.waitText = tr('x.changing');
  let t = await openX(false);
  for (;;) {
    if (S.leaving) return;
    if (t == null || t === 0) { hideX(); leave(); return; }
    try {
      if (t === X.base) await conn.sitOut(false); else await conn.exchange(t);
      hideX();
      break;
    } catch (e) { t = await rearmX(errSay(e)); }
  }
  TB.say(tr('tbl.wait_next'));
  if (conn.resync && TB.backlog() > 0) conn.resync().catch(() => {}); // 그동안 지나간 판은 건너뛴다
}

/* ───────── 계정 (온라인) ───────── */

// 단계: intro(첫 화면) → id → (처음이면) nick → pw. 비밀번호를 잊었으면 pw 에서 code(복구 코드 + 새 비밀번호)로 간다.
const AU = { step: 'intro', id: '', exists: false, nick: '', busy: false, trial: false }; // trial: 가입 없이 한 판을 하고 왔다
function renderAuth(goText) {
  const st = AU.step, pw = $('#authPw'), go = $('#authGo');
  $('#auth').dataset.step = st;
  const path = AU.exists ? ['id', 'pw'] : ['id', 'nick', 'pw'];
  $('#authSteps').innerHTML = st === 'code' ? '' : path.map((x) => '<i' + (x === st ? ' class="on"' : '') + '></i>').join('');
  $('#authSay').textContent = st === 'id' ? tr('auth.ask_id') : st === 'nick' ? tr('auth.ask_nick') : st === 'code' ? tr('auth.ask_recover') : AU.exists ? tr('auth.ask_pw') : tr('auth.ask_pw_new');
  show($('#fId'), st === 'id'); show($('#fNick'), st === 'nick'); show($('#fCode'), st === 'code'); show($('#fPw'), st === 'pw' || st === 'code');
  $('#authPwL').textContent = st === 'code' ? tr('auth.l_pw_new') : tr('auth.l_pw');
  pw.autocomplete = AU.exists && st === 'pw' ? 'current-password' : 'new-password';
  $('#authSub').textContent = st === 'id' ? (S.invite ? tr('auth.sub_invite') : AU.trial ? tr('auth.sub_trial') : tr('auth.sub_id'))
    : st === 'nick' ? tr('auth.sub_nick')
      : st === 'code' ? tr('auth.sub_recover', { id: AU.id })
        : AU.exists ? '' : tr('auth.sub_pw_new');
  show($('#authForgot'), st === 'pw' && AU.exists);
  const w = wide(); // PC: 왼쪽에 소개가 늘 있고 오른쪽에서 아이디부터 묻는다 → 아이디 걸음이 첫 걸음 노릇을 한다
  show($('#authBack'), st !== 'intro' && !(w && st === 'id'));
  show($('#authTry'), st === 'intro' || (w && st === 'id'));
  show($('#authLang'), st === 'intro' || w); $('#authLang').textContent = LANG_LIST.find(([l]) => l !== lang())[1]; // 첫 화면에서만: 다른 언어의 이름을 제 글자로
  go.textContent = goText || (st === 'intro' ? tr('auth.start') : st === 'pw' ? (AU.exists ? tr('auth.signin') : tr('auth.signup')) : st === 'code' ? tr('auth.reset_go') : tr('act.next'));
  go.disabled = AU.busy;
}
function showAuth(note) {
  show($('#home'), false); show($('#auth'), true);
  // 계정을 지우고 왔으면 첫 화면 설명 대신 알림 한 줄 (다음에 올 때는 원래 설명)
  $('#authIntro .lead').textContent = note || tr('auth.lead');
  // 「가입 없이 한 판 해 보기」를 마치고 왔으면 첫 화면을 건너뛰고 바로 아이디를 묻는다
  const trial = AU.trial || location.hash === '#trial';
  if (location.hash === '#trial') { AU.trial = true; history.replaceState(null, '', location.pathname + location.search); }
  AU.step = trial || wide() ? 'id' : 'intro'; AU.busy = false; S.screen = 'auth';
  $('#authErr').textContent = '';
  renderAuth();
  if (trial || (wide() && mouse())) $('#authId').focus(); // PC 에서는 열자마자 아이디를 칠 수 있게 (손가락으로 쓰는 기기는 자판이 튀어나오지 않게 그대로 둔다)
  if (!trial || wide()) requestAnimationFrame(() => D.demo($('#introStage'), 'classic')); // 첫 화면의 테이블: 카드를 나눠 뒤집는다
}
function authStep(st) {
  AU.step = st; $('#authErr').textContent = '';
  if (st === 'code') $('#authPw').value = ''; // 틀린 비밀번호를 새 비밀번호 칸으로 가져가지 않는다
  renderAuth();
  const f = { id: '#authId', nick: '#authNick', pw: '#authPw', code: '#authCode' }[st];
  if (f) $(f).focus();
}
function authBack() { authStep(AU.step === 'id' ? (wide() ? 'id' : 'intro') : AU.step === 'nick' ? 'id' : AU.step === 'pw' ? (AU.exists ? 'id' : 'nick') : 'pw'); }
async function authGo() {
  if (AU.busy) return;
  const err = $('#authErr'), net = tr('net.later'), st = AU.step;
  err.textContent = '';
  if (st === 'intro') return authStep('id');
  if (st === 'id') {
    const u = $('#authId').value.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,16}$/.test(u)) { err.textContent = u ? tr(ERR.bad_username) : tr('auth.e_id_empty'); return; }
    AU.busy = true; renderAuth(tr('st.checking_s'));
    let next = '';
    try { AU.exists = await conn.check(u); AU.id = u; next = AU.exists ? 'pw' : 'nick'; } catch (e) { err.textContent = net; }
    AU.busy = false;
    if (!next) return renderAuth();
    if (next === 'nick' && !$('#authNick').value) $('#authNick').value = tr('nick.suggest', Math.random) || suggestNick(Math.random); // 마음에 안 들면 바꾸면 된다
    return authStep(next);
  }
  if (st === 'nick') {
    const n = normNick($('#authNick').value);
    if (!n) { err.textContent = tr(ERR.bad_nick); return; }
    AU.nick = n;
    return authStep('pw');
  }
  const pw = $('#authPw').value, code = normRecovery($('#authCode').value);
  if (pw.length < 6) { err.textContent = tr('auth.e_pw_short'); return; }
  if (st === 'code' && !code) { err.textContent = tr('auth.e_code_len'); return; }
  AU.busy = true; renderAuth(st === 'code' ? tr('st.changing') : AU.exists ? tr('st.entering') : tr('st.making'));
  try {
    const got = st === 'code' ? await conn.recover(AU.id, code, pw) : AU.exists ? (await conn.login(AU.id, pw), '') : await conn.signup(AU.id, pw, AU.nick);
    $('#authPw').value = ''; $('#authCode').value = '';
    AU.busy = false;
    show($('#auth'), false); show($('#home'), true);
    S.screen = 'home';
    myLook(); S.rank = conn.me.league;
    applySettings();
    renderHome(st === 'code' ? tr('auth.pw_changed') : AU.exists ? '' : tr('auth.joined', { n: fmt(conn.me.gold) }));
    if (got) openCode(got, st === 'code' ? tr('code.used') : ''); // 가입하면 받는 복구 코드는 이때 한 번만 보인다
    else setTimeout(askTut, 500);
    return;
  } catch (e) {
    AU.busy = false;
    if (e.code === 'nick_taken' || e.code === 'bad_nick') { authStep('nick'); $('#authErr').textContent = errText(e); return; }
    err.textContent = e.code === 'wrong' ? tr('auth.e_pw') : e.code === 'taken' ? tr('auth.e_id_taken') : e.code === 'bad_code' ? tr('auth.e_code') : net;
  }
  renderAuth();
}

/* ───────── 연결 ───────── */

function bind() {
  const tap = (id, fn) => $(id).addEventListener('click', fn);
  const open = (id, fn) => tap(id, () => { Snd.unlock(); Snd.tap(); fn(); });
  tap('#dot', () => enter());
  open('#tabShop', () => openShop());
  open('#tabFriends', () => openFriends());
  open('#tabSet', openSettings);
  // 언어: 첫 화면의 글자 버튼(다른 언어로) · 설정의 두 버튼. 바꾸면 그 자리에서 다시 그린다 (새로 읽지 않는다)
  const langSeg = () => { for (const b of $('#optLang').children) b.setAttribute('aria-pressed', String(b.dataset.v === lang())); };
  $('#optLang').innerHTML = LANG_LIST.map(([l, name]) => '<button data-v="' + l + '" lang="' + l + '">' + name + '</button>').join(''); langSeg();
  $('#optLang').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && b.dataset.v !== lang()) { Snd.tap(); setLang(b.dataset.v); } });
  tap('#authLang', () => { Snd.unlock(); Snd.tap(); setLang(lang() === 'ko' ? 'en' : 'ko'); });
  onLang(() => {
    langSeg(); buildGuide(); applySettings();
    if (S.screen === 'auth') { $('#authErr').textContent = ''; renderAuth(); $('#authIntro .lead').textContent = tr('auth.lead'); }
    else if (S.screen === 'home') { S.msg = ''; renderHome(''); }
  });
  open('#tabHist', openHist);
  open('#hLeague', () => { renderLeagues(); openSheet('shLeague'); });
  open('#hRank', openRank);
  open('#hSkin', openMine);
  tap('#shopMore', () => { Snd.tap(); SH.mine = false; SH.grp = 'buy'; buildShop(); renderShop(); playDeck(); });
  tap('#lgList', (e) => { const b = e.target.closest('button[data-lg]'); if (b) { Snd.tap(); chooseLeague(Number(b.dataset.lg)); renderLeagues(); } });
  open('#btnGuide', () => openSheet('shGuide'));
  open('#btnGuide2', () => openSheet('shGuide'));
  open('#btnTut', tutStart);
  tap('#tutGo', () => { Snd.tap(); tutStart(); });
  tap('#tutSkip', () => { Snd.tap(); tutSkip(); });
  tap('#scrim', () => closeSheet());
  for (const b of document.querySelectorAll('[data-close]')) b.addEventListener('click', () => closeSheet());
  tap('#btnFree', async () => { Snd.unlock(); try { await conn.free(); Snd.win(); renderHome(tr('home.free_got', { n: fmt(RULES.freeGold) })); } catch (e) { renderHome(errText(e)); } });
  for (const seg of document.querySelectorAll('.seg[data-set]')) seg.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    conn.me.settings[seg.dataset.set] = Number(b.dataset.v);
    applySettings(); conn.saveSettings(); Snd.unlock(); Snd.tap();
  });
  tap('#btnSnd', () => { conn.me.settings.sound = conn.me.settings.sound ? 0 : 1; applySettings(); conn.saveSettings(); Snd.unlock(); Snd.tap(); });
  // 설정에서 여는 화면들
  open('#btnName', openName);
  open('#btnDel', openDel);
  $('#delForm').addEventListener('submit', (e) => { e.preventDefault(); delGo(); });
  tap('#delGo', delGo);
  tap('#delBack', openSettings);
  $('#nameForm').addEventListener('submit', (e) => { e.preventDefault(); nameGo(); });
  tap('#nameBack', openSettings);
  open('#btnNick', openNick);
  $('#nickForm').addEventListener('submit', (e) => { e.preventDefault(); nickGo(); });
  tap('#nickBack', openSettings);
  tap('#btnCode', codeNew);
  tap('#codeCopy', copyRecovery);
  open('#btnAdmin', openAdmin);
  $('#admFind').addEventListener('submit', (e) => { e.preventDefault(); adminFind(); });
  $('#admForm').addEventListener('submit', (e) => { e.preventDefault(); adminApply(); });
  tap('#admMode', (e) => { const b = e.target.closest('button'); if (b) { AD.mode = b.dataset.v; Snd.tap(); renderAdmin(); } });
  tap('#admCur', (e) => { const b = e.target.closest('button'); if (b) { AD.cur = b.dataset.v; Snd.tap(); renderAdmin(); } });
  tap('#admBack', openSettings);
  tap('#btnLogout', async () => { closeSheet(true); TU.asked = false; await conn.logout(); $('#authId').value = ''; F.data = null; H.list = null; H.dirty = false; AU.trial = false; showAuth(); });
  // 상점
  tap('#shopTab', (e) => { const b = e.target.closest('button'); if (b && b.dataset.v !== SH.tab) { SH.tab = b.dataset.v; Snd.tap(); buildShop(); renderShop(); $('#shShop').scrollTop = 0; playDeck(); } });
  // 묶음 고르기: 세트 탭은 묶음(자수정 세트 · 받는 세트 · 내 세트), 꾸미기 탭은 칸(머리 · 얼굴 · 목)
  tap('#shopGrp', (e) => {
    const b = e.target.closest('button');
    if (!b || b.getAttribute('aria-pressed') === 'true') return;
    if (SH.tab === 'gear') { SH.sel.gear[SH.slot] = worn()[SH.slot] || ''; SH.slot = b.dataset.v; } else SH.grp = b.dataset.v;
    Snd.tap(); buildShop(); renderShop();
  });
  tap('#shop', (e) => { const b = e.target.closest('.sk'); if (b) shopPick(b.dataset.id); });
  tap('#shopPrev', () => shopStep(-1));
  tap('#shopNext', () => shopStep(1));
  // 미리보기를 옆으로 밀어도 넘어간다 (밀고 난 뒤의 누름은 다시 보기로 치지 않는다)
  { const pv = $('#shopPin .pvw'); let x0 = 0, y0 = 0, swiped = 0;
    pv.addEventListener('touchstart', (e) => { const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; }, { passive: true });
    pv.addEventListener('touchend', (e) => { const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0; if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.5) { swiped = Date.now(); shopStep(dx < 0 ? 1 : -1); } }, { passive: true });
    tap('#deckStage', () => { if (Date.now() - swiped < 400) return; Snd.unlock(); playDeck(); });
  }
  tap('#shopSub', () => { const n = $('#shopSub'); if (n.classList.contains('cut') || n.getAttribute('aria-expanded') === 'true') { n.setAttribute('aria-expanded', String(n.getAttribute('aria-expanded') !== 'true')); pinPad(); } });
  tap('#shopGo', shopGo);
  // 친구 · 프로필 · 선물 · 친구 방
  tap('#frList', (e) => { const b = e.target.closest('button[data-act]'); if (b) friendAct(b.dataset.act, b.dataset.name); });
  $('#frAdd').addEventListener('submit', (e) => { e.preventDefault(); friendAdd(); });
  $('#frJoin').addEventListener('submit', (e) => { e.preventDefault(); joinByCode(); });
  tap('#frRoom', () => { Snd.tap(); openRoom(); });
  tap('#roomKind', (e) => { const b = e.target.closest('button'); if (b && b.dataset.v !== RM.kind) { RM.kind = b.dataset.v; Snd.tap(); renderRoom(); } });
  tap('#roomGo', () => { Snd.tap(); closeSheet(true); enter({ create: true, open: RM.kind === 'open' }); });
  tap('#roomBack', () => { Snd.tap(); openFriends(); });
  // 판을 시작할 사람이 모자라 기다리는 방(혼자 만든 공개 · 비공개 방): 서버를 자주 깨우고(공개 방에 사람이 오는 때를 놓치지 않게, 방이 닫히지 않게),
  // 조금 기다려도 그대로면 위 문장으로 무엇을 기다리는지 알려 준다 (비공개 방은 친구에게 알려 줄 방 코드)
  let lonelyAt = 0, lonelySaid = false;
  setInterval(() => {
    const w = S.screen === 'table' && !S.leaving && !S.busy && TB.waiting();
    if (conn && conn.waiting) conn.waiting(w);
    if (!w) { lonelyAt = 0; lonelySaid = false; return; }
    if (!lonelyAt) lonelyAt = Date.now();
    if (!lonelySaid && Date.now() - lonelyAt >= 3500) { lonelySaid = true; TB.say(TB.waitLine()); }
  }, 1000);
  tap('#fpGift', () => { Snd.tap(); openGift(); });
  tap('#fpJoin', () => { Snd.tap(); joinFriend(F.to, '#fpErr'); });
  tap('#fpBack', () => openFriends());
  tap('#fpCut', profileCut);
  tap('#fpStats', (e) => { if (e.target.closest('#fpHist')) { Snd.tap(); openFHist(); } });
  tap('#fhBack', () => { renderProfile(); openSheet('shFriend'); });
  open('#hAtt', openAtt);
  tap('#attGo', attGo);
  tap('#attClose', attClose);
  tap('#giftAmt', (e) => { const b = e.target.closest('button'); if (b && !b.disabled) { F.amt = Number(b.dataset.v); Snd.tap(); renderGift(); } });
  tap('#giftGo', giftGo);
  tap('#giftBack', () => { renderProfile(); openSheet('shFriend'); });
  tap('#tMeta', copyCode);
  tap('#btnShare', shareRoom);
  // 테이블
  tap('#btnLeave', () => {
    Snd.tap();
    if (TU.run) { TU.run.quit(); return; } // 홀덤 배우기를 그만한다 (홈으로)
    if (M.on) { matchStop(); return; } // 매칭 대기 중: 매칭 취소
    if (X.on && X.first) { if (X.res && !X.wait) { const r = X.res; X.res = null; r(null); } return; }
    const s = T.seats[T.me];
    if (T.live && s && s.inHand && !s.folded) { $('#leaveSay').textContent = tr('leave.ask'); openSheet('shLeave'); } else leave();
  });
  tap('#btnLeaveGo', () => leave());
  tap('#mStop', matchStop);
  tap('#btnX', () => {
    if (X.on || S.leaving || M.on) return;
    S.wantX = !S.wantX;
    $('#btnX').setAttribute('aria-pressed', String(S.wantX));
    conn.sitOut(S.wantX);
    Snd.tap();
  });
  tap('#aMain', () => { Snd.unlock(); if (X.on) xConfirm(); else if (K.on) kMain(); });
  tap('#aLeft', () => { if (X.on) { if (X.first && X.res && !X.wait) { const r = X.res; X.res = null; r(null); } } else if (K.on) kFold(); });
  tap('#aRight', () => { if (K.on && !K.staged && K.L.canRaise) { K.hist = []; stage(K.L.minTo - K.L.bet); } });
  el.presets.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) kPreset(b.dataset.p); });
  el.cols.addEventListener('click', (e) => { const b = e.target.closest('.col'); if (b) colTap(Number(b.dataset.v)); });
  el.betTap.addEventListener('click', () => { if (K.on && K.staged) { const v = K.hist.pop(); stage(v ? K.staged - v : 0); } });
  el.rack.addEventListener('click', (e) => { const b = e.target.closest('.rkb'); if (b) { Snd.unlock(); xAdd(Number(b.dataset.v)); } });
  tap('#xPre', (e) => { const b = e.target.closest('button'); if (b) { Snd.unlock(); xSet(Number(b.dataset.a) || X.base); } });
  $('#authForm').addEventListener('submit', (e) => { e.preventDefault(); authGo(); });
  tap('#authBack', authBack);
  tap('#authForgot', () => { Snd.tap(); authStep('code'); });
  document.addEventListener('keydown', (e) => {
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === 'Escape') { if (sheet) return closeSheet(); if (K.on && K.staged) return stage(0); }
    if (!K.on || sheet || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if ((k === ' ' || k === 'enter') && e.target && e.target.closest && e.target.closest('button')) return;
    if (k === 'f') kFold();
    else if (k === 'c' || k === ' ' || k === 'enter') { e.preventDefault(); kMain(); }
    else if (k === 'r') $('#aRight').click();
    else if (k >= '1' && k <= '5') colTap(C.DENOMS[5 - Number(k)]);
  });
  let rz = 0;
  // 창 크기가 바뀌어 PC용 배치와 휴대폰 배치가 바뀌면 첫 화면의 걸음을 다시 맞춘다 (PC 에는 「아이디로 시작하기」 걸음이 없다)
  if (MQ_WIDE && MQ_WIDE.addEventListener) MQ_WIDE.addEventListener('change', () => { if (S.screen !== 'auth' || AU.busy) return; if (wide() && AU.step === 'intro') authStep('id'); else renderAuth(); });
  window.addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { if (S.screen === 'table') TB.layout(); if (M.on) $('#match').style.top = el.stage.offsetTop + 'px'; }); });
  // 다른 탭·창을 보다가 돌아오면: 잠깐이었고 밀린 장면이 적으면 이어서 보여 주고(새 줄만 바로 읽는다),
  // 오래 비웠거나 밀린 장면이 많으면 지금 테이블로 한 번에 맞춘다 (화면이 통째로 다시 그려지는 일을 줄인다)
  let hidAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hidAt = Date.now(); return; }
    if (S.screen !== 'table' || X.on) return;
    if (conn.resync && (Date.now() - hidAt > 3000 || TB.backlog() > 4)) conn.resync().catch(() => {});
    else if (conn.poke) conn.poke();
  });
}

/* ───────── 시작 ───────── */
// 처음 보이는 화면은 <head> 의 작은 스크립트가 정해 둔다 (data-boot: 로그인 화면, 또는 점만 있는 홈).
// 여기서는 서버에 내 정보를 묻는 일을 화면을 만드는 일보다 먼저 시작하고, 준비되는 대로 홈을 보인다.

const NOTE = 'net.reconnecting';
function goHome(msg) { myLook(); S.rank = conn.me.league; applySettings(); renderHome(msg); }
function reveal() { const d = document.documentElement; d.removeAttribute('data-boot'); d.removeAttribute('data-paint'); }
// 서버에 내 정보를 묻는다. 연결 문제면 홈에 알리고 잠시 뒤에 다시 묻는다 (로그아웃으로 착각하지 않는다).
async function connect() {
  for (let i = 0; ; i++) {
    try { return await conn.init(); } catch (e) { /* 연결 문제: 잠시 뒤에 다시 묻는다 */ }
    if (S.screen === 'home') { if (S.warm) renderHome(tr(NOTE)); else $('#homeSay').textContent = tr(NOTE); }
    await new Promise((r) => setTimeout(r, Math.min(8000, 1500 * (i + 1))));
  }
}

// 뒤로가기 · 앞으로가기: 브라우저는 떠났던 페이지를 얼려 두었다가 그대로 꺼내 보여 준다 — 그때 로그인했던 계정과 앉아 있던 테이블까지.
// 그래서 그 사이 다른 계정으로 로그인했어도 예전 계정의 화면이 나오고, 이미 일어난 테이블이 게임 중인 것처럼 보였다 (2026-12-17 사용자).
// 얼렸다 꺼낸 화면은 쓰지 않는다: 얼릴 때 가려 두고(되살아나는 순간 예전 화면이 비치지 않게), 꺼내지면 새로 연다 — 지금 이 기기에 남은 로그인으로 홈부터 시작한다.
function guardHistory() {
  if (typeof window === 'undefined') return;
  const d = document.documentElement;
  window.addEventListener('pagehide', (e) => { if (e.persisted) d.setAttribute('data-stale', ''); });
  window.addEventListener('pageshow', (e) => { if (e.persisted) { d.setAttribute('data-stale', ''); location.reload(); } });
}

// o.practice: 사이트 안의 연습 페이지 · o.trial: 「가입 없이 한 판 해 보기」 (한 판 뒤 로그인 화면으로)
export async function start(make, o) {
  S.practice = !!(o && o.practice);
  S.trial = !!(o && o.trial);
  guardHistory();
  const hot = window.claude && window.claude.hot;
  initLang(); // 구워 둔 언어와 고른 언어가 다르면 화면을 보이기 전에 바꿔 입힌다
  const boot = async (snap) => {
    // stale: 다른 탭에서 로그아웃했거나 다른 계정으로 로그인했다 — 이 탭에 남은 화면은 예전 계정의 것이니 새로 연다
    conn = make({ idle: TB.idle, net: (up) => TB.net(up), flush: () => { if (K.on) kDone(null); TB.cancel(); }, seed: location.hash === '#demo' ? 7 : undefined, snap,
      stale: () => { document.documentElement.setAttribute('data-stale', ''); location.reload(); } });
    // 온라인: 로그인 기록과 이 기기에 남겨 둔 내 정보를 바로 읽고, 서버에 묻기 시작한 뒤에 화면을 만든다
    const pre = online() ? conn.boot() : null;
    S.ready = online() ? connect() : null;
    TB.build();
    buildGuide();
    conn.on((ev) => TB.push(ev));
    T.ask = ask; T.send = (a) => conn.act(a); T.onEnd = onEnd; T.timed = true; T.share = online();
    takeInvite();
    T.onKick = () => leave(M.on ? tr('match.no_seat') : tr('tbl.idle_out')); // 매칭 중이면 줄을 섰다가 끝내 자리가 안 났다
    T.onSync = () => { if (M.on && M.queued) matchOff(M.done); }; // 줄을 섰다가 자리에 앉았다: 테이블을 보인다
    // 하루 첫 승리의 자수정 (연습 모드는 이미 더해 뒀다)
    T.onBonus = (n) => { if (online()) { conn.me.gems = (conn.me.gems || 0) + n; conn.me.firstWin = false; } TB.toast(tr('tbl.first_win', { n })); Snd.chip(0.6); };
    // 판에서 칩을 따 받은 자수정 (서버가 저장할 때 더한다. 화면의 수만 맞춰 둔다 · 연습 모드는 이미 더해 뒀다)
    T.onGem = (n) => { if (online()) conn.me.gems = (conn.me.gems || 0) + n; };
    T.canThrow = () => K.on && !X.on; T.onThrow = kThrow; // 내 카드를 던져 접기 (table.js)
    // 판 사이에 내 세트가 바뀌었다 (랭킹 1등이 되어 왕관을 받았거나 넘겨줬다)
    T.onDeck = (id) => {
      const me = conn.me, got = id === 'crown' && me.deck !== 'crown';
      me.deck = id; me.champ = id === 'crown' && me.role !== 'admin';
      if (me.champ && !me.decks.includes(id)) me.decks = me.decks.concat(id);
      if (!me.champ && me.role !== 'admin') me.decks = me.decks.filter((d) => d !== 'crown');
      TB.setDeck(id);
      if (got) { TB.say(tr('tbl.champ')); Snd.win(true); }
    };
    bind();
    if (window.__manualClock) A.useManual(); else A.start();
    window.__holdem = { A, TB, T, P, C, K, X, S, F, SH, H, D, SE, Snd, conn, enter, leave, M, matchOn, matchOff, matchEnd, tutStart, TU, kMain, kLeft: kFold, stage, kPreset, colTap, xSet, xAdd, xConfirm, openShop, openMine, openFriends, openHist, openRank, openCode, openSettings, renderHome, renderLeagues, chooseLeague };
    if (hot && hot.snapshot && conn.snapshot) hot.snapshot(() => conn.snapshot());
    if (!online()) { // 혼자 하는 연습: 이 기기 안에 다 있어서 바로 준비된다
      try { await conn.init(); } catch (e) { /* 남겨 둔 값이 깨졌으면 새로 시작한 것으로 친다 */ }
      if (S.trial) { S.booting = false; goHome(''); reveal(); trialEnter(); return; }
      try { await conn.ranking(); } catch (e) { /* 예시 랭킹: 내 순위만 미리 셈한다 */ }
      S.booting = false; goHome(''); reveal();
      return;
    }
    S.warm = pre.warm;
    if (pre.signedIn && location.hash === '#trial') history.replaceState(null, '', location.pathname + location.search);
    if (!pre.signedIn) { showAuth(); reveal(); } // 로그인 기록이 없다: 홈을 거치지 않고 로그인 화면
    else if (pre.warm) { goHome(''); reveal(); } // 남겨 둔 내 정보로 홈을 바로 그린다
    else { // 처음 쓰는 기기: 점만 둔 채로 기다린다. 오래 걸리면 한 줄로 알린다
      document.documentElement.removeAttribute('data-paint');
      setTimeout(() => { if (S.booting && S.screen === 'home' && !$('#homeSay').textContent) $('#homeSay').textContent = tr('home.loading'); }, 1500);
    }
    const ok = await S.ready;
    S.booting = false; S.warm = false;
    if (!ok) { if (S.screen !== 'auth') showAuth(); }
    else if (S.screen === 'auth') { // 로그인 기록을 못 읽었는데 서버는 알고 있었다: 아직 아무것도 안 적었으면 홈으로
      if (!AU.busy && (AU.step === 'intro' || AU.step === 'id') && !$('#authId').value) { show($('#auth'), false); show($('#home'), true); S.screen = 'home'; goHome(''); }
    } else if (S.screen === 'home') goHome(S.msg === tr(NOTE) ? '' : undefined);
    reveal();
    if (ok) setTimeout(() => { const c = conn.histCached(); if (!c || Date.now() - c.at > 60000) prefetchHist(); }, 1200);
    if (ok) setTimeout(askTut, 700);
  };
  if (hot && hot.ready) hot.ready(boot); else boot((hot && hot.data) || {});
}
