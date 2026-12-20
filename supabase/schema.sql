-- RUNYENJES CONSTITUENCY PORTAL
-- Review and run in Supabase SQL Editor. Never expose service_role keys in frontend code.
create extension if not exists pgcrypto;

create table if not exists public.staff_profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 full_name text not null,
 role text not null check (role in ('super_admin','bursary_officer','editor','viewer')),
 is_active boolean not null default true,
 created_at timestamptz not null default now()
);
create table if not exists public.bursary_settings (
 id integer primary key default 1 check (id=1),
 title text not null default 'Runyenjes Constituency Bursary',
 is_open boolean not null default false,
 opens_at timestamptz,
 closes_at timestamptz,
 instructions text,
 updated_by uuid references auth.users(id),
 updated_at timestamptz not null default now()
);
insert into public.bursary_settings(id) values(1) on conflict(id) do nothing;

create table if not exists public.bursary_applications (
 id uuid primary key default gen_random_uuid(),
 reference_number text not null unique,
 full_name text not null,
 identity_number text not null,
 phone text not null,
 email text,
 ward text not null,
 village text not null,
 institution text not null,
 education_level text not null,
 study_year text not null,
 admission_number text not null,
 guardian_name text not null,
 guardian_phone text not null,
 need_statement text not null,
 status text not null default 'submitted' check(status in ('submitted','under_review','documents_requested','approved','rejected','disbursed')),
 awarded_amount numeric(12,2) check(awarded_amount is null or awarded_amount>=0),
 review_note text,
 reviewed_by uuid references auth.users(id),
 reviewed_at timestamptz,
 created_at timestamptz not null default now()
);
create table if not exists public.bursary_documents (
 id uuid primary key default gen_random_uuid(),
 application_id uuid not null references public.bursary_applications(id) on delete cascade,
 storage_path text not null unique,
 file_name text not null,
 mime_type text not null,
 size_bytes bigint not null check(size_bytes>0 and size_bytes<=5242880),
 created_at timestamptz not null default now()
);
create table if not exists public.projects (
 id uuid primary key default gen_random_uuid(),
 title text not null, category text, description text, location text,
 status text not null default 'planned' check(status in ('planned','ongoing','completed')),
 budget numeric(14,2), image_url text, published boolean not null default false,
 created_at timestamptz not null default now()
);
create table if not exists public.announcements (
 id uuid primary key default gen_random_uuid(),
 title text not null, body text not null, category text,
 published boolean not null default false, published_at timestamptz,
 created_at timestamptz not null default now()
);
alter table public.announcements add column if not exists image_url text;\n\ncreate table if not exists public.audit_logs (
 id bigint generated always as identity primary key,
 actor uuid references auth.users(id),
 action text not null,
 table_name text not null,
 record_id text,
 details jsonb,
 created_at timestamptz not null default now()
);

create or replace function public.current_staff_role()
returns text language sql stable security definer set search_path=public
as $$ select role from public.staff_profiles where user_id=auth.uid() and is_active=true limit 1 $$;
create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.staff_profiles where user_id=auth.uid() and is_active=true) $$;
create or replace function public.is_super_admin()
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.staff_profiles where user_id=auth.uid() and role='super_admin' and is_active=true) $$;
create or replace function public.can_manage_site_content()
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.staff_profiles where user_id=auth.uid() and role in ('super_admin','editor') and is_active=true) $$;

alter table public.staff_profiles enable row level security;
alter table public.bursary_settings enable row level security;
alter table public.bursary_applications enable row level security;
alter table public.bursary_documents enable row level security;
alter table public.projects enable row level security;
alter table public.announcements enable row level security;
alter table public.audit_logs enable row level security;

