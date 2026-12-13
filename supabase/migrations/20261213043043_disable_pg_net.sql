-- 점검용으로 잠깐 켰던 pg_net 을 끈다. 이 앱의 표·함수·트리거는 pg_net 을 쓰지 않는다.
drop extension if exists pg_net;
