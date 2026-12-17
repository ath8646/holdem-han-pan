// test/mock-supabase.mjs
var db = globalThis.__db = globalThis.__db || { profiles: [], rooms: [], room_members: [], room_events: [], friends: [], gifts: [], games: [], admin_log: [], users: [], tokens: /* @__PURE__ */ new Map(), eid: 0, gid: 0 };
var Q = class {
  constructor(t) {
    this.t = t;
    this.f = [];
    this.op = "select";
    this.lim = 0;
    this.ord = null;
    this.single = false;
    this.ret = false;
  }
  // 고른 열만 돌려준다 (진짜 Supabase 처럼: 고르지 않은 열은 없다)
  select(cols) {
    if (this.op !== "select") this.ret = true;
    else if (typeof cols === "string" && cols.trim() && cols.trim() !== "*") this.cols = cols.split(",").map((c) => c.trim());
    return this;
  }
  insert(v) {
    this.op = "insert";
    this.v = v;
    return this;
  }
  upsert(v) {
    this.op = "upsert";
    this.v = v;
    return this;
  }
  update(v) {
    this.op = "update";
    this.v = v;
    return this;
  }
  delete() {
    this.op = "delete";
    return this;
  }
  eq(k, v) {
    this.f.push((r) => r[k] === v);
    return this;
  }
  lt(k, v) {
    this.f.push((r) => r[k] < v);
    return this;
  }
  gt(k, v) {
    this.f.push((r) => r[k] > v);
    return this;
  }
  gte(k, v) {
    this.f.push((r) => r[k] >= v);
    return this;
  }
  is(k, v) {
    this.f.push((r) => v === null ? r[k] == null : r[k] === v);
    return this;
  }
  in(k, vs) {
    this.f.push((r) => vs.includes(r[k]));
    return this;
  }
  order(k, o) {
    this.ord = [k, o && o.ascending === false ? -1 : 1];
    return this;
  }
  limit(n) {
    this.lim = n;
    return this;
  }
  maybeSingle() {
    this.single = true;
    return this;
  }
  then(res, rej) {
    try {
      res(this.run());
    } catch (e) {
      rej(e);
    }
  }
  run() {
    const T = db[this.t], hit = (r) => this.f.every((f) => f(r));
    if (this.op === "insert" || this.op === "upsert") {
      let v = JSON.parse(JSON.stringify(this.v));
      if (this.t === "profiles" && T.some((r) => r.username === v.username || String(r.nickname).toLowerCase() === String(v.nickname).toLowerCase())) return { data: null, error: { message: "duplicate" } };
      if (this.t === "room_members") {
        if (T.some((r) => r.room_id === v.room_id && r.user_id === v.user_id)) return { data: null, error: this.op === "upsert" ? null : { message: "dup" } };
      }
      if (this.t === "profiles") {
        if (T.some((r) => r.login === v.login)) return { data: null, error: { message: "duplicate login" } };
        v = Object.assign({ gold: 1e4, gems: 0, gem_league: 0, free_day: null, free_n: 0, stats: { hands: 0, wins: 0, big: 0, best: 0, bestName: "" }, settings: { sound: 1, haptic: 1, speed: 1, league: 0 }, skin: "potato", skins: ["potato"], deck: "classic", decks: ["classic"], league: 0, role: "player", renamed_at: null, reset_at: null, crown: true, win_day: null, nick_at: null, recovery: null }, v);
      }
      if (this.t === "rooms") {
        if (v.code && T.some((r) => r.code === v.code)) return { data: null, error: { code: "23505", message: "duplicate code" } };
        v.updated_at = new Date(Date.now()).toISOString();
      }
      if (this.t === "friends") {
        if (!(v.a < v.b) || T.some((r) => r.a === v.a && r.b === v.b)) return { data: null, error: { code: "23505", message: "dup" } };
      }
      T.push(v);
      return { data: null, error: null };
    }
    if (this.op === "update") {
      for (const r of T.filter(hit)) Object.assign(r, JSON.parse(JSON.stringify(this.v)));
      return { data: null, error: null };
    }
    if (this.op === "delete") {
      const gone = T.filter(hit);
      db[this.t] = T.filter((r) => !hit(r));
      if (this.t === "rooms") for (const g of gone) {
        db.room_members = db.room_members.filter((m) => m.room_id !== g.id);
        db.room_events = db.room_events.filter((m) => m.room_id !== g.id);
      }
      return { data: this.ret ? gone.map((g) => ({ id: g.id })) : null, error: null };
    }
    let rows = T.filter(hit).map((r) => JSON.parse(JSON.stringify(r)));
    if (this.ord) {
      const k = this.ord[0];
      rows.sort((a, b) => (a[k] < b[k] ? -1 : a[k] > b[k] ? 1 : 0) * this.ord[1]);
    }
    if (this.lim) rows = rows.slice(0, this.lim);
    if (this.cols) rows = rows.map((r) => Object.fromEntries(this.cols.filter((c) => c in r).map((c) => [c, r[c]])));
    return { data: this.single ? rows[0] || null : rows, error: null };
  }
};
function createClient() {
  return {
    from: (t) => new Q(t),
    auth: {
      getUser: async (tok) => {
        const id = db.tokens.get(tok), u = id && db.users.find((x) => x.id === id);
        return u ? { data: { user: { id, app_metadata: u.app_metadata || {} } }, error: null } : { data: { user: null }, error: { message: "bad" } };
      },
      admin: {
        createUser: async ({ email, password }) => {
          if (db.users.some((u2) => u2.email === email)) return { data: { user: null }, error: { message: "already registered" } };
          const u = { id: crypto.randomUUID(), email, password };
          db.users.push(u);
          db.tokens.set("tok-" + u.id, u.id);
          return { data: { user: u }, error: null };
        },
        // 진짜 DB 처럼 계정을 지우면 외래 키(on delete cascade)로 걸린 줄도 지운다
        deleteUser: async (id) => {
          db.users = db.users.filter((u) => u.id !== id);
          for (const [t, v] of [...db.tokens]) if (v === id) db.tokens.delete(t);
          db.profiles = db.profiles.filter((r) => r.id !== id);
          db.room_members = db.room_members.filter((r) => r.user_id !== id);
          db.friends = db.friends.filter((r) => r.a !== id && r.b !== id);
          db.gifts = db.gifts.filter((r) => r.from_id !== id && r.to_id !== id);
          db.games = db.games.filter((r) => r.user_id !== id);
          return { error: null };
        },
        updateUserById: async (id, attrs) => {
          const u = db.users.find((x) => x.id === id);
          if (!u) return { data: { user: null }, error: { message: "no user" } };
          const { app_metadata, ...rest } = attrs;
          Object.assign(u, rest);
          if (app_metadata) u.app_metadata = { ...u.app_metadata || {}, ...app_metadata };
          return { data: { user: u }, error: null };
        }
      }
    },
    rpc: async (fn, a) => {
      if (fn === "holdem_ranking") {
        const chips = {};
        for (const r2 of db.rooms) for (const x of [...r2.state.seats || [], ...r2.state.queue || []]) if (x && x.uid) chips[x.uid] = (chips[x.uid] || 0) + (x.stack || 0);
        const ranked = db.profiles.filter((p) => p.role !== "admin").map((p, i) => ({ id: p.id, name: p.nickname, skin: p.skin, league: p.league, gold: p.gold + (chips[p.id] || 0), i })).sort((x, y) => y.gold - x.gold || x.i - y.i).map((x, k) => ({ id: x.id, name: x.name, skin: x.skin, league: x.league, gold: x.gold, rank: k + 1 }));
        const me = ranked.find((x) => x.id === a.p_uid);
        return { data: { top: ranked.slice(0, Math.max(1, Math.min(a.p_limit || 50, 100))), me: me ? { rank: me.rank, gold: me.gold } : null }, error: null };
      }
      if (fn === "holdem_gold") {
        const p = db.profiles.find((r2) => r2.id === a.p_uid);
        if (!p || p.gold + a.p_delta < 0) return { data: null, error: null };
        p.gold += a.p_delta;
        return { data: p.gold, error: null };
      }
      if (fn === "holdem_gems") {
        const p = db.profiles.find((r2) => r2.id === a.p_uid);
        if (!p || p.gems + a.p_delta < 0) return { data: null, error: null };
        p.gems += a.p_delta;
        return { data: p.gems, error: null };
      }
      if (fn === "holdem_rank") {
        const p = db.profiles.find((r3) => r3.id === a.p_uid);
        if (!p) return { data: null, error: null };
        const r2 = Math.max(0, Math.min(7, a.p_rank | 0));
        let got = 0;
        for (let k = (p.gem_league || 0) + 1; k <= r2; k++) got += Math.max(0, Number(a.p_rewards[k]) || 0);
        p.league = Math.max(p.league || 0, r2);
        p.gem_league = Math.max(p.gem_league || 0, r2);
        p.gems += got;
        return { data: { league: p.league, gems: p.gems, got }, error: null };
      }
      if (fn === "holdem_buy") {
        const p = db.profiles.find((r2) => r2.id === a.p_uid);
        if (!p || a.p_price < 0 || p.gold < a.p_price || p.skins.includes(a.p_skin)) return { data: null, error: null };
        p.gold -= a.p_price;
        p.skins.push(a.p_skin);
        p.skin = a.p_skin;
        return { data: p.gold, error: null };
      }
      const prof = (id) => db.profiles.find((r2) => r2.id === id);
      const game = (uid, g) => {
        if (g && g.hands > 0) db.games.push({ id: ++db.gid, user_id: uid, league: Math.max(0, Math.min(10, g.league | 0)), friends: !!g.friends, started_at: new Date(g.at || Date.now()).toISOString(), ended_at: new Date(Date.now() + db.gid % 1e3 / 1e3).toISOString(), hands: g.hands, wins: g.wins | 0, net: g.net | 0, big: g.big | 0, best_name: g.bestName || "" });
      };
      if (fn === "holdem_buy_deck") {
        const p = prof(a.p_uid);
        if (!p || a.p_price < 0 || p.gold < a.p_price || p.decks.includes(a.p_deck)) return { data: null, error: null };
        p.gold -= a.p_price;
        p.decks.push(a.p_deck);
        p.deck = a.p_deck;
        return { data: p.gold, error: null };
      }
      if (fn === "holdem_buy_deck_gem") {
        const p = prof(a.p_uid);
        if (!p || a.p_price < 0 || p.gems < a.p_price || p.decks.includes(a.p_deck)) return { data: null, error: null };
        p.gems -= a.p_price;
        p.decks.push(a.p_deck);
        p.deck = a.p_deck;
        return { data: p.gems, error: null };
      }
      if (fn === "holdem_settle_cur") {
        const p = prof(a.p_uid);
        if (!p) return { data: null, error: null };
        const k = a.p_cur === "gem" ? "gems" : "gold";
        p[k] += Math.max(0, a.p_amount || 0);
        game(a.p_uid, a.p_game);
        return { data: p[k], error: null };
      }
      if (fn === "holdem_admin_gems") {
        const err = (error) => ({ data: { error }, error: null });
        if (!db.profiles.some((r2) => r2.id === a.p_admin && r2.role === "admin")) return err("not_admin");
        if (!(a.p_amount >= 0) || a.p_amount > 1e9 || !["add", "sub", "set"].includes(a.p_mode)) return err("bad_amount");
        const t = prof(a.p_target);
        if (!t) return err("no_user");
        const g0 = t.gems, g1 = Math.min(1e9, a.p_mode === "add" ? g0 + a.p_amount : a.p_mode === "sub" ? Math.max(g0 - a.p_amount, 0) : a.p_amount);
        t.gems = g1;
        db.admin_log.push({ admin_id: a.p_admin, target_id: a.p_target, action: "gems_" + a.p_mode, amount: a.p_amount, gold_before: g0, gold_after: g1 });
        return { data: { ok: true, before: g0, after: g1 }, error: null };
      }
      if (fn === "holdem_attend") {
        const p = prof(a.p_uid);
        if (!p) return { data: { ok: false, gold: 0, gems: 0, n: 0 }, error: null };
        const n = p.att_n || 0;
        if (p.att_day === a.p_day || n % 7 !== a.p_slot) return { data: { ok: false, gold: p.gold, gems: p.gems || 0, n }, error: null };
        p.gold += Math.min(1e5, Math.max(0, a.p_gold || 0));
        p.gems = (p.gems || 0) + Math.min(1e3, Math.max(0, a.p_gems || 0));
        p.att_n = n + 1;
        p.att_day = a.p_day;
        return { data: { ok: true, gold: p.gold, gems: p.gems, n: p.att_n }, error: null };
      }
      if (fn === "holdem_tutorial") {
        const p = prof(a.p_uid);
        if (!p) return { data: { gems: 0, tut: null, got: 0 }, error: null };
        if (p.tut != null) return { data: { gems: p.gems || 0, tut: p.tut, got: 0 }, error: null };
        const got = a.p_done ? Math.min(100, Math.max(0, a.p_gems || 0)) : 0;
        p.tut = a.p_done ? "done" : "skip";
        p.gems = (p.gems || 0) + got;
        return { data: { gems: p.gems, tut: p.tut, got }, error: null };
      }
      if (fn === "holdem_free") {
        const p = prof(a.p_uid);
        if (!p) return { data: { ok: false, gold: 0, used: 0 }, error: null };
        const today = p.free_day === a.p_day;
        if (p.gold < a.p_below && (!today || p.free_n < a.p_max)) {
          p.gold += Math.max(0, a.p_amount || 0);
          p.free_n = today ? p.free_n + 1 : 1;
          p.free_day = a.p_day;
          return { data: { ok: true, gold: p.gold, used: p.free_n }, error: null };
        }
        return { data: { ok: false, gold: p.gold, used: today ? p.free_n : 0 }, error: null };
      }
      if (fn === "holdem_settle") {
        const p = prof(a.p_uid);
        if (!p) return { data: null, error: null };
        p.gold += Math.max(0, a.p_amount || 0);
        game(a.p_uid, a.p_game);
        return { data: p.gold, error: null };
      }
      if (fn === "holdem_rename") {
        const p = prof(a.p_uid), err = (error) => ({ data: { error }, error: null });
        if (!/^[a-z0-9_]{3,16}$/.test(a.p_name || "")) return err("bad_username");
        if (!p) return err("no_user");
        if (p.username === a.p_name) return err("same");
        if (db.room_members.some((m) => m.user_id === a.p_uid)) return err("in_room");
        if (p.renamed_at && p.renamed_at > a.p_since) return err("rename_wait");
        if (db.profiles.some((r2) => r2.username === a.p_name || r2.id !== a.p_uid && String(r2.nickname).toLowerCase() === a.p_name)) return err("taken");
        p.login = p.login || p.username;
        if (p.nickname === p.username) p.nickname = a.p_name;
        p.username = a.p_name;
        p.renamed_at = new Date(Date.now()).toISOString();
        return { data: { ok: true, name: a.p_name }, error: null };
      }
      if (fn === "holdem_name_taken") {
        const n = String(a.p_name).toLowerCase();
        return { data: db.profiles.some((r2) => String(r2.nickname).toLowerCase() === n || r2.username === n), error: null };
      }
      if (fn === "holdem_nick") {
        const p = prof(a.p_uid), err = (error) => ({ data: { error }, error: null }), n = String(a.p_nick || "");
        if (!/^[가-힣a-zA-Z0-9]{2,8}$/.test(n)) return err("bad_nick");
        if (!p) return err("no_user");
        if (p.nickname === n) return err("same_nick");
        if (db.room_members.some((m) => m.user_id === a.p_uid)) return err("in_room");
        if (p.nick_at && p.nick_at > a.p_since) return err("nick_wait");
        if (db.profiles.some((r2) => r2.id !== a.p_uid && (String(r2.nickname).toLowerCase() === n.toLowerCase() || r2.username === n.toLowerCase()))) return err("nick_taken");
        p.nickname = n;
        p.nick_at = new Date(Date.now()).toISOString();
        return { data: { ok: true, nick: n }, error: null };
      }
      if (fn === "holdem_admin_gold") {
        const err = (error) => ({ data: { error }, error: null });
        if (!db.profiles.some((r2) => r2.id === a.p_admin && r2.role === "admin")) return err("not_admin");
        if (!(a.p_amount >= 0) || a.p_amount > 1e12 || !["add", "sub", "set"].includes(a.p_mode)) return err("bad_amount");
        const t = prof(a.p_target);
        if (!t) return err("no_user");
        const g0 = t.gold, g1 = Math.min(1e12, a.p_mode === "add" ? g0 + a.p_amount : a.p_mode === "sub" ? Math.max(g0 - a.p_amount, 0) : a.p_amount);
        t.gold = g1;
        db.admin_log.push({ admin_id: a.p_admin, target_id: a.p_target, action: a.p_mode, amount: a.p_amount, gold_before: g0, gold_after: g1 });
        return { data: { ok: true, before: g0, after: g1 }, error: null };
      }
      if (fn === "holdem_gift") {
        const err = (error, left) => ({ data: left === void 0 ? { error } : { error, left }, error: null });
        if (!(a.p_amount > 0) || a.p_from === a.p_to) return err("bad_amount");
        if (!db.friends.some((f) => f.status === "accepted" && (f.a === a.p_from && f.b === a.p_to || f.a === a.p_to && f.b === a.p_from))) return err("not_friend");
        const from = db.profiles.find((r2) => r2.id === a.p_from), to = db.profiles.find((r2) => r2.id === a.p_to);
        if (!from || !to) return err("no_user");
        const sum = (k, id) => db.gifts.filter((g) => g[k] === id && g.created_at >= a.p_since).reduce((s, g) => s + g.amount, 0);
        const sent = sum("from_id", a.p_from), got = sum("to_id", a.p_to);
        if (sent + a.p_amount > a.p_send_cap) return err("cap_send", Math.max(a.p_send_cap - sent, 0));
        if (got + a.p_amount > a.p_recv_cap) return err("cap_recv", Math.max(a.p_recv_cap - got, 0));
        if (from.gold - a.p_amount < a.p_keep) return err("keep");
        from.gold -= a.p_amount;
        to.gold += a.p_amount;
        db.gifts.push({ from_id: a.p_from, to_id: a.p_to, amount: a.p_amount, created_at: new Date(Date.now()).toISOString() });
        return { data: { ok: true, gold: from.gold, left: a.p_send_cap - sent - a.p_amount }, error: null };
      }
      const r = db.rooms.find((x) => x.id === a.p_room && x.version === a.p_version);
      if (!r) return { data: null, error: null };
      r.state = JSON.parse(JSON.stringify(a.p_state));
      r.version++;
      r.humans = a.p_humans;
      r.updated_at = new Date(Date.now()).toISOString();
      for (const e of a.p_events) db.room_events.push({ id: ++db.eid, room_id: r.id, seq: r.version, user_id: e.to || null, events: JSON.parse(JSON.stringify(e.events)) });
      for (const e of a.p_events) (db.evlog = db.evlog || []).push({ room_id: r.id, user_id: e.to || null, events: e.events });
      for (const c of a.p_credits) {
        if (c.amount > 0) db.profiles.find((p) => p.id === c.uid)[c.cur === "gem" ? "gems" : "gold"] += c.amount;
        if (c.game) game(c.uid, c.game);
      }
      for (const s of a.p_stats) {
        const pr = db.profiles.find((p) => p.id === s.uid), st = pr.stats;
        st.hands++;
        if (s.net > 0) st.wins++;
        st.big = Math.max(st.big, s.won);
        if (s.score > st.best) {
          st.best = s.score;
          st.bestName = s.name;
        }
        if (s.bonus > 0 && s.day && pr.win_day !== s.day) {
          pr.gems += Math.min(s.bonus, 1e3);
          pr.win_day = s.day;
        }
      }
      return { data: r.version, error: null };
    }
  };
}

