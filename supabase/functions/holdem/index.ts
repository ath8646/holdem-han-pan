// 홀덤 서버. 카드 섞기·판정·칩 계산은 전부 여기서 하고, 화면은 room_events 에 쌓이는 이벤트만 재생한다.
// 테이블 상태(rooms.state)에는 덱과 모든 패가 들어 있어서 이 함수(service role)만 읽는다.
// 배포할 때는 tools/build.mjs 가 src/core 를 합쳐 한 파일로 만든다.
import { createClient } from 'npm:@supabase/supabase-js@2.119.2';
import * as R from '../../../src/core/room.js';
import * as E from '../../../src/core/engine.js';
import { preflopPct } from '../../../src/core/bots.js';
import { SKINS, DECKS, CROWN, ownedDecks, canWearDeck } from '../../../src/core/skins.js';
import { GEAR, SLOTS, gearOf, wornGear, ownedGear } from '../../../src/core/gear.js';
import { LEAGUES, rankFor, GEM_REWARDS, FIRST_WIN_GEMS, TUT_GEMS, WIN_GEMS_MAX, ATTEND } from '../../../src/core/leagues.js';
import { GIFT, FRIEND_MAX, newCode, normCode, dayStart, normNick, newRecovery, normRecovery, showRecovery } from '../../../src/core/social.js';
import { pickBotName } from '../../../src/core/names.js';

declare const Deno: any;
declare const EdgeRuntime: any;

const admin = createClient(Deno.env.get('SUPABASE_URL'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false, autoRefreshToken: false } });
const CLAUDE_KEY = Deno.env.get('ANTHROPIC_API_KEY') || '';
const CLAUDE_MODEL = Deno.env.get('CLAUDE_MODEL') || 'claude-haiku-5-5';
const MAIL_DOMAIN = 'id.holdem.invalid'; // 로그인용 내부 주소를 Supabase Auth 가 받는 이메일 모양으로 만들 때만 쓴다. 실제로는 없는 주소라 메일은 가지 않는다.
const GRACE = 8000; //               화면의 제한 시간이 끝난 뒤 서버가 더 기다려 주는 시간 (2026-12-17 5초 → 8초: 한 번의 시간 초과로 자리에서 일어나게 되어, 화면이 조금 늦은 사람이 억울하게 일어나지 않게)
const RENAME_MS = 7 * 86400000; //  아이디·닉네임은 7일에 한 번
const ADMIN_MAX = 1e12; //          개발자 도구로 정할 수 있는 골드의 위
const GEM_MAX = 1e9; //             개발자 도구로 정할 수 있는 자수정의 위

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
class Fail extends Error { code: string; status: number; constructor(code: string, status = 400) { super(code); this.code = code; this.status = status; } }
const bg = (p: Promise<unknown>) => { const q = p.catch((e) => console.error('bg', e)); try { EdgeRuntime.waitUntil(q); } catch (_) { /* 로컬 실행 */ } };

const mail = (login: string) => `${login}@${MAIL_DOMAIN}`;
const norm = (u: unknown) => { const s = String(u || '').trim().toLowerCase(); return /^[a-z0-9_]{3,16}$/.test(s) ? s : ''; };
const int = (v: unknown, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.floor(Number(v)) || 0));
const botName = (room: any) => pickBotName(room, Math.random);
// 비밀번호 복구 코드: 'salt$sha256(salt+코드)' 로만 남기고, 맞는지는 같은 길이의 문자열을 끝까지 비교한다
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const sha = async (t: string) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
const sealCode = async (code: string) => { const salt = hex(crypto.getRandomValues(new Uint8Array(16)).buffer); return salt + '$' + (await sha(salt + code)); };
async function codeOk(sealed: string | null, code: string) {
  if (!sealed || !code) return false;
  const [salt, h] = sealed.split('$'), got = await sha(salt + code);
  let d = got.length ^ (h || '').length;
  for (let i = 0; i < got.length; i++) d |= got.charCodeAt(i) ^ (h || '').charCodeAt(i);
  return d === 0;
}
const publicStats = (s: any) => ({ hands: Number(s?.hands) || 0, wins: Number(s?.wins) || 0, big: Number(s?.big) || 0, bestName: String(s?.bestName || '') });

async function userOf(req: Request) {
  const tok = (req.headers.get('authorization') || '').replace(/^Bearer +/i, '');
  if (!tok) return null;
  const { data, error } = await admin.auth.getUser(tok);
  return error || !data.user ? null : data.user;
}

/* ───────── 랭킹 · 왕관 ───────── */

// 랭킹: 관리자를 뺀 골드 순 (테이블에 가져간 칩도 골드로 친다). me = uid 의 순위 (관리자면 null)
async function ranking(uid: string | null, limit: number) {
  const { data, error } = await admin.rpc('holdem_ranking', { p_uid: uid, p_limit: limit });
  if (error) throw error;
  const r = (data || { top: [], me: null }) as { top: any[]; me: any };
  if (limit >= 1) champMemo = { id: r.top[0] ? String(r.top[0].id) : null, at: Date.now() };
  return r;
}
// 지금 랭킹 1등 = 왕관 세트의 주인. 한 번에 여러 번 묻지 않게 잠깐 기억해 둔다.
let champMemo: { id: string | null; at: number } | null = null;
async function champion() {
  if (!champMemo || Date.now() - champMemo.at >= 3000) await ranking(null, 1);
  return champMemo ? champMemo.id : null;
}

async function profileOf(uid: string) {
  const { data } = await admin.from('profiles').select('username,nickname,gold,gems,gem_league,stats,settings,skin,skins,deck,decks,gear,gears,league,role,crown,free_day,free_n,win_day,recovery,tut,att_day,att_n').eq('id', uid).maybeSingle();
  if (!data) throw new Fail('no_profile', 404);
  // 골드가 모여 다음 리그가 열렸으면 적어 둔다. 한 번 열린 리그는 골드가 줄어도 닫히지 않는다.
  // 리그에 처음 오르면 자수정을 받는다 (이미 오른 리그의 몫도 한 번).
  const rank = rankFor(Number(data.gold), data.league);
  if (rank > (data.league || 0) || (data.league || 0) > (data.gem_league || 0)) {
    const { data: up } = await admin.rpc('holdem_rank', { p_uid: uid, p_rank: Math.max(rank, data.league || 0), p_rewards: GEM_REWARDS });
    if (up) { data.league = Number(up.league); data.gems = Number(up.gems); data.gem_league = Math.max(data.gem_league || 0, data.league); if (Number(up.got) > 0) data.gemGot = Number(up.got); }
  }
  data.champ = data.role !== 'admin' && (await champion().catch(() => null)) === uid;
  return data;
}
// 지금 끼는 세트: 관리자는 고른 그대로(왕관도), 랭킹 1등은 왕관(꺼 두지 않았으면), 그 밖에는 고른 세트 (왕관은 1등만)
// 리그 세트는 그 리그에 올라 있을 때만
const baseOf = (p: any) => (p.deck && p.deck !== CROWN && canWearDeck(p.deck, p.league) ? p.deck : 'classic');
const deckIn = (p: any) => (p.role === 'admin' ? p.deck || 'classic' : p.champ && p.crown !== false ? CROWN : baseOf(p));
const ALL_SKINS = SKINS.map((x) => x.id), ALL_DECKS = DECKS.map((x) => x.id), ALL_GEAR = GEAR.map((x) => x.id);
// 꾸미기: 가진 것(관리자는 전부)과 지금 쓰는 것 { head, face, neck }. 가지지 않은 것 · 모르는 것 · 칸이 다른 것은 쓴 것으로 치지 않는다.
const gearsOf = (p: any) => (p.role === 'admin' ? ALL_GEAR : ownedGear(p.gears));
const gearIn = (p: any) => wornGear(p.gear, gearsOf(p));
// 무료 골드는 한국 시간으로 하루에 정해진 번만 받는다: 오늘 날짜(YYYY-MM-DD)와 오늘 남은 번
const kstDay = () => new Date(dayStart(Date.now()) + 9 * 3600000).toISOString().slice(0, 10);
const freeLeft = (p: any) => Math.max(0, R.RULES.freeMax - (p.free_day === kstDay() ? Number(p.free_n) || 0 : 0));
// 관리자는 캐릭터와 세트를 모두 가진 것으로 친다. 왕관은 지금 1등에게만 있다. 리그 세트는 오른 리그까지 받는다(사지 않는다).
const pub = (p: any) => {
  const boss = p.role === 'admin';
  return {
    name: p.nickname, id: p.username, gold: Number(p.gold), gems: Number(p.gems) || 0, league: p.league || 0, role: boss ? 'admin' : 'player', stats: p.stats, settings: p.settings,
    skin: p.skin || 'potato', skins: boss ? ALL_SKINS : p.skins || ['potato'],
    deck: deckIn(p), decks: boss ? ALL_DECKS : ownedDecks(p.decks, p.league, p.champ ? [CROWN] : []), // 산 세트 + 오른 리그까지의 리그 세트 (+ 1등이면 왕관)
    gear: gearIn(p) || {}, gears: gearsOf(p), // 쓰고 있는 꾸미기 · 가진 꾸미기
    champ: !!p.champ, rank: p.rank ?? null, free: freeLeft(p), ...(p.gemGot ? { gemGot: p.gemGot } : {}),
    firstWin: p.win_day !== kstDay(), recovery: !!p.recovery, // 오늘 첫 승리의 자수정을 아직 받을 수 있는지 · 복구 코드를 만들어 뒀는지
    att: { n: Number(p.att_n) || 0, today: p.att_day === kstDay() }, // 출석 체크: 지금까지 받은 칸 수 · 오늘 받았는지
    tut: p.tut ?? null, // 홀덤 배우기: null 이면 아직 안 물었다 (가입하고 처음) · done · skip · old(이 기능 전에 가입)
  };
};
const seated = async (uid: string) => { const { data } = await admin.from('room_members').select('room_id').eq('user_id', uid).limit(1); return data && data[0] ? (data[0].room_id as string) : null; };

