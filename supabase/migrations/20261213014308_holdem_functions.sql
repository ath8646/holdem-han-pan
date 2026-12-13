-- 서버(Edge Function, service role)만 쓰는 함수 둘. 다른 역할이 부르면 거절한다.

-- 골드 증감. 모자라면 아무것도 바꾸지 않고 null.
create function public.holdem_gold(p_uid uuid, p_delta bigint) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  g bigint;
begin
  if coalesce((select auth.role()), '') <> 'service_role' then
    raise exception 'forbidden';
  end if;
  update public.profiles set gold = gold + p_delta where id = p_uid and gold + p_delta >= 0 returning gold into g;
  return g;
end;
$$;

-- 테이블 변경 한 번을 한 트랜잭션으로: 버전이 맞을 때만 상태 저장 + 이벤트 기록 + 골드 정산 + 전적.
create function public.holdem_commit(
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
    update public.profiles set gold = gold + (e->>'amount')::bigint where id = (e->>'uid')::uuid;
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
