-- 랭킹과 랭킹 1등 전용 세트(왕관)

-- crown: 랭킹 1등일 때 왕관 세트를 낄지. 기본은 낀다. 1등인 동안 다른 세트를 고르거나 사면 꺼지고,
-- 1등이 아닐 때 세트를 고르면 다시 켜진다 (다음에 1등이 되면 왕관을 낀다).
alter table public.profiles add column crown boolean not null default true;

-- 랭킹: 관리자를 뺀 모든 사람의 골드. 테이블에 가져가 있는 칩(앉은 자리와 기다리는 줄)도 골드로 친다.
-- 많은 순, 같으면 먼저 가입한 순. p_uid 를 주면 그 사람의 순위도 함께 준다 (관리자면 null).
-- 1등은 왕관 세트의 주인이다.
create function public.holdem_ranking(p_uid uuid, p_limit int) returns jsonb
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
    select p.id, p.nickname, p.skin, p.league, p.gold + coalesce(c.chips, 0) as total,
           row_number() over (order by p.gold + coalesce(c.chips, 0) desc, p.created_at asc, p.id) as rank
      from public.profiles p left join chips c on c.uid = p.id
     where p.role <> 'admin'
  )
  select jsonb_build_object(
    'top', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', nickname, 'skin', skin, 'league', league, 'gold', total, 'rank', rank) order by rank)
                       from ranked where rank <= greatest(1, least(coalesce(p_limit, 50), 100))), '[]'::jsonb),
    'me', (select jsonb_build_object('rank', rank, 'gold', total) from ranked where id = p_uid)
  ) into res;
  return res;
end;
$$;

revoke execute on function public.holdem_ranking(uuid, int) from public, anon, authenticated;
grant execute on function public.holdem_ranking(uuid, int) to service_role;
