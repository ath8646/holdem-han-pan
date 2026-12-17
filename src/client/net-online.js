// Supabase 에 붙는 온라인 테이블. 계정(아이디·비밀번호), 리그 매칭·친구 방, 내 행동 전송, 테이블 이벤트 수신,
// 상점(캐릭터·카드)·친구·선물·경기 기록·아이디·닉네임 바꾸기·복구 코드·개발자 도구를 맡는다.
// 이벤트는 room_events 에 순번(seq)대로 쌓이고, 실시간 구독 + 주기적 확인으로 빠짐없이 순서대로 받는다.
// 마지막으로 받은 내 정보와 경기 기록은 계정마다 이 기기에 남겨 두고, 다음에 열 때 서버 답을 기다리지 않고 먼저 그린다.
import { createClient, isAuthRetryableFetchError } from '@supabase/supabase-js';
import { dayStart } from '../core/social.js';

const AUTH_KEY = 'holdem-auth'; // <head> 의 스크립트도 이 이름과 아래 'holdem-han-pan:me:' 를 읽는다
const keyMe = (u) => 'holdem-han-pan:me:' + u, keyHist = (u) => 'holdem-han-pan:hist:' + u, keyRank = (u) => 'holdem-han-pan:rank:' + u;
const store = (() => { try { return window.localStorage; } catch (e) { return null; } })();
const load = (k) => { try { const v = JSON.parse(store.getItem(k) || 'null'); return v && v.v === 1 ? v : null; } catch (e) { return null; } };
const save = (k, v) => { try { store.setItem(k, JSON.stringify({ v: 1, at: Date.now(), ...v })); } catch (e) { /* 남겨 두지 못하면 다음에도 서버에서 받는다 */ } };
const drop = (k) => { try { store.removeItem(k); } catch (e) { /* 없으면 그만이다 */ } };
// 로그인 정보는 Supabase 가 이 기기에 남긴다. 화면을 그리기 전에 누구의 기기인지 알려고 바로 읽는다.
const storedUid = () => { try { const s = JSON.parse(store.getItem(AUTH_KEY) || 'null'); return s && s.refresh_token && s.user && s.user.id ? String(s.user.id) : null; } catch (e) { return null; } };

