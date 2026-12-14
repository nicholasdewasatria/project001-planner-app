-- Run once on a fresh Supabase project with automatic RLS enabled.
begin;
create table public.planner_documents (
 owner uuid primary key default auth.uid() references auth.users(id) on delete cascade,
 revision bigint not null default 1,
 payload json not null check ((payload->>'app'='project001-planner' and json_typeof(payload->'S')='object') is true),
 updated_at timestamptz not null default now()
);
alter table public.planner_documents enable row level security;
revoke all on public.planner_documents from public,anon,authenticated;
grant select,insert(payload),update(payload) on public.planner_documents to authenticated;
create policy own_document on public.planner_documents for all to authenticated using ((select auth.uid())=owner) with check ((select auth.uid())=owner);
create function public.planner_stamp() returns trigger language plpgsql security invoker set search_path='' as $$ begin new.revision:=old.revision+1; new.updated_at:=clock_timestamp(); return new; end $$;
revoke execute on function public.planner_stamp() from public,anon,authenticated;
create trigger bump_revision before update on public.planner_documents for each row execute function public.planner_stamp();
do $$ begin
 if to_regprocedure('public.rls_auto_enable()') is not null then
   revoke execute on function public.rls_auto_enable() from public,anon,authenticated;
 end if;
end $$;
alter publication supabase_realtime add table public.planner_documents;
commit;
