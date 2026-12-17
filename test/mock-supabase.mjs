// 시험용 가짜 Supabase: 함수가 쓰는 호출 모양만 메모리 안에서 흉내 낸다.
export const db = (globalThis.__db = globalThis.__db || { profiles: [], rooms: [], room_members: [], room_events: [], friends: [], gifts: [], games: [], admin_log: [], users: [], tokens: new Map(), eid: 0, gid: 0 });
class Q {
  constructor(t) { this.t = t; this.f = []; this.op = 'select'; this.lim = 0; this.ord = null; this.single = false; this.ret = false; }
  // 고른 열만 돌려준다 (진짜 Supabase 처럼: 고르지 않은 열은 없다)
  select(cols) { if (this.op !== 'select') this.ret = true; else if (typeof cols === 'string' && cols.trim() && cols.trim() !== '*') this.cols = cols.split(',').map((c) => c.trim()); return this; }
  insert(v) { this.op = 'insert'; this.v = v; return this; }
  upsert(v) { this.op = 'upsert'; this.v = v; return this; }
  update(v) { this.op = 'update'; this.v = v; return this; }
  delete() { this.op = 'delete'; return this; }
  eq(k, v) { this.f.push((r) => r[k] === v); return this; }
  lt(k, v) { this.f.push((r) => r[k] < v); return this; }
  gt(k, v) { this.f.push((r) => r[k] > v); return this; }
  gte(k, v) { this.f.push((r) => r[k] >= v); return this; }
  is(k, v) { this.f.push((r) => (v === null ? r[k] == null : r[k] === v)); return this; }
  in(k, vs) { this.f.push((r) => vs.includes(r[k])); return this; }
  order(k, o) { this.ord = [k, o && o.ascending === false ? -1 : 1]; return this; }
  limit(n) { this.lim = n; return this; }
  maybeSingle() { this.single = true; return this; }
  then(res, rej) { try { res(this.run()); } catch (e) { rej(e); } }
  run() {
    const T = db[this.t], hit = (r) => this.f.every((f) => f(r));
    if (this.op === 'insert' || this.op === 'upsert') {
      let v = JSON.parse(JSON.stringify(this.v));
      if (this.t === 'profiles' && T.some((r) => r.username === v.username || String(r.nickname).toLowerCase() === String(v.nickname).toLowerCase())) return { data: null, error: { message: 'duplicate' } };
      if (this.t === 'room_members') { if (T.some((r) => r.room_id === v.room_id && r.user_id === v.user_id)) return { data: null, error: this.op === 'upsert' ? null : { message: 'dup' } }; }
      if (this.t === 'profiles') { if (T.some((r) => r.login === v.login)) return { data: null, error: { message: 'duplicate login' } }; v = Object.assign({ gold: 10000, gems: 0, gem_league: 0, free_day: null, free_n: 0, stats: { hands: 0, wins: 0, big: 0, best: 0, bestName: '' }, settings: { sound: 1, haptic: 1, speed: 1, league: 0 }, skin: 'potato', skins: ['potato'], deck: 'classic', decks: ['classic'], gear: {}, gears: [], league: 0, role: 'player', renamed_at: null, reset_at: null, crown: true, win_day: null, nick_at: null, recovery: null }, v); }
      if (this.t === 'rooms') { if (v.code && T.some((r) => r.code === v.code)) return { data: null, error: { code: '23505', message: 'duplicate code' } }; v.updated_at = new Date(Date.now()).toISOString(); }
      if (this.t === 'friends') { if (!(v.a < v.b) || T.some((r) => r.a === v.a && r.b === v.b)) return { data: null, error: { code: '23505', message: 'dup' } }; }
      T.push(v);
      return { data: null, error: null };
    }
    if (this.op === 'update') { for (const r of T.filter(hit)) Object.assign(r, JSON.parse(JSON.stringify(this.v))); return { data: null, error: null }; }
    if (this.op === 'delete') {
      const gone = T.filter(hit);
      db[this.t] = T.filter((r) => !hit(r));
      if (this.t === 'rooms') for (const g of gone) { db.room_members = db.room_members.filter((m) => m.room_id !== g.id); db.room_events = db.room_events.filter((m) => m.room_id !== g.id); }
      return { data: this.ret ? gone.map((g) => ({ id: g.id })) : null, error: null };
    }
    let rows = T.filter(hit).map((r) => JSON.parse(JSON.stringify(r)));
    if (this.ord) { const k = this.ord[0]; rows.sort((a, b) => (a[k] < b[k] ? -1 : a[k] > b[k] ? 1 : 0) * this.ord[1]); }
    if (this.lim) rows = rows.slice(0, this.lim);
    if (this.cols) rows = rows.map((r) => Object.fromEntries(this.cols.filter((c) => c in r).map((c) => [c, r[c]])));
    return { data: this.single ? rows[0] || null : rows, error: null };
  }
}
export function createClient() {
  return {
    from: (t) => new Q(t),
    auth: {
      getUser: async (tok) => { const id = db.tokens.get(tok), u = id && db.users.find((x) => x.id === id); return u ? { data: { user: { id, app_metadata: u.app_metadata || {} } }, error: null } : { data: { user: null }, error: { message: 'bad' } }; },
      admin: {
        createUser: async ({ email, password }) => {
          if (db.users.some((u) => u.email === email)) return { data: { user: null }, error: { message: 'already registered' } };
          const u = { id: crypto.randomUUID(), email, password };
          db.users.push(u); db.tokens.set('tok-' + u.id, u.id);
          return { data: { user: u }, error: null };
        },
        // 진짜 DB 처럼 계정을 지우면 외래 키(on delete cascade)로 걸린 줄도 지운다
        deleteUser: async (id) => {
          db.users = db.users.filter((u) => u.id !== id);
          for (const [t, v] of [...db.tokens]) if (v === id) db.tokens.delete(t);
          db.profiles = db.profiles.filter((r) => r.id !== id); db.room_members = db.room_members.filter((r) => r.user_id !== id);
          db.friends = db.friends.filter((r) => r.a !== id && r.b !== id); db.gifts = db.gifts.filter((r) => r.from_id !== id && r.to_id !== id); db.games = db.games.filter((r) => r.user_id !== id);
          return { error: null };
        },
        updateUserById: async (id, attrs) => { const u = db.users.find((x) => x.id === id); if (!u) return { data: { user: null }, error: { message: 'no user' } }; const { app_metadata, ...rest } = attrs; Object.assign(u, rest); if (app_metadata) u.app_metadata = { ...(u.app_metadata || {}), ...app_metadata }; return { data: { user: u }, error: null }; },
      },
    },
    rpc: async (fn, a) => {
      if (fn === 'holdem_ranking') { // supabase/migrations 의 holdem_ranking 과 같은 셈 (진짜 SQL 은 test/sql.test.mjs 가 시험한다)
        const chips = {};
        for (const r of db.rooms) for (const x of [...(r.state.seats || []), ...(r.state.queue || [])]) if (x && x.uid) chips[x.uid] = (chips[x.uid] || 0) + (x.stack || 0);
        const ranked = db.profiles.filter((p) => p.role !== 'admin').map((p, i) => ({ id: p.id, name: p.nickname, skin: p.skin, gear: p.gear || {}, league: p.league, gold: p.gold + (chips[p.id] || 0), i }))
          .sort((x, y) => y.gold - x.gold || x.i - y.i).map((x, k) => ({ id: x.id, name: x.name, skin: x.skin, gear: x.gear, league: x.league, gold: x.gold, rank: k + 1 }));
        const me = ranked.find((x) => x.id === a.p_uid);
        return { data: { top: ranked.slice(0, Math.max(1, Math.min(a.p_limit || 50, 100))), me: me ? { rank: me.rank, gold: me.gold } : null }, error: null };
      }
      if (fn === 'holdem_gold') {
        const p = db.profiles.find((r) => r.id === a.p_uid);
        if (!p || p.gold + a.p_delta < 0) return { data: null, error: null };
        p.gold += a.p_delta;
        return { data: p.gold, error: null };
      }
      if (fn === 'holdem_gems') {
        const p = db.profiles.find((r) => r.id === a.p_uid);
        if (!p || p.gems + a.p_delta < 0) return { data: null, error: null };
        p.gems += a.p_delta;
        return { data: p.gems, error: null };
      }
      if (fn === 'holdem_rank') { // supabase/migrations 의 holdem_rank 와 같은 셈
        const p = db.profiles.find((r) => r.id === a.p_uid);
        if (!p) return { data: null, error: null };
        const r = Math.max(0, Math.min(7, a.p_rank | 0));
        let got = 0;
        for (let k = (p.gem_league || 0) + 1; k <= r; k++) got += Math.max(0, Number(a.p_rewards[k]) || 0);
        p.league = Math.max(p.league || 0, r); p.gem_league = Math.max(p.gem_league || 0, r); p.gems += got;
        return { data: { league: p.league, gems: p.gems, got }, error: null };
      }
      if (fn === 'holdem_buy') {
        const p = db.profiles.find((r) => r.id === a.p_uid);
        if (!p || a.p_price < 0 || p.gold < a.p_price || p.skins.includes(a.p_skin)) return { data: null, error: null };
        p.gold -= a.p_price; p.skins.push(a.p_skin); p.skin = a.p_skin;
        return { data: p.gold, error: null };
      }
      const prof = (id) => db.profiles.find((r) => r.id === id);
      const game = (uid, g) => { if (g && g.hands > 0) db.games.push({ id: ++db.gid, user_id: uid, league: Math.max(0, Math.min(10, g.league | 0)), friends: !!g.friends, started_at: new Date(g.at || Date.now()).toISOString(), ended_at: new Date(Date.now() + (db.gid % 1000) / 1000).toISOString(), hands: g.hands, wins: g.wins | 0, net: g.net | 0, big: g.big | 0, best_name: g.bestName || '' }); };
      // 아래 함수들은 supabase/migrations 의 같은 이름 함수와 같은 순서로 확인한다 (진짜 SQL 은 test/sql.test.mjs 가 시험한다)
      if (fn === 'holdem_buy_deck') {
        const p = prof(a.p_uid);
        if (!p || a.p_price < 0 || p.gold < a.p_price || p.decks.includes(a.p_deck)) return { data: null, error: null };
        p.gold -= a.p_price; p.decks.push(a.p_deck); p.deck = a.p_deck;
        return { data: p.gold, error: null };
      }
      if (fn === 'holdem_buy_deck_gem') {
        const p = prof(a.p_uid);
        if (!p || a.p_price < 0 || p.gems < a.p_price || p.decks.includes(a.p_deck)) return { data: null, error: null };
        p.gems -= a.p_price; p.decks.push(a.p_deck); p.deck = a.p_deck;
        return { data: p.gems, error: null };
      }
      if (fn === 'holdem_buy_gear') { // supabase/migrations 의 holdem_buy_gear 와 같은 셈
        const p = prof(a.p_uid);
        if (!['head', 'face', 'neck'].includes(a.p_slot) || !a.p_id) return { data: null, error: null };
        if (!p || a.p_price < 0 || p.gems < a.p_price || p.gears.includes(a.p_id)) return { data: null, error: null };
        p.gems -= a.p_price; p.gears.push(a.p_id); p.gear = { ...p.gear, [a.p_slot]: a.p_id };
        return { data: p.gems, error: null };
      }
      if (fn === 'holdem_settle_cur') { const p = prof(a.p_uid); if (!p) return { data: null, error: null }; const k = a.p_cur === 'gem' ? 'gems' : 'gold'; p[k] += Math.max(0, a.p_amount || 0); game(a.p_uid, a.p_game); return { data: p[k], error: null }; }
      if (fn === 'holdem_admin_gems') {
        const err = (error) => ({ data: { error }, error: null });
        if (!db.profiles.some((r) => r.id === a.p_admin && r.role === 'admin')) return err('not_admin');
        if (!(a.p_amount >= 0) || a.p_amount > 1e9 || !['add', 'sub', 'set'].includes(a.p_mode)) return err('bad_amount');
        const t = prof(a.p_target);
        if (!t) return err('no_user');
        const g0 = t.gems, g1 = Math.min(1e9, a.p_mode === 'add' ? g0 + a.p_amount : a.p_mode === 'sub' ? Math.max(g0 - a.p_amount, 0) : a.p_amount);
        t.gems = g1;
        db.admin_log.push({ admin_id: a.p_admin, target_id: a.p_target, action: 'gems_' + a.p_mode, amount: a.p_amount, gold_before: g0, gold_after: g1 });
        return { data: { ok: true, before: g0, after: g1 }, error: null };
      }
      if (fn === 'holdem_attend') { // supabase/migrations 의 holdem_attend 와 같은 셈 (진짜 SQL 은 test/sql.test.mjs 가 시험한다)
        const p = prof(a.p_uid); if (!p) return { data: { ok: false, gold: 0, gems: 0, n: 0 }, error: null };
        const n = p.att_n || 0;
        if (p.att_day === a.p_day || n % 7 !== a.p_slot) return { data: { ok: false, gold: p.gold, gems: p.gems || 0, n }, error: null };
        p.gold += Math.min(100000, Math.max(0, a.p_gold || 0)); p.gems = (p.gems || 0) + Math.min(1000, Math.max(0, a.p_gems || 0)); p.att_n = n + 1; p.att_day = a.p_day;
        return { data: { ok: true, gold: p.gold, gems: p.gems, n: p.att_n }, error: null };
      }
      if (fn === 'holdem_tutorial') { // supabase/migrations 의 holdem_tutorial 과 같은 셈
        const p = prof(a.p_uid); if (!p) return { data: { gems: 0, tut: null, got: 0 }, error: null };
        if (p.tut != null) return { data: { gems: p.gems || 0, tut: p.tut, got: 0 }, error: null };
        const got = a.p_done ? Math.min(100, Math.max(0, a.p_gems || 0)) : 0;
        p.tut = a.p_done ? 'done' : 'skip'; p.gems = (p.gems || 0) + got;
        return { data: { gems: p.gems, tut: p.tut, got }, error: null };
      }
      if (fn === 'holdem_free') { // supabase/migrations 의 holdem_free 와 같은 셈 (진짜 SQL 은 test/sql.test.mjs 가 시험한다)
        const p = prof(a.p_uid); if (!p) return { data: { ok: false, gold: 0, used: 0 }, error: null };
        const today = p.free_day === a.p_day;
        if (p.gold < a.p_below && (!today || p.free_n < a.p_max)) { p.gold += Math.max(0, a.p_amount || 0); p.free_n = today ? p.free_n + 1 : 1; p.free_day = a.p_day; return { data: { ok: true, gold: p.gold, used: p.free_n }, error: null }; }
        return { data: { ok: false, gold: p.gold, used: today ? p.free_n : 0 }, error: null };
      }
      if (fn === 'holdem_settle') { const p = prof(a.p_uid); if (!p) return { data: null, error: null }; p.gold += Math.max(0, a.p_amount || 0); game(a.p_uid, a.p_game); return { data: p.gold, error: null }; }
      if (fn === 'holdem_rename') {
        const p = prof(a.p_uid), err = (error) => ({ data: { error }, error: null });
        if (!/^[a-z0-9_]{3,16}$/.test(a.p_name || '')) return err('bad_username');
        if (!p) return err('no_user');
        if (p.username === a.p_name) return err('same');
        if (db.room_members.some((m) => m.user_id === a.p_uid)) return err('in_room');
        if (p.renamed_at && p.renamed_at > a.p_since) return err('rename_wait');
        if (db.profiles.some((r) => r.username === a.p_name || (r.id !== a.p_uid && String(r.nickname).toLowerCase() === a.p_name))) return err('taken');
        p.login = p.login || p.username; if (p.nickname === p.username) p.nickname = a.p_name; p.username = a.p_name; p.renamed_at = new Date(Date.now()).toISOString();
        return { data: { ok: true, name: a.p_name }, error: null };
      }
      if (fn === 'holdem_name_taken') { const n = String(a.p_name).toLowerCase(); return { data: db.profiles.some((r) => String(r.nickname).toLowerCase() === n || r.username === n), error: null }; }
      if (fn === 'holdem_nick') { // supabase/migrations 의 holdem_nick 과 같은 순서로 확인한다 (진짜 SQL 은 test/sql.test.mjs 가 시험한다)
        const p = prof(a.p_uid), err = (error) => ({ data: { error }, error: null }), n = String(a.p_nick || '');
        if (!/^[가-힣a-zA-Z0-9]{2,8}$/.test(n)) return err('bad_nick');
        if (!p) return err('no_user');
        if (p.nickname === n) return err('same_nick');
        if (db.room_members.some((m) => m.user_id === a.p_uid)) return err('in_room');
        if (p.nick_at && p.nick_at > a.p_since) return err('nick_wait');
        if (db.profiles.some((r) => r.id !== a.p_uid && (String(r.nickname).toLowerCase() === n.toLowerCase() || r.username === n.toLowerCase()))) return err('nick_taken');
        p.nickname = n; p.nick_at = new Date(Date.now()).toISOString();
        return { data: { ok: true, nick: n }, error: null };
      }
      if (fn === 'holdem_admin_gold') {
        const err = (error) => ({ data: { error }, error: null });
        if (!db.profiles.some((r) => r.id === a.p_admin && r.role === 'admin')) return err('not_admin');
        if (!(a.p_amount >= 0) || a.p_amount > 1e12 || !['add', 'sub', 'set'].includes(a.p_mode)) return err('bad_amount');
        const t = prof(a.p_target);
        if (!t) return err('no_user');
        const g0 = t.gold, g1 = Math.min(1e12, a.p_mode === 'add' ? g0 + a.p_amount : a.p_mode === 'sub' ? Math.max(g0 - a.p_amount, 0) : a.p_amount);
        t.gold = g1;
        db.admin_log.push({ admin_id: a.p_admin, target_id: a.p_target, action: a.p_mode, amount: a.p_amount, gold_before: g0, gold_after: g1 });
        return { data: { ok: true, before: g0, after: g1 }, error: null };
      }
      if (fn === 'holdem_gift') { // supabase/migrations 의 holdem_gift 와 같은 순서로 확인한다 (진짜 SQL 은 test/sql.test.mjs 가 시험한다)
        const err = (error, left) => ({ data: left === undefined ? { error } : { error, left }, error: null });
        if (!(a.p_amount > 0) || a.p_from === a.p_to) return err('bad_amount');
        if (!db.friends.some((f) => f.status === 'accepted' && ((f.a === a.p_from && f.b === a.p_to) || (f.a === a.p_to && f.b === a.p_from)))) return err('not_friend');
        const from = db.profiles.find((r) => r.id === a.p_from), to = db.profiles.find((r) => r.id === a.p_to);
        if (!from || !to) return err('no_user');
        const sum = (k, id) => db.gifts.filter((g) => g[k] === id && g.created_at >= a.p_since).reduce((s, g) => s + g.amount, 0);
        const sent = sum('from_id', a.p_from), got = sum('to_id', a.p_to);
        if (sent + a.p_amount > a.p_send_cap) return err('cap_send', Math.max(a.p_send_cap - sent, 0));
        if (got + a.p_amount > a.p_recv_cap) return err('cap_recv', Math.max(a.p_recv_cap - got, 0));
        if (from.gold - a.p_amount < a.p_keep) return err('keep');
        from.gold -= a.p_amount; to.gold += a.p_amount;
        db.gifts.push({ from_id: a.p_from, to_id: a.p_to, amount: a.p_amount, created_at: new Date(Date.now()).toISOString() });
        return { data: { ok: true, gold: from.gold, left: a.p_send_cap - sent - a.p_amount }, error: null };
      }
      const r = db.rooms.find((x) => x.id === a.p_room && x.version === a.p_version);
      if (!r) return { data: null, error: null };
      r.state = JSON.parse(JSON.stringify(a.p_state)); r.version++; r.humans = a.p_humans; r.updated_at = new Date(Date.now()).toISOString();
      for (const e of a.p_events) db.room_events.push({ id: ++db.eid, room_id: r.id, seq: r.version, user_id: e.to || null, events: JSON.parse(JSON.stringify(e.events)) });
      for (const e of a.p_events) (db.evlog = db.evlog || []).push({ room_id: r.id, user_id: e.to || null, events: e.events }); // 시험용: 지워지지 않는 이벤트 기록
      for (const c of a.p_credits) { if (c.amount > 0) db.profiles.find((p) => p.id === c.uid)[c.cur === 'gem' ? 'gems' : 'gold'] += c.amount; if (c.game) game(c.uid, c.game); }
      for (const s of a.p_stats) {
        const pr = db.profiles.find((p) => p.id === s.uid), st = pr.stats;
        st.hands++; if (s.net > 0) st.wins++; st.big = Math.max(st.big, s.won); if (s.score > st.best) { st.best = s.score; st.bestName = s.name; }
        if (s.bonus > 0 && s.day && pr.win_day !== s.day) { pr.gems += Math.min(s.bonus, 1000); pr.win_day = s.day; } // 하루 첫 승리의 자수정 (그날 한 번만)
      }
      return { data: r.version, error: null };
    },
  };
}