/* ───────── 계정 ───────── */

// 로그인에 쓰는 내부 주소는 가입할 때 무작위로 정해 두고 바꾸지 않는다. 그래서 아이디를 바꿔도 로그인은 그대로 된다.
async function check(b: any) {
  const u = norm(b.username);
  if (!u) throw new Fail('bad_username');
  const { data } = await admin.from('profiles').select('id,login').eq('username', u).maybeSingle();
  return { exists: !!data, email: data ? mail(data.login || u) : null }; // 로그인 주소가 비어 있는 예전 계정은 아이디가 곧 주소
}

// 가입: 아이디(로그인·친구 찾기) + 닉네임(테이블·랭킹에 보이는 이름) + 비밀번호. 비밀번호를 잊었을 때 쓸 복구 코드를 하나 만들어 돌려준다.
// 닉네임을 안 보낸 예전 화면에서는 아이디를 닉네임으로 쓴다.
const taken = async (name: string) => { const { data, error } = await admin.rpc('holdem_name_taken', { p_name: name }); if (error) throw error; return !!data; };
async function signup(b: any) {
  const u = norm(b.username), pw = String(b.password || ''), nick = b.nickname === undefined ? u : normNick(b.nickname);
  if (!u) throw new Fail('bad_username');
  if (!nick) throw new Fail('bad_nick');
  if (pw.length < 6 || pw.length > 64) throw new Fail('bad_password');
  const { data: ex } = await admin.from('profiles').select('id').eq('username', u).maybeSingle();
  if (ex || (await taken(u))) throw new Fail('taken');
  if (nick !== u && (await taken(nick))) throw new Fail('nick_taken');
  const code = newRecovery(E.cryptoRng()), recovery = await sealCode(code);
  const login = crypto.randomUUID().replace(/-/g, '');
  const { data, error } = await admin.auth.admin.createUser({ email: mail(login), password: pw, email_confirm: true, user_metadata: { username: u } });
  if (error || !data.user) { console.error('signup', error); throw new Fail('signup_failed', 500); }
  const { error: pe } = await admin.from('profiles').insert({ id: data.user.id, username: u, nickname: nick, login, recovery, gold: R.RULES.startGold });
  if (pe) { await admin.auth.admin.deleteUser(data.user.id); throw new Fail(nick !== u && (await taken(nick)) ? 'nick_taken' : 'taken'); }
  return { ok: true, email: mail(login), recovery: showRecovery(code) };
}

// 비밀번호를 잊었을 때: 아이디와 복구 코드가 맞으면 새 비밀번호로 바꾼다. 쓴 코드는 버리고 새 코드를 만들어 돌려준다.
async function recover(b: any) {
  const u = norm(b.username), code = normRecovery(b.code), pw = String(b.password || '');
  if (pw.length < 6 || pw.length > 64) throw new Fail('bad_password');
  if (!u || !code) throw new Fail('bad_code');
  const { data: p } = await admin.from('profiles').select('id,login,recovery').eq('username', u).maybeSingle();
  if (!p || !(await codeOk(p.recovery, code))) throw new Fail('bad_code');
  const { error } = await admin.auth.admin.updateUserById(p.id, { password: pw });
  if (error) { console.error('recover', error); throw new Fail('server', 500); }
  const next = newRecovery(E.cryptoRng());
  await admin.from('profiles').update({ recovery: await sealCode(next) }).eq('id', p.id);
  return { ok: true, email: mail(p.login || u), recovery: showRecovery(next) };
}

/* ───────── 테이블 저장 ───────── */

async function load(id: string) {
  const { data } = await admin.from('rooms').select('id,state,version').eq('id', id).maybeSingle();
  return data as { id: string; state: any; version: number } | null;
}

