begin;
create function newsroom_private.session_active() returns boolean language sql stable security definer set search_path='' as $$
select auth.uid() is not null and exists(select 1 from auth.sessions s where s.user_id=auth.uid() and s.id::text=auth.jwt()->>'session_id' and (s.not_after is null or s.not_after>now()))
$$;
revoke execute on function newsroom_private.session_active() from public,anon,authenticated;
grant usage on schema newsroom_private to authenticated;
grant execute on function newsroom_private.session_active() to authenticated;
alter policy own_role on public.staff_roles using(user_id=(select auth.uid()) and (select newsroom_private.session_active()));
create table public.audit_logs(id bigint generated always as identity primary key,created_at timestamptz not null default now(),actor_id uuid not null,entity text not null,entity_id text not null,action text not null,detail jsonb not null default '{}'::jsonb);
alter table public.audit_logs enable row level security;
revoke all on public.audit_logs from anon,authenticated;
grant select on public.audit_logs to authenticated;
create policy audit_admin_read on public.audit_logs for select to authenticated using(exists(select 1 from public.staff_roles where role='admin' and user_id=(select auth.uid())));
create index audit_logs_time_idx on public.audit_logs(created_at desc);
create function newsroom_private.audit_change() returns trigger language plpgsql security definer set search_path='' as $$
declare a jsonb; b jsonb;
begin
 if auth.uid() is null then return null; end if;
 if tg_op<>'INSERT' then a=to_jsonb(old);end if;
 if tg_op<>'DELETE' then b=to_jsonb(new);end if;
 insert into public.audit_logs(actor_id,entity,entity_id,action,detail) values(auth.uid(),tg_table_name,coalesce(b->>'id',a->>'id',b->>'user_id',a->>'user_id',''),tg_op,jsonb_strip_nulls(jsonb_build_object('old_status',a->>'status','new_status',b->>'status','old_role',a->>'role','new_role',b->>'role','old_approved',a->>'approved','new_approved',b->>'approved')));
 return null;
end $$;
revoke execute on function newsroom_private.audit_change() from public,anon,authenticated;
create trigger audit_staff_roles after insert or update or delete on public.staff_roles for each row execute function newsroom_private.audit_change();
create trigger audit_articles after insert or update or delete on public.articles for each row execute function newsroom_private.audit_change();
create trigger audit_advertisers after insert or update or delete on public.advertisers for each row execute function newsroom_private.audit_change();
create trigger audit_ad_campaigns after insert or update or delete on public.ad_campaigns for each row execute function newsroom_private.audit_change();
create trigger audit_ad_creatives after insert or update or delete on public.ad_creatives for each row execute function newsroom_private.audit_change();
create function newsroom_private.assert_admin() returns void language plpgsql security definer set search_path='' as $$
begin
 if not newsroom_private.session_active() or not exists(select 1 from public.staff_roles where user_id=auth.uid() and role='admin') then raise exception 'Admin access required' using errcode='42501';end if;
end $$;
revoke execute on function newsroom_private.assert_admin() from public,anon,authenticated;
create function newsroom_private.staff_list() returns table(user_id uuid,email text,role text,confirmed boolean) language plpgsql security definer set search_path='' as $$
begin
perform newsroom_private.assert_admin();
return query select u.id,u.email::text,r.role,u.email_confirmed_at is not null from auth.users u left join public.staff_roles r on r.user_id=u.id where not u.is_anonymous order by u.email;
end $$;
create function newsroom_private.staff_set(target uuid,new_role text) returns void language plpgsql security definer set search_path='' as $$
begin
perform pg_advisory_xact_lock(78126439);
perform newsroom_private.assert_admin();
if target=auth.uid() then raise exception 'Cannot change own role';end if;
if new_role is not null and new_role not in ('admin','editor','reporter','commercial') then raise exception 'Invalid role';end if;
if not exists(select 1 from auth.users where id=target and not is_anonymous) then raise exception 'Account not found';end if;
if new_role is null then delete from public.staff_roles where user_id=target;else insert into public.staff_roles(user_id,role) values(target,new_role) on conflict(user_id) do update set role=excluded.role;end if;
end $$;
revoke execute on function newsroom_private.staff_list(),newsroom_private.staff_set(uuid,text) from public,anon,authenticated;
grant execute on function newsroom_private.staff_list(),newsroom_private.staff_set(uuid,text) to authenticated;
create function public.newsroom_staff_list() returns table(user_id uuid,email text,role text,confirmed boolean) language sql security invoker set search_path='' as $$select * from newsroom_private.staff_list()$$;
create function public.newsroom_staff_set(target uuid,new_role text) returns void language sql security invoker set search_path='' as $$select newsroom_private.staff_set(target,new_role)$$;
revoke execute on function public.newsroom_staff_list(),public.newsroom_staff_set(uuid,text) from public,anon,authenticated;
grant execute on function public.newsroom_staff_list(),public.newsroom_staff_set(uuid,text) to authenticated;
commit;
