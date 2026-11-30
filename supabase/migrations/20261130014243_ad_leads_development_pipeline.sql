create table public.ad_leads (
 id uuid primary key default gen_random_uuid(),
 brand text not null check(length(trim(brand)) between 1 and 160),
 format text not null check(format in ('display','advertorial','sponsorship','newsletter')),
 stage text not null default 'new' check(stage in ('new','contacted','proposal','negotiation','won','lost')),
 estimated_idr bigint not null default 0 check(estimated_idr between 0 and 100000000000),
 follow_up date,
 notes text not null default '' check(length(notes)<=2000),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table public.ad_leads enable row level security;
revoke all on public.ad_leads from public,anon,authenticated;
grant select,insert,update on public.ad_leads to authenticated;
create policy ad_leads_read on public.ad_leads for select to authenticated using(exists(select 1 from public.staff_roles r where r.user_id=(select auth.uid()) and r.role in ('admin','commercial')));
create policy ad_leads_insert on public.ad_leads for insert to authenticated with check(exists(select 1 from public.staff_roles r where r.user_id=(select auth.uid()) and r.role in ('admin','commercial')));
create policy ad_leads_update on public.ad_leads for update to authenticated using(exists(select 1 from public.staff_roles r where r.user_id=(select auth.uid()) and r.role in ('admin','commercial'))) with check(exists(select 1 from public.staff_roles r where r.user_id=(select auth.uid()) and r.role in ('admin','commercial')));
create index ad_leads_stage_followup_idx on public.ad_leads(stage,follow_up);