// 버전이 그대로일 때만 저장한다. 그 사이 다른 요청이 먼저 바꿨으면 false.
// extra.credits 의 각 줄은 { uid, amount, game? } — 자리에서 일어나며 돌려받는 칩과, 그 자리의 경기 기록.
async function commit(row: any, room: any, events: any[], extra: any = {}) {
  const priv: Record<string, any[]> = {};
  const to = (uid: string, e: any) => (priv[uid] = priv[uid] || []).push(e);
  let hand = room.handNo;
  for (const e of events) {
    if (e.only !== undefined) to(e.only, e);
    // 내 패는 나에게만 가는 줄로 판 시작과 같이 보낸다: 화면이 패를 받으려고 서버에 따로 묻지 않아도 돼서 카드가 바로 나간다
    if (e.t === 'hand') hand = e.handNo;
    if (e.t === 'deal') e.order.forEach((seat: number, k: number) => { const s = room.seats[seat]; if (s && !s.bot && s.uid) to(s.uid, { t: 'hole', hand, cards: e.holes[k] }); });
  }
  const rows = Object.entries(priv).map(([uid, ev]) => ({ to: uid, events: ev }));
  rows.push({ to: '', events: R.mask(events, -1, null) });
  // 판에서 칩을 따 받은 자수정(room.js 가 그 사람에게만 가는 'gem' 줄로 알린다)은 같은 저장에서 더한다: 줄이 저장되면 자수정도 들어간다
  const gems = events.filter((e) => e.t === 'gem' && e.only && Number(e.n) > 0).map((e) => ({ uid: e.only, amount: Math.min(Number(e.n), WIN_GEMS_MAX), cur: 'gem' }));
  const { data, error } = await admin.rpc('holdem_commit', {
    p_room: row.id, p_version: row.version, p_state: room, p_humans: R.humans(room),
    p_events: rows, p_credits: [...(extra.credits || []), ...gems], p_stats: extra.stats || [],
  });
  if (error) throw error;
  if (data == null) return false;
  row.version = Number(data);
  bg(ring(row.id, row.version));
  if (extra.gone && extra.gone.length) await admin.from('room_members').delete().eq('room_id', row.id).in('user_id', extra.gone);
  if (row.version % 50 === 0) await admin.from('room_events').delete().eq('room_id', row.id).lt('seq', row.version - 300);
  return true;
}
// 저장했으면 방 채널로 종(새 줄 번호)을 울린다 (Realtime Broadcast): 화면은 종을 듣자마자 데이터베이스에서 새 줄을 읽어 간다.
// 종에는 내용이 없다 (내용은 권한이 걸린 데이터베이스에서만). 2026-12-16: 데이터베이스 변경 알림(postgres_changes)이 화면에 오지 않아
// 2.5초마다 직접 읽은 것만으로 판이 굴러 "게임 중에 갑자기 끊긴다"고 했다. 종이 빠지면 화면이 짧은 간격으로 직접 읽는다.
const BELL = (Deno.env.get('SUPABASE_URL') || '') + '/realtime/v1/api/broadcast';
const BELL_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
async function ring(roomId: string, seq: number) {
  try {
    const r = await fetch(BELL, {
      method: 'POST',
      headers: { apikey: BELL_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({ messages: [{ topic: 'room-' + roomId, event: 'seq', payload: { seq } }] }),
      signal: AbortSignal.timeout(3000),
    });
    if (!r.ok) console.error('ring', r.status, (await r.text()).slice(0, 160));
  } catch (e) { console.error('ring', e); }
}

// 테이블의 칩은 골드로 돌려준다 (자수정 리그는 2026-12-15 뺐다)
const settle = (c: any) => admin.rpc('holdem_settle_cur', { p_uid: c.uid, p_amount: Math.max(0, c.amount), p_game: c.game || null, p_cur: 'gold' });
const credit = (c: any) => ({ uid: c.uid, amount: c.amount, ...(c.game ? { game: c.game } : {}) });

// 판이 끝났으면 전적을 모으고, 다음 차례가 사람이면 제한 시간을 잡는다.
function finish(room: any, ev: any[]) {
  const out: any = { events: ev, stats: [], credits: [], gone: [] };
  if (room.hand && room.hand.done && ev.some((e) => e.t === 'end')) {
    const sm = R.summarize(room.hand, ev);
    for (const [seat, x] of Object.entries(sm) as any) {
      const s = room.seats[+seat];
      if (s && !s.bot && s.uid) out.stats.push({ uid: s.uid, net: x.net, won: x.won, score: x.score, name: x.name });
    }
  }
  room.lag = (room.lag || 0) + R.estimateMs(ev);
  if (R.toAct(room) >= 0 && R.autoSeat(room) < 0) room.deadline = Date.now() + room.lag + room.turnMs + GRACE;
  out.gemRoom = R.gemRoom(room); // 비공개 방이면 자수정을 주지 않는다 (firstWin 이 본다)
  return out;
}

// 하루(한국 시간)의 첫 승리: 팟을 하나라도 가져간 사람에게 자수정을 준다 (비공개 방은 빼고: 다음에 공개 테이블에서 이길 때 받는다). 오늘 이미 받았는지 여기서 보고 그 사람에게만 알리며,
// 겹쳐 받지 않게 저장(holdem_commit)이 한 번 더 확인한다. 알림은 그 판이 끝난 뒤에 화면에 뜬다.
async function firstWin(out: any) {
  const won = out.gemRoom === false ? [] : (out.stats || []).filter((x: any) => x.won > 0);
  if (!won.length) return out;
  const day = kstDay();
  const { data } = await admin.from('profiles').select('id,win_day').in('id', won.map((x: any) => x.uid));
  for (const p of data || []) {
    if (p.win_day === day) continue;
    const st = won.find((x: any) => x.uid === p.id);
    st.bonus = FIRST_WIN_GEMS; st.day = day;
    out.events.push({ t: 'bonus', gems: FIRST_WIN_GEMS, only: p.id });
  }
  return out;
}

async function mutate(roomId: string, fn: (room: any, row: any) => any) {
  for (let i = 0; i < 5; i++) {
    const row = await load(roomId);
    if (!row) throw new Fail('no_room', 404);
    const out = await fn(row.state, row);
    if (out.skip) return out;
    if (await commit(row, row.state, out.events || [], out)) { out.version = row.version; return out; }
  }
  throw new Fail('busy', 409);
}

/* ───────── AI ───────── */

const SUIT = ['♠', '♥', '♦', '♣'];
const cardText = (c: number) => E.rankLabel(E.rankOf(c)) + SUIT[E.suitOf(c)];
const PERSONA = ['조심스러워서 약한 패로는 큰 베팅을 잘 따라가지 않는', '기본기는 있지만 가끔 욕심을 내는', '허세를 자주 부리고 변칙적인', '웬만하면 따라가 보는 낙천적인', '공격적이고 판 키우기를 좋아하는'];
// 가장 낮은 리그도 보통 사람 수준이고, 리그가 올라갈수록 조금씩 단단해진다. 가장 높은 리그도 프로는 아니다.
const LEVEL = [
  '홀덤 규칙과 족보를 잘 아는 보통 사람이다. 좋은 패는 키우고 약한 패는 접는 상식은 지키지만, 가끔 감정적으로 따라간다.',
  '꾸준히 쳐 본 보통 사람이다. 상식적으로 두고, 가끔 욕심을 낸다.',
  '기본기가 있는 취미 플레이어다. 팟 크기를 보고 따라갈지 정하고, 실수는 가끔 한다.',
  '실력 있는 취미 플레이어다. 자리와 상대의 베팅을 신경 쓰고, 뻔한 실수는 드물다.',
  '경험 많은 취미 플레이어다. 블러프와 가치 베팅을 섞을 줄 알지만, 계산이 완벽하지는 않다.',
  '동네에서 잘 친다는 소리를 듣는 사람이다. 탄탄하게 두지만 프로처럼 정밀하지는 않고, 드물게 실수한다.',
];

// 지금 걸어 온 사람에 대해 이 AI 가 같은 테이블에서 본 것 (room.js 의 테이블 기억). 눈에 띄는 것이 두 번은 있어야 말해 준다.
// 모두에게 보였던 것만 담긴다 (누가 올인했는지 · 크게 올렸는지 · 쇼다운에서 보인 패의 세기).
function seenOf(room: any, seat: number): string[] {
  const h = room.hand, foe = h.aggr ?? -1;
  const rd: any = foe >= 0 && foe !== seat ? R.readOf(room, seat, foe) : null;
  if (!rd || rd.jam + rd.big + rd.post < 2) return [];
  const did = [rd.jam ? `프리플랍 올인 ${rd.jam}번` : '', rd.big ? `프리플랍에 크게 올린 것 ${rd.big}번` : '', rd.post ? `플랍 이후 올인이나 팟만큼 큰 베팅 ${rd.post}번` : ''].filter(Boolean).join(', ');
  const shown = rd.weak || rd.strong ? ` 그때 쇼다운에서 약한 패를 보인 것 ${rd.weak}번, 좋은 패를 보인 것 ${rd.strong}번.` : ' 그때 패를 보인 적은 없다.';
  return [`지금 걸어 온 사람에 대해 내가 본 것: 최근 ${rd.n}판 중 ${did}.${shown}`];
}

// Claude 에게 한 수를 묻는다. 키가 없거나, 늦거나, 답이 이상하면 null 을 돌려주고 규칙 AI 가 대신 둔다.
async function brain(room: any, seat: number) {
  if (!CLAUDE_KEY) return null;
  const h = room.hand, p = h.players[seat], L = E.legal(h), s = room.seats[seat];
  // 뻔한 프리플랍 폴드는 묻지 않는다 (호출 수를 줄인다)
  if (h.street === 0 && L.toCall > 0 && preflopPct(p.hole) < 0.3 && !(seat === h.bbSeat && L.toCall <= h.bb)) return null;
  const left = h.players.filter((q: any) => q.inHand && !q.folded).length;
  const system = `너는 게임 머니로 노는 텍사스 홀덤 테이블의 취미 플레이어다. 성향: ${PERSONA[s.style ?? 1]} 사람. 실력: ${LEVEL[int(room.league, 0, LEVEL.length - 1)]} 확률을 정밀하게 계산하지는 않는다. 사람처럼 자연스럽게 두되, 말도 안 되는 수는 두지 않는다. 게임 머니로 가볍게 노는 테이블이라 쉽게 접지 않는다: 프리플랍에서는 그럭저럭 괜찮은 패(작은 페어, 에이스, 그림 카드 둘, 같은 무늬로 이어진 패)면 콜해서 플랍을 보는 편이고, 받을 금액이 팟에 비해 작으면 약한 패로도 대개 따라간다. 앤티가 있는 판은 팟이 커서 더 넓게 참여한다. 패가 정말 아무것도 없는데 큰 베팅을 받았을 때 접는다. 드로우(플러시·스트레이트가 될 수 있는 패)가 있으면 가끔 걸어도 된다. 같은 테이블에서 본 것은 기억한다: 같은 사람이 여러 판 거듭 올인하거나 크게 올렸다면 매번 좋은 패일 수는 없으니, 그 사람이 또 걸어 오면 좋은 패만 기다리지 말고 괜찮은 패(페어, 에이스가 낀 패, 그림 카드 둘)로 받아 준다. 그 사람이 쇼다운에서 약한 패를 보였으면 더 그렇고, 좋은 패만 보였으면 덜 그렇다. 한두 번 본 것만으로는 그렇게 보지 않는다. 답은 JSON 한 줄만 쓴다: ${JSON.stringify({ a: 'fold|check|call|raise', to: 0 })} 형식. to 는 raise 일 때만 숫자로 넣고, 이번 라운드에 내가 내는 총액이다.`;
  const content = [
    `내 패: ${p.hole.map(cardText).join(' ')}`,
    `바닥: ${h.board.length ? h.board.map(cardText).join(' ') : '아직 없음'} (${['프리플랍', '플랍', '턴', '리버'][h.street]})`,
    `팟: ${L.pot} · 블라인드 ${h.sb}/${h.bb}${h.ante ? ` · 앤티 ${h.ante}(판마다 모두 냄)` : ''} · 남은 사람 ${left}명`,
    `내 스택: ${p.stack} · 이번 라운드에 이미 낸 칩: ${p.bet}`,
    L.canCheck ? '받을 금액이 없다(체크 가능).' : `콜하려면 ${L.toCall} 을 더 내야 한다.`,
    L.canRaise ? `레이즈하면 총액 ${L.minTo} 이상 ${L.maxTo} 이하(${room.unit} 단위).` : '레이즈는 할 수 없다.',
    ...seenOf(room, seat),
  ].join(' | ');
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': CLAUDE_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: CLAUDE_MODEL, max_tokens: 60, system, messages: [{ role: 'user', content }] }),
    signal: AbortSignal.timeout(7000),
  });
  if (!res.ok) { console.error('claude', res.status, (await res.text()).slice(0, 200)); return null; }
  const data = await res.json();
  const text = (data.content || []).map((c: any) => c.text || '').join('');
  const m = text.match(/[{][^}]*[}]/);
  if (!m) return null;
  const j = JSON.parse(m[0]);
  const a = String(j.a || '').toLowerCase();
  if (a === 'fold' || a === 'check' || a === 'call') return { type: a };
  if (a === 'raise') return L.canRaise ? { type: 'raise', to: Number(j.to) || L.minTo } : { type: 'call' };
  return null;
}

