begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('newsroom-media','newsroom-media',false,5242880,array['image/jpeg','image/png','image/webp']);
create policy newsroom_media_read on storage.objects for select to authenticated using(bucket_id='newsroom-media' and exists(select 1 from public.staff_roles where role in ('admin','editor','reporter','commercial') and user_id=(select auth.uid())));
create policy newsroom_media_upload on storage.objects for insert to authenticated with check(bucket_id='newsroom-media' and (storage.foldername(name))[1]=(select auth.uid())::text and exists(select 1 from public.staff_roles where role in ('admin','editor','reporter','commercial') and user_id=(select auth.uid())));
alter table public.articles add column cover_path text not null default '';
alter table public.ad_creatives add column media_path text not null default '';
alter table public.ad_creatives alter column image_url drop not null;
alter table public.ad_creatives add constraint creative_image_required check((image_url is not null and image_url ~ '^https://') or media_path<>'');
create function newsroom_private.guard_creative() returns trigger language plpgsql security invoker set search_path='' as $$
declare r text;
begin
select role into r from public.staff_roles where user_id=auth.uid();
if r is null or r not in ('admin','commercial') then raise exception 'Commercial access required'; end if;
if new.media_path<>'' and not exists(select 1 from storage.objects where bucket_id='newsroom-media' and name=new.media_path) then raise exception 'Media not found'; end if;
if r<>'admin' then
if tg_op='INSERT' then new.approved=false;
elsif new.approved is distinct from old.approved then raise exception 'Only admin can approve creatives'; end if;
end if;
if tg_op='UPDATE' and (new.image_url,new.media_path,new.destination_url,new.placement,new.campaign_id) is distinct from (old.image_url,old.media_path,old.destination_url,old.placement,old.campaign_id) then new.approved=false; end if;
return new;
end $$;
revoke execute on function newsroom_private.guard_creative() from public,anon,authenticated;
create trigger creative_guard before insert or update on public.ad_creatives for each row execute function newsroom_private.guard_creative();
create function newsroom_private.guard_cover() returns trigger language plpgsql security invoker set search_path='' as $$
begin
if tg_op='UPDATE' and old.status not in ('draft','in_review') and new.cover_path is distinct from old.cover_path then raise exception 'Return article to draft before editing cover'; end if;
if new.cover_path<>'' and not exists(select 1 from storage.objects where bucket_id='newsroom-media' and name=new.cover_path) then raise exception 'Cover media not found';end if;
return new;
end $$;
revoke execute on function newsroom_private.guard_cover() from public,anon,authenticated;
create trigger article_cover_guard before insert or update on public.articles for each row execute function newsroom_private.guard_cover();
commit;