-- Public can read bursary window only; never read applicant data.
create policy "public read bursary settings" on public.bursary_settings for select to anon,authenticated using (true);
create policy "staff manage bursary settings" on public.bursary_settings for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "staff read own profile" on public.staff_profiles for select to authenticated using (user_id=auth.uid() or public.is_super_admin());
create policy "super admin manage staff" on public.staff_profiles for all to authenticated using (public.is_super_admin()) with check (public.is_super_admin());
create policy "staff read applications" on public.bursary_applications for select to authenticated using (public.is_staff());
create policy "staff update applications" on public.bursary_applications for update to authenticated using (public.is_staff()) with check (public.is_staff());
-- Public insert only; no anonymous select/update/delete. Use server-side validation/rate limiting for a live public launch.
create policy "public submit application" on public.bursary_applications for insert to anon,authenticated with check (
 status='submitted' and awarded_amount is null and reviewed_by is null and reviewed_at is null and review_note is null
);
create policy "staff read documents" on public.bursary_documents for select to authenticated using (public.is_staff());
create policy "public attach documents" on public.bursary_documents for insert to anon,authenticated with check (
 exists(select 1 from public.bursary_applications a where a.id=application_id)
);
create policy "content editors manage projects" on public.projects for all to authenticated using (public.can_manage_site_content()) with check (public.can_manage_site_content());
create policy "public read published projects" on public.projects for select to anon,authenticated using (published=true);
create policy "content editors manage announcements" on public.announcements for all to authenticated using (public.can_manage_site_content()) with check (public.can_manage_site_content());
create policy "public read published announcements" on public.announcements for select to anon,authenticated using (published=true);
create policy "super admin read audit logs" on public.audit_logs for select to authenticated using (public.is_super_admin());

-- Minimal status-only tracker: exact reference + phone required. Do not return applicant PII.
create or replace function public.track_bursary_application(p_reference text,p_phone text)
returns table(status text,created_at timestamptz)
language sql security definer set search_path=public
as $$ select a.status,a.created_at from public.bursary_applications a
where upper(a.reference_number)=upper(trim(p_reference)) and a.phone=trim(p_phone) limit 1 $$;
revoke all on function public.track_bursary_application(text,text) from public;
grant execute on function public.track_bursary_application(text,text) to anon,authenticated;

grant usage on schema public to anon,authenticated;
grant select on public.bursary_settings,public.projects,public.announcements to anon,authenticated;
grant insert on public.bursary_applications,public.bursary_documents to anon,authenticated;
grant select,update on public.bursary_applications to authenticated;
grant select on public.bursary_documents to authenticated;
grant select,insert,update,delete on public.staff_profiles,public.projects,public.announcements,public.bursary_settings to authenticated;
grant select on public.audit_logs to authenticated;

-- Private document bucket. No public read access.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('bursary-documents','bursary-documents',false,5242880,array['application/pdf','image/jpeg','image/png'])
on conflict(id) do update set public=false,file_size_limit=5242880,allowed_mime_types=array['application/pdf','image/jpeg','image/png'];
create policy "public upload application files" on storage.objects for insert to anon,authenticated
with check (bucket_id='bursary-documents');
create policy "staff read application files" on storage.objects for select to authenticated
using (bucket_id='bursary-documents' and public.is_staff());
create policy "staff delete application files" on storage.objects for delete to authenticated
using (bucket_id='bursary-documents' and public.is_staff());

-- BOOTSTRAP: create the first user in Supabase Authentication, then run:
-- insert into public.staff_profiles(user_id,full_name,role)
-- select id,'Super Administrator','super_admin' from auth.users where email='YOUR_ADMIN_EMAIL';
-- Replace the email with the exact account you created. Run once only.

-- Public website photo storage. Public may view published media URLs; only active staff can manage uploads.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('website-media','website-media',true,10485760,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=true,file_size_limit=10485760,allowed_mime_types=array['image/jpeg','image/png','image/webp'];

create policy "public read website media" on storage.objects for select to anon,authenticated
using (bucket_id='website-media');
create policy "staff upload website media" on storage.objects for insert to authenticated
with check (bucket_id='website-media' and public.can_manage_site_content());
create policy "staff update website media" on storage.objects for update to authenticated
using (bucket_id='website-media' and public.can_manage_site_content())
with check (bucket_id='website-media' and public.can_manage_site_content());
create policy "staff delete website media" on storage.objects for delete to authenticated
using (bucket_id='website-media' and public.can_manage_site_content());
