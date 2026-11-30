begin;
alter table public.articles add column if not exists seo_title text not null default '', add column if not exists seo_description text not null default '', add column if not exists cover_url text not null default '', add column if not exists cover_caption text not null default '', add column if not exists body_format text not null default 'markdown' check(body_format in ('markdown','html')), add column if not exists review_note text not null default '', add column if not exists updated_at timestamptz not null default now();
create schema if not exists newsroom_private;
revoke all on schema newsroom_private from public,anon,authenticated;
create table public.article_revisions(id bigint generated always as identity primary key,article_id uuid not null references public.articles(id),actor_id uuid not null references auth.users(id),created_at timestamptz not null default now(),snapshot jsonb not null);
alter table public.article_revisions enable row level security;
revoke all on public.article_revisions from anon,authenticated;
grant select on public.article_revisions to authenticated;
create policy revision_read on public.article_revisions for select to authenticated using(exists(select 1 from public.articles a where a.id=article_id));
create index revision_article_idx on public.article_revisions(article_id,created_at desc);
create function newsroom_private.guard_article() returns trigger language plpgsql security invoker set search_path='' as $$
declare r text;
begin
 if auth.uid() is null then raise exception 'Authenticated staff required'; end if;
 select role into r from public.staff_roles where user_id=auth.uid();
 if r is null or r not in ('admin','editor','reporter') then raise exception 'Editorial access required'; end if;
 if tg_op='INSERT' then
   if new.author_id<>auth.uid() or new.status<>'draft' then raise exception 'New articles must be own drafts'; end if;
 else
   if new.author_id<>old.author_id or new.id<>old.id or new.created_at<>old.created_at then raise exception 'Article identity cannot change'; end if;
   if old.status<>new.status then
     if not ((old.status='draft' and new.status='submitted') or (r in ('admin','editor') and ((old.status='submitted' and new.status in ('in_review','draft')) or (old.status='in_review' and new.status in ('approved','draft')) or (old.status='approved' and new.status in ('scheduled','published','draft')) or (old.status='scheduled' and new.status in ('published','draft')) or (old.status='published' and new.status='archived') or (old.status='archived' and new.status='draft')))) then raise exception 'Invalid editorial transition'; end if;
   end if;
   if old.status not in ('draft','in_review') and (new.title,new.body,new.description,new.slug,new.category,new.format,new.seo_title,new.seo_description,new.cover_url,new.cover_caption,new.body_format) is distinct from (old.title,old.body,old.description,old.slug,old.category,old.format,old.seo_title,old.seo_description,old.cover_url,old.cover_caption,old.body_format) then raise exception 'Return article to draft before editing'; end if;
 end if;
 if new.status='scheduled' and (new.publish_at is null or new.publish_at<=now()) and (tg_op='INSERT' or old.status<>'scheduled' or new.publish_at is distinct from old.publish_at) then raise exception 'Schedule must be in future'; end if;
 if new.status='published' and (new.publish_at is null or new.publish_at>now()) then raise exception 'Publication date is not due'; end if;
 if new.status not in ('scheduled','published','archived') then new.publish_at=null; end if;
 new.updated_at=now();return new;
end $$;
create function newsroom_private.record_article() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Authenticated staff required'; end if;
 insert into public.article_revisions(article_id,actor_id,snapshot) values(new.id,auth.uid(),to_jsonb(new));return new;
end $$;
revoke execute on function newsroom_private.guard_article() from public,anon,authenticated;
revoke execute on function newsroom_private.record_article() from public,anon,authenticated;
create trigger article_guard before insert or update on public.articles for each row execute function newsroom_private.guard_article();
create trigger article_revision after insert or update on public.articles for each row execute function newsroom_private.record_article();
commit;