// src/core/engine.js
var RANKS = "23456789TJQKA";
var rankOf = (c) => (c >> 2) + 2;
var suitOf = (c) => c & 3;
var rankLabel = (r) => r === 10 ? "10" : RANKS[r - 2];
function cryptoRng() {
  const buf = new Uint32Array(64);
  let i = 64;
  return () => {
    if (i >= 64) {
      globalThis.crypto.getRandomValues(buf);
      i = 0;
    }
    return buf[i++] / 4294967296;
  };
}
function newDeck() {
  const d = [];
  for (let i = 0; i < 52; i++) d.push(i);
  return d;
}
function shuffle(a, rng) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = a[i];
    a[i] = a[j];
    a[j] = t;
  }
  return a;
}
var P = [1, 15, 225, 3375, 50625, 759375];
var pack = (cat, a, b, c, d, e) => cat * P[5] + (a | 0) * P[4] + (b | 0) * P[3] + (c | 0) * P[2] + (d | 0) * P[1] + (e | 0);
function straightHi(m) {
  if (m & 16384) m |= 2;
  for (let hi = 14; hi >= 5; hi--) {
    const need = 31 << hi - 4;
    if ((m & need) === need) return hi;
  }
  return 0;
}
function evaluate(cards) {
  const rc = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  let s0 = 0, s1 = 0, s2 = 0, s3 = 0, n0 = 0, n1 = 0, n2 = 0, n3 = 0, mask2 = 0;
  for (let i = 0; i < cards.length; i++) {
    const c = cards[i], r = (c >> 2) + 2, bit = 1 << r;
    rc[r]++;
    mask2 |= bit;
    switch (c & 3) {
      case 0:
        s0 |= bit;
        n0++;
        break;
      case 1:
        s1 |= bit;
        n1++;
        break;
      case 2:
        s2 |= bit;
        n2++;
        break;
      default:
        s3 |= bit;
        n3++;
    }
  }
  const fm = n0 >= 5 ? s0 : n1 >= 5 ? s1 : n2 >= 5 ? s2 : n3 >= 5 ? s3 : 0;
  if (fm) {
    const sh2 = straightHi(fm);
    if (sh2) return pack(8, sh2);
  }
  let q = 0, t1 = 0, t2 = 0, p1 = 0, p2 = 0;
  for (let r = 14; r >= 2; r--) {
    const n = rc[r];
    if (n === 4) q = r;
    else if (n === 3) {
      if (!t1) t1 = r;
      else if (!t2) t2 = r;
    } else if (n === 2) {
      if (!p1) p1 = r;
      else if (!p2) p2 = r;
    }
  }
  const kick = (a, b, n) => {
    const t = [];
    for (let r = 14; r >= 2 && t.length < n; r--) if (rc[r] && r !== a && r !== b) t.push(r);
    return t;
  };
  if (q) return pack(7, q, kick(q, 0, 1)[0]);
  if (t1 && (t2 || p1)) return pack(6, t1, t2 > p1 ? t2 : p1);
  if (fm) {
    const t = [];
    for (let r = 14; r >= 2 && t.length < 5; r--) if (fm & 1 << r) t.push(r);
    return pack(5, t[0], t[1], t[2], t[3], t[4]);
  }
  const sh = straightHi(mask2);
  if (sh) return pack(4, sh);
  if (t1) {
    const k2 = kick(t1, 0, 2);
    return pack(3, t1, k2[0], k2[1]);
  }
  if (p1 && p2) return pack(2, p1, p2, kick(p1, p2, 1)[0]);
  if (p1) {
    const k2 = kick(p1, 0, 3);
    return pack(1, p1, k2[0], k2[1], k2[2]);
  }
  const k = kick(0, 0, 5);
  return pack(0, k[0], k[1], k[2], k[3], k[4]);
}
function decode(score) {
  const cat = Math.floor(score / P[5]);
  let rem = score % P[5];
  const t = [];
  for (let i = 4; i >= 0; i--) {
    t.push(Math.floor(rem / P[i]));
    rem %= P[i];
  }
  return { cat, t };
}
function best5(cards, score) {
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
      if (rankOf(c) === r && (suit == null || suitOf(c) === suit) && !out.includes(c)) {
        out.push(c);
        k++;
      }
    }
  };
  switch (cat) {
    case 8:
      for (let r = t[0]; r > t[0] - 5; r--) take(r, 1, fs);
      break;
    case 7:
      take(t[0], 4);
      take(t[1], 1);
      break;
    case 6:
      take(t[0], 3);
      take(t[1], 2);
      break;
    case 5:
      for (let i = 0; i < 5; i++) take(t[i], 1, fs);
      break;
    case 4:
      for (let r = t[0]; r > t[0] - 5; r--) take(r, 1);
      break;
    case 3:
      take(t[0], 3);
      take(t[1], 1);
      take(t[2], 1);
      break;
    case 2:
      take(t[0], 2);
      take(t[1], 2);
      take(t[2], 1);
      break;
    case 1:
      take(t[0], 2);
      take(t[1], 1);
      take(t[2], 1);
      take(t[3], 1);
      break;
    default:
      for (let i = 0; i < 5; i++) if (t[i]) take(t[i], 1);
  }
  return out;
}
var CAT_KO = ["\uD558\uC774\uCE74\uB4DC", "\uC6D0\uD398\uC5B4", "\uD22C\uD398\uC5B4", "\uD2B8\uB9AC\uD50C", "\uC2A4\uD2B8\uB808\uC774\uD2B8", "\uD50C\uB7EC\uC2DC", "\uD480\uD558\uC6B0\uC2A4", "\uD3EC\uCE74\uB4DC", "\uC2A4\uD2B8\uB808\uC774\uD2B8 \uD50C\uB7EC\uC2DC"];
function handName(score) {
  const { cat, t } = decode(score);
  return cat === 8 && t[0] === 14 ? "\uB85C\uC5F4 \uD50C\uB7EC\uC2DC" : CAT_KO[cat];
}
var alive = (h) => h.players.filter((p) => p.inHand && !p.folded);
var potTotal = (h) => h.players.reduce((s, p) => s + p.bet, h.pot);
function nextIn(h, i) {
  for (let k = 0; k < h.n; k++) {
    i = (i + 1) % h.n;
    if (h.players[i].inHand) return i;
  }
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
  if (!canAct) return p.bet < Math.min(h.currentBet, maxOther);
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
  p.stack -= amount;
  p.bet += amount;
  p.total += amount;
  if (p.stack === 0) p.allIn = true;
}
function startHand(cfg, rng, deck) {
  const n = cfg.n;
  const players = [];
  for (let i = 0; i < n; i++) players.push({ seat: i, inHand: false, folded: true, allIn: false, stack: 0, bet: 0, total: 0, acted: false, level: 0, hole: null, start: 0 });
  let live = 0;
  for (const s of cfg.seats) {
    if (!s || !(s.stack > 0)) continue;
    const p = players[s.seat];
    p.inHand = true;
    p.folded = false;
    p.stack = s.stack;
    p.start = s.stack;
    live++;
  }
  if (live < 2) return null;
  let b = cfg.button;
  do {
    b = (b + 1) % n;
  } while (!players[b].inHand);
  const h = {
    n,
    handNo: cfg.handNo,
    sb: cfg.sb,
    bb: cfg.bb,
    unit: cfg.unit || cfg.sb,
    players,
    deck: deck ? deck.slice() : shuffle(newDeck(), rng),
    board: [],
    street: 0,
    pot: 0,
    currentBet: 0,
    lastRaise: cfg.bb,
    raises: 0,
    toAct: -1,
    button: b,
    sbSeat: -1,
    bbSeat: -1,
    done: false,
    pfAggressor: -1,
    revealed: false,
    ante: cfg.ante || 0
  };
  if (live === 2) {
    h.sbSeat = b;
    h.bbSeat = nextIn(h, b);
  } else {
    h.sbSeat = nextIn(h, b);
    h.bbSeat = nextIn(h, h.sbSeat);
  }
  const ev = [{ t: "hand", handNo: h.handNo, button: b, sbSeat: h.sbSeat, bbSeat: h.bbSeat }];
  if (h.ante > 0) {
    const from = [];
    for (const p of players) {
      if (!p.inHand) continue;
      const a = Math.min(h.ante, p.stack);
      if (!(a > 0)) continue;
      p.stack -= a;
      p.total += a;
      h.pot += a;
      if (p.stack === 0) p.allIn = true;
      from.push({ seat: p.seat, amount: a, stack: p.stack, allIn: p.allIn });
    }
    ev.push({ t: "ante", from, pot: h.pot });
  }
  for (const [seat, amt, kind] of [[h.sbSeat, h.sb, "sb"], [h.bbSeat, h.bb, "bb"]]) {
    const p = players[seat], a = Math.min(amt, p.stack);
    put(p, a);
    ev.push({ t: "blind", seat, kind, amount: a, bet: p.bet, stack: p.stack, allIn: p.allIn });
  }
  h.currentBet = h.bb;
  const order = [];
  for (let k = 0, i = b; k < live; k++) {
    i = nextIn(h, i);
    order.push(i);
  }
  for (const s of order) players[s].hole = [];
  for (let r = 0; r < 2; r++) for (const s of order) players[s].hole.push(h.deck.pop());
  ev.push({ t: "deal", order, holes: order.map((s) => players[s].hole.slice()) });
  h.toAct = findNext(h, live === 2 ? h.sbSeat : nextIn(h, h.bbSeat), true);
  if (h.toAct < 0) advance(h, ev);
  return { hand: h, events: ev };
}
function legal(h) {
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
  const reopened = !p.acted || h.currentBet - p.level >= h.lastRaise;
  const canRaise = canAct && reopened && maxTo > h.currentBet && p.stack > toCall;
  return {
    seat: p.seat,
    toCall,
    canCheck: owe === 0,
    canRaise,
    minTo: Math.min(h.currentBet + h.lastRaise, maxTo),
    maxTo,
    currentBet: h.currentBet,
    bet: p.bet,
    stack: p.stack,
    pot: potTotal(h),
    street: h.street
  };
}
function act(h, a) {
  const ev = [];
  const p = h.players[h.toAct], seat = p.seat, L = legal(h);
  let type = a && a.type;
  if (type === "raise" && !L.canRaise) type = "call";
  if (type === "call" && L.toCall === 0) type = "check";
  if (type === "check" && !L.canCheck) type = "fold";
  if (type === "fold" && L.canCheck && !(a && a.muck === true)) type = "check";
  if (type !== "fold" && type !== "check" && type !== "call" && type !== "raise") type = L.canCheck ? "check" : "fold";
  if (type === "fold") {
    p.folded = true;
    ev.push({ t: "act", seat, kind: "fold" });
  } else if (type === "check") {
    ev.push({ t: "act", seat, kind: "check" });
  } else if (type === "call") {
    put(p, L.toCall);
    ev.push({ t: "act", seat, kind: "call", add: L.toCall, bet: p.bet, stack: p.stack, allIn: p.allIn });
  } else {
    let to = Math.round((Number(a.to) || 0) / h.unit) * h.unit;
    to = Math.max(L.minTo, Math.min(L.maxTo, to));
    const add = to - p.bet, size = to - h.currentBet, opening = h.currentBet === 0;
    put(p, add);
    if (size >= h.lastRaise) h.lastRaise = size;
    h.currentBet = to;
    h.raises++;
    if (h.street === 0) h.pfAggressor = seat;
    h.aggr = seat;
    ev.push({ t: "act", seat, kind: opening ? "bet" : "raise", add, to, bet: p.bet, stack: p.stack, allIn: p.allIn });
  }
  p.acted = true;
  p.level = h.currentBet;
  if (alive(h).length === 1) {
    settle(h, ev, false);
    return ev;
  }
  const nx = findNext(h, seat, false);
  if (nx >= 0) h.toAct = nx;
  else {
    h.toAct = -1;
    advance(h, ev);
  }
  return ev;
}
function refund(h, ev) {
  let top = null, second = 0;
  for (const p of h.players) {
    if (!p.inHand || !p.bet) continue;
    if (!top || p.bet > top.bet) {
      if (top && top.bet > second) second = top.bet;
      top = p;
    } else if (p.bet > second) second = p.bet;
  }
  if (top && !top.folded && top.bet > second) {
    const r = top.bet - second;
    top.bet -= r;
    top.total -= r;
    top.stack += r;
    top.allIn = false;
    ev.push({ t: "refund", seat: top.seat, amount: r, bet: top.bet, stack: top.stack });
  }
}
function collect(h, ev) {
  refund(h, ev);
  const from = [];
  for (const p of h.players) if (p.bet > 0) {
    from.push({ seat: p.seat, amount: p.bet });
    h.pot += p.bet;
    p.bet = 0;
  }
  if (from.length) ev.push({ t: "collect", from, pot: h.pot });
}
function dealStreet(h, ev) {
  h.prevAggr = h.aggr ?? -1;
  h.aggr = -1;
  h.street++;
  h.deck.pop();
  const cards = [];
  for (let i = 0, k = h.street === 1 ? 3 : 1; i < k; i++) {
    const c = h.deck.pop();
    cards.push(c);
    h.board.push(c);
  }
  ev.push({ t: "street", street: h.street, cards, board: h.board.slice() });
}
function advance(h, ev) {
  collect(h, ev);
  if (h.street === 3) return settle(h, ev, true);
  if (alive(h).filter((p) => !p.allIn).length <= 1) {
    h.revealed = true;
    ev.push({ t: "reveal", hands: alive(h).map((p) => ({ seat: p.seat, cards: p.hole.slice() })) });
    while (h.street < 3) dealStreet(h, ev);
    return settle(h, ev, true);
  }
  dealStreet(h, ev);
  for (const p of h.players) {
    p.acted = false;
    p.level = 0;
  }
  h.currentBet = 0;
  h.lastRaise = h.bb;
  h.raises = 0;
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
    if (amount > 0) {
      pots.push({ amount, eligible: ps.filter((p) => !p.folded && p.total >= L).map((p) => p.seat) });
      sum += amount;
    }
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
    ev.push({ t: "showdown", hands, board: h.board.slice() });
  }
  const pots = showdown ? buildPots(h) : [{ amount: h.pot, eligible: alive(h).map((p) => p.seat) }];
  const out = [];
  for (const pot of pots) {
    let best = -1;
    for (const s of pot.eligible) if ((score[s] ?? 0) > best) best = score[s] ?? 0;
    const win = pot.eligible.filter((s) => (score[s] ?? 0) === best);
    win.sort((a, b) => (a - h.button - 1 + h.n) % h.n - (b - h.button - 1 + h.n) % h.n);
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
  ev.push({ t: "award", pots: out, showdown });
  h.done = true;
  h.toAct = -1;
  ev.push({ t: "end", stacks: h.players.map((p) => p.inHand ? p.stack : null) });
}
function equityVsRandom(hole, board, nOpp, iters, rng) {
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
      const t = pool[i];
      pool[i] = pool[j];
      pool[j] = t;
    }
    const b = need ? board.concat(pool.slice(0, need)) : board;
    const my = evaluate(hole.concat(b));
    let ties = 0, lost = false;
    for (let o = 0; o < nOpp; o++) {
      const s = evaluate([pool[need + 2 * o], pool[need + 2 * o + 1]].concat(b));
      if (s > my) {
        lost = true;
        break;
      }
      if (s === my) ties++;
    }
    if (!lost) win += 1 / (ties + 1);
  }
  return win / iters;
}

// src/core/preflop.js
var ORDER = "AA KK QQ JJ TT 99 AKs 88 AQs AKo AJs KQs ATs AQo KJs AJo 77 QJs KQo A9s ATo KTs KJo 66 QTs A7s A8s A5s K9s A9o A6s QJo KTo JTs Q9s QTo A8o A4s 55 K8s A3s K7s A7o K6s A2s J9s K9o JTo Q8s A5o T9s A4o A6o K5s K4s Q9o J8s K8o K3s Q7s T8s J9o A2o J7s A3o 44 Q6s Q5s 98s T9o Q8o K7o K6o K2s 87s 97s K5o K4o T7s 33 J8o Q4s J6s Q3s T8o J7o T6s 98o Q7o Q6o Q2s 22 J5s K3o 86s J4s 76s K2o 96s J3s T5s Q5o T7o Q4o J2s 97o 95s 85s 87o T4s 65s 75s T3s Q3o J6o T2s T6o J5o 96o J4o Q2o 54s 64s J3o 84s 86o 76o 74s 93s 94s 53s 92s T5o 85o T4o J2o 43s 65o 95o 82s 83s 63s 75o 73s T3o T2o 93o 72s 94o 84o 52s 62s 42s 74o 54o 64o 92o 32s 73o 83o 63o 53o 82o 43o 52o 72o 42o 62o 32o".split(" ");

