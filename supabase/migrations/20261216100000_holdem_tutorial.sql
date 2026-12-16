-- 홀덤 배우기(튜토리얼): 가입한 사람에게 한 번 묻는다.
-- tut = null(아직 안 정함) · 'done'(끝까지 했다: 자수정을 받았다) · 'skip'(건너뛰었다: 보상 없음) · 'old'(이 기능 전에 가입한 사람: 묻지 않는다)
-- (2026-12-16 사용자: "처음 가입했을 때 홀덤 규칙을 자세하게 알려 주는 튜토리얼", "끝까지 하면 자수정 20", "스킵할 수 있게, 스킵하면 보상 없음")
alter table public.profiles add column if not exists tut text check (tut in ('done', 'skip', 'old'));
update public.profiles set tut = 'old' where tut is null;

-- 처음 한 번만 적는다: 끝까지 했으면 자수정을 더하고(많아도 100개), 건너뛰면 적기만 한다. 이미 적혀 있으면 아무것도 바꾸지 않는다.
create function public.holdem_tutorial(p_uid uuid, p_done boolean, p_gems bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  g bigint;
  t text;
  got bigint := case when p_done then least(greatest(coalesce(p_gems, 0), 0), 100) else 0 end;
begin
  if coalesce((select auth.role()), '') <> 'service_role' then
    raise exception 'forbidden';
  end if;
  update public.profiles
     set tut = case when p_done then 'done' else 'skip' end,
         gems = gems + got
   where id = p_uid and tut is null
   returning gems, tut into g, t;
  if found then
    return jsonb_build_object('gems', g, 'tut', t, 'got', got);
  end if;
  select gems, tut into g, t from public.profiles where id = p_uid;
  return jsonb_build_object('gems', coalesce(g, 0), 'tut', t, 'got', 0);
end;
$$;
revoke execute on function public.holdem_tutorial(uuid, boolean, bigint) from public, anon, authenticated;
grant execute on function public.holdem_tutorial(uuid, boolean, bigint) to service_role;
