// 화면 흐름: 홈(점) → 칩 교환 → 매칭(또는 친구 방) → 테이블, 내 차례의 조작(내 칩을 눌러 건다),
// 리그·상점(캐릭터·카드)·친구(프로필·선물·친구 방)·기록·설정(닉네임·아이디·복구 코드·개발자 도구). 로그인 전에는 첫 화면 → 아이디 → 닉네임 → 비밀번호.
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
import { LEAGUES, FIRST_WIN_GEMS } from '../core/leagues.js';
import { GIFT, normCode, normNick, normRecovery } from '../core/social.js';
import { suggestNick } from '../core/names.js';
import { createTutor } from './tutorial.js';

let conn;
// booting: 서버에서 내 정보를 아직 못 받았다. warm: 그동안 이 기기에 남겨 둔 내 정보로 홈을 보여 주고 있다. ready: 받으면 끝나는 약속
// practice: 사이트 안의 연습 페이지 (/practice/) · trial: 그 페이지의 「가입 없이 한 판 해 보기」 — 브론즈 한 판 뒤 로그인 화면으로 간다.
const S = { screen: 'home', busy: false, leaving: false, wantX: false, startGold: 0, msg: '', league: 0, rank: 0, booting: true, warm: false, ready: null, practice: false, trial: false, trialEnd: false };
const show = (node, on) => { node.hidden = !on; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const unit = () => T.rules.unit || 100;
const downU = (n) => Math.floor(n / unit()) * unit();
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const online = () => conn.mode === 'online';
// 칩은 골드로 바꾼다 (자수정은 세트를 살 때만 쓴다)
const purse = () => conn.me.gold; //                 칩으로 바꾸는 돈
const backOf = () => conn.me.pending || 0; //        판 도중에 일어나 돌아올 칩
// 받침에 따라 조사를 고른다: pp('자수정', '이', '가') → 자수정이, pp('골드', '으로', '로') → 골드로 (ㄹ 받침은 '로')
const pp = (w, a, b) => { const c = w.charCodeAt(w.length - 1) - 0xac00, j = c >= 0 && c < 11172 ? c % 28 : 0; return w + (j && !(a === '으로' && j === 8) ? a : b); };

function nope(text) {
  Snd.nope(); Snd.buzz([10, 40, 10]);
  if (text) TB.say(text);
}
function shake(node) {
  if (node.animate && !A.reduced) node.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' }], { duration: 260, easing: 'ease-out' });
}
const ERR = {
  gold: '골드가 모자라요', gems: '자수정이 모자라요', bad_buyin: '칩 수를 다시 맞춰 주세요', bad_exchange: '지금은 바꿀 수 없어요. 이 판이 끝나면 다시 해 주세요', busy: '테이블이 바빠요. 한 번 더 눌러 주세요',
  league_locked: '아직 열리지 않은 리그예요', in_room: '테이블에서 일어난 뒤에 할 수 있어요',
  bad_pw: '비밀번호가 맞지 않아요', too_many: '비밀번호를 여러 번 틀렸어요. 15분 뒤에 다시 해 주세요', auth_busy: '지금은 비밀번호를 확인할 수 없어요. 잠시 뒤에 다시 해 주세요',
  pending: '앞 판에 걸린 칩이 아직 돌아오는 중이에요. 잠깐 뒤에 다시 눌러 주세요',
  free_limit: '오늘 받을 수 있는 무료 골드를 다 받았어요. 내일 다시 받을 수 있어요', not_broke: '골드가 다 떨어졌을 때만 받을 수 있어요', seated: '테이블에서 일어난 뒤에 받을 수 있어요',
  no_room: '그 방을 찾지 못했어요. 코드를 다시 확인해 주세요', room_full: '방이 꽉 찼어요. 자리가 나면 다시 해 주세요', not_friend: '친구가 된 뒤에 할 수 있어요',
  no_user: '그 아이디를 찾지 못했어요. 다시 확인해 주세요', self: '내 아이디예요. 다른 아이디를 적어 주세요', already: '이미 친구이거나 요청을 보낸 아이디예요', friends_full: '친구는 50명까지 둘 수 있어요', no_request: '받은 요청이 없어요',
  cap_send: '오늘 보낼 수 있는 선물을 다 보냈어요. 내일 다시 보내 주세요', cap_recv: '친구가 오늘 받을 수 있는 선물을 다 받았어요', keep: '선물하고 나서도 골드 ' + fmt(GIFT.keep) + '은 남아야 해요', bad_amount: '쓸 수 없는 금액이에요',
  demo_code: '연습 모드에서는 코드로 들어갈 수 없어요. 방 만들기를 눌러 보세요', owned: '이미 가지고 있어요', not_owned: '아직 사지 않았어요',
  taken: '이미 누가 쓰는 아이디예요. 다른 아이디로 해 주세요', bad_username: '아이디는 영문 소문자·숫자·밑줄로 3~16자예요', same: '지금 쓰는 아이디예요',
  rename_wait: '아이디는 7일에 한 번 바꿀 수 있어요. 며칠 뒤에 다시 해 주세요', not_admin: '개발자 계정만 할 수 있어요',
  bad_nick: '닉네임은 한글·영문·숫자 2~8자예요', nick_taken: '이미 누가 쓰는 이름이에요. 다른 닉네임으로 해 주세요', same_nick: '지금 쓰는 닉네임이에요',
  nick_wait: '닉네임은 7일에 한 번 바꿀 수 있어요. 며칠 뒤에 다시 해 주세요', bad_code: '아이디나 복구 코드가 맞지 않아요', bad_password: '비밀번호는 6자 이상이에요',
};
const errText = (e) => ERR[e && e.code] || '연결이 고르지 않아요. 한 번 더 눌러 주세요';
// 테이블 위의 한 줄은 폭이 좁아서, 긴 안내에는 짧은 말을 같이 준다 (TB.say 가 들어가는 쪽을 고른다)
const SHORT = { gold: '골드가 모자라요', bad_buyin: '칩 수를 다시 맞춰 주세요', bad_exchange: '이 판이 끝나면 바꿀 수 있어요', busy: '한 번 더 눌러 주세요', pending: '칩이 돌아오는 중이에요', league_locked: '아직 열리지 않은 리그예요' };
const errSay = (e) => [errText(e), SHORT[e && e.code] || '연결이 고르지 않아요'];

/* ───────── 설정 · 홈 · 리그 ───────── */

function applySettings() {
  const s = conn.me.settings;
  Snd.on = !!s.sound; Snd.haptic = !!s.haptic;
  A.setRate(1); // 재생 속도는 늘 보통 (사람과 같은 테이블에서는 빠르게 볼 수 없다. 예전 설정값 speed 는 무시한다)
  $('#btnSnd').classList.toggle('off', !s.sound);
  $('#btnSnd').setAttribute('aria-label', s.sound ? '소리를 꺼요' : '소리를 켜요');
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
    const n = LEAGUES[me.league].name;
    if (msg === undefined || !msg) S.msg = n + ' 리그가 열렸어요. ' + n + ' 세트' + (got > 0 ? '와 자수정 ' + fmt(got) + '개' : '') + '를 받았어요';
    me.gemGot = 0;
  } else if (got > 0) { // 이미 오른 리그의 몫을 처음 받았다 (자수정이 생긴 뒤 처음 열었을 때)
    if (msg === undefined || !msg) S.msg = '오른 리그만큼 자수정 ' + fmt(got) + '개를 받았어요';
    me.gemGot = 0;
  }
  S.league = pickLeague();
  const lg = LEAGUES[S.league];
  if (S.screen !== 'table') TB.setLeague(S.league);
  $('#hGold').textContent = fmtFull(me.gold + back);
  // 자수정: 오늘 첫 승리로 받을 수 있으면 작게 알려 준다 (자수정을 얻는 방법이 홈에서 보이게)
  $('#hGems').innerHTML = (me.firstWin !== false ? '<small>오늘 첫 승리 +' + FIRST_WIN_GEMS + '</small>' : '') + fmtFull(me.gems || 0);
  $('#hLeague').innerHTML = swatch(S.league) + lg.name + ' <small>바꾸기</small>';
  $('#hSkin').innerHTML = avatar(me.skin) + '<span>' + skinOf(me.skin).name + ' <small>· ' + deckOf(me.deck).name + ' 세트</small></span>';
  $('#hRank').innerHTML = (me.role === 'admin' ? '관리자 ' : me.rank ? (me.rank === 1 ? CROWN_ICON : '') + fmt(me.rank) + '위 ' : '') + '<small>보기</small>';
  if (me.champ && !S.champSeen && !msg) { S.champSeen = true; S.msg = '랭킹 1등이에요. 왕관 세트를 받았어요'; } // 1등이 되면 한 번 알려 준다
  if (!me.champ) S.champSeen = false;
  // 무료 골드: 골드가 다 떨어졌을 때 하루 3번까지 (남은 번을 함께 적는다)
  const left = Number.isFinite(me.free) ? me.free : RULES.freeMax;
  show($('#btnFree'), broke);
  $('#btnFree').disabled = left <= 0;
  $('#btnFree').textContent = left > 0 ? '무료 골드 ' + fmt(RULES.freeGold) + ' 받기 · 오늘 ' + left + '번 남음' : '무료 골드는 내일 다시 받을 수 있어요';
  $('#homeSay').textContent = S.msg || (back > 0 ? '이 판이 끝나면 칩 ' + fmt(back) + '이 골드로 돌아와요' : broke ? (left > 0 ? '골드가 다 떨어졌어요' : '오늘 받을 무료 골드를 다 받았어요') : lg.name + ' 리그에서 한 판 할까요?');
  $('#homeCtx').textContent = (online() ? me.name + ' 님' : '혼자 하는 연습') + ' · 블라인드 ' + TB.blinds(lg.sb, lg.bb, lg.ante);
  // 설정: 닉네임은 늘, 아이디·복구 코드·로그아웃은 계정이 있을 때, 「가입하고 기록 남기기」는 사이트의 연습 모드에서
  $('#nickNow').textContent = '닉네임 ' + me.name;
  $('#nameNow').textContent = '아이디 ' + (me.id || '');
  $('#codeNow').textContent = me.recovery ? '복구 코드' : '복구 코드 · 아직 없어요';
  show($('#optId'), online()); show($('#optCode'), online()); show($('#optAcct'), online()); show($('#optDel'), online()); show($('#optJoin'), S.practice && !online());
  show($('#optAdmin'), me.role === 'admin');
  if (conn.keep && S.screen === 'home' && (!S.booting || S.warm)) conn.keep(paintOf(S.league)); // 다음에 열 때 이 화면 그대로 먼저 그린다
}

