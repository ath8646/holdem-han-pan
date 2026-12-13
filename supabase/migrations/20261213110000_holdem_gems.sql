-- 자수정: 새 자원.
--  · 리그(골드 리그 0~7)에 처음 오를 때마다 받는다. gem_league = 자수정을 받은 가장 높은 리그. 처음부터 다시 해서 리그가 0 으로 돌아가도
--    gem_league 는 그대로라서 다시 올라도 두 번 받지 않는다. 이 마이그레이션 전에 이미 오른 리그의 몫은 다음 접속 때 한 번 받는다.
--  · 세트는 이제 자수정으로 산다 (이미 산 세트는 그대로).
--  · 자수정 리그(리그 번호 8~10)에서는 자수정을 칩으로 바꿔 앉고, 일어나면 칩이 자수정으로 돌아온다.

alter table public.profiles
  add column gems bigint not null default 0 check (gems >= 0),
  add column gem_league int not null default 0 check (gem_league between 0 and 7);

-- 경기 기록에 자수정 리그(8~10)도 적는다 (앞의 것을 바꾼다)
create or replace function public.holdem_game(p_uid uuid, p_game jsonb) returns void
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
    least(greatest(coalesce((p_game->>'league')::int, 0), 0), 10),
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

-- 자수정 증감 (holdem_gold 와 같다). 모자라면 아무것도 바꾸지 않고 null.
create function public.holdem_gems(p_uid uuid, p_delta bigint) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  g bigint;
begin
  if coalesce((select auth.role()), '') <> 'service_role' then
    raise exception 'forbidden';
  end if;
  update public.profiles set gems = gems + p_delta where id = p_uid and gems + p_delta >= 0 returning gems into g;
  return g;
end;
$$;

-- 리그에 오른다: league 를 p_rank 까지 올리고(내리지는 않는다), 아직 자수정을 받지 않은 리그(gem_league 다음 ~ p_rank)의 몫을 더한다.
-- p_rewards[k] = 리그 k 에 처음 오를 때 받는 자수정. 한 줄을 잠그고 셈하므로 두 번 불려도 두 번 받지 않는다.
create function public.holdem_rank(p_uid uuid, p_rank int, p_rewards jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  r int := least(greatest(coalesce(p_rank, 0), 0), 7);
  gl int;
  l int;
  g bigint;
  got bigint := 0;
  k int;
begin
  if coalesce((select auth.role()), '') <> 'service_role' then
    raise exception 'forbidden';
  end if;
  select gem_league into gl from public.profiles where id = p_uid for update;
  if gl is null then
    return null;
  end if;
  if r > gl then
    for k in gl + 1 .. r loop
      got := got + greatest(coalesce((p_rewards->>k)::bigint, 0), 0);
    end loop;
  end if;
  update public.profiles
     set league = greatest(league, r), gem_league = greatest(gem_league, r), gems = gems + got
   where id = p_uid
   returning league, gems into l, g;
  return jsonb_build_object('league', l, 'gems', g, 'got', got);
end;
$$;

-- 테이블 변경 한 번을 한 트랜잭션으로 (앞의 것을 바꾼다): 정산(p_credits)의 cur 이 'gem' 이면(자수정 리그) 자수정으로 돌려준다.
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
      if e->>'cur' = 'gem' then
        update public.profiles set gems = gems + (e->>'amount')::bigint where id = (e->>'uid')::uuid;
      else
        update public.profiles set gold = gold + (e->>'amount')::bigint where id = (e->>'uid')::uuid;
      end if;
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

-- 테이블이 닫힐 때의 정산 (돈의 종류를 함께 받는다: 'gem' 이면 자수정, 아니면 골드) + 경기 기록
create function public.holdem_settle_cur(p_uid uuid, p_amount bigint, p_game jsonb, p_cur text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  g bigint;
begin
  if coalesce((select auth.role()), '') <> 'service_role' then
    raise exception 'forbidden';
  end if;
  if p_cur = 'gem' then
    update public.profiles set gems = gems + greatest(coalesce(p_amount, 0), 0) where id = p_uid returning gems into g;
  else
    update public.profiles set gold = gold + greatest(coalesce(p_amount, 0), 0) where id = p_uid returning gold into g;
  end if;
  if g is not null then
    perform public.holdem_game(p_uid, p_game);
  end if;
  return g;
end;
$$;

-- 세트 사기 (자수정으로): 자수정이 충분하고 아직 없는 세트일 때만 값을 치르고, 가진 목록에 넣고, 바로 쓴다. 안 되면 null.
create function public.holdem_buy_deck_gem(p_uid uuid, p_deck text, p_price bigint) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  g bigint;
begin
  if coalesce((select auth.role()), '') <> 'service_role' then
    raise exception 'forbidden';
  end if;
  update public.profiles
     set gems = gems - p_price, decks = decks || to_jsonb(p_deck), deck = p_deck
   where id = p_uid and p_price >= 0 and gems >= p_price and not (decks ? p_deck)
   returning gems into g;
  return g;
end;
$$;

-- 개발자 도구: 플레이어의 자수정을 더하거나(add) 빼거나(sub) 정한다(set). 개발자 계정만, 바꾼 내용은 기록으로 남는다 (action 앞에 gems_).
create function public.holdem_admin_gems(p_admin uuid, p_target uuid, p_mode text, p_amount bigint) returns jsonb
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
  if p_amount is null or p_amount < 0 or p_amount > 1000000000 or p_mode not in ('add', 'sub', 'set') then
    return jsonb_build_object('error', 'bad_amount');
  end if;
  select gems into g0 from public.profiles where id = p_target for update;
  if g0 is null then
    return jsonb_build_object('error', 'no_user');
  end if;
  g1 := case p_mode when 'add' then g0 + p_amount when 'sub' then greatest(g0 - p_amount, 0) else p_amount end;
  g1 := least(g1, 1000000000);
  update public.profiles set gems = g1 where id = p_target;
  insert into public.admin_log (admin_id, target_id, action, amount, gold_before, gold_after)
  values (p_admin, p_target, 'gems_' || p_mode, p_amount, g0, g1);
  return jsonb_build_object('ok', true, 'before', g0, 'after', g1);
end;
$$;

revoke execute on function public.holdem_gems(uuid, bigint) from public, anon, authenticated;
revoke execute on function public.holdem_rank(uuid, int, jsonb) from public, anon, authenticated;
revoke execute on function public.holdem_settle_cur(uuid, bigint, jsonb, text) from public, anon, authenticated;
revoke execute on function public.holdem_buy_deck_gem(uuid, text, bigint) from public, anon, authenticated;
revoke execute on function public.holdem_admin_gems(uuid, uuid, text, bigint) from public, anon, authenticated;
grant execute on function public.holdem_gems(uuid, bigint) to service_role;
grant execute on function public.holdem_rank(uuid, int, jsonb) to service_role;
grant execute on function public.holdem_settle_cur(uuid, bigint, jsonb, text) to service_role;
grant execute on function public.holdem_buy_deck_gem(uuid, text, bigint) to service_role;
grant execute on function public.holdem_admin_gems(uuid, uuid, text, bigint) to service_role;