// src/core/bots.js
var STYLES = [
  { key: "rock", loose: 0.72, aggr: 0.25, bluff: 0.03, sticky: 0.25 },
  { key: "tag", loose: 0.92, aggr: 0.7, bluff: 0.12, sticky: 0.3 },
  { key: "fox", loose: 1.25, aggr: 0.72, bluff: 0.26, sticky: 0.4 },
  { key: "bear", loose: 1.5, aggr: 0.2, bluff: 0.03, sticky: 0.85 },
  { key: "fire", loose: 1.6, aggr: 0.9, bluff: 0.34, sticky: 0.55 }
];
var IDX = new Map(ORDER.map((k, i) => [k, i]));
function handKey(hole) {
  let a = rankOf(hole[0]), b = rankOf(hole[1]);
  if (a < b) {
    const t = a;
    a = b;
    b = t;
  }
  return RANKS[a - 2] + RANKS[b - 2] + (a === b ? "" : suitOf(hole[0]) === suitOf(hole[1]) ? "s" : "o");
}
var preflopPct = (hole) => 1 - IDX.get(handKey(hole)) / (ORDER.length - 1);
var clamp = (v, a, b) => Math.max(a, Math.min(b, v));
var span = (rs) => {
  const u = new Set(rs);
  if (u.has(14)) u.add(1);
  let m = 0;
  for (let lo = 1; lo <= 10; lo++) {
    let c = 0;
    for (let r = lo; r < lo + 5; r++) if (u.has(r)) c++;
    if (c > m) m = c;
  }
  return m;
};
function texture(hole, board) {
  const all = hole.concat(board), suitB = [0, 0, 0, 0], suitA = [0, 0, 0, 0];
  for (const c of board) suitB[suitOf(c)]++;
  for (const c of all) suitA[suitOf(c)]++;
  const open = board.length < 5;
  const fd = open && [0, 1, 2, 3].some((x) => suitA[x] === 4 && hole.some((c) => suitOf(c) === x));
  const has = new Set(all.map(rankOf)), mine = new Set(hole.map(rankOf));
  if (has.has(14)) has.add(1);
  if (mine.has(14)) mine.add(1);
  let sd = false;
  for (let lo = 1; open && lo <= 10; lo++) {
    const win = [lo, lo + 1, lo + 2, lo + 3, lo + 4], got = win.filter((r) => has.has(r));
    if (got.length !== 4 || !got.some((r) => mine.has(r))) continue;
    const miss = win.find((r) => !has.has(r));
    if (miss === lo && lo > 1 || miss === lo + 4) sd = true;
  }
  const br = board.map(rankOf);
  const dry = Math.max(...suitB) < 2 && span(br) < 3;
  let scare = false;
  if (board.length >= 4) {
    const prev = board.slice(0, -1), last = board[board.length - 1], lr = rankOf(last), pr = prev.map(rankOf);
    if (lr >= 13 && lr > Math.max(...pr)) scare = true;
    if (prev.filter((c) => suitOf(c) === suitOf(last)).length === 2) scare = true;
    if (span(pr) < 3 && span(br) >= 3 || span(pr) < 4 && span(br) >= 4) scare = true;
    if (lr === Math.max(...pr)) scare = true;
  }
  const hr = hole.map(rankOf), made = hr[0] === hr[1] || hr.some((r) => br.includes(r));
  return { fd, sd, draw: fd || sd, dry, scare, made };
}
function decide(h, seat, style, rng, opts = {}) {
  const st = style || STYLES[1];
  const p = h.players[seat], L = legal(h), bb = h.bb, U = h.unit;
  const pot = L.pot, toCall = L.toCall;
  const live = h.players.filter((q) => q.inHand && !q.folded);
  const nOpp = live.length - 1;
  const passive = () => L.canCheck ? { type: "check" } : { type: "fold" };
  const call = () => L.canCheck ? { type: "check" } : { type: "call" };
  const raise = (to) => {
    if (!L.canRaise) return call();
    to = Math.round(to / U) * U;
    if (to >= L.maxTo * 0.8) to = L.maxTo;
    return { type: "raise", to: clamp(to, L.minTo, L.maxTo) };
  };
  if (h.street === 0) {
    const pct = preflopPct(p.hole);
    const stackBB = (p.stack + p.bet) / bb;
    const inHand = h.players.filter((q) => q.inHand).length;
    const idx = (seat - h.button + h.n) % h.n;
    const late = seat === h.button ? 1 : seat === h.sbSeat ? 0.6 : seat === h.bbSeat ? 0.5 : clamp(0.2 + 0.55 * ((idx - 3) / Math.max(1, h.n - 4)), 0.2, 0.75);
    const anteBB = h.ante ? h.ante * inHand / bb : 0, wide = Math.min(1.8, 1 + 0.25 * anteBB);
    const open = Math.min(0.85, (0.1 + 0.32 * late) * st.loose * (inHand <= 3 ? 1.35 : 1) * wide);
    const limpers = h.players.filter((q) => q.inHand && !q.folded && q.acted && q.bet === bb && q.seat !== h.bbSeat).length;
    const commit3 = toCall >= 0.4 * p.stack;
    if (h.raises === 0) {
      if (stackBB <= 12) {
        if (pct >= 1 - (0.18 + 0.25 * late) * st.loose) return raise(L.maxTo);
        return L.canCheck ? { type: "check" } : pct >= 0.5 && toCall <= bb / 2 ? { type: "call" } : { type: "fold" };
      }
      if (pct >= 1 - open) {
        const pr = pct >= 1 - open * 0.35 ? Math.max(0.85, st.aggr) : 0.35 + 0.65 * st.aggr;
        if (rng() < pr) return raise(bb * (2.5 + limpers + (st.aggr > 0.8 ? 0.5 : 0)));
        return call();
      }
      if (L.canCheck) return { type: "check" };
      const limp = Math.min(0.9, open * (1.3 + 0.9 * st.sticky));
      if (pct >= 1 - limp && toCall <= bb && rng() < 0.35 + 0.65 * st.sticky + (seat === h.sbSeat ? 0.3 : 0)) return { type: "call" };
      return { type: "fold" };
    }
    if (commit3 || h.raises >= 3) {
      const odds2 = toCall / (pot + toCall);
      const short = clamp(1 - toCall / bb / 20, 0, 1);
      const range = clamp((0.03 + (0.5 - odds2) * 0.35 + 0.06 * st.sticky + 0.2 * short) * (1 + 0.15 * anteBB), 0.02, 0.6);
      return pct >= 1 - range ? { type: "call" } : passive();
    }
    if (h.raises === 1) {
      const sizeBB = h.currentBet / bb;
      const v3 = (0.035 + 0.035 * st.aggr) * Math.sqrt(st.loose);
      if (pct >= 1 - v3) return rng() < 0.55 + 0.45 * st.aggr ? raise(h.currentBet * 3 + bb) : call();
      if (pct >= 0.55 && pct <= 0.85 && late >= 0.5 && rng() < st.bluff * 0.25) return raise(h.currentBet * 3);
      const more = h.ante ? 1.08 : 1.25;
      let rc = (0.12 + 0.14 * late) * more * st.loose * (1 + 0.6 * st.sticky) * clamp(3 / sizeBB, 0.5, 1.15) * wide;
      if (seat === h.bbSeat) rc *= h.ante ? 1.65 : 1.8;
      return pct >= 1 - Math.min(0.85, rc) ? call() : passive();
    }
    if (pct >= 1 - (0.022 + 0.02 * st.aggr)) return stackBB <= 40 ? raise(L.maxTo) : raise(h.currentBet * 2.3);
    if (pct >= 1 - (0.05 + 0.05 * st.sticky) * Math.sqrt(st.loose) * wide && toCall <= 0.3 * p.stack) return call();
    return passive();
  }
  const eq = equityVsRandom(p.hole, h.board, nOpp, opts.iters || 220, rng);
  if (opts.out) opts.out.eq = eq;
  const river = h.street === 3;
  const tx = texture(p.hole, h.board);
  const drawing = !river && tx.draw;
  const few = nOpp === 1 ? 1 : nOpp === 2 ? 0.35 : 0.08;
  const size = () => pot * (h.street === 1 ? tx.dry ? 0.33 + 0.22 * rng() : 0.5 + 0.25 * rng() : h.street === 2 ? 0.55 + 0.25 * rng() : 0.6 + 0.4 * rng());
  const bluff = (to, why) => {
    const a = raise(to);
    if (a.type === "raise") a.bluff = why || true;
    return a;
  };
  if (toCall === 0) {
    if (!L.canRaise) return { type: "check" };
    const vTh = Math.min(0.88, 0.6 + 0.07 * (nOpp - 1) + (river ? 0.06 : 0));
    const lead = h.pfAggressor === seat && h.street === 1;
    const r = rng();
    if (eq >= vTh) return r < 0.5 + 0.45 * st.aggr ? raise(size()) : { type: "check" };
    if (tx.made && eq >= vTh - 0.14) return r < (0.12 + 0.3 * st.aggr) * (lead ? 1.5 : 1) ? raise(pot * (0.33 + 0.17 * rng())) : { type: "check" };
    if (drawing) return r < (0.12 + 0.3 * st.aggr + 0.3 * st.bluff) * few * (lead ? 1.3 : 1) ? bluff(size(), "semi") : { type: "check" };
    if (tx.made) return { type: "check" };
    const others = live.filter((q) => q.seat !== seat);
    const checkedTo = others.length > 0 && others.every((q) => q.acted || q.allIn);
    const barrel = h.prevAggr === seat;
    let story = 0;
    if (lead) story += tx.dry ? 0.55 : 0.3;
    else if (barrel) story += tx.scare ? 0.4 : 0.05;
    else if (tx.scare && checkedTo) story += 0.2;
    if (checkedTo) story += 0.15;
    if (river && h.board.length === 5 && texture(p.hole, h.board.slice(0, 4)).draw) story += 0.12;
    if (eq >= 0.55 - 0.1 * (nOpp - 1)) story *= 0.4;
    const pb = clamp(story, 0, 0.8) * (0.1 + 1.25 * st.bluff) * few * (river ? 0.85 : 1);
    return r < pb ? bluff(size(), lead ? "cbet" : barrel ? "barrel" : "stab") : { type: "check" };
  }
  const odds = toCall / (pot + toCall);
  const frac = toCall / Math.max(1, pot - toCall);
  const disc = (0.1 + 0.1 * Math.min(1.5, frac) + (river ? 0.04 : 0) + 0.05 * Math.max(0, h.raises - 1)) * (1 - 0.5 * st.sticky);
  const e = eq - disc;
  const commit2 = toCall >= 0.45 * p.stack;
  if (e >= 0.66 || eq >= 0.9) {
    if (L.canRaise && rng() < 0.35 + 0.6 * st.aggr) return raise(h.currentBet + (pot + toCall) * (0.55 + 0.35 * rng()));
    return call();
  }
  if (drawing && L.canRaise && nOpp === 1 && !commit2 && h.raises <= 1 && rng() < st.bluff * 0.35) return bluff(h.currentBet + (pot + toCall) * (0.6 + 0.2 * rng()), "semi");
  if (e >= odds + (commit2 ? 0.06 : 0) - 0.05 * st.sticky) return call();
  if (L.canRaise && !river && nOpp === 1 && !commit2 && h.raises <= 1 && tx.scare && rng() < st.bluff * 0.1) return bluff(h.currentBet + (pot + toCall) * 0.7, "raise");
  if (!commit2 && frac <= 0.4 && e >= odds - 0.1 && rng() < 0.12 + 0.25 * st.sticky) return call();
  return { type: "fold" };
}

// src/core/skins.js
var SKINS = [
  { id: "potato", name: "\uAC10\uC790", price: 0 },
  { id: "cat", name: "\uACE0\uC591\uC774", price: 2e3 },
  { id: "dog", name: "\uAC15\uC544\uC9C0", price: 2e3 },
  { id: "bear", name: "\uACF0", price: 8e3 },
  { id: "rabbit", name: "\uD1A0\uB07C", price: 8e3 },
  { id: "chick", name: "\uBCD1\uC544\uB9AC", price: 3e4 },
  { id: "frog", name: "\uAC1C\uAD6C\uB9AC", price: 3e4 },
  { id: "fox", name: "\uC5EC\uC6B0", price: 1e5 },
  { id: "panda", name: "\uD310\uB2E4", price: 4e5 },
  { id: "penguin", name: "\uD3AD\uADC4", price: 4e5 },
  { id: "ghost", name: "\uC720\uB839", price: 15e5 },
  { id: "robot", name: "\uB85C\uBD07", price: 6e6 }
];
var DECKS = [
  { id: "classic", name: "\uAE30\uBCF8", price: 0, desc: "\uAE30\uBCF8 \uCE74\uB4DC\uC608\uC694." },
  { id: "lg_bronze", name: "\uBE0C\uB860\uC988", price: 0, league: 0, desc: "\uBE0C\uB860\uC988 \uB9AC\uADF8\uC5D0\uC11C \uBC1B\uB294 \uCCAD\uB3D9\uBE5B \uC138\uD2B8\uC608\uC694." },
  { id: "lg_silver", name: "\uC2E4\uBC84", price: 0, league: 1, desc: "\uC2E4\uBC84 \uB9AC\uADF8\uC5D0 \uC624\uB974\uBA74 \uBC1B\uC544\uC694. \uC740\uBE5B \uACB0\uC774 \uC740\uC740\uD558\uAC8C \uBE5B\uB098\uC694." },
  { id: "lg_gold", name: "\uACE8\uB4DC", price: 0, league: 2, desc: "\uACE8\uB4DC \uB9AC\uADF8\uC5D0 \uC624\uB974\uBA74 \uBC1B\uC544\uC694. \uAE08\uBC15 \uC704\uB85C \uBE5B\uC774 \uC9C0\uB098\uAC00\uC694." },
  { id: "lg_platinum", name: "\uD50C\uB798\uD2F0\uB118", price: 0, league: 3, desc: "\uD50C\uB798\uD2F0\uB118 \uB9AC\uADF8\uC5D0 \uC624\uB974\uBA74 \uBC1B\uC544\uC694. \uBC31\uAE08 \uACB0 \uC704\uC5D0 \uBCC4\uBE5B\uC774 \uBC18\uC9DD\uC5EC\uC694." },
  { id: "lg_diamond", name: "\uB2E4\uC774\uC544", price: 0, league: 4, desc: "\uB2E4\uC774\uC544 \uB9AC\uADF8\uC5D0 \uC624\uB974\uBA74 \uBC1B\uC544\uC694. \uBCF4\uC11D \uBA74\uC774 \uBB34\uC9C0\uAC2F\uBE5B\uC73C\uB85C \uBE5B\uB098\uC694." },
  { id: "lg_master", name: "\uB9C8\uC2A4\uD130", price: 0, league: 5, desc: "\uB9C8\uC2A4\uD130 \uB9AC\uADF8\uC5D0 \uC624\uB974\uBA74 \uBC1B\uC544\uC694. \uAC80\uC740 \uBC14\uD0D5\uC5D0 \uAE08\uBE5B \uD587\uC0B4\uC774 \uD37C\uC838\uC694." },
  { id: "lg_grandmaster", name: "\uADF8\uB79C\uB4DC\uB9C8\uC2A4\uD130", price: 0, league: 6, desc: "\uADF8\uB79C\uB4DC\uB9C8\uC2A4\uD130 \uB9AC\uADF8\uC5D0 \uC624\uB974\uBA74 \uBC1B\uC544\uC694. \uC11D\uB958\uBE5B \uBB3C\uACB0 \uC704\uB85C \uBD88\uC528\uAC00 \uB0A0\uB824\uC694." },
  { id: "lg_challenger", name: "\uCC4C\uB9B0\uC800", price: 0, league: 7, desc: "\uCC4C\uB9B0\uC800 \uB9AC\uADF8\uC5D0 \uC624\uB974\uBA74 \uBC1B\uC544\uC694. \uC131\uC6B4 \uC18D\uC5D0\uC11C \uC740\uD558\uAC00 \uB3CC\uACE0, \uC774\uAE30\uBA74 \uC624\uB85C\uB77C\uC640 \uC720\uC131\uC6B0\uAC00 \uC3DF\uC544\uC838\uC694." },
  { id: "crane", name: "\uC885\uC774\uD559", price: 30, desc: "\uBD89\uC740 \uC885\uC774\uD559\uC744 \uADF8\uB9B0 \uCE74\uB4DC\uC608\uC694. \uC811\uC73C\uBA74 \uC885\uC774\uD559\uC73C\uB85C \uC811\uD600 \uB0A0\uC544\uAC00\uC694." },
  { id: "frost", name: "\uB208\uAF43", price: 60, desc: "\uC11C\uB9AC\uAC00 \uB080 \uC5BC\uC74C \uCE74\uB4DC\uC608\uC694. \uC811\uC73C\uBA74 \uC5BC\uC5C8\uB2E4\uAC00 \uBD80\uC11C\uC838\uC694." },
  { id: "cherry", name: "\uCCB4\uB9AC", price: 90, desc: "\uBE68\uAC15\xB7\uD558\uC591 \uCCB4\uD06C \uCC9C\uC5D0 \uCCB4\uB9AC \uBCD1\uB69C\uAED1\uC744 \uB2E8 \uCE74\uB4DC\uC608\uC694. \uAC78\uBA74 \uCCB4\uB9AC\uAC00 \uAD74\uB7EC\uAC00\uACE0, \uC811\uC73C\uBA74 \uD0C4\uC0B0\uCC98\uB7FC \uD130\uC838\uC694." },
  { id: "firefly", name: "\uBC18\uB527\uBD88", price: 120, desc: "\uBC24 \uC232\uC758 \uBC18\uB527\uBD88 \uCE74\uB4DC\uC608\uC694. \uC811\uC73C\uBA74 \uBD88\uBE5B\uC73C\uB85C \uD769\uC5B4\uC838\uC694." },
  { id: "bolt", name: "\uBC88\uAC1C", price: 200, desc: "\uBA39\uAD6C\uB984 \uC18D \uAE08\uBE5B \uBC88\uAC1C \uCE74\uB4DC\uC608\uC694. \uC811\uC73C\uBA74 \uBC88\uAC1C\uB97C \uB9DE\uACE0 \uB371\uC73C\uB85C \uBE68\uB824 \uB4E4\uC5B4\uAC00\uC694." },
  { id: "gear", name: "\uD1B1\uB2C8\uBC14\uD034", price: 300, desc: "\uB18B\uC1E0 \uD1B1\uB2C8\uBC14\uD034 \uCE74\uB4DC\uC608\uC694. \uC811\uC73C\uBA74 \uD1B1\uB2C8\uC5D0 \uAC10\uACA8 \uB4E4\uC5B4\uAC00\uC694." },
  { id: "engrave", name: "\uD310\uD654", price: 450, desc: "\uAC80\uC740 \uBC14\uD0D5\uC5D0 \uC740\uBE5B \uD310\uD654 \uBB34\uB2AC\uB97C \uACB9\uACB9\uC774 \uC0C8\uAE34 \uCE74\uB4DC\uC608\uC694. \uC774\uAE30\uBA74 \uC740 \uBA54\uB2EC\uC774 \uAFB9 \uCC0D\uD600\uC694." },
  { id: "najeon", name: "\uC790\uAC1C", price: 600, desc: "\uAC80\uC740 \uC63B\uCE60\uC5D0 \uC790\uAC1C\uB97C \uBC15\uC740 \uCE74\uB4DC\uC608\uC694. \uC811\uC73C\uBA74 \uC790\uAC1C \uAF43\uC78E\uC73C\uB85C \uD769\uC5B4\uC838\uC694." },
  { id: "opera", name: "\uC624\uD398\uB77C", price: 750, desc: "\uBC84\uAC74\uB514 \uCEE4\uD2BC\uACFC \uAE08\uBE5B \uBB34\uB300\uB97C \uADF8\uB9B0 \uCE74\uB4DC\uC608\uC694. \uC774\uAE30\uBA74 \uCEE4\uD2BC\uC774 \uC5F4\uB9AC\uACE0 \uC870\uBA85\uC774 \uC3DF\uC544\uC838\uC694." },
  { id: "skull", name: "\uC218\uC815 \uD574\uACE8", price: 900, desc: "\uBD84\uD64D\xB7\uBCF4\uB77C\xB7\uD30C\uB791 \uC218\uC815\uC73C\uB85C \uAE4E\uC740 \uD574\uACE8 \uCE74\uB4DC\uC608\uC694. \uC811\uC73C\uBA74 \uC218\uC815 \uC870\uAC01\uC73C\uB85C \uBD80\uC11C\uC838\uC694." },
  { id: "hole", name: "\uBE14\uB799\uD640", price: 1200, desc: "\uAC00\uC6B4\uB370\uAC00 \uB6AB\uB9B0 \uBE14\uB799\uD640 \uCE74\uB4DC\uC608\uC694. \uC811\uC73C\uBA74 \uBE14\uB799\uD640\uB85C \uBE68\uB824 \uB4E4\uC5B4\uAC00\uC694." },
  { id: "phoenix", name: "\uBD88\uC0AC\uC870", price: 1200, desc: "\uBD88\uAE38\uB85C \uC774\uB8E8\uC5B4\uC9C4 \uBD88\uC0AC\uC870\uAC00 \uB0A0\uAC1C\uB97C \uD3B8 \uCE74\uB4DC\uC608\uC694. \uC811\uC73C\uBA74 \uBD88\uD0C0 \uC7AC\uAC00 \uB418\uACE0, \uC774\uAE30\uBA74 \uBD88\uC0AC\uC870\uAC00 \uB0A0\uC544\uC62C\uB77C\uC694." },
  { id: "gun", name: "\uB9AC\uBCFC\uBC84", price: 1200, desc: "\uAC15\uCCA0 \uACFC\uB141 \uAC00\uC6B4\uB370\uC5D0 \uCD1D\uC54C \uAD6C\uBA4D\uC774 \uB6AB\uB9B0 \uCE74\uB4DC\uC608\uC694. \uC811\uC73C\uBA74 \uCD1D\uC5D0 \uB9DE\uACE0, \uC774\uAE30\uBA74 \uCD1D\uC54C\uC774 \uC5F0\uB2EC\uC544 \uBC15\uD600\uC694." },
  { id: "moon", name: "\uC6D4\uAD11", price: 1200, desc: "\uD770 \uC9C4\uC8FC\uBE5B\uC5D0 \uC740 \uB11D\uCFE8\uC744 \uC0C8\uAE34 \uCE74\uB4DC\uC608\uC694. \uC548\uAC1C \uC18D\uC5D0\uC11C \uB098\uD0C0\uB098\uACE0, \uC811\uC73C\uBA74 \uC740\uBE5B \uC5F0\uAE30\uAC00 \uB418\uACE0, \uC774\uAE30\uBA74 \uBCF4\uB984\uB2EC\uC774 \uB5A0\uC62C\uB77C\uC694." },
  { id: "jogakbo", name: "\uC870\uAC01\uBCF4", price: 3200, desc: "\uAC80\uC740 \uBC14\uD0D5\uC5D0 \uC870\uAC01 \uCC9C\uC744 \uC774\uC5B4 \uBD99\uC778 \uB098\uBE44\uC640 \uC0C9\uB3D9 \uB760\uB97C \uADF8\uB9B0 \uCE74\uB4DC\uC608\uC694. \uC811\uC73C\uBA74 \uC870\uAC01\uC870\uAC01 \uD480\uB9AC\uACE0, \uC774\uAE30\uBA74 \uC0C9\uB3D9 \uB760\uAC00 \uD14C\uC774\uBE14\uC744 \uD55C \uBC14\uD034 \uB3CC\uC544\uC694." },
  { id: "crown", name: "\uC655\uAD00", price: 0, top: true, desc: "\uB7AD\uD0B9 1\uB4F1\uB9CC \uC4F0\uB294 \uC138\uD2B8\uC608\uC694. 1\uB4F1\uC774 \uBC14\uB00C\uBA74 \uC0C8 1\uB4F1\uC5D0\uAC8C \uB118\uC5B4\uAC00\uC694." }
];
var CROWN = "crown";
var forSale = (d) => !d.top && d.league == null;
var SHOP_DECKS = DECKS.filter(forSale).filter((d) => d.price > 0).map((d) => d.id);
var leagueDeck = (league) => DECKS.find((d) => d.league === (Number(league) | 0)) || null;
var leagueDecks = (league) => DECKS.filter((d) => d.league != null && d.league <= (Number(league) | 0)).map((d) => d.id);
function ownedDecks(bought, league, extra) {
  const has = /* @__PURE__ */ new Set(["classic", ...(bought || []).filter((id) => {
    const d = DECKS.find((x) => x.id === id);
    return d && d.league == null && !d.top;
  }), ...leagueDecks(league), ...extra || []]);
  return DECKS.filter((d) => has.has(d.id)).map((d) => d.id);
}
var canWearDeck = (id, league) => {
  const d = DECKS.find((x) => x.id === id);
  return !!d && (d.league == null || d.league <= (Number(league) | 0));
};