function renderLeagues() {
  const me = conn.me;
  const row = (l, i) => {
    const open = i <= me.league, now = i === S.league;
    const info = '블라인드 ' + TB.blinds(l.sb, l.bb, l.ante) + ' · 칩 ' + fmt(l.minBuy) + ' ~ ' + fmt(l.maxBuy) + '<br>칩 ' + fmt(l.gemPer) + '을 딸 때마다 자수정 1개';
    const state = !open ? '골드 ' + fmt(l.entry) + '부터 열려요' : !canPlay(i) ? '앉으려면 골드 ' + fmt(l.minBuy) + '이 필요해요' : info;
    return '<li class="' + (now ? 'now' : '') + '">' + swatch(i) + '<span class="fn"><b>' + l.name + '</b><small>' + state + '</small></span>'
      + (now || !canPlay(i) ? '' : '<button class="txt press" data-lg="' + i + '">여기서 하기</button>') + '</li>';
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
  left.textContent = '홈으로'; left.style.visibility = X.first && !X.wait ? '' : 'hidden';
  let label, ok = !X.wait;
  if (X.wait) label = X.waitText || '자리를 찾고 있어요';
  else if (t === 0) { label = X.first ? '칩을 담아 주세요' : '일어나기'; ok = !X.first; }
  else if (t !== X.base && t < xMin()) { label = '최소 ' + fmt(xMin()) + ' 칩'; ok = false; }
  else label = X.first ? fmt(t) + ' 칩으로 앉기' : t === X.base ? '그대로 계속하기' : fmt(t) + ' 칩으로 계속';
  pill(label, ok);
}

function openX(first, text, quiet) {
  X.on = true; X.wait = false; X.first = first; X.base = xTotal();
  el.table.classList.add('xmode');
  show(el.xpanel, true);
  // 바로 담기 버튼: 최소 · 중간 · 최대
  const lo = xMin(), hi = T.rules.maxBuy, step = unit() * 10, mid = Math.round((lo + hi) / 2 / step) * step;
  $('#xCur').textContent = '남는 골드';
  const ante = LEAGUES[T.league].ante ? '<br>이 리그는 판마다 모두가 앤티 ' + C.chipLabel(LEAGUES[T.league].ante) + '을 먼저 내요.' : '';
  $('#xFine').innerHTML = '칩을 누르면 아래 내 자리에 쌓이고, 쌓인 칩을 누르면 골드로 돌아가요. 골드 1이 칩 1이에요.<br>빈자리는 AI 플레이어가 채울 수 있어요.' + ante;
  [lo, mid, hi].forEach((v, i) => { const b = $('#xPre').children[i]; b.dataset.a = v; b.textContent = fmt(v); });
  if (el.xpanel.animate && !A.reduced && !quiet) el.xpanel.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.23,1,.32,1)' });
  el.bar.classList.remove('off'); el.presets.classList.add('off');
  TB.layout();
  TB.say(text || (first ? '칩을 얼마나 바꿀까요?' : X.base <= 0 ? '칩이 다 떨어졌어요. 더 바꿀까요?' : '칩을 더 바꿀까요?'));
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
  if (xGold() < v) return nope('골드가 모자라요');
  if (xTotal() + v > xMax()) return nope('한 번에 ' + fmt(xMax()) + ' 칩까지 가져갈 수 있어요');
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
  if (!K.staged) label = L.canCheck ? '체크' : (L.toCall >= L.stack ? '올인 ' : '콜 ') + fmt(L.toCall);
  else if (to === L.maxTo) label = '올인 ' + fmt(to);
  else if (K.staged === L.toCall && L.toCall > 0) label = '콜 ' + fmt(L.toCall);
  else if (K.staged < L.toCall) { label = fmt(L.toCall - K.staged) + ' 더 올려 주세요'; ok = false; }
  else if (to < L.minTo) { label = '최소 ' + fmt(L.minTo); ok = false; }
  else label = (L.currentBet > 0 ? '레이즈 ' : '베팅 ') + fmt(to);
  const sec = secLeft();
  if (sec <= 10) label += ' · ' + Math.max(0, sec) + '초'; // 마지막 10초는 남은 시간을 같이 보여 준다
  pill(label, ok);
  // 폴드는 늘 보인다. 체크가 공짜일 때는 실수로 접지 않게 두 번 눌러야 접힌다 (카드를 던지면 바로 접힌다)
  left.textContent = K.staged ? '취소' : K.armed ? '정말 폴드' : '폴드';
  left.style.visibility = '';
  right.textContent = L.currentBet > 0 ? '레이즈' : '베팅';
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
  if (K.miss >= 2) leave('두 번 연속으로 시간이 지나서 자리에서 일어났어요');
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
  TB.say(L.canCheck ? (L.canRaise ? '체크할까요, 걸까요?' : '체크할 차례예요') : L.toCall >= L.stack ? '남은 칩을 모두 걸까요?' : fmt(L.toCall) + ' 칩, 콜할까요?');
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
    TB.say(['체크는 공짜예요. 그래도 접으려면 한 번 더 눌러 주세요', '한 번 더 누르면 접어요']);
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
  A.set(sh, { y: sh.offsetHeight + 20 });
  A.to(sh, { y: 0 }, A.FLAT);
}
function closeSheet(now) {
  const sh = sheet;
  if (!sh) return;
  sheet = null;
  show($('#scrim'), false);
  if (!now && S.screen === 'home') setTimeout(askTut, 320); // 복구 코드 시트를 닫으면 (가입하고 처음) 홀덤 배우기를 묻는다
  if (now || A.reduced) { show(sh, false); return; }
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
  const rows = [['로열 플러시', 'As Ks Qs Js Ts', 5], ['스트레이트 플러시', '9h 8h 7h 6h 5h', 5], ['포카드', 'Qs Qh Qd Qc 4s', 4], ['풀하우스', 'Js Jh Jd 8c 8s', 5], ['플러시', 'Ad Jd 8d 6d 3d', 5], ['스트레이트', 'Ts 9h 8d 7c 6s', 5], ['트리플', '7s 7h 7d Kc 2s', 3], ['투페어', 'As Ah 9d 9c 5s', 4], ['원페어', 'Ks Kh Jd 8c 3s', 2], ['하이카드', 'As Jh 9d 6c 3s', 1]];
  $('#ranks').innerHTML = rows.map(([name, cards, n]) => '<li><span class="nm">' + name + '</span><span class="mini">' + cards.split(' ').map((c, i) => {
    const s = 'shdc'.indexOf(c[1]);
    return '<span class="' + (s === 1 || s === 2 ? 'red' : '') + (i >= n ? ' dim' : '') + '">' + (c[0] === 'T' ? '10' : c[0]) + '<svg viewBox="0 0 24 24"><use href="#s' + s + '"/></svg></span>';
  }).join('') + '</span></li>').join('');
}