// 사람이 결정할 차례가 될 때까지 진행한다: AI 의 수, 판 사이 정리, 새 판 시작.
async function drive(roomId: string) {
  const me = crypto.randomUUID();
  for (let step = 0; step < 90; step++) {
    const row = await load(roomId);
    if (!row) return;
    const room = row.state;
    if (room.driver && room.driver.id !== me && Date.now() - room.driver.at < 9000) return; // 다른 요청이 이미 굴리는 중
    let out: any;
    if (R.active(room)) {
      const seat = R.autoSeat(room);
      if (seat < 0) return;
      const t0 = Date.now(), s = room.seats[seat];
      // 규칙으로 먼저 정한다. 뻥카(아무것도 없거나 드로우만 있는 패로 거는 것)는 사람처럼 이야기가 되는 자리에서만 규칙이 정하고,
      // 그 밖의 수는 Claude 가 정한다. Claude 가 아무것도 없는 패(이길 확률 30% 아래)로 걸거나 올리면 규칙의 수로 둔다.
      // 보는 사람이 없으면(모두 일어났으면) Claude 에게 묻지 않고 바로 둬서 남은 판을 빨리 끝낸다 (일어난 사람의 칩이 빨리 돌아온다).
      const seen: any = {};
      const rule: any = R.botAction(room, seat, Math.random, { out: seen });
      const watched = room.seats.some((x: any) => x && !x.bot && !x.leaving);
      let a: any = s && s.bot && watched && !rule.bluff ? await brain(room, seat).catch((e) => { console.error('brain', e); return null; }) : null;
      if (a && a.type === 'raise' && room.hand.street > 0 && seen.eq != null && seen.eq < 0.3) a = null;
      a = R.steady(room, a, rule, seen); // Claude 가 규칙 AI 보다 자주 접지 않게 (공짜면 체크, 규칙이 따라가면 규칙대로), 큰 금액을 빈손으로 따라가지 않게
      if (!a) a = rule;
      // 생각하는 시간은 AI 만: 판 도중에 일어난 사람의 접기 · 체크는 바로 보여 준다 (남은 사람이 몇 초씩 기다리지 않게)
      const ev = R.action(room, seat, a, { think: s && s.bot ? Math.max(300, R.thinkMs(room, a, Math.random) - (Date.now() - t0)) : 300 });
      if (!ev) continue;
      out = await firstWin(finish(room, ev));
    } else {
      const champ = R.humans(room) ? await champion().catch(() => undefined) : undefined; // 판 사이에 왕관을 지금 1등에게 옮긴다
      const m = R.maintain(room, { rng: Math.random, name: botName });
      if (m.dead) {
        // 사람이 모두 떠났다: 테이블을 닫고, 남은 칩과 경기 기록을 정산한다
        const { data: del } = await admin.from('rooms').delete().eq('id', roomId).eq('version', row.version).select('id');
        if (del && del.length) for (const c of m.credits) await settle(c);
        return;
      }
      const ev = m.events;
      if (champ !== undefined) ev.push(...R.crownTo(room, champ));
      if (R.humanReady(room)) ev.push(...R.begin(room, E.cryptoRng()));
      if (!ev.length) return; // 사람이 칩을 바꿔 올 때까지 기다린다
      out = finish(room, ev);
      out.credits = m.credits.map((c: any) => credit(c));
      out.gone = m.credits.map((c: any) => c.uid);
    }
    room.driver = { id: me, at: Date.now() };
    if (!(await commit(row, room, out.events, out))) continue;
    if (!R.active(room) && !out.events.some((e: any) => e.t === 'end')) return;
  }
}

// 오래 멈춘 테이블은 닫고, 앉아 있던 사람의 칩(그 판 시작 기준)을 골드로 돌려준다.
async function sweep() {
  const cutoff = new Date(Date.now() - 8 * 60_000).toISOString();
  const { data } = await admin.from('rooms').select('id,state,version').lt('updated_at', cutoff).limit(5);
  for (const row of data || []) {
    const room = row.state, credits: any[] = [];
    room.seats.forEach((s: any, i: number) => {
      if (!s || s.bot || !s.uid) return;
      const p = room.hand && !room.hand.done && room.hand.players[i].inHand ? room.hand.players[i] : null;
      const amount = p ? p.start : s.stack;
      credits.push({ uid: s.uid, amount, game: R.gameOf(room, s, amount) });
    });
    for (const q of room.queue || []) credits.push({ uid: q.uid, amount: q.stack });
    const { data: del } = await admin.from('rooms').delete().eq('id', row.id).eq('version', row.version).select('id');
    if (del && del.length) for (const c of credits) await settle(c);
  }
}

/* ───────── 요청 처리 ───────── */

// wait: 판 도중이라 칩이 판에 걸려 있으면 남은 판을 바로 굴려 보고 잠깐(4초까지) 기다린다 (보는 사람이 없으면 AI 가 바로 둬서 금방 끝난다)
async function leaveRoom(uid: string, roomId: string, wait = false) {
  let done = true;
  for (let i = 0; i < 5; i++) {
    const row = await load(roomId);
    if (!row) break;
    const r = R.leave(row.state, uid);
    row.state.driver = null;
    done = r.done;
    if (await commit(row, row.state, r.events, { credits: r.done && (r.credit > 0 || r.game) ? [credit({ uid, amount: r.credit, game: r.game })] : [], gone: r.done ? [uid] : [] })) break;
  }
  if (done) await admin.from('room_members').delete().eq('room_id', roomId).eq('user_id', uid);
  const d = drive(roomId);
  bg(d);
  if (!done && wait) { let t: any; await Promise.race([d, new Promise((r) => { t = setTimeout(r, 4000); })]); clearTimeout(t); }
}
// 일어났지만 아직 판에 걸려 있는 내 칩 (그 판이 끝나면 골드로 돌아온다)
async function pendingChips(uid: string) {
  const { data } = await admin.from('room_members').select('room_id').eq('user_id', uid);
  let n = 0;
  for (const m of data || []) {
    const row = await load(m.room_id);
    const st = row && row.state, i = st ? R.seatOf(st, uid) : -1;
    if (i < 0) continue;
    const p = R.active(st) && st.hand.players[i].inHand ? st.hand.players[i] : null;
    n += p ? p.stack : st.seats[i].stack;
  }
  return n;
}

/* ───────── 친구 · 친구 방 ───────── */

// 친구 관계는 한 쌍에 한 줄(a < b)로 저장한다. asker 는 요청을 보낸 사람.
const pair = (x: string, y: string) => (x < y ? { a: x, b: y } : { a: y, b: x });
const since = () => new Date(dayStart(Date.now())).toISOString();

