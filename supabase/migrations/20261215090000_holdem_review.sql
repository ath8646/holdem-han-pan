-- 2026-12-15 리뷰 뒤 정리
-- · 자수정 리그(Geode·Cathedral·Empyrean)와 「처음부터 다시」를 뺀다 (테이블은 서버 함수가 더는 만들지 않는다)
-- · 하루(한국 시간)의 첫 승리에 자수정을 준다: win_day 에 받은 날을 적어 하루에 한 번만
-- · 닉네임: 아이디와 따로 정한다. 다른 사람의 닉네임·아이디와 겹치지 않고, 7일에 한 번 바꾼다(nick_at)
-- · 비밀번호 복구 코드: 'salt$sha256' 로만 남긴다 (코드 자체는 저장하지 않는다)

alter table public.profiles
  add column win_day date,
  add column nick_at timestamptz,
  add column recovery text;

create unique index profiles_nickname_lower on public.profiles (lower(nickname));

-- 테이블 저장: 전적을 더할 때 하루 첫 승리의 자수정도 함께 준다 (서버가 bonus·day 를 붙인 줄만, 그날 아직 안 받았을 때만)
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
    if coalesce((e->>'bonus')::bigint, 0) > 0 and (e->>'day') is not null then
      update public.profiles set gems = gems + least((e->>'bonus')::bigint, 1000), win_day = (e->>'day')::date
       where id = (e->>'uid')::uuid and win_day is distinct from (e->>'day')::date;
    end if;
  end loop;
  return v;
end;
$$;

-- 닉네임이나 아이디로 이미 쓰이는지 (가입할 때 닉네임과 아이디를 확인한다)
create function public.holdem_name_taken(p_name text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  if coalesce((select auth.role()), '') <> 'service_role' then
    raise exception 'forbidden';
  end if;
  return exists (select 1 from public.profiles where lower(nickname) = lower(p_name) or lower(username) = lower(p_name));
end;
$$;

-- 닉네임 바꾸기: 한글·영문·숫자 2~8자, 테이블에 앉아 있지 않을 때, 7일에 한 번(p_since 뒤에 바꾼 적이 없을 때), 남의 닉네임·아이디와 겹치지 않게
create function public.holdem_nick(p_uid uuid, p_nick text, p_since timestamptz) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  cur text;
  last_at timestamptz;
begin
  if coalesce((select auth.role()), '') <> 'service_role' then
    raise exception 'forbidden';
  end if;
  if p_nick is null or p_nick !~ '^[가-힣a-zA-Z0-9]{2,8}$' then
    return jsonb_build_object('error', 'bad_nick');
  end if;
  select nickname, nick_at into cur, last_at from public.profiles where id = p_uid for update;
  if cur is null then
    return jsonb_build_object('error', 'no_user');
  end if;
  if cur = p_nick then
    return jsonb_build_object('error', 'same_nick');
  end if;
  if exists (select 1 from public.room_members where user_id = p_uid) then
    return jsonb_build_object('error', 'in_room');
  end if;
  if last_at is not null and last_at > p_since then
    return jsonb_build_object('error', 'nick_wait');
  end if;
  if exists (select 1 from public.profiles where id <> p_uid and (lower(nickname) = lower(p_nick) or lower(username) = lower(p_nick))) then
    return jsonb_build_object('error', 'nick_taken');
  end if;
  begin
    update public.profiles set nickname = p_nick, nick_at = now() where id = p_uid;
  exception when unique_violation then
    return jsonb_build_object('error', 'nick_taken');
  end;
  return jsonb_build_object('ok', true, 'nick', p_nick);
end;
$$;

-- 아이디 바꾸기: 닉네임을 따로 정한 사람은 닉네임을 그대로 두고, 아이디가 곧 닉네임이던 사람은 함께 바꾼다.
-- 남의 닉네임과 같은 아이디도 안 된다 (친구를 아이디로 찾을 때 헷갈리지 않게)
create or replace function public.holdem_rename(p_uid uuid, p_name text, p_since timestamptz) returns jsonb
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
  if exists (select 1 from public.profiles where id <> p_uid and lower(nickname) = lower(p_name)) then
    return jsonb_build_object('error', 'taken');
  end if;
  begin
    update public.profiles set login = coalesce(login, cur), username = p_name,
           nickname = case when nickname = cur then p_name else nickname end, renamed_at = now()
     where id = p_uid;
  exception when unique_violation then
    return jsonb_build_object('error', 'taken');
  end;
  return jsonb_build_object('ok', true, 'name', p_name);
end;
$$;

drop function if exists public.holdem_reset(uuid, bigint, timestamptz);

revoke execute on function public.holdem_name_taken(text) from public, anon, authenticated;
revoke execute on function public.holdem_nick(uuid, text, timestamptz) from public, anon, authenticated;
grant execute on function public.holdem_name_taken(text) to service_role;
grant execute on function public.holdem_nick(uuid, text, timestamptz) to service_role;