/* ───────── 랭킹 (관리자 제외, 골드 순 · 1등은 왕관 세트) ───────── */

const CROWN_ICON = '<svg class="crn" viewBox="22 34 56 54" aria-label="1등">' + D.CROWN_G + '</svg>';
const RK = { data: null, err: null, busy: false };
const rankOpen = () => !!sheet && sheet.id === 'shRank';
const rankRow = (x) => '<li class="' + (x.rank === 1 ? 'top' : '') + (x.me ? ' me' : '') + '"><span class="no">' + (x.rank === 1 ? CROWN_ICON : fmt(x.rank)) + '</span>' + avatar(x.skin)
  + '<span class="fn"><b>' + esc(x.name) + (x.me && x.name !== '나' ? '<small class="tag">나</small>' : '') + '</b><small class="tier">' + swatch(x.league) + LEAGUES[x.league || 0].name + '</small></span><b class="res">' + fmt(x.gold) + '</b></li>';
function renderRank() {
  const d = RK.data, me = conn.me;
  $('#rankSub').textContent = RK.err ? errText(RK.err) : (d && d.demo ? '연습 모드의 랭킹은 예시예요. ' : '') + '골드가 많은 순서예요. 테이블에 가져간 칩도 골드로 쳐요. 1등은 왕관 세트를 받고, 1등이 바뀌면 넘어가요.'
    + (me.role === 'admin' ? ' 관리자는 랭킹에 없어요.' : d && d.me ? ' 내 순위는 ' + fmt(d.me.rank) + '위예요.' : '');
  const out = d && d.me && !d.top.some((x) => x.me) ? '<li class="gap">⋯</li>' + rankRow({ rank: d.me.rank, gold: d.me.gold, name: me.name, skin: me.skin, league: me.league, me: true }) : '';
  fill($('#rankList'), d ? (d.top.length ? d.top.map(rankRow).join('') + out : '<li class="none">아직 랭킹에 오른 사람이 없어요</li>') : RK.err ? '' : skel(6, true));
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

/* ───────── 상점 (골드로 캐릭터와 카드 스킨 사기) ───────── */

// mine: 홈의 「내 캐릭터」에서 열었다 — 가진 캐릭터·세트만 보여 주고 바꿔 끼게 한다 (사는 곳은 상점)
const SH = { tab: 'skin', sel: { skin: 'potato', deck: 'classic' }, busy: false, mine: false };
const shopItems = () => { const all = SH.tab === 'skin' ? SKINS : DECKS; if (!SH.mine) return all; const own = shopOwned(); return all.filter((x) => own.includes(x.id)); };
const shopOwned = () => (SH.tab === 'skin' ? conn.me.skins : conn.me.decks);
const shopUsing = () => (SH.tab === 'skin' ? conn.me.skin : conn.me.deck);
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
// 세트 목록은 묶음으로 나눈다: 기본·리그 세트 / 자수정으로 사는 세트 / 1등 전용. 칸마다 이름을 적는다 (값만 있으면 눌러 봐야 무엇인지 안다)
const deckGroup = (d) => (d.top ? 2 : d.league != null || !d.price ? 0 : 1);
const GROUP = ['기본·리그 세트 <small>리그에 처음 오르면 받아요</small>', '자수정 세트 <small>자수정으로 사요</small>', '1등 전용 <small>랭킹 1등만 껴요</small>'];
function buildShop() {
  const g = $('#shop'), deck = SH.tab === 'deck', items = shopItems();
  if (!items.some((x) => x.id === SH.sel[SH.tab])) SH.sel[SH.tab] = shopUsing();
  const title = SH.mine ? '내 캐릭터와 세트' : '상점';
  $('#shShop').setAttribute('aria-label', title);
  $('#shopSay').textContent = title;
  show($('#shopMore'), SH.mine);
  g.classList.toggle('decks', deck);
  let last = -1;
  g.innerHTML = items.map((s) => {
    const k = deck && !SH.mine ? deckGroup(s) : -1, head = k >= 0 && k !== last ? '<p class="sec">' + GROUP[k] + '</p>' : '';
    last = k;
    return head + '<button class="sk press" data-id="' + s.id + '" aria-label="' + s.name + '">' + (deck ? D.deckPreview(s.id, '<i class="' + C.chipClass(C.DENOMS[0], s.id) + '"></i>') : avatar(s.id)) + '<b>' + s.name + '</b><span></span></button>';
  }).join('');
  for (const b of $('#shopTab').children) b.setAttribute('aria-pressed', String(b.dataset.v === SH.tab));
  show($('#deckStage'), deck);
  fitNames();
  SH.subH = 0; // 설명 칸의 높이는 시트가 보인 뒤에 잰다 (renderShop)
}
// 칸이 좁은 폰에서는 긴 이름(그랜드마스터 등)만 글자를 조금 줄여 잘리지 않게 한다 (시트가 보인 뒤에 잰다)
function fitNames() {
  requestAnimationFrame(() => {
    for (const b of document.querySelectorAll('#shop .sk > b')) {
      b.style.fontSize = '';
      for (const f of [12, 11]) if (b.scrollWidth > b.clientWidth) b.style.fontSize = f + 'px';
    }
  });
}
// 설명 칸의 높이를 이 탭에서 가장 긴 설명에 맞춘다: 세트·캐릭터를 바꿔 골라도 아래 칸이 들썩이지 않게 (사용자: "카드 선택할 때 조금 깜빡인다")
// 보이지 않는 복사본에 글을 넣어 재서, 화면의 글은 건드리지 않는다.
function holdSubHeight() {
  const p = $('#shopSub');
  if (SH.subH || !p.offsetParent) return;
  const m = p.cloneNode(false), w = p.getBoundingClientRect().width;
  m.removeAttribute('id');
  m.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;left:0;top:0;min-height:0;box-sizing:border-box;width:' + w + 'px';
  p.parentNode.appendChild(m);
  let h = 0;
  for (const k of shopItems()) { m.textContent = shopNote(k); h = Math.max(h, m.offsetHeight); }
  m.remove();
  SH.subH = h;
  p.style.minHeight = h + 'px';
}
// 세트를 설명하는 한 줄: 어떤 그림인지와 대표 효과. 캐릭터와 세트는 모습만 바꾸고 카드에는 아무 영향이 없다.
// 고른 세트·캐릭터의 값: 이미 가졌어도 얼마짜리인지 설명 맨 앞에 적는다 (리그 세트·왕관·기본은 값이 없어서 설명이 대신한다)
const deckPrice = (s) => (s.top || s.league != null || !s.price ? '' : '자수정 ' + fmt(s.price) + '개짜리 세트예요. ');
const deckNote = (s) => deckPrice(s) + s.desc + ' 다른 사람에게도 이 세트로 보여요.';
const skinNote = (s) => pp(s.name, '은', '는') + ' ' + (s.price ? fmt(s.price) + ' 골드짜리 캐릭터예요.' : '처음부터 가진 캐릭터예요.');
const shopNote = (s) => { const me = conn.me, deck = SH.tab === 'deck'; return (deck ? deckNote(s) : skinNote(s)) + (SH.mine ? '' : deck ? ' 내 자수정 ' + fmtFull(me.gems || 0) + '개' : ' 내 골드 ' + fmtFull(me.gold)); };
function renderShop(msg) {
  const me = conn.me, deck = SH.tab === 'deck', owned = shopOwned(), using = shopUsing(), sel = SH.sel[SH.tab];
  const s = shopItems().find((x) => x.id === sel) || shopItems()[0], own = owned.includes(s.id), go = $('#shopGo');
  holdSubHeight();
  const sub = msg || shopNote(s);
  if ($('#shopSub').textContent !== sub) $('#shopSub').textContent = sub;
  // 바뀐 칸만 고친다 (전부 다시 쓰면 휴대폰에서 목록 전체가 다시 그려지며 깜빡인다)
  for (const b of $('#shop').querySelectorAll('.sk')) {
    const k = shopItems().find((x) => x.id === b.dataset.id), on = String(k.id === s.id);
    if (b.getAttribute('aria-pressed') !== on) b.setAttribute('aria-pressed', on);
    const label = using === k.id ? '사용 중' : owned.includes(k.id) ? (SH.mine ? '' : '보유') : k.top ? '1등 전용' : k.league != null ? '리그 보상' : deck ? '자수정 ' + fmt(k.price) : fmt(k.price);
    if (b.lastChild.textContent !== label) b.lastChild.textContent = label;
  }
  const money = deck ? me.gems || 0 : me.gold; // 세트는 자수정, 캐릭터는 골드
  go.textContent = using === s.id ? '지금 쓰고 있어요' : own ? (deck ? s.name + ' 세트로 바꾸기' : pp(s.name, '으로', '로') + ' 바꾸기') : s.top ? '랭킹 1등이 되면 받아요' : s.league != null ? LEAGUES[s.league].name + ' 리그에 오르면 받아요'
    : money < s.price ? (deck ? '자수정이 ' + fmt(s.price - money) + '개 모자라요' : '골드가 ' + fmt(s.price - money) + ' 모자라요') : deck ? '자수정 ' + fmt(s.price) + '개로 사기' : fmt(s.price) + ' 골드로 사기';
  go.disabled = SH.busy || using === s.id || (!own && (s.top || s.league != null || money < s.price));
}
function openShop(tab) { SH.mine = false; if (tab) SH.tab = tab; SH.sel = { skin: conn.me.skin, deck: conn.me.deck }; SH.busy = false; buildShop(); renderShop(); openSheet('shShop'); holdSubHeight(); fitNames(); playDeck(); }
// 홈의 「내 캐릭터」: 가진 캐릭터와 세트만 보여 주고 둘 다 바꿀 수 있다
function openMine() { SH.mine = true; SH.tab = 'skin'; SH.sel = { skin: conn.me.skin, deck: conn.me.deck }; SH.busy = false; buildShop(); renderShop(); openSheet('shShop'); holdSubHeight(); }
async function shopGo() {
  const me = conn.me, kind = SH.tab, s = shopItems().find((x) => x.id === SH.sel[kind]);
  if (SH.busy || !s || shopUsing() === s.id) return;
  SH.busy = true; renderShop();
  let msg = '';
  try {
    if (shopOwned().includes(s.id)) { await conn.wear(kind, s.id); Snd.tap(); msg = kind === 'skin' ? pp(s.name, '으로', '로') + ' 바꿨어요.' : s.name + ' 세트로 바꿨어요.'; }
    else { await conn.buy(kind, s.id); Snd.win(); Snd.buzz([15, 30, 15]); msg = kind === 'skin' ? s.name + ' 캐릭터를 샀어요. 내 골드 ' + fmtFull(me.gold) : s.name + ' 세트를 샀어요. 남은 자수정 ' + fmtFull(me.gems || 0) + '개'; }
  } catch (e) { msg = errText(e); Snd.nope(); }
  SH.busy = false;
  T.skin = me.skin; TB.setDeck(me.deck);
  if (SH.mine) buildShop();
  renderShop(msg); renderHome();
}

/* ───────── 친구 · 프로필 · 선물 · 친구 방 ───────── */

const F = { data: null, busy: false, to: '', amt: 0, note: '', cut: false, failed: false };
// 친구 목록의 한 줄: id = 아이디(친구 동작에 쓴다), name = 닉네임(화면에 보인다)
const friendOf = (id) => (F.data ? F.data.list.find((f) => (f.id || f.name) === id) : null);
const nameOf = (id) => { const f = friendOf(id); return f ? f.name : id; };
const tier = (i) => '<em class="tier">' + swatch(i || 0) + LEAGUES[i || 0].name + '</em>';
function friendRow(f) {
  const n = esc(f.name), id = esc(f.id || f.name);
  const st = f.state === 'in' ? '친구 요청이 왔어요' : f.state === 'out' ? '수락을 기다려요' : f.room ? '방에서 기다리고 있어요' : '친구';
  const btn = (act, text) => '<button class="txt press" data-act="' + act + '" data-name="' + id + '">' + text + '</button>';
  const who = avatar(f.skin) + '<span class="fn"><b>' + n + (f.state === 'friend' ? tier(f.league) : '') + '</b><small>' + st + '</small></span>';
  if (f.state !== 'friend') return '<li>' + who + (f.state === 'in' ? btn('accept', '수락') + btn('remove', '거절') : btn('remove', '취소')) + '</li>';
  return '<li><button class="fbtn press" data-act="profile" data-name="' + id + '" aria-label="' + n + ' 님의 프로필을 봐요">' + who + '</button>' + (f.room ? btn('join', '같이 하기') : '') + '</li>';
}
function renderFriends() {
  const d = F.data;
  $('#frSub').textContent = F.note || (!d ? (F.failed ? '' : '친구 목록을 불러오고 있어요.') : d.demo ? '연습 모드라 예시 친구가 보여요. 실제 사이트에서는 아이디로 친구를 맺어요.' : '친구를 누르면 프로필이 나와요. 선물은 오늘 골드 ' + fmt(d.gift.left) + '까지 더 보낼 수 있어요.');
  fill($('#frList'), !d ? (F.failed ? '' : skel(2, true)) : d.list.length ? d.list.map(friendRow).join('') : '<li class="none">아직 친구가 없어요. 위에 친구 아이디를 적어 요청을 보내 보세요.</li>');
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
  open: '누구나 들어올 수 있어요. 게임 시작을 누른 사람도 이 방에 먼저 와요. 처음엔 혼자고, 사람이 하나둘 들어와요.',
  private: '방 코드를 아는 사람만 들어와요. 게임 시작으로는 아무도 오지 않고, 친구가 들어와야 판이 시작돼요. 비공개 방에서는 자수정을 받지 않아요.',
};
function renderRoom() {
  for (const b of $('#roomKind').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.v === RM.kind));
  $('#roomSub').textContent = ROOM_SUB[RM.kind];
  $('#roomGo').textContent = RM.kind === 'open' ? '공개 방 만들기' : '비공개 방 만들기';
}
function openRoom() { renderRoom(); openSheet('shRoom'); }
const joinFriend = (name, errAt) => friendDo(async () => { const r = await conn.peek({ friend: name }); closeSheet(true); enter({ friend: name, league: r.league }); }, '', errAt);
function friendAct(act, name) {
  Snd.tap();
  if (act === 'accept') return friendDo(() => conn.friendAccept(name), nameOf(name) + ' 님과 친구가 됐어요.');
  if (act === 'remove') return friendDo(() => conn.friendRemove(name));
  if (act === 'profile') return openProfile(name);
  if (act === 'join') return joinFriend(name);
}
function friendAdd() {
  const inp = $('#frId'), u = inp.value.trim().toLowerCase();
  if (!u) return;
  if (online() && !/^[a-z0-9_]{3,16}$/.test(u)) { $('#frErr').textContent = ERR.bad_username; return; }
  friendDo(async () => { await conn.friendAdd(u); inp.value = ''; }, '아이디 ' + u + '에게 친구 요청을 보냈어요.');
}
function joinByCode() {
  const code = normCode($('#frCode').value);
  if (!code) { $('#frErr').textContent = '방 코드는 6자리예요. 다시 확인해 주세요.'; return; }
  friendDo(async () => { const r = await conn.peek({ code }); $('#frCode').value = ''; closeSheet(true); enter({ code, league: r.league }); });
}

