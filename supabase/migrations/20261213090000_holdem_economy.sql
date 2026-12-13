-- 골드 단위를 10배 낮춘다 (모든 값에서 0 하나를 뺀다): 처음 골드 1만. 이미 쌓인 골드·전적·경기 기록·선물·개발자 기록도 같이 나눈다.
-- 리그 두 개(그랜드마스터·챌린저)를 더한다: 리그 번호 0~7.
-- 무료 골드: 칩과 골드가 다 떨어졌을 때 하루(한국 시간) 3번까지 500씩. 받은 날과 그날 받은 번을 적어 둔다.

alter table public.profiles
  add column free_day date,
  add column free_n int not null default 0 check (free_n >= 0);
alter table public.profiles alter column gold set default 10000;
alter table public.profiles drop constraint profiles_league_check;
alter table public.profiles add constraint profiles_league_check check (league between 0 and 7);

-- 사람이 앉은 테이블이 있으면 칩이 예전 단위로 남으니 옮기지 않는다 (모두 일어난 뒤에 다시 한다)
do $$
begin
  if exists (select 1 from public.rooms where humans > 0) then
    raise exception 'tables with players are open';
  end if;
end;
$$;
update public.profiles
   set gold = gold / 10,
       stats = case when stats ? 'big' then jsonb_set(stats, '{big}', to_jsonb(coalesce((stats->>'big')::bigint, 0) / 10)) else stats end;
update public.games set net = net / 10, big = big / 10;
update public.gifts set amount = amount / 10;
update public.admin_log set amount = amount / 10, gold_before = gold_before / 10, gold_after = gold_after / 10;

-- 경기 기록의 리그 번호를 새 리그까지 받는다 (앞의 것을 바꾼다)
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
    least(greatest(coalesce((p_game->>'league')::int, 0), 0), 7),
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

-- 무료 골드 한 번: 골드가 p_below 보다 적고, 오늘(p_day) 받은 번이 p_max 보다 적을 때만 p_amount 를 더한다.
-- 한 문장으로 고쳐서 두 번 눌러도 한도를 넘지 않는다. used = 오늘 받은 번 (받은 뒤).
create function public.holdem_free(p_uid uuid, p_amount bigint, p_below bigint, p_max int, p_day date) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  g bigint;
  n int;
begin
  if coalesce((select auth.role()), '') <> 'service_role' then
    raise exception 'forbidden';
  end if;
  update public.profiles
     set gold = gold + greatest(coalesce(p_amount, 0), 0),
         free_n = case when free_day = p_day then free_n + 1 else 1 end,
         free_day = p_day
   where id = p_uid and gold < p_below and (free_day is distinct from p_day or free_n < p_max)
   returning gold, free_n into g, n;
  if found then
    return jsonb_build_object('ok', true, 'gold', g, 'used', n);
  end if;
  select gold, case when free_day = p_day then free_n else 0 end into g, n from public.profiles where id = p_uid;
  return jsonb_build_object('ok', false, 'gold', coalesce(g, 0), 'used', coalesce(n, 0));
end;
$$;
revoke execute on function public.holdem_free(uuid, bigint, bigint, int, date) from public, anon, authenticated;
grant execute on function public.holdem_free(uuid, bigint, bigint, int, date) to service_role;
