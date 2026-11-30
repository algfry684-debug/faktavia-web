begin;
create function newsroom_private.guard_schedule() returns trigger language plpgsql security invoker set search_path='' as $$
begin
if old.status='scheduled' and new.status='published' and (old.publish_at>now() or new.publish_at is distinct from old.publish_at) then raise exception 'Scheduled publication is not due'; end if;
if old.status='scheduled' and new.status='scheduled' and new.publish_at is distinct from old.publish_at then raise exception 'Cancel schedule before rescheduling'; end if;
if exists(select 1 from public.staff_roles where user_id=auth.uid() and role='reporter') and new.review_note is distinct from old.review_note then raise exception 'Editor note is read-only for reporter'; end if;
return new;
end $$;
revoke execute on function newsroom_private.guard_schedule() from public,anon,authenticated;
create trigger article_schedule_guard before update on public.articles for each row execute function newsroom_private.guard_schedule();
commit;