export function createOnline(cfg, opt) {
  // 실시간 연결의 심장 박동은 워커에서 보낸다: 다른 탭을 보고 있어도 연결이 끊기지 않게 (탭이 뒤로 가면 타이머가 느려진다)
  const sb = createClient(cfg.url, cfg.key, { auth: { persistSession: true, autoRefreshToken: true, storageKey: AUTH_KEY }, realtime: { worker: true } });
  const me = { name: '', id: '', firstWin: true, recovery: false, gold: 0, gems: 0, league: 0, role: 'player', skin: 'potato', skins: ['potato'], deck: 'classic', decks: ['classic'], gear: {}, gears: [], stats: { hands: 0, wins: 0, big: 0, best: 0, bestName: '' }, settings: { sound: 1, haptic: 1, speed: 1, league: 0 } };
  const subs = [];
  const buf = new Map();
  let roomId = null, seq = 0, chan = null, timer = 0, lastRow = 0, nextTick = 0, draining = false, queued = false, handNo = 0, mailOf = '', mailFor = '';
  // 방 소식: 서버는 저장할 때마다 방 채널로 종(새 줄 번호)을 울린다 (Realtime Broadcast). 종이 울리면 바로 데이터베이스에서 새 줄을 읽는다.
  // 종에는 내용을 싣지 않는다: 누가 가짜 종을 울려도 한 번 더 읽을 뿐이고, 내용(내 패 포함)은 늘 권한이 걸린 데이터베이스에서 온다.
  // (2026-12-16: 데이터베이스 변경 알림(postgres_changes)이 오지 않아 2.5초마다 읽어 온 것만으로 판이 굴러 "게임 중에 갑자기 끊긴다"고 했다)
  // live = 종이 들린다. 종이 안 들리면(연결이 끊겼거나 종이 빠졌다) 짧은 간격으로 직접 읽는다.
  let live = false, retry = 0, pollGen = 0, pulling = null, again = false, closing = Promise.resolve();
  // 연결이 끊겼는지: 앉아 있는 동안 읽기가 두 번 잇달아 실패하면 끊긴 것으로 보고 화면에 알린다 (opt.net). 한 번 읽히면 돌아온 것이다.
  let fails = 0, down = false;
  const net = (ok) => { fails = ok ? 0 : fails + 1; const d = !ok && fails >= 2; if (d !== down) { down = d; if (opt && opt.net) opt.net(!d); } };
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('offline', () => { if (roomId) { fails = 1; net(false); } });
    window.addEventListener('online', () => { if (roomId) pull(true); });
  }
  const holes = new Map(); // 판 번호 → 내 패 (나에게만 오는 줄로 판 시작과 같이 온다)
  let mySeat = -1; // 내 자리 (모르면 -1)
  // 혼자 사람을 기다리는 방(판을 시작할 사람이 모자람)이면 4초마다 서버를 깨운다: 공개 방에 AI 가 오는 때를 놓치지 않게, 방이 닫히지 않게
  let lonely = false;
  const gap = () => (lonely ? 4000 : 12000);
  let uid = null, paint = null; // 지금 계정, 첫 화면의 점 색
  const emit = (ev) => { if (ev.length) for (const f of subs) f(ev); };

  // ms 를 주면 그 시간 안에 답이 없을 때 끊고 오류로 돌려준다 (느린 연결에서 첫 화면이 마냥 기다리지 않게)
  async function call(op, body, ms) {
    const { data } = await sb.auth.getSession();
    const tok = data.session ? data.session.access_token : cfg.key;
    const ctl = ms ? new AbortController() : null, cut = ctl ? setTimeout(() => ctl.abort(), ms) : 0;
    try {
      const res = await fetch(cfg.url + '/functions/v1/holdem', {
        method: 'POST',
        headers: { 'content-type': 'application/json', apikey: cfg.key, authorization: 'Bearer ' + tok },
        body: JSON.stringify({ op, ...(body || {}) }),
        signal: ctl ? ctl.signal : undefined,
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || j.error) { const e = new Error(j.error || 'http_' + res.status); e.code = j.error || 'server'; throw e; }
      return j;
    } finally { if (cut) clearTimeout(cut); }
  }
  const setMe = (p) => {
    me.name = p.name; me.id = p.id || me.id || ''; me.gold = p.gold; me.gems = Number(p.gems) || 0; me.league = p.league || 0; me.role = p.role || 'player';
    me.firstWin = p.firstWin !== false; me.recovery = !!p.recovery; // 오늘 첫 승리의 자수정을 아직 받을 수 있는지 · 복구 코드를 만들어 뒀는지
    me.tut = p.tut === undefined ? 'old' : p.tut; // 홀덤 배우기: null 이면 아직 안 물었다 (가입하고 처음)
    if (Number(p.gemGot) > 0) me.gemGot = (me.gemGot || 0) + Number(p.gemGot); // 리그에 올라 막 받은 자수정 (홈이 한 번 알리고 지운다)
    me.skin = p.skin || 'potato'; me.skins = p.skins || ['potato']; me.deck = p.deck || 'classic'; me.decks = p.decks || ['classic'];
    me.gear = p.gear && typeof p.gear === 'object' ? p.gear : {}; me.gears = Array.isArray(p.gears) ? p.gears : []; // 쓰고 있는 꾸미기 { head, face, neck } · 가진 꾸미기
    Object.assign(me.stats, { hands: 0, wins: 0, big: 0, best: 0, bestName: '' }, p.stats); Object.assign(me.settings, p.settings);
    me.free = Number.isFinite(p.free) ? p.free : 3; // 오늘 남은 무료 골드
    me.att = { n: Number(p.att && p.att.n) || 0, today: !!(p.att && p.att.today), day: dayStart(Date.now()) }; // 출석 체크: 받은 칸 수 · 오늘 받았는지 · 그 「오늘」이 언제인지 (자정을 넘기면 다시 받을 수 있다)
  };
  const persist = () => { if (uid) save(keyMe(uid), { me, paint }); };
  const fresh = (p) => { setMe(p); persist(); }; // 서버에서 막 받은 내 정보
  const forget = () => { if (uid) { drop(keyMe(uid)); drop(keyHist(uid)); drop(keyRank(uid)); } uid = null; paint = null; };

  async function resync() {
    if (!roomId) return;
    let r;
    try { r = await call('sync', { roomId }, 8000); } catch (e) { if (e.code !== 'no_room') throw e; r = { gone: true }; }
    // 자리가 없다: 자리를 비운 사이 제한 시간이 지나 일어난 것으로 쳤거나(room.js timeout), 방이 닫혔다. 화면에 알려 홈으로 돌아가게 한다
    if (r.gone) { opt.flush(); emit([{ t: 'kick', gone: true }]); return; }
    seq = r.seq;
    for (const k of [...buf.keys()]) if (k <= seq) buf.delete(k);
    if (r.queued) { queued = true; return; }
    queued = false;
    if (r.view) mySeat = r.view.you;
    opt.flush();
    emit([{ t: 'sync', view: r.view }]);
  }

  async function drain() {
    if (draining) return;
    draining = true;
    try {
      while (roomId && buf.has(seq + 1)) {
        const ev = buf.get(seq + 1);
        buf.delete(seq + 1); seq++;
        if (queued) continue; // 아직 자리가 없다: 앉은 뒤에 현재 상태를 통째로 받는다
        for (const e of ev) {
          if (e.t === 'hand') handNo = e.handNo;
          if (e.t !== 'deal') continue;
          if (holes.has(handNo)) { e.mine = holes.get(handNo); continue; } // 나에게만 오는 줄로 이미 받았다
          if (mySeat >= 0 && !e.order.includes(mySeat)) continue; // 이번 판에 들어가 있지 않다 (판 도중에 앉아 지켜보는 중)
          const m = await call('mine', { roomId }, 4000).catch(() => null); // 답이 늦어도 4초 넘게 붙잡지 않는다 (그동안 소식 처리가 멈춘다)
          if (m && m.handNo === handNo) e.mine = m.cards;
          else if (m && m.handNo > handNo) { await resync(); return; } // 화면이 너무 뒤처졌다
        }
        emit(ev);
      }
    } finally { draining = false; }
  }

  function onRow(r) {
    lastRow = Date.now(); nextTick = lastRow + gap();
    if (r.user_id) {
      for (const e of r.events) {
        if (e.t === 'hole') { holes.set(e.hand, e.cards); if (holes.size > 6) holes.delete(holes.keys().next().value); continue; }
        if (e.t === 'you') { mySeat = e.seat; resync().catch(() => {}); } else emit([e]);
      }
      return;
    }
    if (r.seq <= seq) return;
    buf.set(Number(r.seq), r.events);
    drain();
  }

  async function poll(bell) {
    if (!roomId) return;
    const id = roomId, from = seq;
    const { data, error } = await sb.from('room_events').select('seq,user_id,events').eq('room_id', id).gt('seq', from).order('seq').order('id').limit(200);
    if (roomId !== id) return;
    net(!error);
    if (data && data.length) {
      for (const r of data) onRow(r);
      if (!bell && data.some((r) => !r.user_id && r.seq > from)) live = false; // 종 없이 새 줄이 와 있었다: 종이 안 들린다 → 짧은 간격으로 읽는다
    }
    // 한참 소식이 없으면 서버에 확인을 부탁한다 (시간 초과 처리, 멈춘 AI 깨우기).
    // 아직 누군가의 제한 시간이 남았으면 서버가 남은 시간을 알려 주고, 그 시간이 지나자마자 다시 묻는다.
    if (roomId && !queued && Date.now() >= nextTick) {
      nextTick = Date.now() + gap();
      call('tick', { roomId }).then((r) => { if (r && r.wait > 0) nextTick = Math.min(nextTick, Date.now() + r.wait + 400); }).catch(() => {});
    }
  }

  // 읽기는 한 번에 하나만: 읽는 중에 종이 또 울리면 끝나고 한 번 더 읽는다
  function pull(bell) {
    if (pulling) { again = true; return pulling; }
    pulling = (async () => {
      try { do { again = false; await poll(bell); } while (again && roomId); } catch (e) { /* 다음 종이나 다음 차례에 다시 읽는다 */ }
    })().finally(() => { pulling = null; });
    return pulling;
  }
  function watch() {
    stop();
    lastRow = Date.now(); nextTick = lastRow + gap();
    listen(roomId);
    const g = ++pollGen;
    // 종이 들리면 가끔(놓친 종 대비), 안 들리면 자주 직접 읽는다
    const loop = () => { timer = setTimeout(() => { pull(false).finally(() => { if (g === pollGen) loop(); }); }, live ? 3000 : 700); };
    loop();
    pull(false);
  }
  // 방 채널의 종을 듣는다. 같은 방 채널이 아직 닫히는 중이면 닫힌 뒤에 연다 (닫히는 채널을 돌려받아 종이 안 들리는 일이 없게).
  // 듣기가 안 되거나 끊기면 잠시 뒤 다시 연다.
  async function listen(id) {
    await closing;
    if (roomId !== id || chan) return;
    const c = sb.channel('room-' + id);
    chan = c; live = false;
    const redo = (ms) => {
      clearTimeout(retry);
      retry = setTimeout(() => { if (chan !== c || roomId !== id) return; chan = null; closing = sb.removeChannel(c).catch(() => {}); listen(id); }, ms);
    };
    c.on('broadcast', { event: 'seq' }, (m) => {
      if (chan !== c) return;
      live = true;
      const n = Number(m && m.payload && m.payload.seq);
      if (!(n <= seq)) pull(true); // 새 줄이 있다: 바로 읽는다
    }).subscribe((status) => {
      if (chan !== c) return;
      if (status === 'SUBSCRIBED') { live = true; clearTimeout(retry); pull(true); return; } // 듣기 전에 생긴 줄을 놓치지 않게 한 번 읽는다
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') { live = false; redo(2000); }
    });
    redo(10000); // 10초 안에 듣기가 되지 않으면 다시
  }
  function stop() {
    pollGen++; clearTimeout(retry); fails = 0; if (down) { down = false; if (opt && opt.net) opt.net(true); }
    if (chan) { const c = chan; chan = null; closing = sb.removeChannel(c).catch(() => {}); }
    live = false;
    if (timer) { clearTimeout(timer); timer = 0; }
  }
  const profiled = async (op, body) => { const r = await call(op, body); if (r.profile) fresh(r.profile); return r; };
  // 로그인 기록은 같은 사이트의 모든 탭이 같이 쓴다. 다른 탭에서 로그아웃하거나 다른 계정으로 로그인하면 이 탭의 화면(내 정보 · 앉은 자리)은 예전 계정의 것인데,
  // 서버에는 새 계정으로 말하게 된다. 그 순간 화면에 알려 새로 열게 한다 (이 탭에서 한 로그인 · 로그아웃은 이 소식이 오지 않는다).
  if (typeof window !== 'undefined' && store && opt && opt.stale) window.addEventListener('storage', (e) => {
    if (e.storageArea !== store || (e.key !== AUTH_KEY && e.key !== null)) return;
    if (storedUid() !== uid) opt.stale();
  });

  return {
    mode: 'online', me,
    on(f) { subs.push(f); },
    // 화면을 그리기 전에 바로(기다리지 않고) 부른다: 로그인 기록이 있는지, 이 기기에 남겨 둔 내 정보로 먼저 그릴 수 있는지
    boot() {
      uid = storedUid();
      if (!uid) return { signedIn: false, warm: false };
      const c = load(keyMe(uid));
      if (!c || !c.me || !c.me.name) return { signedIn: true, warm: false };
      paint = c.paint || null;
      setMe(c.me);
      return { signedIn: true, warm: true };
    },
    // 지금 내 정보를 이 기기에 남긴다. p 는 첫 화면의 점 색 (홈에 보이는 리그 색)
    keep(p) { if (p) paint = p; persist(); },
    // 로그인 기록이 없거나 서버가 계정을 모르면 false. 연결 문제면 오류를 던진다 (로그아웃이 아니다, 다시 물어본다).
    async init() {
      const { data, error } = await sb.auth.getSession();
      if (!data.session) {
        if (error && isAuthRetryableFetchError(error)) throw error;
        forget();
        return false;
      }
      uid = data.session.user.id;
      try {
        let r = await call('me', null, 10000);
        if (r.room) { // 지난번에 앉아 있던 자리는 정리한다. 일어나기가 내 정보를 같이 돌려주니 한 번 덜 묻는다
          const l = await call('leave', { roomId: r.room }, 10000).catch(() => null);
          r = l && l.profile ? l : await call('me', null, 10000);
        }
        if (!r.profile) throw new Error('no_data');
        fresh(r.profile);
        me.pending = Number(r.pending) || 0; // 지난 판에 걸려 있어 아직 안 돌아온 칩
        return true;
      } catch (e) { if (e.code === 'auth' || e.code === 'no_profile') { forget(); await sb.auth.signOut(); return false; } throw e; }
    },
    // 로그인에 쓰는 내부 주소는 서버가 알려 준다 (아이디를 바꿔도 이 주소는 그대로다)
    async check(username) { const r = await call('check', { username }); mailOf = r.email || ''; mailFor = username; return r.exists; },
    // 가입: 아이디 + 닉네임 + 비밀번호. 가입하면 받는 복구 코드를 돌려준다 (화면이 한 번 보여 준다)
    async signup(username, password, nickname) { const r = await call('signup', { username, password, nickname }); mailOf = r.email; mailFor = username; await this.login(username, password); return r.recovery || ''; },
    // 비밀번호를 잊었을 때: 복구 코드로 새 비밀번호를 정하고 바로 들어간다. 새 복구 코드를 돌려준다 (쓴 코드는 다시 못 쓴다)
    async recover(username, code, password) { const r = await call('recover', { username, code, password }); mailOf = r.email; mailFor = username; await this.login(username, password); return r.recovery || ''; },
    async login(username, password) {
      if (!mailOf || mailFor !== username) await this.check(username);
      const { data, error } = await sb.auth.signInWithPassword({ email: mailOf, password });
      if (error) { const e = new Error('wrong'); e.code = 'wrong'; throw e; }
      uid = (data && data.user && data.user.id) || storedUid(); paint = null;
      fresh((await call('me')).profile);
      return true;
    },
    // 로그아웃하면 이 기기에 남겨 둔 내 정보와 기록도 지운다
    async logout() { stop(); roomId = null; mailOf = ''; mailFor = ''; forget(); await sb.auth.signOut(); },
    // 계정 삭제: 서버가 비밀번호를 확인한 뒤 계정과 기록을 지운다. 지워지면 이 기기에 남은 내 정보와 로그인도 치운다
    async deleteAccount(password) {
      await call('delete_account', { password }, 20000);
      stop(); roomId = null; mailOf = ''; mailFor = ''; forget();
      try { await sb.auth.signOut({ scope: 'local' }); } catch (e) { /* 계정이 이미 없다 */ }
    },
    async refresh() { const r = await call('me'); fresh(r.profile); me.pending = Number(r.pending) || 0; },
    // target: { league } 그 리그의 아무나 만나는 테이블(게임 시작), { create, open } 방 만들기(공개 · 비공개), { code } 코드로, { friend } 친구가 있는 공개 방으로
    async match(buyIn, target) {
      const body = { buyIn, league: Number(target && target.league) || 0 };
      if (target && target.create) { body.mode = 'create'; body.open = target.open === true; } // 방 만들기: 공개 방 · 비공개 방
      else if (target && target.code) { body.mode = 'code'; body.code = target.code; }
      else if (target && target.friend) { body.mode = 'friend'; body.username = target.friend; }
      const r = await call('match', body);
      roomId = r.roomId; seq = r.seq; queued = r.queued; handNo = 0; lonely = false; buf.clear(); holes.clear();
      mySeat = r.view ? r.view.you : -1;
      if (r.gold != null) me.gold = r.gold; // 골드를 칩으로 바꿨다
      watch();
      return { view: r.view, queued: r.queued, code: r.code };
    },
    async peek(target) { return call('peek', target.code ? { code: target.code } : { username: target.friend }); },
    ready() {},
    waiting(on) { lonely = !!on; if (lonely && roomId && nextTick > Date.now() + 4000) nextTick = Date.now() + 4000; },
    act(a) { call('act', { roomId, action: a }).catch((e) => { if (e.code === 'not_turn' || e.code === 'busy') resync().catch(() => {}); }); },
    async sitOut(on) { if (roomId) await call('sitout', { roomId, on }).catch(() => {}); },
    async exchange(target) { const r = await call('exchange', { roomId, target }); me.gold = r.gold; if (r.gems != null) me.gems = r.gems; return r; },
    async leave() {
      const id = roomId;
      stop(); roomId = null; buf.clear();
      if (id) { const r = await profiled('leave', { roomId: id }); me.gold = r.gold; me.pending = Number(r.pending) || 0; } // pending: 판 도중에 일어나 그 판이 끝나면 돌아올 칩
      return { gold: me.gold };
    },
    async free() {
      try { const r = await call('free'); me.gold = r.gold; me.free = r.free; persist(); return me.gold; } catch (e) { if (e.code === 'free_limit') me.free = 0; throw e; }
    },
    // 출석 체크: 오늘의 칸을 받는다 → { got: { slot, gold, gems } }
    async attend() {
      try { const r = await call('attend'); me.gold = r.gold; me.gems = r.gems; me.att = { n: Number(r.att && r.att.n) || 0, today: true, day: dayStart(Date.now()) }; persist(); return r; }
      catch (e) { if (e.code === 'attended') me.att = { n: me.att ? me.att.n : 0, today: true, day: dayStart(Date.now()) }; throw e; }
    },
    async friendHistory(username) { return call('friend_history', { username }); },
    // kind: 'skin'(캐릭터) · 'deck'(카드 세트) · 'gear'(꾸미기). 꾸미기를 벗을 때는 id 없이 slot(칸)만 보낸다.
    async buy(kind, id) { await profiled('buy', { kind, id }); },
    async wear(kind, id, slot) { await profiled('wear', slot ? { kind, id: id || '', slot } : { kind, id }); },
    async friends() { return call('friends'); },
    async friendAdd(username) { return call('friend_add', { username }); },
    async friendAccept(username) { return call('friend_accept', { username }); },
    async friendRemove(username) { return call('friend_remove', { username }); },
    async gift(username, amount) { const r = await call('gift', { username, amount }); me.gold = r.gold; return r; },
    async history() { const r = await call('history'); if (uid) save(keyHist(uid), { list: r.list || [] }); return r; },
    histCached() { return uid ? load(keyHist(uid)) : null; }, // { at, list } 또는 null
    // 랭킹 50위까지와 내 순위 (관리자 제외). 이 기기에 남겨 두었다가 시트를 열면 먼저 보여 준다.
    async ranking() { const r = await call('ranking'); if (uid) save(keyRank(uid), { top: r.top || [], me: r.me || null }); return r; },
    rankCached() { return uid ? load(keyRank(uid)) : null; },
    async rename(username) { await profiled('rename', { username }); },
    async nickname(nickname) { await profiled('nickname', { nickname }); },
    // 홀덤 배우기를 끝까지 했거나(done) 건너뛰었다: 처음 한 번만 적히고, 끝까지 했으면 자수정을 받는다
    async tutorial(done) { const r = await call('tutorial', { done: !!done }); me.gems = Number(r.gems) || 0; me.tut = r.tut; persist(); return r; },
    async recoveryNew() { const r = await call('recovery_new'); me.recovery = true; persist(); return r.recovery; },
    async adminFind(username) { return call('admin_find', { username }); },
    async adminGold(username, mode, amount, cur) { return call('admin_gold', { username, mode, amount, cur: cur || 'gold' }); },
    saveSettings() { call('settings', { settings: me.settings }).catch(() => {}); },
    async sync() { await resync(); return null; },
    resync,
    poke() { if (roomId) pull(false); }, // 새 줄만 바로 읽는다 (탭으로 돌아왔을 때)
  };
}
