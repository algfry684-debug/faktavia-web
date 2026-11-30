begin;
create function newsroom_private.guard_campaign() returns trigger language plpgsql security invoker set search_path='' as $$
begin
if tg_op='INSERT' and new.status<>'draft' then raise exception 'New campaign must be draft';end if;
if tg_op='UPDATE' then
if old.status='ended' and new.status<>'ended' then raise exception 'Ended campaigns cannot be reopened';end if;
if new.status='active' and old.status<>'active' then
if new.ends_at<=now() or not exists(select 1 from public.ad_creatives where campaign_id=new.id and approved) then raise exception 'Campaign requires approved creative and valid period';end if;
end if;
end if;
return new;
end $$;
revoke execute on function newsroom_private.guard_campaign() from public,anon,authenticated;
create trigger campaign_guard before insert or update on public.ad_campaigns for each row execute function newsroom_private.guard_campaign();
commit;
