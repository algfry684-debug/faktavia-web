begin;
create table public.sitrep_incidents (
 id uuid primary key default gen_random_uuid(),
 title text not null check(length(trim(title)) between 1 and 180),
 type text not null check(type in ('Demo','Kebakaran','Banjir','Gempa','Longsor','Bencana Lain','Lainnya')),
 status text not null default 'Dipantau' check(status in ('Dipantau','Terverifikasi','Mereda')),
 severity text not null default 'Sedang' check(severity in ('Rendah','Sedang','Tinggi')),
 place text not null check(length(trim(place)) between 1 and 180),
 province text not null default '',
 lat double precision not null check(lat between -12 and 7),
 lng double precision not null check(lng between 94 and 142),
 occurred_at timestamptz not null,
 description text not null default '' check(length(description)<=4000),
 source_name text not null default '',
 source_url text not null default '' check(source_url='' or source_url ~ '^https://[^[:space:]]+$'),
 published boolean not null default false,
 updated_at timestamptz not null default now(),
 check(not published or (length(trim(source_name))>0 and source_url<>''))
);
alter table public.sitrep_incidents enable row level security;
revoke all on public.sitrep_incidents from anon,authenticated;
grant select on public.sitrep_incidents to anon;
grant select,insert,update on public.sitrep_incidents to authenticated;
create policy sitrep_public_read on public.sitrep_incidents for select to anon using(published and occurred_at<=now());
create policy sitrep_editor_read on public.sitrep_incidents for select to authenticated using(exists(select 1 from public.staff_roles where role in ('admin','editor') and user_id=(select auth.uid())));
create policy sitrep_editor_insert on public.sitrep_incidents for insert to authenticated with check(exists(select 1 from public.staff_roles where role in ('admin','editor') and user_id=(select auth.uid())));
create policy sitrep_editor_update on public.sitrep_incidents for update to authenticated using(exists(select 1 from public.staff_roles where role in ('admin','editor') and user_id=(select auth.uid()))) with check(exists(select 1 from public.staff_roles where role in ('admin','editor') and user_id=(select auth.uid())));
create index sitrep_recent_idx on public.sitrep_incidents(occurred_at desc) where published;
create function newsroom_private.sitrep_guard() returns trigger language plpgsql security invoker set search_path='' as $$
begin
if tg_op='UPDATE' and new.id<>old.id then raise exception 'Incident ID cannot change';end if;
if new.published and new.occurred_at>now() then raise exception 'Incident time cannot be in future';end if;
new.updated_at=now();return new;
end $$;
revoke execute on function newsroom_private.sitrep_guard() from public,anon,authenticated;
create trigger sitrep_guard before insert or update on public.sitrep_incidents for each row execute function newsroom_private.sitrep_guard();
create trigger audit_sitrep after insert or update on public.sitrep_incidents for each row execute function newsroom_private.audit_change();
commit;
