-- 방 종류 (2026-12-16 사용자: "방 만들 때 비공개 방, 공개 방 구분해서"):
-- 사람이 만든 공개 방(open)은 코드로도 들어오고, 게임 시작 매칭에도 들어간다 (사람이 만든 공개 방이 먼저).
-- 비공개 방(코드가 있고 open 이 아님)은 코드를 아는 사람만 들어온다. 게임 시작으로 열린 테이블은 코드가 없다.
alter table public.rooms add column if not exists open boolean not null default false;
create index if not exists rooms_open_match_idx on public.rooms (league, humans, updated_at) where open;
