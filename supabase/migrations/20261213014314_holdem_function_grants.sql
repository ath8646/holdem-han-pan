revoke execute on function public.holdem_gold(uuid, bigint) from public, anon, authenticated;
revoke execute on function public.holdem_commit(uuid, bigint, jsonb, int, jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.holdem_gold(uuid, bigint) to service_role;
grant execute on function public.holdem_commit(uuid, bigint, jsonb, int, jsonb, jsonb, jsonb) to service_role;
