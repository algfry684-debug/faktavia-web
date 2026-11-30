create table public.newsletter_subscribers (
 id uuid primary key default gen_random_uuid(),
 email text not null unique check (email = lower(trim(email)) and length(email)<=254 and email ~ '^[a-z0-9._+%-]+@example[.]test$'),
 status text not null default 'pending' check(status in ('pending','confirmed','unsubscribed')),
 consent_version text not null default 'preview-v1' check(consent_version='preview-v1'),
 consent_at timestamptz not null default now(),
 confirmed_at timestamptz,
 unsubscribed_at timestamptz,
 is_test boolean not null default true check(is_test),
 check ((status='pending' and confirmed_at is null and unsubscribed_at is null) or (status='confirmed' and confirmed_at is not null and unsubscribed_at is null) or (status='unsubscribed' and unsubscribed_at is not null))
);
create table public.newsletter_editions (
 id uuid primary key default gen_random_uuid(),
 author_id uuid not null default auth.uid() references auth.users(id),
 subject text not null check(length(trim(subject)) between 1 and 180),
 preheader text not null default '' check(length(preheader)<=250),
 body text not null check(length(trim(body)) between 1 and 16000),
 status text not null default 'draft' check(status in ('draft','reviewed')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table public.newsletter_subscribers enable row level security;
alter table public.newsletter_editions enable row level security;
revoke all on public.newsletter_subscribers, public.newsletter_editions from public, anon, authenticated;
grant select,insert,update on public.newsletter_subscribers, public.newsletter_editions to authenticated;
create policy newsletter_staff_select on public.newsletter_subscribers for select to authenticated using (exists(select 1 from public.staff_roles r where r.user_id=(select auth.uid()) and r.role in ('admin','editor')));
create policy newsletter_staff_insert on public.newsletter_subscribers for insert to authenticated with check (exists(select 1 from public.staff_roles r where r.user_id=(select auth.uid()) and r.role in ('admin','editor')) and status='pending' and is_test);
create policy newsletter_staff_update on public.newsletter_subscribers for update to authenticated using (exists(select 1 from public.staff_roles r where r.user_id=(select auth.uid()) and r.role in ('admin','editor'))) with check (exists(select 1 from public.staff_roles r where r.user_id=(select auth.uid()) and r.role in ('admin','editor')) and is_test);
create policy newsletter_edition_select on public.newsletter_editions for select to authenticated using (exists(select 1 from public.staff_roles r where r.user_id=(select auth.uid()) and r.role in ('admin','editor')));
create policy newsletter_edition_insert on public.newsletter_editions for insert to authenticated with check (author_id=(select auth.uid()) and status='draft' and exists(select 1 from public.staff_roles r where r.user_id=(select auth.uid()) and r.role in ('admin','editor')));
create policy newsletter_edition_update on public.newsletter_editions for update to authenticated using (exists(select 1 from public.staff_roles r where r.user_id=(select auth.uid()) and r.role in ('admin','editor'))) with check (exists(select 1 from public.staff_roles r where r.user_id=(select auth.uid()) and r.role in ('admin','editor')));
create index newsletter_editions_author_idx on public.newsletter_editions(author_id);
