// Supabase 에 붙는 온라인 테이블. 계정(아이디·비밀번호), 리그 매칭·친구 방, 내 행동 전송, 테이블 이벤트 수신,
// 상점(캐릭터·카드)·친구·선물·경기 기록·아이디 바꾸기·처음부터 다시·개발자 도구를 맡는다.
// 이벤트는 room_events 에 순번(seq)대로 쌓이고, 실시간 구독 + 주기적 확인으로 빠짐없이 순서대로 받는다.
import { createClient } from '@supabase/supabase-js';

export function createOnline(cfg, opt) {
  const sb = createClient(cfg.url, cfg.key, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'holdem-auth' } });
  const me = { name: '', gold: 0, league: 0, role: 'player', skin: 'potato', skins: ['potato'], deck: 'classic', decks: ['classic'], stats: { hands: 0, wins: 0, big: 0, best: 0, bestName: '' }, settings: { sound: 1, haptic: 1, speed: 1, league: 0 } };
  const subs = [];
  const buf = new Map();
  let roomId = null, seq = 0, chan = null, timer = 0, lastRow = 0, nextTick = 0, draining = false, queued = false, handNo = 0, mailOf = '', mailFor = '';
  const emit = (ev) => { if (ev.length) for (const f of subs) f(ev); };

  async function call(op, body) {
    const { data } = await sb.auth.getSession();
    const tok = data.session ? data.session.access_token : cfg.key;
    const res = await fetch(cfg.url + '/functions/v1/holdem', {
      method: 'POST',
      headers: { 'content-type': 'application/json', apikey: cfg.key, authorization: 'Bearer ' + tok },
      body: JSON.stringify({ op, ...(body || {}) }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok || j.error) { const e = new Error(j.error || 'http_' + res.status); e.code = j.error || 'server'; throw e; }
    return j;
  }
  const setMe = (p) => {
    me.name = p.name; me.gold = p.gold; me.league = p.league || 0; me.role = p.role || 'player';
    me.skin = p.skin || 'potato'; me.skins = p.skins || ['potato']; me.deck = p.deck || 'classic'; me.decks = p.decks || ['classic'];
    Object.assign(me.stats, { hands: 0, wins: 0, big: 0, best: 0, bestName: '' }, p.stats); Object.assign(me.settings, p.settings);
  };

  async function resync() {
    if (!roomId) return;
    const r = await call('sync', { roomId });
    seq = r.seq;
    for (const k of [...buf.keys()]) if (k <= seq) buf.delete(k);
    if (r.queued) { queued = true; return; }
    queued = false;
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
          const m = await call('mine', { roomId }).catch(() => null);
          if (m && m.handNo === handNo) e.mine = m.cards;
          else if (m && m.handNo > handNo) { await resync(); return; } // 화면이 너무 뒤처졌다
        }
        emit(ev);
      }
    } finally { draining = false; }
  }

  function onRow(r) {
    lastRow = Date.now(); nextTick = lastRow + 12000;
    if (r.user_id) {
      for (const e of r.events) { if (e.t === 'you') resync().catch(() => {}); else emit([e]); }
      return;
    }
    if (r.seq <= seq) return;
    buf.set(Number(r.seq), r.events);
    drain();
  }

  async function poll() {
    if (!roomId) return;
    const { data } = await sb.from('room_events').select('seq,user_id,events').eq('room_id', roomId).gt('seq', seq).order('seq').order('id').limit(200);
    if (data && data.length) for (const r of data) onRow(r);
    // 한참 소식이 없으면 서버에 확인을 부탁한다 (시간 초과 처리, 멈춘 AI 깨우기).
    // 아직 누군가의 제한 시간이 남았으면 서버가 남은 시간을 알려 주고, 그 시간이 지나자마자 다시 묻는다.
    if (roomId && !queued && Date.now() >= nextTick) {
      nextTick = Date.now() + 12000;
      call('tick', { roomId }).then((r) => { if (r && r.wait > 0) nextTick = Math.min(nextTick, Date.now() + r.wait + 400); }).catch(() => {});
    }
  }

  function watch() {
    stop();
    lastRow = Date.now(); nextTick = lastRow + 12000;
    chan = sb.channel('room-' + roomId)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'room_events', filter: 'room_id=eq.' + roomId }, (p) => onRow(p.new))
      .subscribe();
    timer = setInterval(() => poll().catch(() => {}), 2500);
    poll().catch(() => {});
  }
  function stop() {
    if (chan) { sb.removeChannel(chan); chan = null; }
    if (timer) { clearInterval(timer); timer = 0; }
  }
  const profiled = async (op, body) => { const r = await call(op, body); if (r.profile) setMe(r.profile); return r; };

  return {
    mode: 'online', me,
    on(f) { subs.push(f); },
    async init() {
      const { data } = await sb.auth.getSession();
      if (!data.session) return false;
      try {
        let r = await call('me');
        if (r.room) { await call('leave', { roomId: r.room }).catch(() => {}); r = await call('me'); } // 지난번에 앉아 있던 자리는 정리한다
        setMe(r.profile);
        return true;
      } catch (e) { if (e.code === 'auth' || e.code === 'no_profile') { await sb.auth.signOut(); return false; } throw e; }
    },
    // 로그인에 쓰는 내부 주소는 서버가 알려 준다 (아이디를 바꿔도 이 주소는 그대로다)
    async check(username) { const r = await call('check', { username }); mailOf = r.email || ''; mailFor = username; return r.exists; },
    async signup(username, password) { const r = await call('signup', { username, password }); mailOf = r.email; mailFor = username; return this.login(username, password); },
    async login(username, password) {
      if (!mailOf || mailFor !== username) await this.check(username);
      const { error } = await sb.auth.signInWithPassword({ email: mailOf, password });
      if (error) { const e = new Error('wrong'); e.code = 'wrong'; throw e; }
      setMe((await call('me')).profile);
      return true;
    },
    async logout() { stop(); roomId = null; mailOf = ''; mailFor = ''; await sb.auth.signOut(); },
    async refresh() { setMe((await call('me')).profile); },
    // target: { league } 그 리그의 아무나 만나는 테이블, { create } 친구 방 만들기, { code } 코드로, { friend } 친구가 있는 방으로
    async match(buyIn, target) {
      const body = { buyIn, league: Number(target && target.league) || 0 };
      if (target && target.create) body.mode = 'create';
      else if (target && target.code) { body.mode = 'code'; body.code = target.code; }
      else if (target && target.friend) { body.mode = 'friend'; body.username = target.friend; }
      const r = await call('match', body);
      roomId = r.roomId; seq = r.seq; queued = r.queued; me.gold = r.gold; handNo = 0; buf.clear();
      watch();
      return { view: r.view, queued: r.queued, code: r.code };
    },
    async peek(target) { return call('peek', target.code ? { code: target.code } : { username: target.friend }); },
    ready() {},
    act(a) { call('act', { roomId, action: a }).catch((e) => { if (e.code === 'not_turn' || e.code === 'busy') resync().catch(() => {}); }); },
    async sitOut(on) { if (roomId) await call('sitout', { roomId, on }).catch(() => {}); },
    async exchange(target) { const r = await call('exchange', { roomId, target }); me.gold = r.gold; return r; },
    async leave() {
      const id = roomId;
      stop(); roomId = null; buf.clear();
      if (id) { const r = await profiled('leave', { roomId: id }); me.gold = r.gold; }
      return { gold: me.gold };
    },
    async free() { me.gold = (await call('free')).gold; return me.gold; },
    // kind: 'skin'(캐릭터) 또는 'deck'(카드 스킨)
    async buy(kind, id) { await profiled('buy', { kind, id }); },
    async wear(kind, id) { await profiled('wear', { kind, id }); },
    async friends() { return call('friends'); },
    async friendAdd(username) { return call('friend_add', { username }); },
    async friendAccept(username) { return call('friend_accept', { username }); },
    async friendRemove(username) { return call('friend_remove', { username }); },
    async gift(username, amount) { const r = await call('gift', { username, amount }); me.gold = r.gold; return r; },
    async history() { return call('history'); },
    async rename(username) { await profiled('rename', { username }); },
    async reset() { await profiled('reset'); },
    async adminFind(username) { return call('admin_find', { username }); },
    async adminGold(username, mode, amount) { return call('admin_gold', { username, mode, amount }); },
    saveSettings() { call('settings', { settings: me.settings }).catch(() => {}); },
    async sync() { await resync(); return null; },
    resync,
  };
}