async function byName(u: unknown) {
  const n = norm(u);
  if (!n) throw new Fail('no_user', 404);
  const { data } = await admin.from('profiles').select('id,username,nickname,skin,gold,gems,league,stats').eq('username', n).maybeSingle();
  if (!data) throw new Fail('no_user', 404);
  return data as { id: string; username: string; nickname: string; skin: string; gold: number; gems: number; league: number; stats: any };
}
async function linksOf(uid: string) {
  const [x, y] = await Promise.all([
    admin.from('friends').select('a,b,asker,status').eq('a', uid),
    admin.from('friends').select('a,b,asker,status').eq('b', uid),
  ]);
  return [...(x.data || []), ...(y.data || [])] as any[];
}
async function linkOf(x: string, y: string) {
  const p = pair(x, y);
  const { data } = await admin.from('friends').select('a,b,asker,status').eq('a', p.a).eq('b', p.b).maybeSingle();
  return data as any;
}
// 이 사람들이 앉아 있는, 친구가 따라 들어갈 수 있는 방: 사람이 만든 공개 방만 (비공개 방은 방 코드를 아는 사람만 들어온다)
async function friendRooms(uids: string[]) {
  const out: Record<string, { id: string; full: boolean; league: number }> = {};
  if (!uids.length) return out;
  const { data: mem } = await admin.from('room_members').select('room_id,user_id').in('user_id', uids);
  const ids = [...new Set((mem || []).map((m: any) => m.room_id))];
  if (!ids.length) return out;
  const { data: rooms } = await admin.from('rooms').select('id,code,humans,league,open').in('id', ids);
  const priv = new Map((rooms || []).filter((r: any) => r.code && r.open).map((r: any) => [r.id, r]));
  for (const m of mem || []) { const r: any = priv.get(m.room_id); if (r) out[m.user_id] = { id: r.id, full: r.humans >= R.RULES.size, league: r.league || 0 }; }
  return out;
}
// 코드나 친구 이름으로 들어갈 방을 찾는다. 못 들어가는 이유가 있으면 그 이유로 실패한다.
// 친구 방도 내가 열어 둔 리그까지만 들어갈 수 있다 (rank = 내가 가장 높이 올라간 리그).
async function targetRoom(user: any, b: any, rank: number): Promise<{ id: string; league: number }> {
  let room: { id: string; full: boolean; league: number } | undefined;
  if (b.code !== undefined) {
    const code = normCode(b.code);
    if (!code) throw new Fail('no_room', 404);
    const { data } = await admin.from('rooms').select('id,humans,league').eq('code', code).maybeSingle();
    if (data) room = { id: data.id, full: data.humans >= R.RULES.size, league: data.league || 0 };
  } else {
    const t = await byName(b.username), l = await linkOf(user.id, t.id);
    if (!l || l.status !== 'accepted') throw new Fail('not_friend', 403);
    room = (await friendRooms([t.id]))[t.id];
  }
  if (!room) throw new Fail('no_room', 404);
  if (room.full) throw new Fail('room_full', 409);
  if (room.league > rank) throw new Fail('league_locked', 403);
  return { id: room.id, league: room.league };
}
async function giftLeft(uid: string) {
  const { data } = await admin.from('gifts').select('amount').eq('from_id', uid).gte('created_at', since());
  return Math.max(0, GIFT.send - (data || []).reduce((s: number, g: any) => s + Number(g.amount), 0));
}

// 이미 있는 테이블에 앉힌다. 자리가 없거나 계속 엇갈리면 null.
async function sitDown(id: string, who: any, wallet: any) {
  for (let i = 0; i < 3; i++) {
    const row = await load(id);
    if (!row || R.humans(row.state) >= row.state.size) return null;
    // 판 도중이면 빈자리(이번 판에 들어가 있지 않은 자리)에 바로 앉아 이번 판을 지켜본다. 줄을 서면 판이 끝날 때까지 나만 보이는 빈 테이블이 된다
    // (2026-12-16 사용자: "실제 플레이어 있는 방에 들어가면 나 혼자만 보이는 거 의도된 거야?"). 빈자리가 없을 때만 줄을 서고, 판이 끝나면 할 만큼 한 AI 가 비킨다.
    const now = R.active(row.state) ? R.sitIn(row.state, who) : null;
    const j = now ? { events: now.events, queued: false } : R.join(row.state, who);
    if (!j || j.already) return null;
    // 바로 앉았으면 답에 테이블이 같이 가니, 나에게 가는 「앉았어요(you)」는 빼서 화면이 한 번 더 그리지 않게 한다
    const ev = j.queued ? j.events : j.events.filter((e: any) => !(e.t === 'you' && e.only === who.uid));
    row.state.driver = null;
    await admin.from('room_members').upsert({ room_id: id, user_id: who.uid });
    if (await commit(row, row.state, ev)) {
      bg(drive(id));
      return { roomId: id, queued: j.queued, ...wallet, seq: row.version, code: row.state.code || null, view: j.queued ? null : R.view(row.state, R.seatOf(row.state, who.uid)) };
    }
    await admin.from('room_members').delete().eq('room_id', id).eq('user_id', who.uid);
  }
  return null;
}

// mode: public(게임 시작: 내 리그의 아무나 만나는 테이블) · create(방 만들기, open = 공개 방) · code(코드로 들어가기) · friend(친구가 있는 공개 방으로)
// 리그는 public·create 에서는 요청한 리그(열어 둔 리그까지만), code·friend 에서는 그 방의 리그를 따른다.
async function match(user: any, b: any) {
  const mode = String(b.mode || 'public');
  await sweep();
  const { data: old } = await admin.from('room_members').select('room_id').eq('user_id', user.id);
  for (const m of old || []) await leaveRoom(user.id, m.room_id, true);
  const p = await profileOf(user.id);
  // 들어갈 방과 리그는 골드를 떼기 전에 확인한다
  const target = mode === 'code' ? await targetRoom(user, { code: b.code }, p.league) : mode === 'friend' ? await targetRoom(user, { username: b.username }, p.league) : null;
  const lg = target ? target.league : int(b.league, 0, LEAGUES.length - 1), L = LEAGUES[lg];
  if (lg > p.league) throw new Fail('league_locked', 403);
  const buyIn = Math.round(Number(b.buyIn) / L.unit) * L.unit;
  if (!(buyIn >= L.minBuy && buyIn <= L.maxBuy)) throw new Fail('bad_buyin');
  const pay = 'holdem_gold';
  const { data: left } = await admin.rpc(pay, { p_uid: user.id, p_delta: -buyIn });
  if (left == null) throw new Fail((await pendingChips(user.id)) > 0 ? 'pending' : 'gold', 409); // 앞 판에 걸린 칩이 아직 안 돌아왔다
  const wallet = { gold: Number(left) };
  // set = 지금 끼는 세트. base·crown·free 는 판 사이에 왕관(랭킹 1등 전용)을 다시 정할 때 쓴다 (R.crownTo)
  const who = { uid: user.id, name: p.nickname, skin: p.skin || 'potato', gear: gearIn(p), set: deckIn(p), base: p.role === 'admin' ? p.deck || 'classic' : baseOf(p), crown: p.crown !== false, free: p.role === 'admin', stack: buyIn, at: Date.now() };
  try {
    if (target) {
      const out = await sitDown(target.id, who, wallet);
      if (!out) throw new Fail('room_full', 409);
      return out;
    }
    if (mode !== 'create') {
      // 게임 시작: 같은 리그의 공개 방부터(사람이 많은 방 먼저), 다음은 예전 방식의 게임 시작 테이블(코드 없음, 이제는 새로 열지 않는다).
      // 같으면 빈자리가 있는 방부터 앉는다 (빈자리가 없으면 할 만큼 한 AI 가 비키고, 정한 인원을 넘으면 판 사이에 AI 가 자리를 내준다). 비공개 방에는 가지 않는다.
      const cutoff = new Date(Date.now() - 3 * 60_000).toISOString();
      const pick = (q: any) => q.eq('league', lg).lt('humans', R.RULES.size).gt('updated_at', cutoff).order('humans', { ascending: false }).limit(8);
      const [opened, auto] = await Promise.all([
        pick(admin.from('rooms').select('id,humans,state,open').eq('open', true)),
        pick(admin.from('rooms').select('id,humans,state,open').is('code', null)),
      ]);
      // 빈자리: now 면 지금 바로 앉을 수 있는 자리만 (이번 판에 들어가 있던 자리는 판이 끝나야 빈다)
      const free = (r: any, now: boolean) => { const st = r.state || {}, h = st.hand && !st.hand.done ? st.hand : null; return (st.seats || []).filter((x: any, i: number) => !x && !(now && h && h.players && h.players[i] && h.players[i].inHand)).length; };
      const has = (r: any, now: boolean) => (free(r, now) > 0 ? 1 : 0);
      // 같은 사람 수면 지금 바로 앉을 수 있는 방 → 판이 끝나면 빌 자리가 있는 방 → 꽉 찬 방(판이 끝나면 할 만큼 한 AI 가 비킨다) 순서
      const list = [...(opened.data || []), ...(auto.data || [])].sort((a: any, b: any) => (b.open ? 1 : 0) - (a.open ? 1 : 0) || (b.humans - a.humans) || has(b, true) - has(a, true) || has(b, false) - has(a, false));
      for (const r of list) { const out = await sitDown(r.id, who, wallet); if (out) return out; }
    }
    // 새 방: 방 만들기면 고른 대로(공개 · 비공개) — 처음엔 혼자, 공개 방은 AI 가 사람 빈도로 온다.
    // 게임 시작인데 들어갈 방이 없으면(그 리그에 사람이 앉은 방이 없다) AI 넷이나 다섯이 이미 치고 있는 공개 방을 열고 빈자리에 앉는다: 이번 판은 지켜보고 다음 판부터
    // (2026-12-16 사용자: "게임 시작으로 시작한 게임도 방 만들기랑 비슷하게", "그 리그 사람이 없을 경우는 AI 4명, 5명끼리 게임 진행 상태에서 참여되도록 (동접자 많아 보이도록)")
    const open = mode === 'create' ? b.open === true : true;
    for (let i = 0; i < 5; i++) {
      const id = crypto.randomUUID(), code = newCode(E.cryptoRng());
      const room = R.createRoom(id, { league: lg, code, kind: open ? 'open' : 'private' });
      if (mode === 'create') {
        R.join(room, who);
        R.maintain(room, { rng: Math.random, name: botName }); // 공개 방은 첫 AI 가 올 때를 정한다 (비공개 방은 AI 가 오지 않는다)
      } else {
        R.busy(room, { rng: Math.random, name: botName });
        R.sitIn(room, who);
      }
      const { error } = await admin.from('rooms').insert({ id, state: room, version: 0, humans: 1, code, league: lg, open });
      if (error) { if (String(error.code) === '23505') continue; throw error; } // 코드가 겹치면 다시 뽑는다
      await admin.from('room_members').insert({ room_id: id, user_id: user.id });
      bg(drive(id));
      return { roomId: id, queued: false, ...wallet, seq: 0, code, view: R.view(room, R.seatOf(room, user.id)) };
    }
    throw new Fail('busy', 409);
  } catch (e) {
    await admin.rpc(pay, { p_uid: user.id, p_delta: buyIn });
    throw e;
  }
}