// 친구 프로필: 캐릭터, 최고 리그, 전적. 선물·같이 하기·친구 끊기는 여기서 한다.
function renderProfile(err) {
  const f = friendOf(F.to);
  if (!f) return;
  const st = f.stats || {};
  $('#fpAv').innerHTML = avatar(f.skin);
  $('#fpName').textContent = f.name;
  $('#fpTier').innerHTML = '최고 리그' + tier(f.league) + (f.room ? ' · 방에서 기다리고 있어요' : '');
  $('#fpStats').innerHTML = [['아이디', f.id || f.name], ['지금까지', st.hands ? fmt(st.hands) + '판 · ' + fmt(st.wins || 0) + '번 땄어요' : '아직 첫 판 전이에요'], ['가장 큰 팟', st.big ? fmt(st.big) + ' 칩' : '없어요'], ['최고 족보', st.bestName || '없어요']]
    .map(([k, v]) => '<li><span>' + k + '</span><span>' + esc(v) + '</span></li>').join('');
  $('#fpErr').textContent = err || '';
  show($('#fpJoin'), !!f.room);
  $('#fpCut').textContent = F.cut ? '한 번 더 누르면 친구를 끊어요' : '친구 끊기';
}
function openProfile(name) { F.to = name; F.cut = false; F.busy = false; renderProfile(); openSheet('shFriend'); }
async function profileCut() {
  if (!F.cut) { F.cut = true; return renderProfile(); }
  const id = F.to, name = nameOf(id);
  try { await conn.friendRemove(id); openFriends(name + ' 님과 친구를 끊었어요.'); } catch (e) { F.cut = false; renderProfile(errText(e)); }
}