// src/core/leagues.js
var mk = (id, name, unit, maxBB, entry, bot, minBB = 40, more) => ({
  id,
  name,
  unit,
  sb: unit,
  bb: unit * 2,
  minBuy: unit * 2 * minBB,
  maxBuy: unit * 2 * maxBB,
  botBuy: unit * 2 * Math.round(maxBB / 2),
  entry,
  bot,
  ...more || {}
});
var LEAGUES = [
  mk("bronze", "\uBE0C\uB860\uC988", 10, 100, 0, { w: [2, 2, 3, 3, 2], noise: 0.06, iters: 200 }, 25, { gems: 0, gemPer: 200 }),
  mk("silver", "\uC2E4\uBC84", 50, 150, 3e4, { w: [2, 3, 3, 3, 1], noise: 0.05, iters: 240 }, 40, { gems: 50, gemPer: 1e3 }),
  mk("gold", "\uACE8\uB4DC", 100, 200, 8e4, { w: [3, 3, 3, 2, 1], noise: 0.04, iters: 280 }, 40, { gems: 80, gemPer: 1500 }),
  mk("platinum", "\uD50C\uB798\uD2F0\uB118", 500, 250, 3e5, { w: [3, 4, 3, 1, 1], noise: 0.03, iters: 320 }, 40, { gems: 120, ante: 500, gemPer: 6e3 }),
  mk("diamond", "\uB2E4\uC774\uC544", 1e3, 300, 8e5, { w: [3, 5, 3, 1, 0], noise: 0.02, iters: 360 }, 40, { gems: 200, ante: 1e3, gemPer: 1e4 }),
  mk("master", "\uB9C8\uC2A4\uD130", 5e3, 400, 3e6, { w: [3, 5, 3, 1, 0], noise: 0.012, iters: 400 }, 40, { gems: 300, ante: 5e3, gemPer: 4e4 }),
  mk("grandmaster", "\uADF8\uB79C\uB4DC\uB9C8\uC2A4\uD130", 1e4, 500, 8e6, { w: [3, 6, 3, 1, 0], noise: 8e-3, iters: 420 }, 40, { gems: 500, ante: 1e4, gemPer: 7e4 }),
  mk("challenger", "\uCC4C\uB9B0\uC800", 5e4, 600, 3e7, { w: [3, 6, 4, 0, 0], noise: 5e-3, iters: 440 }, 40, { gems: 800, ante: 5e4, gemPer: 3e5 })
];
var RANKS2 = LEAGUES.length;
var leagueAt = (i) => LEAGUES[Math.max(0, Math.min(LEAGUES.length - 1, Number(i) | 0))];
var rankFor = (gold, cur) => {
  let r = Math.max(0, Math.min(RANKS2 - 1, Number(cur) | 0));
  while (r < RANKS2 - 1 && gold >= LEAGUES[r + 1].entry) r++;
  return r;
};
var GEM_REWARDS = LEAGUES.map((l) => l.gems || 0);
var FIRST_WIN_GEMS = 20;
var ATTEND = [{ gems: 2 }, { gems: 3 }, { gems: 5 }, { gems: 7 }, { gems: 10 }, { gems: 15 }, { gems: 30 }];
var TUT_GEMS = 20;
var WIN_GEMS_MAX = 50;
function winGems(league, acc, net) {
  const per = leagueAt(league).gemPer, t = Math.max(0, Number(acc) || 0) + Math.max(0, Number(net) || 0);
  const n = Math.floor(t / per);
  return n > WIN_GEMS_MAX ? { n: WIN_GEMS_MAX, acc: t % per } : { n, acc: t - n * per };
}