// DB 함수가 { error } 를 돌려주면 그 이유로 실패한다
function sqlResult(data: any, error: any) {
  if (error) throw error;
  if (!data || data.error) throw new Fail((data && data.error) || 'server', 409);
  return data;
}
async function mustAdmin(uid: string) {
  const p = await profileOf(uid);
  if (p.role !== 'admin') throw new Fail('not_admin', 403);
}

async function handle(op: string, user: any, b: any) {
  const roomId = String(b.roomId || '');
  switch (op) {
    case 'me': {
      const r = await ranking(user.id, 1).catch(() => null); // 내 순위도 함께 (홈의 랭킹 줄)
      const p = await profileOf(user.id);
      p.rank = r && r.me ? Number(r.me.rank) : null;
      const room = await seated(user.id), pc = room ? await pendingChips(user.id) : 0;
      return { profile: pub(p), room, pending: pc }; // 판 도중에 일어나 아직 판에 걸려 있는 칩
    }
    case 'ranking': {
      // 랭킹 50위까지와 내 순위. 관리자는 랭킹에 없다.
      const r = await ranking(user.id, 50);
      return {
        top: r.top.map((x: any) => { const g = wornGear(x.gear); return { rank: Number(x.rank), name: String(x.name), skin: x.skin || 'potato', ...(g ? { gear: g } : {}), league: Number(x.league) || 0, gold: Number(x.gold), me: x.id === user.id }; }),
        me: r.me ? { rank: Number(r.me.rank), gold: Number(r.me.gold) } : null,
      };
    }
    case 'settings': {
      const s = b.settings || {};
      await admin.from('profiles').update({ settings: { sound: s.sound ? 1 : 0, haptic: s.haptic ? 1 : 0, speed: Number(s.speed) === 1.6 ? 1.6 : 1, league: int(s.league, 0, LEAGUES.length - 1) } }).eq('id', user.id);
      return { ok: true };
    }
    case 'free': {
      // 칩과 골드가 다 떨어졌을 때(가장 낮은 리그에도 못 앉을 만큼), 테이블에 앉아 있지 않으면 하루(한국 시간) 3번까지 500 골드
      if (await seated(user.id)) throw new Fail('seated', 409);
      const { data, error } = await admin.rpc('holdem_free', { p_uid: user.id, p_amount: R.RULES.freeGold, p_below: LEAGUES[0].minBuy, p_max: R.RULES.freeMax, p_day: kstDay() });
      if (error || !data) { console.error('free', error); throw new Fail('server', 500); }
      const left = Math.max(0, R.RULES.freeMax - Number(data.used));
      if (!data.ok) throw new Fail(left <= 0 && Number(data.gold) < LEAGUES[0].minBuy ? 'free_limit' : 'not_broke', 409);
      return { gold: Number(data.gold), free: left };
    }
    case 'attend': {
      // 출석 체크: 하루(한국 시간)에 한 번, 다음 칸의 보상을 받는다. 칸과 보상은 서버가 정한다 (화면이 보낸 값은 쓰지 않는다).
      const { data: a } = await admin.from('profiles').select('att_day,att_n').eq('id', user.id).maybeSingle();
      const day = kstDay(), slot = (Number(a && a.att_n) || 0) % ATTEND.length, prize = ATTEND[slot];
      if (a && a.att_day === day) throw new Fail('attended', 409);
      const { data, error } = await admin.rpc('holdem_attend', { p_uid: user.id, p_day: day, p_slot: slot, p_gold: prize.gold || 0, p_gems: prize.gems || 0 });
      if (error || !data) { console.error('attend', error); throw new Fail('server', 500); }
      if (!data.ok) throw new Fail('attended', 409);
      return { gold: Number(data.gold), gems: Number(data.gems), att: { n: Number(data.n), today: true }, got: { slot, gold: prize.gold || 0, gems: prize.gems || 0 } };
    }
    case 'friend_history': {
      // 친구의 최근 경기 목록: 친구 사이에서만 본다 (내 기록 창과 같은 줄)
      const t = await byName(b.username), l = await linkOf(user.id, t.id);
      if (!l || l.status !== 'accepted') throw new Fail('not_friend', 403);
      const { data } = await admin.from('games').select('league,friends,ended_at,hands,net,best_name').eq('user_id', t.id).order('ended_at', { ascending: false }).limit(20);
      return { list: (data || []).map((g: any) => ({ at: Date.parse(g.ended_at), league: g.league || 0, friends: !!g.friends, hands: g.hands, net: Number(g.net), best: g.best_name || '' })) };
    }
    case 'buy': {
      // kind: skin(캐릭터, 골드로) · deck(세트, 자수정으로) · gear(꾸미기, 자수정으로).
      const kind = String(b.kind || 'skin'), deck = kind === 'deck', id = String(b.id ?? b.skin ?? '');
      if (kind === 'gear') {
        const g = gearOf(id);
        if (!g) throw new Fail('bad_item');
        if ((await profileOf(user.id)).role === 'admin') throw new Fail('owned', 409); // 관리자는 이미 모두 가졌다
        // 자수정을 내고 가진 목록에 더하고 바로 쓴다 (한 문장: 두 번 눌러도 한 번만 산다)
        const { data } = await admin.rpc('holdem_buy_gear', { p_uid: user.id, p_id: g.id, p_slot: g.slot, p_price: g.price });
        const p = await profileOf(user.id);
        if (data == null) throw new Fail(ownedGear(p.gears).includes(g.id) ? 'owned' : 'gems', 409);
        return { profile: pub(p) };
      }
      const s: any = (deck ? DECKS : SKINS).find((x: any) => x.id === id);
      if (!s) throw new Fail('bad_item');
      if (s.top || s.league != null) throw new Fail('not_for_sale', 409); // 왕관은 랭킹 1등만, 리그 세트는 그 리그에 오르면 받는다
      if ((await profileOf(user.id)).role === 'admin') throw new Fail('owned', 409); // 관리자는 이미 모두 가졌다
      const { data } = deck ? await admin.rpc('holdem_buy_deck_gem', { p_uid: user.id, p_deck: s.id, p_price: s.price }) : await admin.rpc('holdem_buy', { p_uid: user.id, p_skin: s.id, p_price: s.price });
      const p = await profileOf(user.id);
      if (data == null) throw new Fail(((deck ? p.decks : p.skins) || []).includes(s.id) ? 'owned' : deck ? 'gems' : 'gold', 409);
      if (deck && p.champ && p.crown !== false) { await admin.from('profiles').update({ crown: false }).eq('id', user.id); p.crown = false; } // 1등이 새 세트를 사면 그 세트를 낀다
      return { profile: pub(p) };
    }
    case 'wear': {
      const kind = String(b.kind || 'skin'), deck = kind === 'deck', id = String(b.id ?? b.skin ?? '');
      const p = await profileOf(user.id), mine = pub(p);
      if (kind === 'gear') {
        // 꾸미기 쓰기 · 벗기: id 가 있으면 그 꾸미기를 제 칸에 쓰고, 없으면 slot 칸을 비운다. 가진 것만 쓴다.
        const g = id ? gearOf(id) : null, slot = g ? g.slot : String(b.slot || '');
        if (id && !g) throw new Fail('bad_item');
        if (!SLOTS.includes(slot)) throw new Fail('bad_item');
        if (g && !mine.gears.includes(g.id)) throw new Fail('not_owned', 409);
        const next: any = { ...(wornGear(p.gear, mine.gears) || {}) };
        if (g) next[slot] = g.id; else delete next[slot];
        await admin.from('profiles').update({ gear: next }).eq('id', user.id);
        return { ok: true, profile: pub({ ...p, gear: next }) };
      }
      if (!(deck ? mine.decks : mine.skins).includes(id)) throw new Fail('not_owned', 409);
      // 왕관은 1등만 낀다 (끼고 벗는 것은 crown 으로 적는다). 1등이 다른 세트를 고르면 왕관을 벗고, 1등이 아닐 때 고르면 다음에 1등이 되었을 때 다시 낀다.
      const up: any = !deck ? { skin: id } : p.role === 'admin' ? { deck: id } : id === CROWN ? { crown: true } : { deck: id, crown: !p.champ };
      await admin.from('profiles').update(up).eq('id', user.id);
      return { ok: true, profile: pub({ ...p, ...up }) };
    }
    case 'friends': {
      const links = await linksOf(user.id);
      const other = (l: any) => (l.a === user.id ? l.b : l.a);
      const ids = links.map(other);
      const { data: ps } = ids.length ? await admin.from('profiles').select('id,username,nickname,skin,gear,gold,league,stats').in('id', ids) : { data: [] as any[] };
      const rooms = await friendRooms(links.filter((l) => l.status === 'accepted').map(other));
      const list = links.map((l) => {
        const id = other(l), p = (ps || []).find((q: any) => q.id === id);
        if (!p) return null;
        const state = l.status === 'accepted' ? 'friend' : l.asker === user.id ? 'out' : 'in';
        // id: 아이디(친구 동작에 쓴다) · name: 닉네임(화면에 보인다)
        const row: any = { id: p.username, name: p.nickname || p.username, skin: p.skin || 'potato', state, room: !!(rooms[id] && !rooms[id].full) };
        const gear = wornGear(p.gear); // 꾸민 모습 그대로 (가진 것인지는 살 때 · 쓸 때 이미 확인했다)
        if (gear) row.gear = gear;
        // 가장 높이 올라간 리그와 전적은 친구가 된 뒤에만 보여 준다
        if (state === 'friend') { row.league = rankFor(Number(p.gold), p.league); row.stats = publicStats(p.stats); }
        return row;
      }).filter(Boolean) as any[];
      const rank: Record<string, number> = { in: 0, friend: 1, out: 2 };
      list.sort((x, y) => rank[x.state] - rank[y.state] || Number(y.room) - Number(x.room) || (x.name < y.name ? -1 : 1));
      return { list, gift: { cap: GIFT.send, left: await giftLeft(user.id) } };
    }
    case 'friend_add': {
      const t = await byName(b.username);
      if (t.id === user.id) throw new Fail('self');
      const l = await linkOf(user.id, t.id);
      if (l) {
        // 상대가 먼저 보낸 요청이 있으면 바로 친구가 된다
        if (l.status === 'pending' && l.asker !== user.id) { await admin.from('friends').update({ status: 'accepted' }).eq('a', l.a).eq('b', l.b); return { ok: true, state: 'friend' }; }
        throw new Fail('already', 409);
      }
      if ((await linksOf(user.id)).length >= FRIEND_MAX) throw new Fail('friends_full', 409);
      const { error } = await admin.from('friends').insert({ ...pair(user.id, t.id), asker: user.id, status: 'pending' });
      if (error) throw new Fail('already', 409);
      return { ok: true, state: 'out' };
    }
    case 'friend_accept': {
      const t = await byName(b.username), l = await linkOf(user.id, t.id);
      if (!l || l.status !== 'pending' || l.asker === user.id) throw new Fail('no_request', 404);
      await admin.from('friends').update({ status: 'accepted' }).eq('a', l.a).eq('b', l.b);
      return { ok: true };
    }
    case 'friend_remove': {
      const t = await byName(b.username), p = pair(user.id, t.id);
      await admin.from('friends').delete().eq('a', p.a).eq('b', p.b);
      return { ok: true };
    }
    case 'gift': {
      // 골드(게임 재화)만 오간다. 친구 사이에서만, 하루 한도 안에서만. 확인과 이체는 DB 함수가 한 번에 한다.
      const t = await byName(b.username), amount = Number(b.amount);
      if (!Number.isInteger(amount) || amount < GIFT.step || amount > GIFT.send || amount % GIFT.step) throw new Fail('bad_amount');
      const { data, error } = await admin.rpc('holdem_gift', { p_from: user.id, p_to: t.id, p_amount: amount, p_since: since(), p_send_cap: GIFT.send, p_recv_cap: GIFT.recv, p_keep: GIFT.keep });
      const r = sqlResult(data, error);
      return { gold: Number(r.gold), left: Number(r.left) };
    }
    case 'peek': {
      const t = await targetRoom(user, b.code !== undefined ? { code: b.code } : { username: b.username }, (await profileOf(user.id)).league);
      return { ok: true, league: t.league };
    }
    case 'match': return await match(user, b);
    case 'history': {
      const { data } = await admin.from('games').select('league,friends,ended_at,hands,net,best_name').eq('user_id', user.id).order('ended_at', { ascending: false }).limit(50);
      return { list: (data || []).map((g: any) => ({ at: Date.parse(g.ended_at), league: g.league || 0, friends: !!g.friends, hands: g.hands, net: Number(g.net), best: g.best_name || '' })) };
    }
    case 'rename': {
      const u = norm(b.username);
      if (!u) throw new Fail('bad_username');
      const { data, error } = await admin.rpc('holdem_rename', { p_uid: user.id, p_name: u, p_since: new Date(Date.now() - RENAME_MS).toISOString() });
      sqlResult(data, error);
      return { profile: pub(await profileOf(user.id)) };
    }
    case 'nickname': {
      const n = normNick(b.nickname);
      if (!n) throw new Fail('bad_nick');
      const { data, error } = await admin.rpc('holdem_nick', { p_uid: user.id, p_nick: n, p_since: new Date(Date.now() - RENAME_MS).toISOString() });
      sqlResult(data, error);
      return { profile: pub(await profileOf(user.id)) };
    }
    case 'recovery_new': {
      // 복구 코드를 새로 만든다 (전에 만든 코드는 더 쓸 수 없다). 코드는 이 답에서 한 번만 보여 준다.
      const code = newRecovery(E.cryptoRng());
      await admin.from('profiles').update({ recovery: await sealCode(code) }).eq('id', user.id);
      return { recovery: showRecovery(code) };
    }
    case 'admin_find': {
      await mustAdmin(user.id);
      const t = await byName(b.username);
      return { name: t.username, nick: t.nickname || t.username, gold: Number(t.gold), gems: Number(t.gems) || 0, league: rankFor(Number(t.gold), t.league), stats: publicStats(t.stats) };
    }
    case 'admin_gold': {
      await mustAdmin(user.id);
      // cur: gold(골드) · gem(자수정)
      const t = await byName(b.username), mode = String(b.mode || ''), amount = Number(b.amount), gem = String(b.cur || 'gold') === 'gem';
      if (!['add', 'sub', 'set'].includes(mode) || !Number.isInteger(amount) || amount < 0 || amount > (gem ? GEM_MAX : ADMIN_MAX) || (mode !== 'set' && amount === 0)) throw new Fail('bad_amount');
      const { data, error } = await admin.rpc(gem ? 'holdem_admin_gems' : 'holdem_admin_gold', { p_admin: user.id, p_target: t.id, p_mode: mode, p_amount: amount });
      const r = sqlResult(data, error);
      return { before: Number(r.before), after: Number(r.after) };
    }
    case 'sync': {
      const row = await load(roomId);
      if (!row) throw new Fail('no_room', 404);
      const room = row.state, seat = R.seatOf(room, user.id);
      // out: 한 턴을 흘려보내 자리에서 일어난 것으로 친 사람 (남은 판은 자동으로 두고, 판이 끝나면 자리가 빈다)
      // gone: 자리도 없고 줄도 서 있지 않다 — 자리를 비운 사이 내보내졌다. 화면은 이 표시를 보고 홈으로 돌아간다 (옛 화면은 queued 만 본다)
      const out = seat >= 0 && !!room.seats[seat].leaving, inLine = seat < 0 && (room.queue || []).some((x: any) => x.uid === user.id);
      const view: any = seat < 0 || out ? null : R.view(room, seat);
      // 다시 맞출 때는 제한 시간을 처음부터 세지 않고 남은 만큼만 알려 준다
      if (view && view.hand && view.hand.toAct >= 0 && R.autoSeat(room) < 0) view.turnMs = Math.max(1000, Math.min(room.turnMs, (room.deadline || 0) - Date.now() - GRACE));
      return { seq: row.version, queued: seat < 0 || out, gone: out || (seat < 0 && !inLine), view };
    }
    case 'mine': {
      const row = await load(roomId);
      if (!row) throw new Fail('no_room', 404);
      const seat = R.seatOf(row.state, user.id), h = row.state.hand;
      const ok = seat >= 0 && h && !h.done && h.players[seat].inHand;
      return { handNo: h ? h.handNo : 0, cards: ok ? h.players[seat].hole : null };
    }
    case 'act': {
      await mutate(roomId, (room) => {
        const seat = R.seatOf(room, user.id);
        if (seat < 0) throw new Fail('not_seated');
        if (R.toAct(room) !== seat) throw new Fail('not_turn', 409);
        room.seats[seat].away = 0; room.lag = 0; room.driver = null; // 사람이 움직였으니 AI 진행을 새로 맡긴다
        const a = b.action || {};
        // muck: 카드를 일부러 던져 접었다 (체크가 공짜여도 접는다)
        return firstWin(finish(room, R.action(room, seat, { type: String(a.type || ''), to: Number(a.to) || 0, muck: a.muck === true }) || []));
      });
      bg(drive(roomId));
      return { ok: true };
    }
    case 'tick': {
      // 제한 시간이 지났는데도 움직이지 않은 사람은 체크(안 되면 폴드)로 넘긴다. 아직이면 남은 시간을 알려 준다.
      const row = await load(roomId);
      if (!row) throw new Fail('no_room', 404);
      const room = row.state, i = R.toAct(room), s = i >= 0 ? room.seats[i] : null;
      if (s && !s.bot && !s.leaving) {
        if (Date.now() < (room.deadline || 0)) return { ok: true, wait: room.deadline - Date.now() };
        const ev = R.timeout(room);
        room.driver = null;
        if (ev) { const out = await firstWin(finish(room, ev)); await commit(row, room, out.events, out); }
      }
      // 판이 없는 방(혼자 사람을 기다리는 방)은 기다리는 동안 닫히지 않게 1분마다 살아 있다고 적어 둔다 (8분 동안 소식이 없는 방은 닫힌다)
      if (!R.active(room)) await admin.from('rooms').update({ updated_at: new Date(Date.now()).toISOString() }).eq('id', roomId).lt('updated_at', new Date(Date.now() - 60_000).toISOString());
      bg(drive(roomId));
      return { ok: true };
    }
    case 'sitout': {
      await mutate(roomId, (room) => { if (!R.sitOut(room, user.id, !!b.on)) throw new Fail('not_seated'); room.driver = null; return { events: [] }; });
      if (!b.on) bg(drive(roomId));
      return { ok: true };
    }
    case 'exchange': {
      const target = Number(b.target);
      for (let i = 0; i < 4; i++) {
        const row = await load(roomId);
        if (!row) throw new Fail('no_room', 404);
        const r = R.setStack(row.state, user.id, target);
        if (!r) throw new Fail('bad_exchange');
        row.state.driver = null;
        const pay = 'holdem_gold';
        let left: any = null;
        if (r.delta > 0) {
          ({ data: left } = await admin.rpc(pay, { p_uid: user.id, p_delta: -r.delta }));
          if (left == null) throw new Fail('gold');
        }
        const okc = await commit(row, row.state, r.events, { credits: r.delta < 0 ? [credit({ uid: user.id, amount: -r.delta })] : [] });
        if (!okc) { if (r.delta > 0) await admin.rpc(pay, { p_uid: user.id, p_delta: r.delta }); continue; }
        bg(drive(roomId));
        const p = await profileOf(user.id);
        return { gold: Number(p.gold), gems: Number(p.gems) || 0, stack: row.state.seats[r.seat].stack };
      }
      throw new Fail('busy', 409);
    }
    case 'tutorial': {
      // 홀덤 배우기를 끝까지 했거나(done: true) 건너뛰었다(false): 처음 한 번만 적고, 끝까지 했으면 자수정을 준다 (건너뛰면 보상 없음)
      const { data, error } = await admin.rpc('holdem_tutorial', { p_uid: user.id, p_done: b.done === true, p_gems: TUT_GEMS });
      if (error || !data) { console.error('tutorial', error); throw new Fail('server', 500); }
      return { gems: Number(data.gems) || 0, tut: data.tut ?? null, got: Number(data.got) || 0 };
    }
    case 'leave': {
      await leaveRoom(user.id, roomId, true);
      const p = await profileOf(user.id), pc = await pendingChips(user.id);
      return { gold: Number(p.gold), gems: Number(p.gems) || 0, profile: pub(p), pending: pc }; // 아직 판에 걸려 있어 그 판이 끝나면 돌아올 칩
    }
    case 'delete_account': return await deleteAccount(user, b);
  }
  throw new Fail('bad_op');
}