function renderGift(err) {
  const d = F.data, left = d ? d.gift.left : GIFT.send;
  $('#giftSay').textContent = nameOf(F.to) + ' 님에게 선물';
  $('#giftSub').textContent = d && d.demo ? '연습 모드에서는 보내는 흉내만 내요. 골드는 줄지 않아요.' : '오늘 더 보낼 수 있는 골드 ' + fmt(left) + ' · 내 골드 ' + fmtFull(conn.me.gold) + ' · 받는 사람도 하루에 ' + fmt(GIFT.recv) + '까지만 받아요.';
  $('#giftErr').textContent = err || '';
  $('#giftAmt').innerHTML = GIFT.options.map((v) => '<button data-v="' + v + '" aria-pressed="' + (v === F.amt) + '"' + (v > left ? ' disabled' : '') + '>' + fmt(v) + '</button>').join('');
  const go = $('#giftGo');
  go.textContent = left < GIFT.options[0] ? '오늘은 다 보냈어요' : '골드 ' + fmt(F.amt) + ' 보내기';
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
    openFriends(nameOf(F.to) + ' 님에게 골드 ' + fmt(F.amt) + '을 보냈어요. 오늘 ' + fmt(r.left) + ' 더 보낼 수 있어요.');
  } catch (e) { F.busy = false; Snd.nope(); renderGift(errText(e)); }
}

async function copyCode() {
  if (!T.code) return;
  Snd.tap();
  try { await navigator.clipboard.writeText(T.code); if (!K.on && !X.on) TB.say('방 코드 ' + T.code + '를 복사했어요'); } catch (e) { if (!K.on && !X.on) TB.say('방 코드는 ' + T.code + '예요'); }
}

/* ───────── 기록 (내가 한 경기) ───────── */