// src/core/room.js
var L0 = LEAGUES[0];
var RULES = { size: 6, sb: L0.sb, bb: L0.bb, unit: L0.unit, minBuy: L0.minBuy, maxBuy: L0.maxBuy, botBuy: L0.botBuy, turnMs: 25e3, startGold: 1e4, freeGold: 500, freeMax: 3 };
function createRoom(id, cfg) {
  const lg = leagueAt(cfg && cfg.league);
  const c = { ...RULES, sb: lg.sb, bb: lg.bb, unit: lg.unit, minBuy: lg.minBuy, maxBuy: lg.maxBuy, botBuy: lg.botBuy, ante: lg.ante || 0, ...cfg || {} };
  return {
    id,
    league: LEAGUES.indexOf(lg),
    size: c.size,
    sb: c.sb,
    bb: c.bb,
    unit: c.unit,
    ante: c.ante || 0,
    minBuy: c.minBuy,
    maxBuy: c.maxBuy,
    botBuy: c.botBuy,
    turnMs: c.turnMs,
    seats: Array.from({ length: c.size }, () => null),
    button: -1,
    handNo: 0,
    hand: null,
    queue: [],
    deadline: 0,
    code: c.code || null,
    // 사람이 만든 방(공개·비공개)이면 6자리 코드, 게임 시작으로 열린 테이블이면 null
    kind: c.kind || (c.code ? "private" : "auto")
  };
}
var kindOf = (room) => room.kind || (room.code ? "private" : "auto");
var gemRoom = (room) => kindOf(room) !== "private";
var active = (room) => !!(room.hand && !room.hand.done);
var humans = (room) => room.seats.filter((s) => s && !s.bot).length + room.queue.length;
var seatOf = (room, uid) => room.seats.findIndex((s) => s && s.uid === uid);
var toAct = (room) => active(room) ? room.hand.toAct : -1;
function gameOf(room, s, credit2) {
  const g = s && s.sess;
  return g ? { uid: s.uid, league: room.league || 0, friends: !!room.code, at: g.at, hands: g.hands, wins: g.wins, big: g.big, bestName: g.bestName, net: credit2 + g.back - g.buy } : null;
}
function sit(room, seat, who) {
  room.seats[seat] = {
    uid: who.uid || null,
    name: who.name,
    skin: who.skin || "potato",
    set: who.set || "classic",
    bot: !!who.bot,
    style: who.style ?? null,
    stack: who.stack,
    away: 0,
    idle: 0,
    leaving: false,
    out: false,
    ...who.bot ? {} : { base: who.base || who.set !== CROWN && who.set || "classic", crown: who.crown !== false, free: !!who.free },
    // 사람 자리에는 앉아 있는 동안의 기록을 붙여 둔다: 가져온 칩(buy)·중간에 돌려보낸 칩(back)·판 수·딴 판·가장 큰 팟·최고 족보
    sess: who.bot ? null : { at: who.at || 0, buy: who.stack, back: 0, hands: 0, wins: 0, big: 0, best: 0, bestName: "" }
  };
  const ev = [{ t: "join", seat, name: who.name, skin: who.skin || "potato", set: who.set || "classic", stack: who.stack }];
  if (who.uid) ev.push({ t: "you", seat, only: who.uid });
  return ev;
}
function join(room, who) {
  if (seatOf(room, who.uid) >= 0 || room.queue.some((q) => q.uid === who.uid)) return { events: [], queued: false, already: true };
  if (active(room)) {
    room.queue.push({ uid: who.uid, name: who.name, skin: who.skin, set: who.set, base: who.base, crown: who.crown, free: who.free, stack: who.stack, at: who.at || 0 });
    bumpArrive(room);
    return { events: [], queued: true };
  }
  let seat = room.seats.findIndex((s) => !s);
  const ev = [];
  if (seat < 0) {
    seat = readyBot(room);
    if (seat < 0) return null;
    ev.push({ t: "leave", seat });
  }
  if (room.wait) delete room.wait[seat];
  bumpArrive(room);
  return { events: ev.concat(sit(room, seat, who)), queued: false };
}
function bumpArrive(room) {
  if (kindOf(room) === "open" && room.arrive != null) room.arrive = Math.max(room.arrive, Date.now() + arriveGap(Math.random));
}
function readyBot(room) {
  let best = -1, most = -1;
  room.seats.forEach((s, i) => {
    if (!s || !s.bot) return;
    const r = (room.handNo - (s.sat ?? room.handNo)) / (s.plan || 50);
    if (r > most) {
      most = r;
      best = i;
    }
  });
  return best;
}
var gauss = (rng) => Math.sqrt(-2 * Math.log(Math.max(1e-9, rng()))) * Math.cos(2 * Math.PI * rng());
function crownTo(room, champ) {
  const ev = [];
  room.seats.forEach((s, i) => {
    if (!s || s.bot || s.free) return;
    const want = champ && s.uid === champ && s.crown !== false ? CROWN : s.base && s.base !== CROWN ? s.base : "classic";
    if (s.set !== want) {
      s.set = want;
      ev.push({ t: "set", seat: i, set: want });
    }
  });
  return ev;
}
function addBot(room, name, style, stack, skin, set, at, rng) {
  const seat = at != null && !room.seats[at] ? at : room.seats.findIndex((s2) => !s2);
  if (seat < 0) return [];
  const ev = sit(room, seat, { name, skin, set, bot: true, style, stack: stack ?? room.botBuy });
  const s = room.seats[seat];
  s.plan = Math.max(12, Math.min(160, Math.round(50 * Math.exp(0.55 * gauss(rng || Math.random)))));
  s.sat = room.handNo;
  if (room.wait) delete room.wait[seat];
  return ev;
}
var BOT_SETS = [
  { p: 0.2, w: [6, 3, 1.5] },
  //                                   브론즈
  { p: 0.3, w: [5, 4, 2.5, 2] },
  //                                실버
  { p: 0.4, w: [3, 4, 3, 3, 1.5] },
  //                             골드
  { p: 0.5, w: [2, 3, 3, 4, 3, 1.2] },
  //                          플래티넘
  { p: 0.6, w: [1, 2, 2, 3, 4, 3, 1] },
  //                         다이아
  { p: 0.7, w: [1, 1, 1.5, 2, 3, 4, 3, 1.2] },
  //                  마스터
  { p: 0.8, w: [0.5, 1, 1, 1, 2, 3, 3, 4, 3, 2] },
  //              그랜드마스터
  { p: 0.9, w: [0.3, 0.6, 0.8, 1, 1.5, 2.5, 3, 4, 3.5, 3, 3, 3, 3, 3, 1.4] }
  // 챌린저
];
function botSet(league, rng) {
  const lg = Math.max(0, Math.min(BOT_SETS.length - 1, Number(league) | 0)), b = BOT_SETS[lg];
  if (rng() >= b.p) return "classic";
  if (rng() < 0.3) return leagueDeck(lg > 0 && rng() < 0.3 ? lg - 1 : lg).id;
  let t = rng() * b.w.reduce((a, x) => a + x, 0), i = 0;
  while (i < b.w.length - 1 && (t -= b.w[i]) >= 0) i++;
  return SHOP_DECKS[i];
}
function botSkin(league, rng) {
  const lg = Math.max(0, Math.min(LEAGUES.length - 1, Number(league) | 0)), cap = Math.max(1e4, LEAGUES[lg].entry * 2);
  const ok = SKINS.filter((k) => k.price <= cap), more = SKINS.find((k) => k.price > cap);
  const x = rng();
  if (x < 0.25) return SKINS[0].id;
  if (more && x > 0.93) return more.id;
  return ok[1 + Math.floor(rng() * (ok.length - 1))].id;
}
function vacate(room, i, rng) {
  room.wait = room.wait || {};
  room.wait[i] = 1 + Math.floor(rng() * 3);
}
function newBot(room, ctx, i) {
  const w = leagueAt(room.league).bot.w, step = room.unit * 5;
  let t = w.reduce((a, b) => a + b, 0) * ctx.rng(), style = 0;
  while (style < w.length - 1 && (t -= w[style]) >= 0) style++;
  const stack = Math.round(room.botBuy * (0.7 + 0.6 * ctx.rng()) / step) * step;
  return addBot(room, ctx.name(room), style, stack, botSkin(room.league, ctx.rng), botSet(room.league, ctx.rng), i, ctx.rng);
}
var arriveGap = (rng) => Math.round(Math.min(5e4, 8e3 - 12e3 * Math.log(1 - rng() * 0.98)));
function arrivals(room, ctx, ev, left) {
  const rng = ctx.rng || Math.random, now = ctx.now ?? Date.now();
  if (room.cap == null) room.cap = 4 + Math.floor(rng() * 3);
  if (room.arrive == null) {
    room.arrive = now + 5e3 + Math.floor(rng() * 1e4);
    return;
  }
  if (left) room.arrive = Math.max(room.arrive, now + arriveGap(rng));
  if (now < room.arrive || room.seats.filter(Boolean).length >= room.cap || !ctx.name) return;
  const i = room.seats.findIndex((s) => !s);
  if (i < 0) return;
  ev.push(...newBot(room, ctx, i));
  room.arrive = now + arriveGap(rng);
}
function busy(room, ctx) {
  const rng = ctx.rng || Math.random, now = ctx.now ?? Date.now();
  const n = Math.min(room.size - 1, 4 + Math.floor(rng() * 2));
  const order = room.seats.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  room.handNo = 6 + Math.floor(rng() * 40);
  const step = room.unit * 5;
  for (const i of order.slice(0, n)) {
    newBot(room, ctx, i);
    const s = room.seats[i];
    s.stack = Math.max(room.bb * 20, Math.round(room.botBuy * (0.55 + 1.1 * rng()) / step) * step);
    s.sat = room.handNo - Math.floor(rng() * 8);
  }
  room.cap = n + 1;
  room.arrive = now + arriveGap(rng);
  room.button = order[Math.floor(rng() * n)];
  begin(room, rng);
  for (let k = Math.floor(rng() * 6); k > 0 && active(room); k--) {
    const seat = room.hand.toAct;
    action(room, seat, botAction(room, seat, rng));
  }
  if (!active(room)) {
    room.hand = null;
    begin(room, rng);
  }
}
function sitIn(room, who) {
  if (seatOf(room, who.uid) >= 0 || room.queue.some((q) => q.uid === who.uid)) return null;
  const h = active(room) ? room.hand : null;
  const seat = room.seats.findIndex((s, i) => !s && !(h && h.players[i] && h.players[i].inHand));
  if (seat < 0) return null;
  if (room.wait) delete room.wait[seat];
  bumpArrive(room);
  return { events: sit(room, seat, who), seat };
}
function maintain(room, ctx) {
  const ev = [], credits = [];
  if (active(room)) return { events: ev, credits, dead: false };
  room.hand = null;
  let left = 0;
  room.seats.forEach((s, i) => {
    if (!s || s.bot) return;
    if (s.leaving || s.away >= 1 || s.idle > 4) {
      left++;
      credits.push({ uid: s.uid, amount: s.stack, reason: s.leaving && !s.away ? "leave" : "away", game: gameOf(room, s, s.stack) });
      room.seats[i] = null;
      vacate(room, i, ctx && ctx.rng || Math.random);
      ev.push({ t: "leave", seat: i }, { t: "kick", only: s.uid, amount: s.stack });
    }
  });
  while (room.queue.length) {
    const who = room.queue.shift();
    let seat = room.seats.findIndex((s) => !s);
    if (seat < 0) {
      seat = readyBot(room);
      if (seat < 0) {
        credits.push({ uid: who.uid, amount: who.stack, reason: "full" });
        ev.push({ t: "kick", only: who.uid, amount: who.stack });
        continue;
      }
      ev.push({ t: "leave", seat });
    }
    if (room.wait) delete room.wait[seat];
    ev.push(...sit(room, seat, who));
  }
  const nHumans = room.seats.filter((s) => s && !s.bot).length;
  if (!nHumans) return { events: ev, credits, dead: true };
  const rng = ctx && ctx.rng || Math.random, seated2 = () => room.seats.filter(Boolean).length;
  let quit = 0;
  room.seats.forEach((s, i) => {
    if (!s || !s.bot) return;
    if (s.sat == null) s.sat = room.handNo;
    const big = s.stack / room.botBuy, played = room.handNo - s.sat;
    let go = false;
    if (s.stack < room.bb * 10) {
      if (rng() < 0.65) {
        s.stack = room.botBuy;
        ev.push({ t: "rebuy", seat: i, stack: s.stack });
      } else go = true;
    } else if (big > 4 || big > 2.5 && rng() < 0.3) go = true;
    else if (!quit && seated2() > 3 && (played >= (s.plan || 50) && rng() < 0.5 || rng() < 8e-3)) {
      go = true;
      quit++;
    }
    if (!go) return;
    left++;
    room.recent = [...room.recent || [], s.name].slice(-12);
    room.seats[i] = null;
    vacate(room, i, rng);
    ev.push({ t: "leave", seat: i });
  });
  const kind = kindOf(room);
  if (kind === "open" && room.cap != null) {
    while (seated2() > room.cap) {
      const i = readyBot(room);
      if (i < 0) break;
      room.recent = [...room.recent || [], room.seats[i].name].slice(-12);
      room.seats[i] = null;
      left++;
      ev.push({ t: "leave", seat: i });
    }
  }
  if (kind === "open" && ctx) arrivals(room, ctx, ev, left);
  else if (kind === "auto" && ctx && ctx.fill !== false) {
    for (let i = 0; i < room.seats.length; i++) {
      if (room.seats[i]) continue;
      const wt = room.wait && room.wait[i] || 0;
      if (wt > 0 && seated2() > 3) {
        room.wait[i] = wt - 1;
        continue;
      }
      ev.push(...newBot(room, ctx, i));
    }
  }
  for (const e of ev) if (e.t === "you") e.view = view(room, e.seat);
  return { events: ev, credits, dead: false };
}
function after(room, ev) {
  const h = room.hand;
  if (h.done) {
    const sm = summarize(h, ev), gems = [];
    for (const p of h.players) {
      const s = p.inHand ? room.seats[p.seat] : null;
      if (!s) continue;
      s.stack = p.stack;
      const g = s.sess, x = sm[p.seat];
      if (g && x) {
        g.hands++;
        if (x.net > 0) g.wins++;
        if (x.won > g.big) g.big = x.won;
        if (x.score > g.best) {
          g.best = x.score;
          g.bestName = x.name;
        }
      }
      if (g && x && x.net > 0 && s.uid && gemRoom(room)) {
        const w = winGems(room.league, s.gemAcc, x.net);
        s.gemAcc = w.acc;
        if (w.n > 0) {
          g.gems = (g.gems || 0) + w.n;
          gems.push({ t: "gem", n: w.n, hand: h.handNo, only: s.uid });
        }
      }
    }
    if (gems.length) {
      const k = ev.findIndex((e) => e.t === "award");
      ev.splice(k < 0 ? ev.length : k, 0, ...gems);
    }
  } else {
    ev.push({ t: "turn", seat: h.toAct, legal: legal(h), ms: room.turnMs });
  }
  return ev;
}
function begin(room, rng, deck) {
  if (active(room)) return [];
  const r = startHand({
    n: room.size,
    button: room.button,
    sb: room.sb,
    bb: room.bb,
    unit: room.unit,
    ante: room.ante || 0,
    handNo: room.handNo + 1,
    seats: room.seats.map((s, i) => s && !s.out && s.stack >= room.unit ? { seat: i, stack: s.stack } : null)
  }, rng, deck);
  if (!r) return [];
  room.hand = r.hand;
  room.handNo = r.hand.handNo;
  room.button = r.hand.button;
  room.seats.forEach((s, i) => {
    if (s && !s.bot) s.idle = r.hand.players[i].inHand ? 0 : s.idle + 1;
  });
  return after(room, r.events);
}
function action(room, seat, a, extra) {
  if (!active(room) || room.hand.toAct !== seat) return null;
  const ev = act(room.hand, a);
  if (extra && ev[0]) Object.assign(ev[0], extra);
  return after(room, ev);
}
function autoSeat(room) {
  const i = toAct(room);
  if (i < 0) return -1;
  const s = room.seats[i];
  return !s || s.bot || s.leaving ? i : -1;
}
function botAction(room, seat, rng, opts) {
  const s = room.seats[seat];
  if (!s || !s.bot) return { type: "fold" };
  const B = leagueAt(room.league).bot;
  const a = decide(room.hand, seat, STYLES[s.style ?? 1], rng, { iters: B.iters, ...opts || {} });
  if (rng() < B.noise) {
    const lg = legal(room.hand);
    if (lg.canCheck) return { type: "check" };
    if (lg.toCall <= lg.pot / 2 && lg.toCall < lg.stack) return { type: "call" };
  }
  return a;
}
function steady(room, a, rule, seen) {
  if (!a || !active(room)) return a;
  const h = room.hand, L = legal(h);
  const big = L.toCall >= 0.4 * L.stack;
  if (a.type === "fold") {
    if (L.canCheck) return { type: "check" };
    if (rule && rule.type !== "fold" && !big) return rule;
    return a;
  }
  if (a.type === "call" && big && rule && rule.type === "fold") {
    const weak = h.street === 0 ? preflopPct(h.players[h.toAct].hole) < 0.5 : !!(seen && seen.eq != null && seen.eq < 0.25);
    if (weak) return rule;
  }
  return a;
}
function thinkMs(room, a, rng) {
  const h = room.hand, L = legal(h), post = h.street > 0;
  const call = L.stack > 0 ? Math.min(1, L.toCall / L.stack) : 0;
  const facing = L.toCall / Math.max(1, L.pot + L.toCall);
  let mid;
  if (a.type === "fold") mid = (post ? 1.6 + 2.5 * facing : 1) + 3 * Math.min(1, call * 2);
  else if (a.type === "check") mid = post ? 1.5 : 1;
  else if (a.type === "call") mid = 1.8 + 1.5 * facing + 4 * call + (post ? 0.4 : 0);
  else mid = 2.4 + 5 * (L.stack > 0 ? Math.min(1, Math.max(0, (Number(a.to) || 0) - L.bet) / L.stack) : 0) + (post ? 0.6 : 0);
  let t = mid * Math.exp((rng() + rng() + rng() - 1.5) * 0.55);
  const x = rng();
  if (x < 0.08 && call < 0.3 && mid < 3) t = 0.5 + 0.5 * rng();
  else if (x > 0.95) t += 3 + 4 * rng();
  return Math.round(Math.min(14, Math.max(0.45, t)) * 1e3);
}
function timeout(room) {
  const i = toAct(room);
  if (i < 0) return null;
  const s = room.seats[i];
  const ev = action(room, i, { type: "fold" }, { auto: true });
  if (ev && s && !s.bot) {
    s.away++;
    s.leaving = true;
    ev.push({ t: "kick", only: s.uid, idle: true });
  }
  return ev;
}
function leave(room, uid) {
  const q = room.queue.findIndex((x) => x.uid === uid);
  if (q >= 0) {
    const [who] = room.queue.splice(q, 1);
    return { events: [], credit: who.stack, done: true };
  }
  const i = seatOf(room, uid);
  if (i < 0) return { events: [], credit: 0, done: true };
  const s = room.seats[i];
  const p = active(room) ? room.hand.players[i] : null;
  if (p && p.inHand && !p.folded) {
    s.leaving = true;
    return { events: [], credit: 0, done: false };
  }
  const credit2 = p && p.inHand ? p.stack : s.stack;
  if (p && p.inHand) {
    p.gone = true;
    if (s.sess) s.sess.hands++;
  }
  const game = gameOf(room, s, credit2);
  room.seats[i] = null;
  if (kindOf(room) === "open" && room.arrive != null) room.arrive = Math.max(room.arrive, Date.now() + arriveGap(Math.random));
  return { events: [{ t: "leave", seat: i }], credit: credit2, done: true, game };
}
function setStack(room, uid, target) {
  const i = seatOf(room, uid);
  if (i < 0) return null;
  const s = room.seats[i];
  if (active(room) && room.hand.players[i].inHand) return null;
  target = Math.round(target / room.unit) * room.unit;
  if (target < 0 || target > Math.max(room.maxBuy, s.stack)) return null;
  if (target !== s.stack && target !== 0 && target < room.minBuy) return null;
  const delta = target - s.stack;
  if (s.sess) {
    if (delta > 0) s.sess.buy += delta;
    else s.sess.back -= delta;
  }
  s.stack = target;
  s.idle = 0;
  s.out = false;
  return { seat: i, delta, events: [{ t: "rebuy", seat: i, stack: target }] };
}
function sitOut(room, uid, on) {
  const i = seatOf(room, uid);
  if (i < 0) return false;
  room.seats[i].out = !!on;
  if (!on) room.seats[i].idle = 0;
  return true;
}
var humanReady = (room) => room.seats.some((s) => s && !s.bot && !s.out && !s.leaving && s.stack >= room.unit);
function view(room, seat) {
  const h = active(room) ? room.hand : null;
  return {
    id: room.id,
    size: room.size,
    sb: room.sb,
    bb: room.bb,
    unit: room.unit,
    ante: room.ante || 0,
    minBuy: room.minBuy,
    maxBuy: room.maxBuy,
    handNo: room.handNo,
    button: room.button,
    you: seat,
    turnMs: room.turnMs,
    code: room.code || null,
    kind: kindOf(room),
    league: room.league || 0,
    seats: room.seats.map((s, i) => {
      if (!s) return null;
      const p = h && h.players[i].inHand ? h.players[i] : null;
      return { seat: i, name: s.name, skin: s.skin, set: s.set || "classic", stack: p ? p.stack : s.stack, bet: p ? p.bet : 0, inHand: !!p, folded: !!(p && p.folded), allIn: !!(p && p.allIn) };
    }),
    hand: h ? {
      street: h.street,
      board: h.board.slice(),
      pot: h.pot,
      toAct: h.toAct,
      sbSeat: h.sbSeat,
      bbSeat: h.bbSeat,
      legal: h.toAct >= 0 ? legal(h) : null,
      mine: seat >= 0 && h.players[seat].inHand ? h.players[seat].hole.slice() : null,
      shown: h.revealed ? h.players.filter((p) => p.inHand && !p.folded).map((p) => ({ seat: p.seat, cards: p.hole.slice() })) : null
    } : null
  };
}
function mask(events, seat, uid) {
  const out = [];
  for (const e of events) {
    if (e.only !== void 0) {
      if (uid != null && e.only === uid) out.push(e);
      continue;
    }
    if (e.t === "deal") {
      const k = e.order.indexOf(seat);
      out.push({ t: "deal", order: e.order, mine: k >= 0 ? e.holes[k] : null });
      continue;
    }
    out.push(e);
  }
  return out;
}
function estimateMs(events) {
  let ms = 0;
  for (const e of events) {
    switch (e.t) {
      case "hand":
        ms += 500;
        break;
      case "ante":
        ms += 900;
        break;
      case "blind":
        ms += 200;
        break;
      case "deal":
        ms += 1500 + 90 * e.order.length * 2;
        break;
      case "act":
        ms += (e.think || 0) + 450;
        break;
      case "refund":
        ms += 300;
        break;
      case "collect":
        ms += 500;
        break;
      case "street":
        ms += e.street === 1 ? 1500 : 1e3;
        break;
      case "reveal":
        ms += 1400;
        break;
      case "showdown":
        ms += 1e3;
        break;
      case "award":
        ms += 1600 * e.pots.length;
        break;
      case "end":
        ms += 1800;
        break;
      default:
        ms += 100;
    }
  }
  return ms;
}
function summarize(hand, events) {
  const out = {};
  const sd = events.find((e) => e.t === "showdown");
  const aw = events.find((e) => e.t === "award");
  for (const p of hand.players) {
    if (!p.inHand) continue;
    let won = 0;
    if (aw) {
      for (const pot of aw.pots) for (const w of pot.winners) if (w.seat === p.seat) won += w.amount;
    }
    const sh = sd && sd.hands.find((x) => x.seat === p.seat);
    out[p.seat] = { net: p.stack - p.start, won, score: sh && won > 0 ? sh.score : 0, name: sh && won > 0 ? sh.name : "" };
  }
  return out;
}

// src/core/social.js
var GIFT = { send: 2e3, recv: 4e3, keep: 500, step: 100, options: [200, 500, 1e3, 2e3] };
var FRIEND_MAX = 50;
var ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
var newCode = (rng) => Array.from({ length: 6 }, () => ALPHA[Math.floor(rng() * ALPHA.length)]).join("");
var normCode = (s) => {
  const c = String(s == null ? "" : s).toUpperCase().replace(/[^A-Z0-9]/g, "");
  return c.length === 6 ? c : "";
};
var dayStart = (now) => Math.floor((now + 9 * 36e5) / 864e5) * 864e5 - 9 * 36e5;
var NICK_RE = /^[가-힣a-zA-Z0-9]{2,8}$/;
var normNick = (s) => {
  const n = String(s == null ? "" : s).trim().normalize("NFC");
  return NICK_RE.test(n) ? n : "";
};
var newRecovery = (rng) => Array.from({ length: 12 }, () => ALPHA[Math.floor(rng() * ALPHA.length)]).join("");
var normRecovery = (s) => {
  const c = String(s == null ? "" : s).toUpperCase().replace(/[^A-Z0-9]/g, "");
  return c.length === 12 && [...c].every((x) => ALPHA.includes(x)) ? c : "";
};
var showRecovery = (c) => String(c).replace(/(.{4})(?=.)/g, "$1-");

