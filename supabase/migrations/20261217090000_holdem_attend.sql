-- 출석 체크 (2026-12-17 사용자): 7일 출석부.
--  · 하루(한국 시간)에 한 번 받는다. 빠진 날이 있어도 처음으로 돌아가지 않고 다음 칸을 이어서 받는다.
--  · 칸은 일곱 개: att_n = 지금까지 받은 칸 수, 다음에 받을 칸 = att_n % 7 (0 = 1일차). 일곱 칸을 채우면 1일차로 돌아간다.
--  · 칸마다의 보상은 서버 코드(src/core/leagues.js 의 ATTEND)가 정해 넘긴다. 지금은 자수정만 준다 (2·3·5·7·10·15·30).
--    골드 칸도 줄 수 있게 p_gold 를 받아 두지만 지금은 늘 0 이다. 게임 재화만 오간다.
alter table public.profiles add column if not exists att_day date;
alter table public.profiles add column if not exists att_n integer not null default 0;

-- 오늘(p_day) 아직 받지 않았고 다음 칸이 p_slot 일 때만 한 번 더한다. 한 문장으로 고쳐서 두 번 눌러도 한 번만 받는다.
create function public.holdem_attend(p_uid uuid, p_day date, p_slot int, p_gold bigint, p_gems bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  g bigint;
  m bigint;
  n int;
begin
  if coalesce((select auth.role()), '') <> 'service_role' then
    raise exception 'forbidden';
  end if;
  update public.profiles
     set gold = gold + least(greatest(coalesce(p_gold, 0), 0), 100000),
         gems = gems + least(greatest(coalesce(p_gems, 0), 0), 1000),
         att_n = att_n + 1,
         att_day = p_day
   where id = p_uid and att_day is distinct from p_day and att_n % 7 = p_slot
   returning gold, gems, att_n into g, m, n;
  if found then
    return jsonb_build_object('ok', true, 'gold', g, 'gems', m, 'n', n);
  end if;
  select gold, gems, att_n into g, m, n from public.profiles where id = p_uid;
  return jsonb_build_object('ok', false, 'gold', coalesce(g, 0), 'gems', coalesce(m, 0), 'n', coalesce(n, 0));
end;
$$;
revoke execute on function public.holdem_attend(uuid, date, int, bigint, bigint) from public, anon, authenticated;
grant execute on function public.holdem_attend(uuid, date, int, bigint, bigint) to service_role;
