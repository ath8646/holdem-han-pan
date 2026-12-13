-- 홀덤: 계정별 골드·전적, 테이블 상태(서버 전용), 테이블 이벤트(같은 테이블 사람만 구독)

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,16}$'),
  nickname text not null,
  gold bigint not null default 50000 check (gold >= 0),
  stats jsonb not null default '{"hands":0,"wins":0,"big":0,"best":0,"bestName":""}'::jsonb,
  settings jsonb not null default '{"sound":1,"haptic":1,"speed":1}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "read own profile" on public.profiles for select to authenticated using ((select auth.uid()) = id);

-- 덱과 모든 사람의 패, AI 여부가 들어 있어서 정책을 두지 않는다: 서버(service role)만 읽고 쓴다.
create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  state jsonb not null,
  version bigint not null default 0,
  humans int not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.rooms enable row level security;
create index rooms_open_idx on public.rooms (humans, updated_at);

create table public.room_members (
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);
alter table public.room_members enable row level security;
create policy "read own membership" on public.room_members for select to authenticated using ((select auth.uid()) = user_id);
create index room_members_user_idx on public.room_members (user_id);

-- seq = 그 변경을 반영한 뒤의 rooms.version. user_id 가 있으면 그 사람에게만 가는 알림.
create table public.room_events (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.rooms (id) on delete cascade,
  seq bigint not null,
  user_id uuid,
  events jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.room_events enable row level security;
create policy "members read table events" on public.room_events for select to authenticated using (
  case when user_id is null
    then exists (select 1 from public.room_members m where m.room_id = room_events.room_id and m.user_id = (select auth.uid()))
    else user_id = (select auth.uid())
  end
);
create index room_events_room_seq_idx on public.room_events (room_id, seq);
alter publication supabase_realtime add table public.room_events;
