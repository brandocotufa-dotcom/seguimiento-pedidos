-- Ejecutar una vez para mostrar en la consola los ingresos del equipo.
create table if not exists public.login_events (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 email text not null,
 created_at timestamptz not null default now(),
 read_at timestamptz
);

alter table public.login_events enable row level security;
revoke all on public.login_events from anon;
grant select, insert, update on public.login_events to authenticated;

drop policy if exists "users can report their own sign in" on public.login_events;
create policy "users can report their own sign in" on public.login_events for insert to authenticated
 with check ((select auth.uid())=user_id and lower(email)=lower((select auth.jwt()->>'email')));

drop policy if exists "board owner can read sign in notices" on public.login_events;
create policy "board owner can read sign in notices" on public.login_events for select to authenticated
 using (lower((select auth.jwt()->>'email'))='brando.cotufa@gmail.com');

drop policy if exists "board owner can mark sign in notices read" on public.login_events;
create policy "board owner can mark sign in notices read" on public.login_events for update to authenticated
 using (lower((select auth.jwt()->>'email'))='brando.cotufa@gmail.com')
 with check (lower((select auth.jwt()->>'email'))='brando.cotufa@gmail.com');

do $$ begin
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='login_events') then
  execute 'alter publication supabase_realtime add table public.login_events';
 end if;
end $$;