// src/core/names.js
var BOT_NAMES = [
  "\uBBFC\uD2B8\uCD08\uCF54",
  "\uC0C8\uBCBD\uB450\uC2DC",
  "\uAC10\uC790\uD280\uAE40",
  "\uC8FC\uB9D0\uB18D\uBD80",
  "\uB2EC\uBE5B\uC0B0\uCC45",
  "\uACE0\uC591\uC774\uBC1C",
  "\uB77C\uBA74\uBB3C",
  "\uC194\uBC29\uC6B8",
  "\uBE44\uC624\uB294\uB0A0",
  "\uB2A6\uC7A0\uAFB8\uB7EC\uAE30",
  "\uD30C\uB780\uB300\uBB38",
  "\uC625\uC0C1\uC815\uC6D0",
  "\uB450\uBD80\uD55C\uBAA8",
  "\uADE4\uAECD\uC9C8",
  "\uBC84\uC2A4\uC815\uB958\uC7A5",
  "\uBAA8\uB2E5\uBD88",
  "\uACA8\uC6B8\uBC14\uB2E4",
  "\uC790\uC804\uAC70",
  "\uD638\uB450\uACFC\uC790",
  "\uC885\uC774\uBE44\uD589\uAE30",
  "\uB808\uBAAC\uC0AC\uD0D5",
  "\uAD6C\uB984\uACFC\uC790",
  "\uBC24\uACE0\uAD6C\uB9C8",
  "\uCCAB\uB208",
  "\uC218\uBC15\uC528",
  "\uBD95\uC5B4\uBE75",
  "\uAE40\uBC25\uD55C\uC904",
  "\uCD08\uCF54\uC6B0\uC720",
  "\uBC14\uB2D0\uB77C\uB77C\uB5BC",
  "\uD3B8\uC758\uC810",
  "\uC57C\uC2DD\uD0AC\uB7EC",
  "\uD1F4\uADFC\uD558\uACE0\uC2F6\uB2E4",
  "\uC6D4\uC694\uBCD1",
  "\uAE08\uC694\uC77C\uBC24",
  "\uC77C\uC694\uC77C\uC624\uD6C4",
  "\uC0C8\uBCBD\uAC10\uC131",
  "\uBD04\uBE44",
  "\uC5EC\uB984\uBC24",
  "\uAC00\uC744\uD558\uB298",
  "\uB208\uC0AC\uB78C",
  "\uACE0\uB798\uBC25",
  "\uAFC0\uBC8C",
  "\uB2E4\uB78C\uC950",
  "\uC624\uB9AC\uBC1C",
  "\uD1A0\uB07C\uD480",
  "\uD574\uBC14\uB77C\uAE30",
  "\uBBFC\uB4E4\uB808",
  "\uC740\uD558\uC218",
  "\uBCC4\uB625\uBCC4",
  "\uBD81\uADF9\uC131",
  "\uCD08\uC2B9\uB2EC",
  "\uBCF4\uB984\uB2EC",
  "\uBB34\uC9C0\uAC1C",
  "\uC18C\uB098\uAE30",
  "\uD30C\uB3C4\uC18C\uB9AC",
  "\uB4F1\uB300\uC9C0\uAE30",
  "\uBC14\uB78C\uAC1C\uBE44",
  "\uC5F0\uD544\uAE4E\uC774",
  "\uD615\uAD11\uD39C",
  "\uD3EC\uC2A4\uD2B8\uC787",
  "\uC640\uC774\uD30C\uC774",
  "\uCDA9\uC804\uC911",
  "\uC7A0\uC218\uD568",
  "\uBC29\uB791\uC790",
  "\uB098\uADF8\uB124",
  "\uC0B0\uCC45\uB7EC",
  "\uADC0\uCC28\uB2C8\uC998",
  "\uC544\uBA54\uB9AC\uCE74\uB178",
  "\uB538\uAE30\uC6B0\uC720",
  "\uAD70\uACE0\uAD6C\uB9C8",
  "\uCC39\uC300\uB5A1",
  "\uD325\uBE59\uC218",
  "\uD638\uBE75",
  "\uC300\uAD6D\uC218",
  "\uB9C8\uB77C\uD0D5",
  "\uCE58\uC988\uBCFC",
  "\uACE0\uB4F1\uC5B4",
  "\uC624\uC9D5\uC5B4",
  "\uBB38\uC5B4\uBC1C",
  "\uAF43\uAC8C",
  "\uC878\uB9B0\uD310\uB2E4",
  "\uBC30\uACE0\uD508\uACF0",
  "\uC6A9\uAC10\uD55C\uD1A0\uB07C",
  "\uC218\uC90D\uC740\uC5EC\uC6B0",
  "\uB290\uAE0B\uD55C\uAC70\uBD81",
  "\uC7AC\uBE60\uB978\uB2E4\uB78C\uC950",
  "\uC870\uC6A9\uD55C\uACE0\uC591\uC774",
  "\uC2EC\uC2EC\uD55C\uD3AD\uADC4",
  "\uD589\uBCF5\uD55C\uAC10\uC790",
  "\uBC18\uC9DD\uC774\uB294\uBCC4",
  "\uD558\uB2987",
  "\uBBFC\uC90099",
  "\uC9C0\uC6B0123",
  "\uACF0\uB3CC\uC77422",
  "\uCF69\uB5A13",
  "\uB3C4\uD1A0\uB9AC77",
  "\uAC10\uADE414",
  "\uBCC4\uBE5B01",
  "\uC2DC\uC6D49",
  "\uB8E8\uD0A42024",
  "\uD589\uC6B4777",
  "\uC62C\uC7781004",
  "\uBE14\uB7EC\uD5049",
  "\uD3EC\uCE74\uB4DC4",
  "\uC5D0\uC774\uC2A41",
  "\uD0B9\uCF6988",
  "\uB7ED\uD0A4\uC138\uBE10",
  "\uD558\uD2B85",
  "\uC2A4\uD398\uC774\uB4DC2",
  "\uB2E4\uC774\uC5448",
  "minsu",
  "jhpark",
  "sora",
  "luckyk",
  "haru",
  "ace7",
  "bluffer",
  "river9",
  "kkami",
  "ttori",
  "momo",
  "neo",
  "yuna",
  "mint",
  "coco",
  "bori",
  "dubu",
  "nana",
  "rio",
  "zero",
  "nova",
  "hoho",
  "kiki",
  "blue77",
  "allin7",
  "nightowl",
  "tilt",
  "potato9",
  "jjang",
  "dlwl",
  "sun2",
  "moon3",
  "jay",
  "hyun",
  "seoyeon",
  "wooju",
  "doyun",
  "chan",
  "jiho",
  "yoon"
];
function pickBotName(room, rng) {
  const used = /* @__PURE__ */ new Set([...room.seats.filter(Boolean).map((s) => s.name), ...room.recent || []]);
  const free = BOT_NAMES.filter((n) => !used.has(n));
  const pool = free.length ? free : BOT_NAMES;
  return pool[Math.floor(rng() * pool.length)];
}

