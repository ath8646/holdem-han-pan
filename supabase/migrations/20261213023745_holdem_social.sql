-- 캐릭터(스킨), 친구, 선물, 친구 방

-- 캐릭터: 지금 쓰는 것과 가진 것. 값은 골드로만 치른다.
alter table public.profiles
  add column skin text not null default 'potato',
  add column skins jsonb not null default '["potato"]'::jsonb;

-- 친구 방은 6자리 코드가 있다. 아무나 만나는 테이블은 null.
alter table public.rooms add column code text unique;

-- 친구: 한 쌍에 한 줄(a < b). asker = 요청을 보낸 사람.
create table public.friends (
  a uuid not null references public.profiles (id) on delete cascade,
  b uuid not null references public.profiles (id) on delete cascade,
  asker uuid not null,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  primary key (a, b),
  check (a < b),
  check (asker = a or asker = b)
);
alter table public.friends enable row level security;
create policy "read own friendships" on public.friends for select to authenticated using ((select auth.uid()) in (a, b));
create index friends_b_idx on public.friends (b);

-- 선물 기록: 하루 한도를 세는 데 쓴다.
create table public.gifts (
  id bigint generated always as identity primary key,
  from_id uuid not null references public.profiles (id) on delete cascade,
  to_id uuid not null references public.profiles (id) on delete cascade,
  amount bigint not null check (amount > 0),
  created_at timestamptz not null default now()
);
alter table public.gifts enable row level security;
create policy "read own gifts" on public.gifts for select to authenticated using ((select auth.uid()) in (from_id, to_id));
create index gifts_from_idx on public.gifts (from_id, created_at);
create index gifts_to_idx on public.gifts (to_id, created_at);

-- 캐릭터 사기: 골드가 충분하고 아직 없는 캐릭터일 때만 값을 치르고, 가진 목록에 넣고, 바로 쓴다. 안 되면 null.
create function public.holdem_buy(p_uid uuid, p_skin text, p_price bigint) returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  g bigint;
begin
  if coalesce((select auth.role()), '') <> 'service_role' then
    raise exception 'forbidden';
  end if;
  update public.profiles
     set gold = gold - p_price, skins = skins || to_jsonb(p_skin), skin = p_skin
   where id = p_uid and p_price >= 0 and gold >= p_price and not (skins ? p_skin)
   returning gold into g;
  return g;
end;
$$;

-- 선물: 친구 사이에서만, 하루에 보낼 수 있는 양(p_send_cap)과 받을 수 있는 양(p_recv_cap) 안에서만,
-- 보낸 뒤에도 p_keep 은 남게. 확인과 이체를 한 트랜잭션으로 한다. p_since = 오늘이 시작한 시각.
create function public.holdem_gift(
  p_from uuid, p_to uuid, p_amount bigint, p_since timestamptz,
  p_send_cap bigint, p_recv_cap bigint, p_keep bigint
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  g bigint;
  sent bigint;
  got bigint;
begin
  if coalesce((select auth.role()), '') <> 'service_role' then
    raise exception 'forbidden';
  end if;
  if p_amount is null or p_amount <= 0 or p_from = p_to then
    return jsonb_build_object('error', 'bad_amount');
  end if;
  -- 두 사람의 줄을 id 순서로 잠근다: 동시에 여러 선물이 와도 한도를 넘지 않고, 서로 맞물려 멈추지도 않는다.
  perform 1 from public.profiles where id in (p_from, p_to) order by id for update;
  if not exists (
    select 1 from public.friends f
     where f.status = 'accepted' and ((f.a = p_from and f.b = p_to) or (f.a = p_to and f.b = p_from))
  ) then
    return jsonb_build_object('error', 'not_friend');
  end if;
  select gold into g from public.profiles where id = p_from;
  if g is null or not exists (select 1 from public.profiles where id = p_to) then
    return jsonb_build_object('error', 'no_user');
  end if;
  select coalesce(sum(amount), 0) into sent from public.gifts where from_id = p_from and created_at >= p_since;
  if sent + p_amount > p_send_cap then
    return jsonb_build_object('error', 'cap_send', 'left', greatest(p_send_cap - sent, 0));
  end if;
  select coalesce(sum(amount), 0) into got from public.gifts where to_id = p_to and created_at >= p_since;
  if got + p_amount > p_recv_cap then
    return jsonb_build_object('error', 'cap_recv', 'left', greatest(p_recv_cap - got, 0));
  end if;
  if g - p_amount < p_keep then
    return jsonb_build_object('error', 'keep');
  end if;
  update public.profiles set gold = gold - p_amount where id = p_from;
  update public.profiles set gold = gold + p_amount where id = p_to;
  insert into public.gifts (from_id, to_id, amount) values (p_from, p_to, p_amount);
  return jsonb_build_object('ok', true, 'gold', g - p_amount, 'left', p_send_cap - sent - p_amount);
end;
$$;

revoke execute on function public.holdem_buy(uuid, text, bigint) from public, anon, authenticated;
revoke execute on function public.holdem_gift(uuid, uuid, bigint, timestamptz, bigint, bigint, bigint) from public, anon, authenticated;
grant execute on function public.holdem_buy(uuid, text, bigint) to service_role;
grant execute on function public.holdem_gift(uuid, uuid, bigint, timestamptz, bigint, bigint, bigint) to service_role;