/* ───────── 계정 삭제 ───────── */
// 2026-12-16 사용자: "계정 삭제 버튼도 추가해줘. 삭제할 때는 비밀번호 입력하고 인증돼야 삭제되도록".
// 받은 비밀번호로 Supabase Auth 에 한 번 더 로그인해 보고 맞을 때만 지운다. 틀리면 15분 안에 5번까지만 받는다
// (로그인된 남의 기기에서 비밀번호를 맞혀 보지 못하게. 센 수는 사용자가 못 바꾸는 app_metadata 에 둔다).
// 테이블에 앉아 있거나(줄 포함) 앞 판의 칩이 아직 안 돌아왔으면 지우지 않는다: 판이 끝날 때 돌려줄 칩 · 경기 기록이 지운 계정으로 가지 않게.
// 계정(auth.users)을 지우면 profiles 와 친구 · 선물 · 경기 기록 · 방 멤버가 외래 키(on delete cascade)로 함께 지워진다 (test/sql.test.mjs).
const AUTH_URL = (Deno.env.get('SUPABASE_URL') || '') + '/auth/v1';
const AUTH_KEY = Deno.env.get('SUPABASE_ANON_KEY') || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const DEL = { tries: 5, ms: 15 * 60 * 1000 };
// 비밀번호가 맞는가: true 맞다 · false 틀리다 · null 지금은 알 수 없다(Auth 가 바쁘거나 막혔다). 확인하려고 만든 세션은 바로 닫는다
async function passwordOk(email: string, password: string) {
  try {
    const r = await fetch(AUTH_URL + '/token?grant_type=password', { method: 'POST', headers: { apikey: AUTH_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ email, password }), signal: AbortSignal.timeout(8000) });
    if (r.ok) {
      const s = await r.json().catch(() => null);
      if (s && s.access_token) bg(fetch(AUTH_URL + '/logout?scope=local', { method: 'POST', headers: { apikey: AUTH_KEY, authorization: 'Bearer ' + s.access_token }, signal: AbortSignal.timeout(5000) }).catch(() => {}));
      return true;
    }
    if (r.status === 400) return false; // 틀린 비밀번호 (invalid_credentials). 401 · 429 · 5xx 는 키나 Auth 쪽 문제라 틀린 것으로 세지 않는다
    console.error('password check', r.status);
    return null;
  } catch (e) { console.error('password check', e); return null; }
}
async function deleteAccount(user: any, b: any) {
  const pw = String(b.password || ''), meta = user.app_metadata || {}, now = Date.now();
  const fails = meta.del_at && now - Number(meta.del_at) < DEL.ms ? Number(meta.del_fail) || 0 : 0;
  if (fails >= DEL.tries) throw new Fail('too_many', 429);
  if (await seated(user.id)) throw new Fail((await pendingChips(user.id)) > 0 ? 'pending' : 'in_room', 409);
  const { data: p } = await admin.from('profiles').select('id,username,login').eq('id', user.id).maybeSingle();
  if (!p) throw new Fail('no_profile', 404);
  const ok = pw && pw.length <= 64 ? await passwordOk(mail(p.login || p.username), pw) : false;
  if (ok === null) throw new Fail('auth_busy', 503);
  if (!ok) {
    await admin.auth.admin.updateUserById(user.id, { app_metadata: { del_fail: fails + 1, del_at: now } });
    throw new Fail(fails + 1 >= DEL.tries ? 'too_many' : 'bad_pw', 403);
  }
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) { console.error('delete account', error); throw new Fail('server', 500); }
  return { ok: true };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const b = await req.json().catch(() => ({}));
    const op = String(b.op || '');
    if (op === 'check') return json(await check(b));
    if (op === 'signup') return json(await signup(b));
    if (op === 'recover') return json(await recover(b));
    const user = await userOf(req);
    if (!user) throw new Fail('auth', 401);
    return json(await handle(op, user, b));
  } catch (e: any) {
    if (e instanceof Fail) return json({ error: e.code }, e.status);
    console.error(e);
    return json({ error: 'server' }, 500);
  }
});