// 이 기기에 남겨 둔 기록을 먼저 보여 주고, 서버에서 새로 받으면 달라진 경우에만 다시 그린다.
// 남겨 둔 기록이 없으면 회색 줄로 자리를 잡아 둔다. 테이블에서 일어나면 새 경기가 생기니 미리 받아 둔다.
const H = { list: null, err: null, dirty: false, busy: false };
const when = (t) => { const d = new Date(t); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
const oldGem = (i) => !LEAGUES[i || 0]; // 예전 자수정 리그(8~10)의 기록: 결과가 자수정이다
const histRow = (g) => '<li>' + swatch(g.league) + '<span class="fn"><b>' + when(g.at) + '</b><small>' + (oldGem(g.league) ? '자수정 리그' : LEAGUES[g.league || 0].name) + (g.friends ? ' · 친구 방' : '') + ' · ' + fmt(g.hands) + '판' + (g.best ? ' · ' + esc(g.best) : '') + '</small></span>'
  + '<b class="res' + (g.net < 0 ? ' down' : '') + '">' + (oldGem(g.league) ? '자수정 ' : '') + (g.net > 0 ? '+' : g.net < 0 ? '−' : '') + fmt(Math.abs(g.net)) + '</b></li>';
const histOpen = () => !!sheet && sheet.id === 'shHist';
function renderHist() {
  const st = conn.me.stats;
  $('#histSub').textContent = H.err ? errText(H.err) : st.hands ? '지금까지 ' + fmt(st.hands) + '판 · 딴 판 ' + fmt(st.wins) + '번 · 가장 큰 팟 ' + (st.big ? fmt(st.big) + ' 칩' : '없음') + ' · 최고 족보 ' + (st.bestName || '없음') : '아직 기록이 없어요. 첫 경기를 마치고 자리에서 일어나면 여기에 남아요.';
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

/* ───────── 설정: 닉네임 · 아이디 · 복구 코드 · 개발자 도구 ───────── */

function openSettings() { codeArmed = false; $('#btnCode').textContent = '새로 만들기'; openSheet('shSet'); }
function openName() {
  $('#nameIn').value = ''; $('#nameErr').textContent = '';
  $('#nameSub').textContent = '지금 아이디는 ' + conn.me.id + '예요. 로그인하고 친구를 찾을 때 써요. 영문 소문자·숫자·밑줄 3~16자로, 아직 아무도 쓰지 않는 아이디만 돼요. 7일에 한 번 바꿀 수 있어요.';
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
  if (!pw) { err.textContent = '비밀번호를 입력해 주세요'; Snd.nope(); $('#delIn').focus(); return; }
  delBusy = true; go.disabled = true; go.textContent = '확인하고 있어요';
  try {
    await conn.deleteAccount(pw);
    $('#delIn').value = '';
    closeSheet(true); TU.asked = false; $('#authId').value = ''; F.data = null; H.list = null; H.dirty = false; AU.trial = false;
    showAuth('계정을 삭제했어요. 그동안 함께해 줘서 고마워요.');
  } catch (e) { err.textContent = errText(e); Snd.nope(); $('#delIn').select(); }
  delBusy = false; go.disabled = false; go.textContent = '계정 삭제하기';
}
let nameBusy = false;
async function nameGo() {
  const u = $('#nameIn').value.trim().toLowerCase(), err = $('#nameErr');
  if (nameBusy) return;
  err.textContent = '';
  if (!/^[a-z0-9_]{3,16}$/.test(u)) { err.textContent = ERR.bad_username; return; }
  nameBusy = true;
  try { await conn.rename(u); Snd.tap(); renderHome(); openSettings(); } catch (e) { err.textContent = errText(e); Snd.nope(); }
  nameBusy = false;
}
// 닉네임: 테이블·랭킹·친구 목록에 보이는 이름
function openNick() {
  const n = conn.me.name;
  $('#nickIn').value = ''; $('#nickErr').textContent = '';
  $('#nickSub').textContent = '지금 닉네임은 ' + pp(n, '이에요', '예요') + '. 테이블과 랭킹에 보이는 이름이에요. 한글·영문·숫자 2~8자로, 다른 사람이 쓰지 않는 이름만 돼요.' + (online() ? ' 7일에 한 번 바꿀 수 있어요.' : ' 연습 모드에서는 이 기기에만 저장돼요.');
  openSheet('shNick');
  $('#nickIn').focus();
}
let nickBusy = false;
async function nickGo() {
  const n = normNick($('#nickIn').value), err = $('#nickErr');
  if (nickBusy) return;
  err.textContent = '';
  if (!n) { err.textContent = ERR.bad_nick; return; }
  nickBusy = true;
  try { await conn.nickname(n); Snd.tap(); renderHome(); openSettings(); } catch (e) { err.textContent = errText(e); Snd.nope(); }
  nickBusy = false;
}
// 복구 코드: 비밀번호를 잊었을 때 쓴다. 가입할 때 하나 받고, 설정에서 새로 만들 수 있다 (전 코드는 그때부터 못 쓴다). 코드는 한 번만 보여 준다.
let codeArmed = false;
function openCode(code, note) {
  $('#codeVal').textContent = code;
  $('#codeSub').textContent = note || '비밀번호를 잊었을 때 이 코드로 새 비밀번호를 정해요. 다시 보여 드리지 않으니 캡처하거나 적어 두세요.';
  $('#codeErr').textContent = '';
  $('#codeCopy').textContent = '복사하기';
  openSheet('shCode');
}
async function codeNew() {
  if (!codeArmed && conn.me.recovery) { codeArmed = true; $('#btnCode').textContent = '한 번 더 누르면 바뀌어요'; Snd.tap(); return; } // 전 코드를 못 쓰게 되니 한 번 더 묻는다
  codeArmed = false; $('#btnCode').textContent = '새로 만들기';
  try { const c = await conn.recoveryNew(); renderHome(); openCode(c, '새 복구 코드예요. 전에 받은 코드는 이제 못 써요. 캡처하거나 적어 두세요.'); } catch (e) { Snd.nope(); $('#codeNow').textContent = errText(e); }
}
async function copyRecovery() {
  try { await navigator.clipboard.writeText($('#codeVal').textContent); $('#codeCopy').textContent = '복사했어요'; Snd.tap(); } catch (e) { $('#codeErr').textContent = '복사하지 못했어요. 코드를 길게 눌러 골라 주세요.'; }
}

// cur: 바꿀 돈 (gold 골드 · gem 자수정)
const AD = { who: null, mode: 'add', cur: 'gold', busy: false };
function renderAdmin(err) {
  const w = AD.who;
  $('#admWho').textContent = w ? (w.nick && w.nick !== w.name ? w.nick + '(' + w.name + ')' : w.name) + ' 님 · 골드 ' + fmtFull(w.gold) + ' · 자수정 ' + fmtFull(w.gems || 0) + ' · ' + LEAGUES[w.league || 0].name + ' · ' + fmt((w.stats && w.stats.hands) || 0) + '판' : '아이디를 적고 찾기를 눌러 주세요.';
  for (const b of $('#admMode').children) b.setAttribute('aria-pressed', String(b.dataset.v === AD.mode));
  for (const b of $('#admCur').children) b.setAttribute('aria-pressed', String(b.dataset.v === AD.cur));
  $('#admSay').textContent = AD.cur === 'gem' ? '자수정 조절' : '골드 조절';
  $('#admAmt').placeholder = AD.cur === 'gem' ? '자수정 수량' : '골드 수량';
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
  if (!AD.who) return renderAdmin('먼저 플레이어를 찾아 주세요');
  if (!Number.isFinite(amount) || (AD.mode !== 'set' && amount <= 0)) return renderAdmin(ERR.bad_amount);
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
  if (TU.asked || TU.run || sheet || S.busy || S.booting || S.trial || S.screen !== 'home' || !online() || conn.me.tut !== null) return;
  TU.asked = true;
  openSheet('shTut');
}
async function tutSkip() {
  closeSheet();
  try { await conn.tutorial(false); } catch (e) { /* 다음에 다시 묻는다 */ TU.asked = false; }
  renderHome('설정의 「홀덤 배우기」에서 언제든 연습할 수 있어요');
}
async function tutStart() {
  closeSheet(true);
  if (S.busy || S.screen !== 'home' || TU.run) return;
  Snd.unlock();
  S.busy = true; TU.got = 0;
  T.skin = conn.me.skin;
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
  await toHome(end !== 'done' ? '설정의 「홀덤 배우기」에서 언제든 처음부터 다시 할 수 있어요' : TU.got ? '자수정 ' + TU.got + '개를 받았어요. 게임 시작을 눌러 볼까요?' : '게임 시작을 눌러 진짜 테이블에 앉아 봐요');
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
  T.skin = conn.me.skin;
  TB.reset(); TB.setLeague(lg); T.me = 0;
  await bloom(true, () => TB.layout()); // 테이블이 보이자마자 자리를 잡는다
  S.screen = 'table';
  TB.say('브론즈 리그에서 한 판 해 봐요');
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
  if (!now) { TB.say('한 판 끝났어요. 가입하면 이어서 할 수 있어요'); await A.wait(1800); }
  location.href = new URL('../#trial', location.href).href;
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
  M.on = true; M.queued = false; M.done = done; M.bye = bye || '매칭을 취소했어요';
  $('#mStop').textContent = stopText; $('#mStop').disabled = false;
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
  $('#mStop').disabled = true;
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
  if (M.ask) { M.stop = true; $('#mStop').disabled = true; $('#mStop').textContent = '취소하고 있어요'; return; }
  leave(M.bye);
}

async function enter(target) {
  Snd.unlock();
  // 서버에서 내 정보를 받기 전: 점만 있는 시작 화면이면 누르지 않은 셈 치고, 남겨 둔 정보로 그린 홈이면 받을 때까지 기다렸다가 들어간다
  if (S.booting) { if (!S.warm || !(await S.ready)) return; }
  if (S.busy || S.screen !== 'home') return;
  const lg = target && target.league != null ? clamp(Number(target.league) || 0, 0, LEAGUES.length - 1) : S.league;
  const have = purse();
  if (have < LEAGUES[lg].minBuy && backOf() > 0) { renderHome(ERR.pending); waitBack(1500); return; } // 앞 판의 칩이 돌아오면 앉을 수 있다
  if (have < LEAGUES[lg].minBuy) {
    shake($('#dot')); Snd.nope();
    renderHome(conn.me.gold < LEAGUES[0].minBuy ? '골드가 모자라요. 아래에서 무료 골드를 받아 주세요' : LEAGUES[lg].name + ' 리그에 앉으려면 골드 ' + fmt(LEAGUES[lg].minBuy) + '이 필요해요');
    return;
  }
  S.busy = true; S.wantX = false; S.startGold = have; S.lg = lg; K.miss = 0;
  $('#btnX').setAttribute('aria-pressed', 'false');
  T.skin = conn.me.skin;
  TB.reset();
  TB.setLeague(lg);
  T.me = 0;
  X.waitText = !target ? '자리를 찾고 있어요' : target.create ? (target.open ? '공개 방을 만들고 있어요' : '비공개 방을 만들고 있어요') : '방에 들어가고 있어요';
  // 테이블이 보이자마자(점이 아직 덮고 있을 때) 교환 화면으로 바꿔 둔다: 테이블이 잠깐 보였다 바뀌지 않게
  el.table.classList.add('xmode');
  let pick = null;
  await bloom(true, () => { pick = openX(true, !target ? '' : target.create ? (target.open ? '공개 방에 가져갈 칩을 골라요' : '비공개 방에 가져갈 칩을 골라요') : target.code ? '방에 가져갈 칩을 골라요' : '친구 방에 가져갈 칩을 골라요', true); });
  S.screen = 'table';
  const matching = !target; // 게임 시작: 칩을 고르면 자리가 잡힐 때까지 매칭 대기 화면
  let amount = await pick;
  for (;;) {
    if (amount == null) { if (S.screen === 'table' && !S.leaving) await toHome(); return; }
    X.wait = true; renderX();
    if (matching) matchOn('매칭 대기 중이에요', '매칭 취소하기', '매칭됐어요', '매칭을 취소했어요'); else TB.say(X.waitText);
    M.ask = M.on;
    try {
      const r = await conn.match(amount, { ...(target || {}), league: lg });
      M.ask = false;
      hideX();
      if (M.stop) { leave('매칭을 취소했어요'); return; } // 기다리는 동안 취소를 눌렀다: 잡힌 자리(줄)에서 바로 일어난다
      if (r.view) {
        TB.push([{ t: 'sync', view: r.view }]);
        // 판 도중에 앉았으면(이번 판에 패가 없다) 이번 판은 지켜보고 다음 판부터 한다
        const watch = r.view.hand && !r.view.hand.mine;
        const said = target && target.create && r.code ? (target.open ? ['공개 방을 만들었어요. 사람이 하나둘 들어와요', '공개 방을 만들었어요'] : ['방 코드는 ' + r.code + '예요. 친구에게 알려 주세요', '방 코드 ' + r.code]) : watch ? ['이번 판은 지켜보고 다음 판부터 함께해요', '다음 판부터 함께해요'] : matching ? '매칭됐어요' : '자리에 앉았어요';
        if (M.on) matchOff(said); else TB.say(said);
      } else if (M.on) M.queued = true; // 판 도중이고 빈자리가 없어 줄을 섰다: 판이 끝나 자리에 앉을 때까지 매칭 화면이 이어진다
      else { matchOn('자리가 나길 기다리고 있어요', '그만 기다리기', '자리에 앉았어요', '기다리지 않고 돌아왔어요'); M.queued = true; } // 코드 · 친구로 들어간 방이 꽉 찼다
      conn.ready();
      break;
    } catch (e) {
      M.ask = false;
      const stop = M.stop;
      matchEnd();
      if (stop) { await toHome('매칭을 취소했어요'); return; }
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
  if (!done) A.wait(150).then(() => { if (!done && S.leaving) waiting(true, matching ? '매칭을 취소하고 있어요' : '자리에서 일어나는 중이에요'); });
  await Promise.race([gone, new Promise((r) => setTimeout(r, 10000))]);
  await waiting(false);
  S.wantX = false;
  const back = backOf(), d = purse() + back - S.startGold; // 아직 판에 걸려 돌아오는 칩도 내 것으로 센다
  // 홈을 덮인 아래에서 먼저 그려 두고 점으로 접는다 (테이블 화면인 채로 그려서 리그 색은 접힌 뒤에 바뀐다)
  renderHome(msg || (back > 0 ? '이 판이 끝나면 칩 ' + fmt(back) + '이 골드로 돌아와요' : d > 0 ? fmt(d) + ' 칩을 땄어요. 한 판 더 할까요?' : d < 0 ? fmt(-d) + ' 칩을 잃었어요. 한 판 더 할까요?' : '본전이에요. 한 판 더 할까요?'));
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
    if (S.screen === 'home') renderHome(done && tries ? '칩이 골드로 돌아왔어요. 한 판 할까요?' : undefined);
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
    TB.say('칩과 골드가 다 떨어졌어요'); await A.wait(1200);
    leave(conn.me.gold < LEAGUES[0].minBuy ? (conn.me.free > 0 ? '골드가 다 떨어졌어요. 무료 골드를 받아 주세요' : '골드가 다 떨어졌어요. 무료 골드는 내일 다시 받을 수 있어요') : '이 리그에 다시 앉기에는 골드가 모자라요');
    return;
  }
  S.wantX = false;
  $('#btnX').setAttribute('aria-pressed', 'false');
  X.waitText = '칩을 바꾸고 있어요';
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
  TB.say('다음 판을 기다려요');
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
  $('#authSay').textContent = st === 'id' ? '아이디를 입력해 주세요' : st === 'nick' ? '닉네임을 정해 주세요' : st === 'code' ? '비밀번호 다시 정하기' : AU.exists ? '비밀번호를 입력해 주세요' : '비밀번호를 정해 주세요';
  show($('#authId'), st === 'id'); show($('#authNick'), st === 'nick'); show($('#authCode'), st === 'code'); show(pw, st === 'pw' || st === 'code');
  pw.autocomplete = AU.exists && st === 'pw' ? 'current-password' : 'new-password';
  pw.placeholder = st === 'code' ? '새 비밀번호 6자 이상' : '6자 이상';
  $('#authSub').textContent = st === 'id' ? (AU.trial ? '한 판 어땠어요? 가입하면 골드 1만으로 시작해요. 처음이면 쓰고 싶은 아이디를, 이미 있으면 내 아이디를 적어 주세요.' : '처음이면 쓰고 싶은 아이디를 적어 주세요. 로그인하고 친구를 찾을 때 써요. 이메일은 필요 없어요.')
    : st === 'nick' ? '테이블과 랭킹에 보이는 이름이에요. 한글·영문·숫자 2~8자이고, 나중에 바꿀 수 있어요.'
      : st === 'code' ? AU.id + ' 계정을 만들 때 받은 복구 코드와 새 비밀번호를 적어 주세요.'
        : AU.exists ? '' : '6자 이상이면 돼요. 가입하면 비밀번호를 잊었을 때 쓸 복구 코드를 드려요.';
  show($('#authForgot'), st === 'pw' && AU.exists);
  show($('#authBack'), st !== 'intro');
  show($('#authTry'), st === 'intro');
  go.textContent = goText || (st === 'intro' ? '시작하기' : st === 'pw' ? (AU.exists ? '들어가기' : '가입하고 시작하기') : st === 'code' ? '바꾸고 들어가기' : '다음');
  go.disabled = AU.busy;
}
function showAuth(note) {
  show($('#home'), false); show($('#auth'), true);
  // 계정을 지우고 왔으면 첫 화면 설명 대신 알림 한 줄 (다음에 올 때는 원래 설명)
  const lead = $('#authIntro .lead');
  if (lead.dataset.base == null) lead.dataset.base = lead.innerHTML;
  if (note) lead.textContent = note; else lead.innerHTML = lead.dataset.base;
  // 「가입 없이 한 판 해 보기」를 마치고 왔으면 첫 화면을 건너뛰고 바로 아이디를 묻는다
  const trial = AU.trial || location.hash === '#trial';
  if (location.hash === '#trial') { AU.trial = true; history.replaceState(null, '', location.pathname + location.search); }
  AU.step = trial ? 'id' : 'intro'; AU.busy = false; S.screen = 'auth';
  $('#authErr').textContent = '';
  renderAuth();
  if (trial) $('#authId').focus();
  else requestAnimationFrame(() => D.demo($('#introStage'), 'classic')); // 첫 화면의 테이블: 카드를 나눠 뒤집는다
}
function authStep(st) {
  AU.step = st; $('#authErr').textContent = '';
  renderAuth();
  const f = { id: '#authId', nick: '#authNick', pw: '#authPw', code: '#authCode' }[st];
  if (f) $(f).focus();
}
function authBack() { authStep(AU.step === 'id' ? 'intro' : AU.step === 'nick' ? 'id' : AU.step === 'pw' ? (AU.exists ? 'id' : 'nick') : 'pw'); }
async function authGo() {
  if (AU.busy) return;
  const err = $('#authErr'), net = '연결이 고르지 않아요. 잠시 뒤에 다시 눌러 주세요.', st = AU.step;
  err.textContent = '';
  if (st === 'intro') return authStep('id');
  if (st === 'id') {
    const u = $('#authId').value.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,16}$/.test(u)) { err.textContent = ERR.bad_username; return; }
    AU.busy = true; renderAuth('확인하는 중');
    let next = '';
    try { AU.exists = await conn.check(u); AU.id = u; next = AU.exists ? 'pw' : 'nick'; } catch (e) { err.textContent = net; }
    AU.busy = false;
    if (!next) return renderAuth();
    if (next === 'nick' && !$('#authNick').value) $('#authNick').value = suggestNick(Math.random); // 마음에 안 들면 바꾸면 된다
    return authStep(next);
  }
  if (st === 'nick') {
    const n = normNick($('#authNick').value);
    if (!n) { err.textContent = ERR.bad_nick; return; }
    AU.nick = n;
    return authStep('pw');
  }
  const pw = $('#authPw').value, code = normRecovery($('#authCode').value);
  if (pw.length < 6) { err.textContent = '비밀번호는 6자 이상이에요.'; return; }
  if (st === 'code' && !code) { err.textContent = '복구 코드는 12자리예요. 다시 확인해 주세요.'; return; }
  AU.busy = true; renderAuth(st === 'code' ? '바꾸는 중' : AU.exists ? '들어가는 중' : '만드는 중');
  try {
    const got = st === 'code' ? await conn.recover(AU.id, code, pw) : AU.exists ? (await conn.login(AU.id, pw), '') : await conn.signup(AU.id, pw, AU.nick);
    $('#authPw').value = ''; $('#authCode').value = '';
    AU.busy = false;
    show($('#auth'), false); show($('#home'), true);
    S.screen = 'home';
    T.skin = conn.me.skin; S.rank = conn.me.league;
    applySettings();
    renderHome(st === 'code' ? '비밀번호를 바꿨어요' : AU.exists ? '' : '가입했어요. 시작 골드 ' + fmt(conn.me.gold) + '을 받았어요');
    if (got) openCode(got, st === 'code' ? '쓴 복구 코드는 이제 못 써요. 새 코드를 캡처하거나 적어 두세요.' : ''); // 가입하면 받는 복구 코드는 이때 한 번만 보인다
    else setTimeout(askTut, 500);
    return;
  } catch (e) {
    AU.busy = false;
    if (e.code === 'nick_taken' || e.code === 'bad_nick') { authStep('nick'); $('#authErr').textContent = errText(e); return; }
    err.textContent = e.code === 'wrong' ? '비밀번호가 맞지 않아요. 다시 적어 주세요.' : e.code === 'taken' ? '방금 다른 사람이 쓴 아이디예요. 처음으로 돌아가 다른 아이디로 해 주세요.' : e.code === 'bad_code' ? '복구 코드가 맞지 않아요. 다시 확인해 주세요.' : net;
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
  open('#tabHist', openHist);
  open('#hLeague', () => { renderLeagues(); openSheet('shLeague'); });
  open('#hRank', openRank);
  open('#hSkin', openMine);
  tap('#shopMore', () => { Snd.tap(); SH.mine = false; buildShop(); renderShop(); playDeck(); });
  tap('#lgList', (e) => { const b = e.target.closest('button[data-lg]'); if (b) { Snd.tap(); chooseLeague(Number(b.dataset.lg)); renderLeagues(); } });
  open('#btnGuide', () => openSheet('shGuide'));
  open('#btnGuide2', () => openSheet('shGuide'));
  open('#btnTut', tutStart);
  tap('#tutGo', () => { Snd.tap(); tutStart(); });
  tap('#tutSkip', () => { Snd.tap(); tutSkip(); });
  tap('#scrim', () => closeSheet());
  for (const b of document.querySelectorAll('[data-close]')) b.addEventListener('click', () => closeSheet());
  tap('#btnFree', async () => { Snd.unlock(); try { await conn.free(); Snd.win(); renderHome('골드 ' + fmt(RULES.freeGold) + '을 받았어요. 한 판 할까요?'); } catch (e) { renderHome(ERR[e.code] || '연결이 고르지 않아요. 한 번 더 눌러 주세요'); } });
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
  tap('#shopTab', (e) => { const b = e.target.closest('button'); if (b && b.dataset.v !== SH.tab) { SH.tab = b.dataset.v; Snd.tap(); buildShop(); renderShop(); playDeck(); } });
  tap('#shop', (e) => { const b = e.target.closest('.sk'); if (b) { SH.sel[SH.tab] = b.dataset.id; Snd.unlock(); Snd.tap(); renderShop(); playDeck(); } });
  tap('#deckStage', () => { Snd.unlock(); playDeck(); });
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
  tap('#giftAmt', (e) => { const b = e.target.closest('button'); if (b && !b.disabled) { F.amt = Number(b.dataset.v); Snd.tap(); renderGift(); } });
  tap('#giftGo', giftGo);
  tap('#giftBack', () => { renderProfile(); openSheet('shFriend'); });
  tap('#tMeta', copyCode);
  // 테이블
  tap('#btnLeave', () => {
    Snd.tap();
    if (TU.run) { TU.run.quit(); return; } // 홀덤 배우기를 그만한다 (홈으로)
    if (M.on) { matchStop(); return; } // 매칭 대기 중: 매칭 취소
    if (X.on && X.first) { if (X.res && !X.wait) { const r = X.res; X.res = null; r(null); } return; }
    const s = T.seats[T.me];
    if (T.live && s && s.inHand && !s.folded) { $('#leaveSay').textContent = '지금 일어나면 이 판은 접게 돼요'; openSheet('shLeave'); } else leave();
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

const NOTE = '연결이 고르지 않아요. 다시 연결하고 있어요';
function goHome(msg) { T.skin = conn.me.skin; S.rank = conn.me.league; applySettings(); renderHome(msg); }
function reveal() { const d = document.documentElement; d.removeAttribute('data-boot'); d.removeAttribute('data-paint'); }
// 서버에 내 정보를 묻는다. 연결 문제면 홈에 알리고 잠시 뒤에 다시 묻는다 (로그아웃으로 착각하지 않는다).
async function connect() {
  for (let i = 0; ; i++) {
    try { return await conn.init(); } catch (e) { /* 연결 문제: 잠시 뒤에 다시 묻는다 */ }
    if (S.screen === 'home') { if (S.warm) renderHome(NOTE); else $('#homeSay').textContent = NOTE; }
    await new Promise((r) => setTimeout(r, Math.min(8000, 1500 * (i + 1))));
  }
}

// o.practice: 사이트 안의 연습 페이지 · o.trial: 「가입 없이 한 판 해 보기」 (한 판 뒤 로그인 화면으로)
export async function start(make, o) {
  S.practice = !!(o && o.practice);
  S.trial = !!(o && o.trial);
  const hot = window.claude && window.claude.hot;
  const boot = async (snap) => {
    conn = make({ idle: TB.idle, flush: () => { if (K.on) kDone(null); TB.cancel(); }, seed: location.hash === '#demo' ? 7 : undefined, snap });
    // 온라인: 로그인 기록과 이 기기에 남겨 둔 내 정보를 바로 읽고, 서버에 묻기 시작한 뒤에 화면을 만든다
    const pre = online() ? conn.boot() : null;
    S.ready = online() ? connect() : null;
    TB.build();
    buildGuide();
    conn.on((ev) => TB.push(ev));
    T.ask = ask; T.send = (a) => conn.act(a); T.onEnd = onEnd; T.timed = true;
    T.onKick = () => leave(M.on ? '자리가 나지 않았어요. 다시 시작해 볼까요?' : '자리를 오래 비워서 테이블에서 나왔어요'); // 매칭 중이면 줄을 섰다가 끝내 자리가 안 났다
    T.onSync = () => { if (M.on && M.queued) matchOff(M.done); }; // 줄을 섰다가 자리에 앉았다: 테이블을 보인다
    // 하루 첫 승리의 자수정 (연습 모드는 이미 더해 뒀다)
    T.onBonus = (n) => { if (online()) { conn.me.gems = (conn.me.gems || 0) + n; conn.me.firstWin = false; } TB.toast('오늘 첫 승리 · 자수정 ' + n + '개를 받았어요'); Snd.chip(0.6); };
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
      if (got) { TB.say('랭킹 1등이 되어 왕관 세트를 받았어요'); Snd.win(true); }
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
      setTimeout(() => { if (S.booting && S.screen === 'home' && !$('#homeSay').textContent) $('#homeSay').textContent = '내 정보를 불러오고 있어요'; }, 1500);
    }
    const ok = await S.ready;
    S.booting = false; S.warm = false;
    if (!ok) { if (S.screen !== 'auth') showAuth(); }
    else if (S.screen === 'auth') { // 로그인 기록을 못 읽었는데 서버는 알고 있었다: 아직 아무것도 안 적었으면 홈으로
      if (!AU.busy && (AU.step === 'intro' || AU.step === 'id') && !$('#authId').value) { show($('#auth'), false); show($('#home'), true); S.screen = 'home'; goHome(''); }
    } else if (S.screen === 'home') goHome(S.msg === NOTE ? '' : undefined);
    reveal();
    if (ok) setTimeout(() => { const c = conn.histCached(); if (!c || Date.now() - c.at > 60000) prefetchHist(); }, 1200);
    if (ok) setTimeout(askTut, 700);
  };
  if (hot && hot.ready) hot.ready(boot); else boot((hot && hot.data) || {});
}