// supabase/functions/holdem/index.ts
var admin = createClient(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
var CLAUDE_KEY = Deno.env.get("ANTHROPIC_API_KEY") || "";
var CLAUDE_MODEL = Deno.env.get("CLAUDE_MODEL") || "claude-haiku-5-5";
var MAIL_DOMAIN = "id.holdem.invalid";
var GRACE = 8e3;
var RENAME_MS = 7 * 864e5;
var ADMIN_MAX = 1e12;
var GEM_MAX = 1e9;
var cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};
var json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
var Fail = class extends Error {
  code;
  status;
  constructor(code, status = 400) {
    super(code);
    this.code = code;
    this.status = status;
  }
};
var bg = (p) => {
  const q = p.catch((e) => console.error("bg", e));
  try {
    EdgeRuntime.waitUntil(q);
  } catch (_) {
  }
};
var mail = (login) => `${login}@${MAIL_DOMAIN}`;
var norm = (u) => {
  const s = String(u || "").trim().toLowerCase();
  return /^[a-z0-9_]{3,16}$/.test(s) ? s : "";
};
var int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(Number(v)) || 0));
var botName = (room) => pickBotName(room, Math.random);
var hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
var sha = async (t) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)));
var sealCode = async (code) => {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)).buffer);
  return salt + "$" + await sha(salt + code);
};
async function codeOk(sealed, code) {
  if (!sealed || !code) return false;
  const [salt, h] = sealed.split("$"), got = await sha(salt + code);
  let d = got.length ^ (h || "").length;
  for (let i = 0; i < got.length; i++) d |= got.charCodeAt(i) ^ (h || "").charCodeAt(i);
  return d === 0;
}
var publicStats = (s) => ({ hands: Number(s?.hands) || 0, wins: Number(s?.wins) || 0, big: Number(s?.big) || 0, bestName: String(s?.bestName || "") });
async function userOf(req) {
  const tok = (req.headers.get("authorization") || "").replace(/^Bearer +/i, "");
  if (!tok) return null;
  const { data, error } = await admin.auth.getUser(tok);
  return error || !data.user ? null : data.user;
}
async function ranking(uid, limit) {
  const { data, error } = await admin.rpc("holdem_ranking", { p_uid: uid, p_limit: limit });
  if (error) throw error;
  const r = data || { top: [], me: null };
  if (limit >= 1) champMemo = { id: r.top[0] ? String(r.top[0].id) : null, at: Date.now() };
  return r;
}
var champMemo = null;
async function champion() {
  if (!champMemo || Date.now() - champMemo.at >= 3e3) await ranking(null, 1);
  return champMemo ? champMemo.id : null;
}
async function profileOf(uid) {
  const { data } = await admin.from("profiles").select("username,nickname,gold,gems,gem_league,stats,settings,skin,skins,deck,decks,league,role,crown,free_day,free_n,win_day,recovery,tut,att_day,att_n").eq("id", uid).maybeSingle();
  if (!data) throw new Fail("no_profile", 404);
  const rank = rankFor(Number(data.gold), data.league);
  if (rank > (data.league || 0) || (data.league || 0) > (data.gem_league || 0)) {
    const { data: up } = await admin.rpc("holdem_rank", { p_uid: uid, p_rank: Math.max(rank, data.league || 0), p_rewards: GEM_REWARDS });
    if (up) {
      data.league = Number(up.league);
      data.gems = Number(up.gems);
      data.gem_league = Math.max(data.gem_league || 0, data.league);
      if (Number(up.got) > 0) data.gemGot = Number(up.got);
    }
  }
  data.champ = data.role !== "admin" && await champion().catch(() => null) === uid;
  return data;
}
var baseOf = (p) => p.deck && p.deck !== CROWN && canWearDeck(p.deck, p.league) ? p.deck : "classic";
var deckIn = (p) => p.role === "admin" ? p.deck || "classic" : p.champ && p.crown !== false ? CROWN : baseOf(p);
var ALL_SKINS = SKINS.map((x) => x.id);
var ALL_DECKS = DECKS.map((x) => x.id);
var kstDay = () => new Date(dayStart(Date.now()) + 9 * 36e5).toISOString().slice(0, 10);
var freeLeft = (p) => Math.max(0, RULES.freeMax - (p.free_day === kstDay() ? Number(p.free_n) || 0 : 0));
var pub = (p) => {
  const boss = p.role === "admin";
  return {
    name: p.nickname,
    id: p.username,
    gold: Number(p.gold),
    gems: Number(p.gems) || 0,
    league: p.league || 0,
    role: boss ? "admin" : "player",
    stats: p.stats,
    settings: p.settings,
    skin: p.skin || "potato",
    skins: boss ? ALL_SKINS : p.skins || ["potato"],
    deck: deckIn(p),
    decks: boss ? ALL_DECKS : ownedDecks(p.decks, p.league, p.champ ? [CROWN] : []),
    // 산 세트 + 오른 리그까지의 리그 세트 (+ 1등이면 왕관)
    champ: !!p.champ,
    rank: p.rank ?? null,
    free: freeLeft(p),
    ...p.gemGot ? { gemGot: p.gemGot } : {},
    firstWin: p.win_day !== kstDay(),
    recovery: !!p.recovery,
    // 오늘 첫 승리의 자수정을 아직 받을 수 있는지 · 복구 코드를 만들어 뒀는지
    att: { n: Number(p.att_n) || 0, today: p.att_day === kstDay() },
    // 출석 체크: 지금까지 받은 칸 수 · 오늘 받았는지
    tut: p.tut ?? null
    // 홀덤 배우기: null 이면 아직 안 물었다 (가입하고 처음) · done · skip · old(이 기능 전에 가입)
  };
};
var seated = async (uid) => {
  const { data } = await admin.from("room_members").select("room_id").eq("user_id", uid).limit(1);
  return data && data[0] ? data[0].room_id : null;
};
async function check(b) {
  const u = norm(b.username);
  if (!u) throw new Fail("bad_username");
  const { data } = await admin.from("profiles").select("id,login").eq("username", u).maybeSingle();
  return { exists: !!data, email: data ? mail(data.login || u) : null };
}
var taken = async (name) => {
  const { data, error } = await admin.rpc("holdem_name_taken", { p_name: name });
  if (error) throw error;
  return !!data;
};
async function signup(b) {
  const u = norm(b.username), pw = String(b.password || ""), nick = b.nickname === void 0 ? u : normNick(b.nickname);
  if (!u) throw new Fail("bad_username");
  if (!nick) throw new Fail("bad_nick");
  if (pw.length < 6 || pw.length > 64) throw new Fail("bad_password");
  const { data: ex } = await admin.from("profiles").select("id").eq("username", u).maybeSingle();
  if (ex || await taken(u)) throw new Fail("taken");
  if (nick !== u && await taken(nick)) throw new Fail("nick_taken");
  const code = newRecovery(cryptoRng()), recovery = await sealCode(code);
  const login = crypto.randomUUID().replace(/-/g, "");
  const { data, error } = await admin.auth.admin.createUser({ email: mail(login), password: pw, email_confirm: true, user_metadata: { username: u } });
  if (error || !data.user) {
    console.error("signup", error);
    throw new Fail("signup_failed", 500);
  }
  const { error: pe } = await admin.from("profiles").insert({ id: data.user.id, username: u, nickname: nick, login, recovery, gold: RULES.startGold });
  if (pe) {
    await admin.auth.admin.deleteUser(data.user.id);
    throw new Fail(nick !== u && await taken(nick) ? "nick_taken" : "taken");
  }
  return { ok: true, email: mail(login), recovery: showRecovery(code) };
}
async function recover(b) {
  const u = norm(b.username), code = normRecovery(b.code), pw = String(b.password || "");
  if (pw.length < 6 || pw.length > 64) throw new Fail("bad_password");
  if (!u || !code) throw new Fail("bad_code");
  const { data: p } = await admin.from("profiles").select("id,login,recovery").eq("username", u).maybeSingle();
  if (!p || !await codeOk(p.recovery, code)) throw new Fail("bad_code");
  const { error } = await admin.auth.admin.updateUserById(p.id, { password: pw });
  if (error) {
    console.error("recover", error);
    throw new Fail("server", 500);
  }
  const next = newRecovery(cryptoRng());
  await admin.from("profiles").update({ recovery: await sealCode(next) }).eq("id", p.id);
  return { ok: true, email: mail(p.login || u), recovery: showRecovery(next) };
}
async function load(id) {
  const { data } = await admin.from("rooms").select("id,state,version").eq("id", id).maybeSingle();
  return data;
}
async function commit(row, room, events, extra = {}) {
  const priv = {};
  const to = (uid, e) => (priv[uid] = priv[uid] || []).push(e);
  let hand = room.handNo;
  for (const e of events) {
    if (e.only !== void 0) to(e.only, e);
    if (e.t === "hand") hand = e.handNo;
    if (e.t === "deal") e.order.forEach((seat, k) => {
      const s = room.seats[seat];
      if (s && !s.bot && s.uid) to(s.uid, { t: "hole", hand, cards: e.holes[k] });
    });
  }
  const rows = Object.entries(priv).map(([uid, ev]) => ({ to: uid, events: ev }));
  rows.push({ to: "", events: mask(events, -1, null) });
  const gems = events.filter((e) => e.t === "gem" && e.only && Number(e.n) > 0).map((e) => ({ uid: e.only, amount: Math.min(Number(e.n), WIN_GEMS_MAX), cur: "gem" }));
  const { data, error } = await admin.rpc("holdem_commit", {
    p_room: row.id,
    p_version: row.version,
    p_state: room,
    p_humans: humans(room),
    p_events: rows,
    p_credits: [...extra.credits || [], ...gems],
    p_stats: extra.stats || []
  });
  if (error) throw error;
  if (data == null) return false;
  row.version = Number(data);
  bg(ring(row.id, row.version));
  if (extra.gone && extra.gone.length) await admin.from("room_members").delete().eq("room_id", row.id).in("user_id", extra.gone);
  if (row.version % 50 === 0) await admin.from("room_events").delete().eq("room_id", row.id).lt("seq", row.version - 300);
  return true;
}
var BELL = (Deno.env.get("SUPABASE_URL") || "") + "/realtime/v1/api/broadcast";
var BELL_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
async function ring(roomId, seq) {
  try {
    const r = await fetch(BELL, {
      method: "POST",
      headers: { apikey: BELL_KEY, "content-type": "application/json" },
      body: JSON.stringify({ messages: [{ topic: "room-" + roomId, event: "seq", payload: { seq } }] }),
      signal: AbortSignal.timeout(3e3)
    });
    if (!r.ok) console.error("ring", r.status, (await r.text()).slice(0, 160));
  } catch (e) {
    console.error("ring", e);
  }
}
var settle2 = (c) => admin.rpc("holdem_settle_cur", { p_uid: c.uid, p_amount: Math.max(0, c.amount), p_game: c.game || null, p_cur: "gold" });
var credit = (c) => ({ uid: c.uid, amount: c.amount, ...c.game ? { game: c.game } : {} });
function finish(room, ev) {
  const out = { events: ev, stats: [], credits: [], gone: [] };
  if (room.hand && room.hand.done && ev.some((e) => e.t === "end")) {
    const sm = summarize(room.hand, ev);
    for (const [seat, x] of Object.entries(sm)) {
      const s = room.seats[+seat];
      if (s && !s.bot && s.uid) out.stats.push({ uid: s.uid, net: x.net, won: x.won, score: x.score, name: x.name });
    }
  }
  room.lag = (room.lag || 0) + estimateMs(ev);
  if (toAct(room) >= 0 && autoSeat(room) < 0) room.deadline = Date.now() + room.lag + room.turnMs + GRACE;
  out.gemRoom = gemRoom(room);
  return out;
}
async function firstWin(out) {
  const won = out.gemRoom === false ? [] : (out.stats || []).filter((x) => x.won > 0);
  if (!won.length) return out;
  const day = kstDay();
  const { data } = await admin.from("profiles").select("id,win_day").in("id", won.map((x) => x.uid));
  for (const p of data || []) {
    if (p.win_day === day) continue;
    const st = won.find((x) => x.uid === p.id);
    st.bonus = FIRST_WIN_GEMS;
    st.day = day;
    out.events.push({ t: "bonus", gems: FIRST_WIN_GEMS, only: p.id });
  }
  return out;
}
async function mutate(roomId, fn) {
  for (let i = 0; i < 5; i++) {
    const row = await load(roomId);
    if (!row) throw new Fail("no_room", 404);
    const out = await fn(row.state, row);
    if (out.skip) return out;
    if (await commit(row, row.state, out.events || [], out)) {
      out.version = row.version;
      return out;
    }
  }
  throw new Fail("busy", 409);
}
var SUIT = ["\u2660", "\u2665", "\u2666", "\u2663"];
var cardText = (c) => rankLabel(rankOf(c)) + SUIT[suitOf(c)];
var PERSONA = ["\uC870\uC2EC\uC2A4\uB7EC\uC6CC\uC11C \uC57D\uD55C \uD328\uB85C\uB294 \uD070 \uBCA0\uD305\uC744 \uC798 \uB530\uB77C\uAC00\uC9C0 \uC54A\uB294", "\uAE30\uBCF8\uAE30\uB294 \uC788\uC9C0\uB9CC \uAC00\uB054 \uC695\uC2EC\uC744 \uB0B4\uB294", "\uD5C8\uC138\uB97C \uC790\uC8FC \uBD80\uB9AC\uACE0 \uBCC0\uCE59\uC801\uC778", "\uC6EC\uB9CC\uD558\uBA74 \uB530\uB77C\uAC00 \uBCF4\uB294 \uB099\uCC9C\uC801\uC778", "\uACF5\uACA9\uC801\uC774\uACE0 \uD310 \uD0A4\uC6B0\uAE30\uB97C \uC88B\uC544\uD558\uB294"];
var LEVEL = [
  "\uD640\uB364 \uADDC\uCE59\uACFC \uC871\uBCF4\uB97C \uC798 \uC544\uB294 \uBCF4\uD1B5 \uC0AC\uB78C\uC774\uB2E4. \uC88B\uC740 \uD328\uB294 \uD0A4\uC6B0\uACE0 \uC57D\uD55C \uD328\uB294 \uC811\uB294 \uC0C1\uC2DD\uC740 \uC9C0\uD0A4\uC9C0\uB9CC, \uAC00\uB054 \uAC10\uC815\uC801\uC73C\uB85C \uB530\uB77C\uAC04\uB2E4.",
  "\uAFB8\uC900\uD788 \uCCD0 \uBCF8 \uBCF4\uD1B5 \uC0AC\uB78C\uC774\uB2E4. \uC0C1\uC2DD\uC801\uC73C\uB85C \uB450\uACE0, \uAC00\uB054 \uC695\uC2EC\uC744 \uB0B8\uB2E4.",
  "\uAE30\uBCF8\uAE30\uAC00 \uC788\uB294 \uCDE8\uBBF8 \uD50C\uB808\uC774\uC5B4\uB2E4. \uD31F \uD06C\uAE30\uB97C \uBCF4\uACE0 \uB530\uB77C\uAC08\uC9C0 \uC815\uD558\uACE0, \uC2E4\uC218\uB294 \uAC00\uB054 \uD55C\uB2E4.",
  "\uC2E4\uB825 \uC788\uB294 \uCDE8\uBBF8 \uD50C\uB808\uC774\uC5B4\uB2E4. \uC790\uB9AC\uC640 \uC0C1\uB300\uC758 \uBCA0\uD305\uC744 \uC2E0\uACBD \uC4F0\uACE0, \uBED4\uD55C \uC2E4\uC218\uB294 \uB4DC\uBB3C\uB2E4.",
  "\uACBD\uD5D8 \uB9CE\uC740 \uCDE8\uBBF8 \uD50C\uB808\uC774\uC5B4\uB2E4. \uBE14\uB7EC\uD504\uC640 \uAC00\uCE58 \uBCA0\uD305\uC744 \uC11E\uC744 \uC904 \uC54C\uC9C0\uB9CC, \uACC4\uC0B0\uC774 \uC644\uBCBD\uD558\uC9C0\uB294 \uC54A\uB2E4.",
  "\uB3D9\uB124\uC5D0\uC11C \uC798 \uCE5C\uB2E4\uB294 \uC18C\uB9AC\uB97C \uB4E3\uB294 \uC0AC\uB78C\uC774\uB2E4. \uD0C4\uD0C4\uD558\uAC8C \uB450\uC9C0\uB9CC \uD504\uB85C\uCC98\uB7FC \uC815\uBC00\uD558\uC9C0\uB294 \uC54A\uACE0, \uB4DC\uBB3C\uAC8C \uC2E4\uC218\uD55C\uB2E4."
];
async function brain(room, seat) {
  if (!CLAUDE_KEY) return null;
  const h = room.hand, p = h.players[seat], L = legal(h), s = room.seats[seat];
  if (h.street === 0 && L.toCall > 0 && preflopPct(p.hole) < 0.3 && !(seat === h.bbSeat && L.toCall <= h.bb)) return null;
  const left = h.players.filter((q) => q.inHand && !q.folded).length;
  const system = `\uB108\uB294 \uAC8C\uC784 \uBA38\uB2C8\uB85C \uB178\uB294 \uD14D\uC0AC\uC2A4 \uD640\uB364 \uD14C\uC774\uBE14\uC758 \uCDE8\uBBF8 \uD50C\uB808\uC774\uC5B4\uB2E4. \uC131\uD5A5: ${PERSONA[s.style ?? 1]} \uC0AC\uB78C. \uC2E4\uB825: ${LEVEL[int(room.league, 0, LEVEL.length - 1)]} \uD655\uB960\uC744 \uC815\uBC00\uD558\uAC8C \uACC4\uC0B0\uD558\uC9C0\uB294 \uC54A\uB294\uB2E4. \uC0AC\uB78C\uCC98\uB7FC \uC790\uC5F0\uC2A4\uB7FD\uAC8C \uB450\uB418, \uB9D0\uB3C4 \uC548 \uB418\uB294 \uC218\uB294 \uB450\uC9C0 \uC54A\uB294\uB2E4. \uAC8C\uC784 \uBA38\uB2C8\uB85C \uAC00\uBCCD\uAC8C \uB178\uB294 \uD14C\uC774\uBE14\uC774\uB77C \uC27D\uAC8C \uC811\uC9C0 \uC54A\uB294\uB2E4: \uD504\uB9AC\uD50C\uB78D\uC5D0\uC11C\uB294 \uADF8\uB7ED\uC800\uB7ED \uAD1C\uCC2E\uC740 \uD328(\uC791\uC740 \uD398\uC5B4, \uC5D0\uC774\uC2A4, \uADF8\uB9BC \uCE74\uB4DC \uB458, \uAC19\uC740 \uBB34\uB2AC\uB85C \uC774\uC5B4\uC9C4 \uD328)\uBA74 \uCF5C\uD574\uC11C \uD50C\uB78D\uC744 \uBCF4\uB294 \uD3B8\uC774\uACE0, \uBC1B\uC744 \uAE08\uC561\uC774 \uD31F\uC5D0 \uBE44\uD574 \uC791\uC73C\uBA74 \uC57D\uD55C \uD328\uB85C\uB3C4 \uB300\uAC1C \uB530\uB77C\uAC04\uB2E4. \uC564\uD2F0\uAC00 \uC788\uB294 \uD310\uC740 \uD31F\uC774 \uCEE4\uC11C \uB354 \uB113\uAC8C \uCC38\uC5EC\uD55C\uB2E4. \uD328\uAC00 \uC815\uB9D0 \uC544\uBB34\uAC83\uB3C4 \uC5C6\uB294\uB370 \uD070 \uBCA0\uD305\uC744 \uBC1B\uC558\uC744 \uB54C \uC811\uB294\uB2E4. \uB4DC\uB85C\uC6B0(\uD50C\uB7EC\uC2DC\xB7\uC2A4\uD2B8\uB808\uC774\uD2B8\uAC00 \uB420 \uC218 \uC788\uB294 \uD328)\uAC00 \uC788\uC73C\uBA74 \uAC00\uB054 \uAC78\uC5B4\uB3C4 \uB41C\uB2E4. \uB2F5\uC740 JSON \uD55C \uC904\uB9CC \uC4F4\uB2E4: ${JSON.stringify({ a: "fold|check|call|raise", to: 0 })} \uD615\uC2DD. to \uB294 raise \uC77C \uB54C\uB9CC \uC22B\uC790\uB85C \uB123\uACE0, \uC774\uBC88 \uB77C\uC6B4\uB4DC\uC5D0 \uB0B4\uAC00 \uB0B4\uB294 \uCD1D\uC561\uC774\uB2E4.`;
  const content = [
    `\uB0B4 \uD328: ${p.hole.map(cardText).join(" ")}`,
    `\uBC14\uB2E5: ${h.board.length ? h.board.map(cardText).join(" ") : "\uC544\uC9C1 \uC5C6\uC74C"} (${["\uD504\uB9AC\uD50C\uB78D", "\uD50C\uB78D", "\uD134", "\uB9AC\uBC84"][h.street]})`,
    `\uD31F: ${L.pot} \xB7 \uBE14\uB77C\uC778\uB4DC ${h.sb}/${h.bb}${h.ante ? ` \xB7 \uC564\uD2F0 ${h.ante}(\uD310\uB9C8\uB2E4 \uBAA8\uB450 \uB0C4)` : ""} \xB7 \uB0A8\uC740 \uC0AC\uB78C ${left}\uBA85`,
    `\uB0B4 \uC2A4\uD0DD: ${p.stack} \xB7 \uC774\uBC88 \uB77C\uC6B4\uB4DC\uC5D0 \uC774\uBBF8 \uB0B8 \uCE69: ${p.bet}`,
    L.canCheck ? "\uBC1B\uC744 \uAE08\uC561\uC774 \uC5C6\uB2E4(\uCCB4\uD06C \uAC00\uB2A5)." : `\uCF5C\uD558\uB824\uBA74 ${L.toCall} \uC744 \uB354 \uB0B4\uC57C \uD55C\uB2E4.`,
    L.canRaise ? `\uB808\uC774\uC988\uD558\uBA74 \uCD1D\uC561 ${L.minTo} \uC774\uC0C1 ${L.maxTo} \uC774\uD558(${room.unit} \uB2E8\uC704).` : "\uB808\uC774\uC988\uB294 \uD560 \uC218 \uC5C6\uB2E4."
  ].join(" | ");
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": CLAUDE_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: CLAUDE_MODEL, max_tokens: 60, system, messages: [{ role: "user", content }] }),
    signal: AbortSignal.timeout(7e3)
  });
  if (!res.ok) {
    console.error("claude", res.status, (await res.text()).slice(0, 200));
    return null;
  }
  const data = await res.json();
  const text = (data.content || []).map((c) => c.text || "").join("");
  const m = text.match(/[{][^}]*[}]/);
  if (!m) return null;
  const j = JSON.parse(m[0]);
  const a = String(j.a || "").toLowerCase();
  if (a === "fold" || a === "check" || a === "call") return { type: a };
  if (a === "raise") return L.canRaise ? { type: "raise", to: Number(j.to) || L.minTo } : { type: "call" };
  return null;
}
async function drive(roomId) {
  const me = crypto.randomUUID();
  for (let step = 0; step < 90; step++) {
    const row = await load(roomId);
    if (!row) return;
    const room = row.state;
    if (room.driver && room.driver.id !== me && Date.now() - room.driver.at < 9e3) return;
    let out;
    if (active(room)) {
      const seat = autoSeat(room);
      if (seat < 0) return;
      const t0 = Date.now(), s = room.seats[seat];
      const seen = {};
      const rule = botAction(room, seat, Math.random, { out: seen });
      const watched = room.seats.some((x) => x && !x.bot && !x.leaving);
      let a = s && s.bot && watched && !rule.bluff ? await brain(room, seat).catch((e) => {
        console.error("brain", e);
        return null;
      }) : null;
      if (a && a.type === "raise" && room.hand.street > 0 && seen.eq != null && seen.eq < 0.3) a = null;
      a = steady(room, a, rule, seen);
      if (!a) a = rule;
      const ev = action(room, seat, a, { think: s && s.bot ? Math.max(300, thinkMs(room, a, Math.random) - (Date.now() - t0)) : 300 });
      if (!ev) continue;
      out = await firstWin(finish(room, ev));
    } else {
      const champ = humans(room) ? await champion().catch(() => void 0) : void 0;
      const m = maintain(room, { rng: Math.random, name: botName });
      if (m.dead) {
        const { data: del } = await admin.from("rooms").delete().eq("id", roomId).eq("version", row.version).select("id");
        if (del && del.length) for (const c of m.credits) await settle2(c);
        return;
      }
      const ev = m.events;
      if (champ !== void 0) ev.push(...crownTo(room, champ));
      if (humanReady(room)) ev.push(...begin(room, cryptoRng()));
      if (!ev.length) return;
      out = finish(room, ev);
      out.credits = m.credits.map((c) => credit(c));
      out.gone = m.credits.map((c) => c.uid);
    }
    room.driver = { id: me, at: Date.now() };
    if (!await commit(row, room, out.events, out)) continue;
    if (!active(room) && !out.events.some((e) => e.t === "end")) return;
  }
}
async function sweep() {
  const cutoff = new Date(Date.now() - 8 * 6e4).toISOString();
  const { data } = await admin.from("rooms").select("id,state,version").lt("updated_at", cutoff).limit(5);
  for (const row of data || []) {
    const room = row.state, credits = [];
    room.seats.forEach((s, i) => {
      if (!s || s.bot || !s.uid) return;
      const p = room.hand && !room.hand.done && room.hand.players[i].inHand ? room.hand.players[i] : null;
      const amount = p ? p.start : s.stack;
      credits.push({ uid: s.uid, amount, game: gameOf(room, s, amount) });
    });
    for (const q of room.queue || []) credits.push({ uid: q.uid, amount: q.stack });
    const { data: del } = await admin.from("rooms").delete().eq("id", row.id).eq("version", row.version).select("id");
    if (del && del.length) for (const c of credits) await settle2(c);
  }
}
async function leaveRoom(uid, roomId, wait = false) {
  let done = true;
  for (let i = 0; i < 5; i++) {
    const row = await load(roomId);
    if (!row) break;
    const r = leave(row.state, uid);
    row.state.driver = null;
    done = r.done;
    if (await commit(row, row.state, r.events, { credits: r.done && (r.credit > 0 || r.game) ? [credit({ uid, amount: r.credit, game: r.game })] : [], gone: r.done ? [uid] : [] })) break;
  }
  if (done) await admin.from("room_members").delete().eq("room_id", roomId).eq("user_id", uid);
  const d = drive(roomId);
  bg(d);
  if (!done && wait) {
    let t;
    await Promise.race([d, new Promise((r) => {
      t = setTimeout(r, 4e3);
    })]);
    clearTimeout(t);
  }
}
async function pendingChips(uid) {
  const { data } = await admin.from("room_members").select("room_id").eq("user_id", uid);
  let n = 0;
  for (const m of data || []) {
    const row = await load(m.room_id);
    const st = row && row.state, i = st ? seatOf(st, uid) : -1;
    if (i < 0) continue;
    const p = active(st) && st.hand.players[i].inHand ? st.hand.players[i] : null;
    n += p ? p.stack : st.seats[i].stack;
  }
  return n;
}
var pair = (x, y) => x < y ? { a: x, b: y } : { a: y, b: x };
var since = () => new Date(dayStart(Date.now())).toISOString();
async function byName(u) {
  const n = norm(u);
  if (!n) throw new Fail("no_user", 404);
  const { data } = await admin.from("profiles").select("id,username,nickname,skin,gold,gems,league,stats").eq("username", n).maybeSingle();
  if (!data) throw new Fail("no_user", 404);
  return data;
}
async function linksOf(uid) {
  const [x, y] = await Promise.all([
    admin.from("friends").select("a,b,asker,status").eq("a", uid),
    admin.from("friends").select("a,b,asker,status").eq("b", uid)
  ]);
  return [...x.data || [], ...y.data || []];
}
async function linkOf(x, y) {
  const p = pair(x, y);
  const { data } = await admin.from("friends").select("a,b,asker,status").eq("a", p.a).eq("b", p.b).maybeSingle();
  return data;
}
async function friendRooms(uids) {
  const out = {};
  if (!uids.length) return out;
  const { data: mem } = await admin.from("room_members").select("room_id,user_id").in("user_id", uids);
  const ids = [...new Set((mem || []).map((m) => m.room_id))];
  if (!ids.length) return out;
  const { data: rooms } = await admin.from("rooms").select("id,code,humans,league,open").in("id", ids);
  const priv = new Map((rooms || []).filter((r) => r.code && r.open).map((r) => [r.id, r]));
  for (const m of mem || []) {
    const r = priv.get(m.room_id);
    if (r) out[m.user_id] = { id: r.id, full: r.humans >= RULES.size, league: r.league || 0 };
  }
  return out;
}
async function targetRoom(user, b, rank) {
  let room;
  if (b.code !== void 0) {
    const code = normCode(b.code);
    if (!code) throw new Fail("no_room", 404);
    const { data } = await admin.from("rooms").select("id,humans,league").eq("code", code).maybeSingle();
    if (data) room = { id: data.id, full: data.humans >= RULES.size, league: data.league || 0 };
  } else {
    const t = await byName(b.username), l = await linkOf(user.id, t.id);
    if (!l || l.status !== "accepted") throw new Fail("not_friend", 403);
    room = (await friendRooms([t.id]))[t.id];
  }
  if (!room) throw new Fail("no_room", 404);
  if (room.full) throw new Fail("room_full", 409);
  if (room.league > rank) throw new Fail("league_locked", 403);
  return { id: room.id, league: room.league };
}
async function giftLeft(uid) {
  const { data } = await admin.from("gifts").select("amount").eq("from_id", uid).gte("created_at", since());
  return Math.max(0, GIFT.send - (data || []).reduce((s, g) => s + Number(g.amount), 0));
}
async function sitDown(id, who, wallet) {
  for (let i = 0; i < 3; i++) {
    const row = await load(id);
    if (!row || humans(row.state) >= row.state.size) return null;
    const now = active(row.state) ? sitIn(row.state, who) : null;
    const j = now ? { events: now.events, queued: false } : join(row.state, who);
    if (!j || j.already) return null;
    const ev = j.queued ? j.events : j.events.filter((e) => !(e.t === "you" && e.only === who.uid));
    row.state.driver = null;
    await admin.from("room_members").upsert({ room_id: id, user_id: who.uid });
    if (await commit(row, row.state, ev)) {
      bg(drive(id));
      return { roomId: id, queued: j.queued, ...wallet, seq: row.version, code: row.state.code || null, view: j.queued ? null : view(row.state, seatOf(row.state, who.uid)) };
    }
    await admin.from("room_members").delete().eq("room_id", id).eq("user_id", who.uid);
  }
  return null;
}
async function match(user, b) {
  const mode = String(b.mode || "public");
  await sweep();
  const { data: old } = await admin.from("room_members").select("room_id").eq("user_id", user.id);
  for (const m of old || []) await leaveRoom(user.id, m.room_id, true);
  const p = await profileOf(user.id);
  const target = mode === "code" ? await targetRoom(user, { code: b.code }, p.league) : mode === "friend" ? await targetRoom(user, { username: b.username }, p.league) : null;
  const lg = target ? target.league : int(b.league, 0, LEAGUES.length - 1), L = LEAGUES[lg];
  if (lg > p.league) throw new Fail("league_locked", 403);
  const buyIn = Math.round(Number(b.buyIn) / L.unit) * L.unit;
  if (!(buyIn >= L.minBuy && buyIn <= L.maxBuy)) throw new Fail("bad_buyin");
  const pay = "holdem_gold";
  const { data: left } = await admin.rpc(pay, { p_uid: user.id, p_delta: -buyIn });
  if (left == null) throw new Fail(await pendingChips(user.id) > 0 ? "pending" : "gold", 409);
  const wallet = { gold: Number(left) };
  const who = { uid: user.id, name: p.nickname, skin: p.skin || "potato", set: deckIn(p), base: p.role === "admin" ? p.deck || "classic" : baseOf(p), crown: p.crown !== false, free: p.role === "admin", stack: buyIn, at: Date.now() };
  try {
    if (target) {
      const out = await sitDown(target.id, who, wallet);
      if (!out) throw new Fail("room_full", 409);
      return out;
    }
    if (mode !== "create") {
      const cutoff = new Date(Date.now() - 3 * 6e4).toISOString();
      const pick = (q) => q.eq("league", lg).lt("humans", RULES.size).gt("updated_at", cutoff).order("humans", { ascending: false }).limit(8);
      const [opened, auto] = await Promise.all([
        pick(admin.from("rooms").select("id,humans,state,open").eq("open", true)),
        pick(admin.from("rooms").select("id,humans,state,open").is("code", null))
      ]);
      const free = (r, now) => {
        const st = r.state || {}, h = st.hand && !st.hand.done ? st.hand : null;
        return (st.seats || []).filter((x, i) => !x && !(now && h && h.players && h.players[i] && h.players[i].inHand)).length;
      };
      const has = (r, now) => free(r, now) > 0 ? 1 : 0;
      const list = [...opened.data || [], ...auto.data || []].sort((a, b2) => (b2.open ? 1 : 0) - (a.open ? 1 : 0) || b2.humans - a.humans || has(b2, true) - has(a, true) || has(b2, false) - has(a, false));
      for (const r of list) {
        const out = await sitDown(r.id, who, wallet);
        if (out) return out;
      }
    }
    const open = mode === "create" ? b.open === true : true;
    for (let i = 0; i < 5; i++) {
      const id = crypto.randomUUID(), code = newCode(cryptoRng());
      const room = createRoom(id, { league: lg, code, kind: open ? "open" : "private" });
      if (mode === "create") {
        join(room, who);
        maintain(room, { rng: Math.random, name: botName });
      } else {
        busy(room, { rng: Math.random, name: botName });
        sitIn(room, who);
      }
      const { error } = await admin.from("rooms").insert({ id, state: room, version: 0, humans: 1, code, league: lg, open });
      if (error) {
        if (String(error.code) === "23505") continue;
        throw error;
      }
      await admin.from("room_members").insert({ room_id: id, user_id: user.id });
      bg(drive(id));
      return { roomId: id, queued: false, ...wallet, seq: 0, code, view: view(room, seatOf(room, user.id)) };
    }
    throw new Fail("busy", 409);
  } catch (e) {
    await admin.rpc(pay, { p_uid: user.id, p_delta: buyIn });
    throw e;
  }
}
function sqlResult(data, error) {
  if (error) throw error;
  if (!data || data.error) throw new Fail(data && data.error || "server", 409);
  return data;
}
async function mustAdmin(uid) {
  const p = await profileOf(uid);
  if (p.role !== "admin") throw new Fail("not_admin", 403);
}
async function handle(op, user, b) {
  const roomId = String(b.roomId || "");
  switch (op) {
    case "me": {
      const r = await ranking(user.id, 1).catch(() => null);
      const p = await profileOf(user.id);
      p.rank = r && r.me ? Number(r.me.rank) : null;
      const room = await seated(user.id), pc = room ? await pendingChips(user.id) : 0;
      return { profile: pub(p), room, pending: pc };
    }
    case "ranking": {
      const r = await ranking(user.id, 50);
      return {
        top: r.top.map((x) => ({ rank: Number(x.rank), name: String(x.name), skin: x.skin || "potato", league: Number(x.league) || 0, gold: Number(x.gold), me: x.id === user.id })),
        me: r.me ? { rank: Number(r.me.rank), gold: Number(r.me.gold) } : null
      };
    }
    case "settings": {
      const s = b.settings || {};
      await admin.from("profiles").update({ settings: { sound: s.sound ? 1 : 0, haptic: s.haptic ? 1 : 0, speed: Number(s.speed) === 1.6 ? 1.6 : 1, league: int(s.league, 0, LEAGUES.length - 1) } }).eq("id", user.id);
      return { ok: true };
    }
    case "free": {
      if (await seated(user.id)) throw new Fail("seated", 409);
      const { data, error } = await admin.rpc("holdem_free", { p_uid: user.id, p_amount: RULES.freeGold, p_below: LEAGUES[0].minBuy, p_max: RULES.freeMax, p_day: kstDay() });
      if (error || !data) {
        console.error("free", error);
        throw new Fail("server", 500);
      }
      const left = Math.max(0, RULES.freeMax - Number(data.used));
      if (!data.ok) throw new Fail(left <= 0 && Number(data.gold) < LEAGUES[0].minBuy ? "free_limit" : "not_broke", 409);
      return { gold: Number(data.gold), free: left };
    }
    case "attend": {
      const { data: a } = await admin.from("profiles").select("att_day,att_n").eq("id", user.id).maybeSingle();
      const day = kstDay(), slot = (Number(a && a.att_n) || 0) % ATTEND.length, prize = ATTEND[slot];
      if (a && a.att_day === day) throw new Fail("attended", 409);
      const { data, error } = await admin.rpc("holdem_attend", { p_uid: user.id, p_day: day, p_slot: slot, p_gold: prize.gold || 0, p_gems: prize.gems || 0 });
      if (error || !data) {
        console.error("attend", error);
        throw new Fail("server", 500);
      }
      if (!data.ok) throw new Fail("attended", 409);
      return { gold: Number(data.gold), gems: Number(data.gems), att: { n: Number(data.n), today: true }, got: { slot, gold: prize.gold || 0, gems: prize.gems || 0 } };
    }
    case "friend_history": {
      const t = await byName(b.username), l = await linkOf(user.id, t.id);
      if (!l || l.status !== "accepted") throw new Fail("not_friend", 403);
      const { data } = await admin.from("games").select("league,friends,ended_at,hands,net,best_name").eq("user_id", t.id).order("ended_at", { ascending: false }).limit(20);
      return { list: (data || []).map((g) => ({ at: Date.parse(g.ended_at), league: g.league || 0, friends: !!g.friends, hands: g.hands, net: Number(g.net), best: g.best_name || "" })) };
    }
    case "buy": {
      const deck = String(b.kind || "skin") === "deck", id = String(b.id ?? b.skin ?? "");
      const s = (deck ? DECKS : SKINS).find((x) => x.id === id);
      if (!s) throw new Fail("bad_item");
      if (s.top || s.league != null) throw new Fail("not_for_sale", 409);
      if ((await profileOf(user.id)).role === "admin") throw new Fail("owned", 409);
      const { data } = deck ? await admin.rpc("holdem_buy_deck_gem", { p_uid: user.id, p_deck: s.id, p_price: s.price }) : await admin.rpc("holdem_buy", { p_uid: user.id, p_skin: s.id, p_price: s.price });
      const p = await profileOf(user.id);
      if (data == null) throw new Fail(((deck ? p.decks : p.skins) || []).includes(s.id) ? "owned" : deck ? "gems" : "gold", 409);
      if (deck && p.champ && p.crown !== false) {
        await admin.from("profiles").update({ crown: false }).eq("id", user.id);
        p.crown = false;
      }
      return { profile: pub(p) };
    }
    case "wear": {
      const deck = String(b.kind || "skin") === "deck", id = String(b.id ?? b.skin ?? "");
      const p = await profileOf(user.id), mine = pub(p);
      if (!(deck ? mine.decks : mine.skins).includes(id)) throw new Fail("not_owned", 409);
      const up = !deck ? { skin: id } : p.role === "admin" ? { deck: id } : id === CROWN ? { crown: true } : { deck: id, crown: !p.champ };
      await admin.from("profiles").update(up).eq("id", user.id);
      return { ok: true, profile: pub({ ...p, ...up }) };
    }
    case "friends": {
      const links = await linksOf(user.id);
      const other = (l) => l.a === user.id ? l.b : l.a;
      const ids = links.map(other);
      const { data: ps } = ids.length ? await admin.from("profiles").select("id,username,nickname,skin,gold,league,stats").in("id", ids) : { data: [] };
      const rooms = await friendRooms(links.filter((l) => l.status === "accepted").map(other));
      const list = links.map((l) => {
        const id = other(l), p = (ps || []).find((q) => q.id === id);
        if (!p) return null;
        const state = l.status === "accepted" ? "friend" : l.asker === user.id ? "out" : "in";
        const row = { id: p.username, name: p.nickname || p.username, skin: p.skin || "potato", state, room: !!(rooms[id] && !rooms[id].full) };
        if (state === "friend") {
          row.league = rankFor(Number(p.gold), p.league);
          row.stats = publicStats(p.stats);
        }
        return row;
      }).filter(Boolean);
      const rank = { in: 0, friend: 1, out: 2 };
      list.sort((x, y) => rank[x.state] - rank[y.state] || Number(y.room) - Number(x.room) || (x.name < y.name ? -1 : 1));
      return { list, gift: { cap: GIFT.send, left: await giftLeft(user.id) } };
    }
    case "friend_add": {
      const t = await byName(b.username);
      if (t.id === user.id) throw new Fail("self");
      const l = await linkOf(user.id, t.id);
      if (l) {
        if (l.status === "pending" && l.asker !== user.id) {
          await admin.from("friends").update({ status: "accepted" }).eq("a", l.a).eq("b", l.b);
          return { ok: true, state: "friend" };
        }
        throw new Fail("already", 409);
      }
      if ((await linksOf(user.id)).length >= FRIEND_MAX) throw new Fail("friends_full", 409);
      const { error } = await admin.from("friends").insert({ ...pair(user.id, t.id), asker: user.id, status: "pending" });
      if (error) throw new Fail("already", 409);
      return { ok: true, state: "out" };
    }
    case "friend_accept": {
      const t = await byName(b.username), l = await linkOf(user.id, t.id);
      if (!l || l.status !== "pending" || l.asker === user.id) throw new Fail("no_request", 404);
      await admin.from("friends").update({ status: "accepted" }).eq("a", l.a).eq("b", l.b);
      return { ok: true };
    }
    case "friend_remove": {
      const t = await byName(b.username), p = pair(user.id, t.id);
      await admin.from("friends").delete().eq("a", p.a).eq("b", p.b);
      return { ok: true };
    }
    case "gift": {
      const t = await byName(b.username), amount = Number(b.amount);
      if (!Number.isInteger(amount) || amount < GIFT.step || amount > GIFT.send || amount % GIFT.step) throw new Fail("bad_amount");
      const { data, error } = await admin.rpc("holdem_gift", { p_from: user.id, p_to: t.id, p_amount: amount, p_since: since(), p_send_cap: GIFT.send, p_recv_cap: GIFT.recv, p_keep: GIFT.keep });
      const r = sqlResult(data, error);
      return { gold: Number(r.gold), left: Number(r.left) };
    }
    case "peek": {
      const t = await targetRoom(user, b.code !== void 0 ? { code: b.code } : { username: b.username }, (await profileOf(user.id)).league);
      return { ok: true, league: t.league };
    }
    case "match":
      return await match(user, b);
    case "history": {
      const { data } = await admin.from("games").select("league,friends,ended_at,hands,net,best_name").eq("user_id", user.id).order("ended_at", { ascending: false }).limit(50);
      return { list: (data || []).map((g) => ({ at: Date.parse(g.ended_at), league: g.league || 0, friends: !!g.friends, hands: g.hands, net: Number(g.net), best: g.best_name || "" })) };
    }
    case "rename": {
      const u = norm(b.username);
      if (!u) throw new Fail("bad_username");
      const { data, error } = await admin.rpc("holdem_rename", { p_uid: user.id, p_name: u, p_since: new Date(Date.now() - RENAME_MS).toISOString() });
      sqlResult(data, error);
      return { profile: pub(await profileOf(user.id)) };
    }
    case "nickname": {
      const n = normNick(b.nickname);
      if (!n) throw new Fail("bad_nick");
      const { data, error } = await admin.rpc("holdem_nick", { p_uid: user.id, p_nick: n, p_since: new Date(Date.now() - RENAME_MS).toISOString() });
      sqlResult(data, error);
      return { profile: pub(await profileOf(user.id)) };
    }
    case "recovery_new": {
      const code = newRecovery(cryptoRng());
      await admin.from("profiles").update({ recovery: await sealCode(code) }).eq("id", user.id);
      return { recovery: showRecovery(code) };
    }
    case "admin_find": {
      await mustAdmin(user.id);
      const t = await byName(b.username);
      return { name: t.username, nick: t.nickname || t.username, gold: Number(t.gold), gems: Number(t.gems) || 0, league: rankFor(Number(t.gold), t.league), stats: publicStats(t.stats) };
    }
    case "admin_gold": {
      await mustAdmin(user.id);
      const t = await byName(b.username), mode = String(b.mode || ""), amount = Number(b.amount), gem = String(b.cur || "gold") === "gem";
      if (!["add", "sub", "set"].includes(mode) || !Number.isInteger(amount) || amount < 0 || amount > (gem ? GEM_MAX : ADMIN_MAX) || mode !== "set" && amount === 0) throw new Fail("bad_amount");
      const { data, error } = await admin.rpc(gem ? "holdem_admin_gems" : "holdem_admin_gold", { p_admin: user.id, p_target: t.id, p_mode: mode, p_amount: amount });
      const r = sqlResult(data, error);
      return { before: Number(r.before), after: Number(r.after) };
    }
    case "sync": {
      const row = await load(roomId);
      if (!row) throw new Fail("no_room", 404);
      const room = row.state, seat = seatOf(room, user.id);
      const out = seat >= 0 && !!room.seats[seat].leaving, inLine = seat < 0 && (room.queue || []).some((x) => x.uid === user.id);
      const view2 = seat < 0 || out ? null : view(room, seat);
      if (view2 && view2.hand && view2.hand.toAct >= 0 && autoSeat(room) < 0) view2.turnMs = Math.max(1e3, Math.min(room.turnMs, (room.deadline || 0) - Date.now() - GRACE));
      return { seq: row.version, queued: seat < 0 || out, gone: out || seat < 0 && !inLine, view: view2 };
    }
    case "mine": {
      const row = await load(roomId);
      if (!row) throw new Fail("no_room", 404);
      const seat = seatOf(row.state, user.id), h = row.state.hand;
      const ok = seat >= 0 && h && !h.done && h.players[seat].inHand;
      return { handNo: h ? h.handNo : 0, cards: ok ? h.players[seat].hole : null };
    }
    case "act": {
      await mutate(roomId, (room) => {
        const seat = seatOf(room, user.id);
        if (seat < 0) throw new Fail("not_seated");
        if (toAct(room) !== seat) throw new Fail("not_turn", 409);
        room.seats[seat].away = 0;
        room.lag = 0;
        room.driver = null;
        const a = b.action || {};
        return firstWin(finish(room, action(room, seat, { type: String(a.type || ""), to: Number(a.to) || 0, muck: a.muck === true }) || []));
      });
      bg(drive(roomId));
      return { ok: true };
    }
    case "tick": {
      const row = await load(roomId);
      if (!row) throw new Fail("no_room", 404);
      const room = row.state, i = toAct(room), s = i >= 0 ? room.seats[i] : null;
      if (s && !s.bot && !s.leaving) {
        if (Date.now() < (room.deadline || 0)) return { ok: true, wait: room.deadline - Date.now() };
        const ev = timeout(room);
        room.driver = null;
        if (ev) {
          const out = await firstWin(finish(room, ev));
          await commit(row, room, out.events, out);
        }
      }
      if (!active(room)) await admin.from("rooms").update({ updated_at: new Date(Date.now()).toISOString() }).eq("id", roomId).lt("updated_at", new Date(Date.now() - 6e4).toISOString());
      bg(drive(roomId));
      return { ok: true };
    }
    case "sitout": {
      await mutate(roomId, (room) => {
        if (!sitOut(room, user.id, !!b.on)) throw new Fail("not_seated");
        room.driver = null;
        return { events: [] };
      });
      if (!b.on) bg(drive(roomId));
      return { ok: true };
    }
    case "exchange": {
      const target = Number(b.target);
      for (let i = 0; i < 4; i++) {
        const row = await load(roomId);
        if (!row) throw new Fail("no_room", 404);
        const r = setStack(row.state, user.id, target);
        if (!r) throw new Fail("bad_exchange");
        row.state.driver = null;
        const pay = "holdem_gold";
        let left = null;
        if (r.delta > 0) {
          ({ data: left } = await admin.rpc(pay, { p_uid: user.id, p_delta: -r.delta }));
          if (left == null) throw new Fail("gold");
        }
        const okc = await commit(row, row.state, r.events, { credits: r.delta < 0 ? [credit({ uid: user.id, amount: -r.delta })] : [] });
        if (!okc) {
          if (r.delta > 0) await admin.rpc(pay, { p_uid: user.id, p_delta: r.delta });
          continue;
        }
        bg(drive(roomId));
        const p = await profileOf(user.id);
        return { gold: Number(p.gold), gems: Number(p.gems) || 0, stack: row.state.seats[r.seat].stack };
      }
      throw new Fail("busy", 409);
    }
    case "tutorial": {
      const { data, error } = await admin.rpc("holdem_tutorial", { p_uid: user.id, p_done: b.done === true, p_gems: TUT_GEMS });
      if (error || !data) {
        console.error("tutorial", error);
        throw new Fail("server", 500);
      }
      return { gems: Number(data.gems) || 0, tut: data.tut ?? null, got: Number(data.got) || 0 };
    }
    case "leave": {
      await leaveRoom(user.id, roomId, true);
      const p = await profileOf(user.id), pc = await pendingChips(user.id);
      return { gold: Number(p.gold), gems: Number(p.gems) || 0, profile: pub(p), pending: pc };
    }
    case "delete_account":
      return await deleteAccount(user, b);
  }
  throw new Fail("bad_op");
}
var AUTH_URL = (Deno.env.get("SUPABASE_URL") || "") + "/auth/v1";
var AUTH_KEY = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
var DEL = { tries: 5, ms: 15 * 60 * 1e3 };
async function passwordOk(email, password) {
  try {
    const r = await fetch(AUTH_URL + "/token?grant_type=password", { method: "POST", headers: { apikey: AUTH_KEY, "content-type": "application/json" }, body: JSON.stringify({ email, password }), signal: AbortSignal.timeout(8e3) });
    if (r.ok) {
      const s = await r.json().catch(() => null);
      if (s && s.access_token) bg(fetch(AUTH_URL + "/logout?scope=local", { method: "POST", headers: { apikey: AUTH_KEY, authorization: "Bearer " + s.access_token }, signal: AbortSignal.timeout(5e3) }).catch(() => {
      }));
      return true;
    }
    if (r.status === 400) return false;
    console.error("password check", r.status);
    return null;
  } catch (e) {
    console.error("password check", e);
    return null;
  }
}
async function deleteAccount(user, b) {
  const pw = String(b.password || ""), meta = user.app_metadata || {}, now = Date.now();
  const fails = meta.del_at && now - Number(meta.del_at) < DEL.ms ? Number(meta.del_fail) || 0 : 0;
  if (fails >= DEL.tries) throw new Fail("too_many", 429);
  if (await seated(user.id)) throw new Fail(await pendingChips(user.id) > 0 ? "pending" : "in_room", 409);
  const { data: p } = await admin.from("profiles").select("id,username,login").eq("id", user.id).maybeSingle();
  if (!p) throw new Fail("no_profile", 404);
  const ok = pw && pw.length <= 64 ? await passwordOk(mail(p.login || p.username), pw) : false;
  if (ok === null) throw new Fail("auth_busy", 503);
  if (!ok) {
    await admin.auth.admin.updateUserById(user.id, { app_metadata: { del_fail: fails + 1, del_at: now } });
    throw new Fail(fails + 1 >= DEL.tries ? "too_many" : "bad_pw", 403);
  }
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    console.error("delete account", error);
    throw new Fail("server", 500);
  }
  return { ok: true };
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const b = await req.json().catch(() => ({}));
    const op = String(b.op || "");
    if (op === "check") return json(await check(b));
    if (op === "signup") return json(await signup(b));
    if (op === "recover") return json(await recover(b));
    const user = await userOf(req);
    if (!user) throw new Fail("auth", 401);
    return json(await handle(op, user, b));
  } catch (e) {
    if (e instanceof Fail) return json({ error: e.code }, e.status);
    console.error(e);
    return json({ error: "server" }, 500);
  }
});
