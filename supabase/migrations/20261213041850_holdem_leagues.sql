-- 리그, 세트(카드 + 칩 + 효과), 경기 기록, 아이디 바꾸기, 처음부터 다시, 개발자 도구(골드 조절)

-- 계정: 가장 높이 올라간 리그, 역할, 로그인용 내부 주소(아이디를 바꿔도 그대로, 이 칸이 비어 있던 예전 계정은 아이디가 곧 로그인 주소),
-- 세트(deck = 지금 낀 세트, decks = 가진 세트), 처음부터 다시 한 시각(reset_at — 그 전의 경기 기록은 보여 주지 않는다)
alter table public.profiles
  add column league int not null default 0 check (league between 0 and 5),
  add column role text not null default 'player' check (role in ('player', 'admin')),
  add column login text,
  add column renamed_at timestamptz,
  add column reset_at timestamptz,
  add column deck text not null default 'classic',
  add column decks jsonb not null default '["classic"]'::jsonb;
create unique index profiles_login_idx on public.profiles (login);
alter table public.profiles alter column gold set default 100000;
alter table public.profiles alter column settings set default '{"sound":1,"haptic":1,"speed":1,"league":0}'::jsonb;

-- 테이블마다 리그가 있다 (같은 리그끼리만 만난다)
alter table public.rooms add column league int not null default 0;
create index rooms_league_idx on public.rooms (league, humans, updated_at);

-- 경기 기록: 자리에 앉았다가 일어날 때마다 한 줄 (한 판이라도 했을 때만)
create table public.games (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  league int not null default 0,
  friends boolean not null default false,
  started_at timestamptz not null default now(),
  ended_at timestamptz not null default now(),
  hands int not null default 0,
  wins int not null default 0,
  net bigint not null default 0,
  big bigint not null default 0,
  best_name text not null default ''
);
alter table public.games enable row level security;
create policy "read own games" on public.games for select to authenticated using ((select auth.uid()) = user_id);
create index games_user_idx on public.games (user_id, ended_at desc);

-- 개발자 계정이 골드를 바꾼 기록. 정책을 두지 않는다: 서버(service role)만 읽고 쓴다.
create table public.admin_log (
  id bigint generated always as identity primary key,
  admin_id uuid not null,
  target_id uuid not null,
  action text not null,
  amount bigint not null,
  gold_before bigint not null,
  gold_after bigint not null,
  created_at timestamptz not null default now()
);
alter table public.admin_log enable row level security;

