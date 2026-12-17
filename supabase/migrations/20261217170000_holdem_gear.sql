-- 캐릭터 꾸미기 (모자 · 안경 · 목 장식). 목록 · 칸 · 값은 서버 코드(src/core/gear.js)에 있다.

-- gear: 지금 쓰고 있는 꾸미기 { head, face, neck } (칸마다 하나, 안 쓰는 칸은 열쇠가 없다)
-- gears: 산 꾸미기 목록. 한 번 사면 어느 캐릭터에나 쓴다.
alter table public.profiles
  add column if not exists gear jsonb not null default '{}'::jsonb,
  add column if not exists gears jsonb not null default '[]'::jsonb;

-- 꾸미기 사기: 자수정을 내고, 가진 목록에 더하고, 바로 쓴다. 한 문장이라 두 번 눌러도 한 번만 산다.
-- 자수정이 모자라거나 이미 가졌으면 null. 꾸미기 이름 · 칸 · 값은 서버가 목록에서 읽어 넘긴다.
create or replace function public.holdem_buy_gear(p_uid uuid, p_id text, p_slot text, p_price bigint) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  g bigint;
begin
  if coalesce((select auth.role()), '') <> 'service_role' then
    raise exception 'forbidden';
  end if;
  if p_slot is null or p_slot not in ('head', 'face', 'neck') or coalesce(p_id, '') = '' then
    return null;
  end if;
  update public.profiles
     set gems = gems - p_price, gears = gears || to_jsonb(p_id), gear = gear || jsonb_build_object(p_slot, p_id)
   where id = p_uid and p_price >= 0 and gems >= p_price and not (gears ? p_id)
   returning gems into g;
  return g;
end;
$$;

revoke execute on function public.holdem_buy_gear(uuid, text, text, bigint) from public, anon, authenticated;
grant execute on function public.holdem_buy_gear(uuid, text, text, bigint) to service_role;

-- 랭킹 줄에 꾸미기도 싣는다: 랭킹 목록의 캐릭터도 꾸민 모습으로 보인다. 나머지는 그대로.
create or replace function public.holdem_ranking(p_uid uuid, p_limit int) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  res jsonb;
begin
  if coalesce((select auth.role()), '') <> 'service_role' then
    raise exception 'forbidden';
  end if;
  with held as (
    select (s->>'uid')::uuid as uid, coalesce((s->>'stack')::bigint, 0) as chips
      from public.rooms r, jsonb_array_elements(coalesce(r.state->'seats', '[]'::jsonb)) s
     where jsonb_typeof(s) = 'object' and coalesce(s->>'uid', '') ~ '^[0-9a-fA-F-]{36}$'
    union all
    select (q->>'uid')::uuid, coalesce((q->>'stack')::bigint, 0)
      from public.rooms r, jsonb_array_elements(coalesce(r.state->'queue', '[]'::jsonb)) q
     where jsonb_typeof(q) = 'object' and coalesce(q->>'uid', '') ~ '^[0-9a-fA-F-]{36}$'
  ), chips as (
    select uid, sum(chips) as chips from held group by uid
  ), ranked as (
    select p.id, p.nickname, p.skin, p.gear, p.league, p.gold + coalesce(c.chips, 0) as total,
           row_number() over (order by p.gold + coalesce(c.chips, 0) desc, p.created_at asc, p.id) as rank
      from public.profiles p left join chips c on c.uid = p.id
     where p.role <> 'admin'
  )
  select jsonb_build_object(
    'top', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', nickname, 'skin', skin, 'gear', gear, 'league', league, 'gold', total, 'rank', rank) order by rank)
                       from ranked where rank <= greatest(1, least(coalesce(p_limit, 50), 100))), '[]'::jsonb),
    'me', (select jsonb_build_object('rank', rank, 'gold', total) from ranked where id = p_uid)
  ) into res;
  return res;
end;
$$;