-- 경기 기록 한 줄을 넣는다 (다른 함수 안에서만 쓴다)
create function public.holdem_game(p_uid uuid, p_game jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce((select auth.role()), '') <> 'service_role' then
    raise exception 'forbidden';
  end if;
  if p_game is null or jsonb_typeof(p_game) <> 'object' or coalesce((p_game->>'hands')::int, 0) <= 0 then
    return;
  end if;
  insert into public.games (user_id, league, friends, started_at, hands, wins, net, big, best_name)
  values (
    p_uid,
    least(greatest(coalesce((p_game->>'league')::int, 0), 0), 5),
    coalesce((p_game->>'friends')::boolean, false),
    case when coalesce((p_game->>'at')::double precision, 0) > 0 then to_timestamp((p_game->>'at')::double precision / 1000) else now() end,
    (p_game->>'hands')::int,
    coalesce((p_game->>'wins')::int, 0),
    coalesce((p_game->>'net')::bigint, 0),
    coalesce((p_game->>'big')::bigint, 0),
    coalesce(p_game->>'bestName', '')
  );
end;
$$;

-- 테이블 변경 한 번을 한 트랜잭션으로 (앞의 것을 바꾼다): 정산(p_credits)에 game 이 붙어 있으면 경기 기록도 남긴다.
create or replace function public.holdem_commit(
  p_room uuid, p_version bigint, p_state jsonb, p_humans int,
  p_events jsonb, p_credits jsonb, p_stats jsonb
) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  v bigint;
  e jsonb;
begin
  if coalesce((select auth.role()), '') <> 'service_role' then
    raise exception 'forbidden';
  end if;
  update public.rooms set state = p_state, version = version + 1, humans = p_humans, updated_at = now()
   where id = p_room and version = p_version
   returning version into v;
  if v is null then
    return null;
  end if;
  for e in select value from jsonb_array_elements(coalesce(p_events, '[]'::jsonb)) loop
    insert into public.room_events (room_id, seq, user_id, events)
    values (p_room, v, nullif(e->>'to', '')::uuid, e->'events');
  end loop;
  for e in select value from jsonb_array_elements(coalesce(p_credits, '[]'::jsonb)) loop
    if coalesce((e->>'amount')::bigint, 0) > 0 then
      update public.profiles set gold = gold + (e->>'amount')::bigint where id = (e->>'uid')::uuid;
    end if;
    if e ? 'game' then
      perform public.holdem_game((e->>'uid')::uuid, e->'game');
    end if;
  end loop;
  for e in select value from jsonb_array_elements(coalesce(p_stats, '[]'::jsonb)) loop
    update public.profiles set stats = jsonb_build_object(
      'hands', coalesce((stats->>'hands')::bigint, 0) + 1,
      'wins', coalesce((stats->>'wins')::bigint, 0) + case when (e->>'net')::bigint > 0 then 1 else 0 end,
      'big', greatest(coalesce((stats->>'big')::bigint, 0), (e->>'won')::bigint),
      'best', greatest(coalesce((stats->>'best')::bigint, 0), (e->>'score')::bigint),
      'bestName', case when (e->>'score')::bigint > coalesce((stats->>'best')::bigint, 0) then e->>'name' else coalesce(stats->>'bestName', '') end
    ) where id = (e->>'uid')::uuid;
  end loop;
  return v;
end;
$$;

-- 테이블이 닫힐 때의 정산: 칩을 골드로 돌려주고 경기 기록을 남긴다.
create function public.holdem_settle(p_uid uuid, p_amount bigint, p_game jsonb) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  g bigint;
begin
  if coalesce((select auth.role()), '') <> 'service_role' then
    raise exception 'forbidden';
  end if;
  update public.profiles set gold = gold + greatest(coalesce(p_amount, 0), 0) where id = p_uid returning gold into g;
  if g is not null then
    perform public.holdem_game(p_uid, p_game);
  end if;
  return g;
end;
$$;

-- 세트 사기: 골드가 충분하고 아직 없는 세트일 때만 값을 치르고, 가진 목록에 넣고, 바로 쓴다. 안 되면 null.
create function public.holdem_buy_deck(p_uid uuid, p_deck text, p_price bigint) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  g bigint;
begin
  if coalesce((select auth.role()), '') <> 'service_role' then
    raise exception 'forbidden';
  end if;
  update public.profiles
     set gold = gold - p_price, decks = decks || to_jsonb(p_deck), deck = p_deck
   where id = p_uid and p_price >= 0 and gold >= p_price and not (decks ? p_deck)
   returning gold into g;
  return g;
end;
$$;

-- 아이디 바꾸기: 아직 아무도 쓰지 않는 아이디로만, p_since 뒤에 바꾼 적이 없을 때만, 테이블에 앉아 있지 않을 때만.
create function public.holdem_rename(p_uid uuid, p_name text, p_since timestamptz) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  cur text;
  last_at timestamptz;
begin
  if coalesce((select auth.role()), '') <> 'service_role' then
    raise exception 'forbidden';
  end if;
  if p_name is null or p_name !~ '^[a-z0-9_]{3,16}$' then
    return jsonb_build_object('error', 'bad_username');
  end if;
  select username, renamed_at into cur, last_at from public.profiles where id = p_uid for update;
  if cur is null then
    return jsonb_build_object('error', 'no_user');
  end if;
  if cur = p_name then
    return jsonb_build_object('error', 'same');
  end if;
  if exists (select 1 from public.room_members where user_id = p_uid) then
    return jsonb_build_object('error', 'in_room');
  end if;
  if last_at is not null and last_at > p_since then
    return jsonb_build_object('error', 'rename_wait');
  end if;
  begin
    update public.profiles set login = coalesce(login, cur), username = p_name, nickname = p_name, renamed_at = now() where id = p_uid;
  exception when unique_violation then
    return jsonb_build_object('error', 'taken');
  end;
  return jsonb_build_object('ok', true, 'name', p_name);
end;
$$;

-- 처음부터 다시: 골드를 처음 값으로, 전적·리그를 처음으로 돌리고, 그 전의 경기 기록은 더 보여 주지 않는다(reset_at).
-- 캐릭터·세트·친구는 그대로 둔다. p_since 뒤에 한 적이 없을 때만, 테이블에 앉아 있지 않을 때만.
create function public.holdem_reset(p_uid uuid, p_gold bigint, p_since timestamptz) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  last_at timestamptz;
  found boolean;
begin
  if coalesce((select auth.role()), '') <> 'service_role' then
    raise exception 'forbidden';
  end if;
  select true, reset_at into found, last_at from public.profiles where id = p_uid for update;
  if found is not true then
    return jsonb_build_object('error', 'no_user');
  end if;
  if exists (select 1 from public.room_members where user_id = p_uid) then
    return jsonb_build_object('error', 'in_room');
  end if;
  if last_at is not null and last_at > p_since then
    return jsonb_build_object('error', 'reset_wait');
  end if;
  update public.profiles
     set gold = greatest(coalesce(p_gold, 0), 0),
         stats = '{"hands":0,"wins":0,"big":0,"best":0,"bestName":""}'::jsonb,
         league = 0,
         settings = settings || '{"league":0}'::jsonb,
         reset_at = now()
   where id = p_uid;
  return jsonb_build_object('ok', true);
end;
$$;

-- 개발자 도구: 플레이어의 골드를 더하거나(add) 빼거나(sub) 정한다(set). 부른 사람이 개발자 계정일 때만, 바꾼 내용은 기록으로 남는다.
create function public.holdem_admin_gold(p_admin uuid, p_target uuid, p_mode text, p_amount bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  g0 bigint;
  g1 bigint;
begin
  if coalesce((select auth.role()), '') <> 'service_role' then
    raise exception 'forbidden';
  end if;
  if not exists (select 1 from public.profiles where id = p_admin and role = 'admin') then
    return jsonb_build_object('error', 'not_admin');
  end if;
  if p_amount is null or p_amount < 0 or p_amount > 1000000000000 or p_mode not in ('add', 'sub', 'set') then
    return jsonb_build_object('error', 'bad_amount');
  end if;
  select gold into g0 from public.profiles where id = p_target for update;
  if g0 is null then
    return jsonb_build_object('error', 'no_user');
  end if;
  g1 := case p_mode when 'add' then g0 + p_amount when 'sub' then greatest(g0 - p_amount, 0) else p_amount end;
  g1 := least(g1, 1000000000000);
  update public.profiles set gold = g1 where id = p_target;
  insert into public.admin_log (admin_id, target_id, action, amount, gold_before, gold_after)
  values (p_admin, p_target, p_mode, p_amount, g0, g1);
  return jsonb_build_object('ok', true, 'before', g0, 'after', g1);
end;
$$;

revoke execute on function public.holdem_game(uuid, jsonb) from public, anon, authenticated;
revoke execute on function public.holdem_settle(uuid, bigint, jsonb) from public, anon, authenticated;
revoke execute on function public.holdem_buy_deck(uuid, text, bigint) from public, anon, authenticated;
revoke execute on function public.holdem_rename(uuid, text, timestamptz) from public, anon, authenticated;
revoke execute on function public.holdem_reset(uuid, bigint, timestamptz) from public, anon, authenticated;
revoke execute on function public.holdem_admin_gold(uuid, uuid, text, bigint) from public, anon, authenticated;
grant execute on function public.holdem_game(uuid, jsonb) to service_role;
grant execute on function public.holdem_settle(uuid, bigint, jsonb) to service_role;
grant execute on function public.holdem_buy_deck(uuid, text, bigint) to service_role;
grant execute on function public.holdem_rename(uuid, text, timestamptz) to service_role;
grant execute on function public.holdem_reset(uuid, bigint, timestamptz) to service_role;
grant execute on function public.holdem_admin_gold(uuid, uuid, text, bigint) to service_role;
