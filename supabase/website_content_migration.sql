-- RUNYENJES WEBSITE CONTENT MANAGEMENT MIGRATION
-- Run this once in Supabase SQL Editor for the existing Runyenjes project.
-- Enables editor/super_admin publishing of project updates, announcements and photos.

alter table public.announcements add column if not exists image_url text;

create or replace function public.can_manage_site_content()
returns boolean language sql stable security definer set search_path=public
as $$
  select exists (
    select 1 from public.staff_profiles
    where user_id=auth.uid()
      and role in ('super_admin','editor')
      and is_active=true
  )
$$;

drop policy if exists "staff manage projects" on public.projects;
drop policy if exists "content editors manage projects" on public.projects;
create policy "content editors manage projects" on public.projects
for all to authenticated
using (public.can_manage_site_content())
with check (public.can_manage_site_content());

drop policy if exists "staff manage announcements" on public.announcements;
drop policy if exists "content editors manage announcements" on public.announcements;
create policy "content editors manage announcements" on public.announcements
for all to authenticated
using (public.can_manage_site_content())
with check (public.can_manage_site_content());

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('website-media','website-media',true,10485760,
        array['image/jpeg','image/png','image/webp'])
on conflict(id) do update
set public=true,file_size_limit=10485760,
    allowed_mime_types=array['image/jpeg','image/png','image/webp'];

drop policy if exists "public read website media" on storage.objects;
create policy "public read website media" on storage.objects
for select to anon,authenticated using (bucket_id='website-media');

drop policy if exists "staff upload website media" on storage.objects;
create policy "staff upload website media" on storage.objects
for insert to authenticated
with check (bucket_id='website-media' and public.can_manage_site_content());

drop policy if exists "staff update website media" on storage.objects;
create policy "staff update website media" on storage.objects
for update to authenticated
using (bucket_id='website-media' and public.can_manage_site_content())
with check (bucket_id='website-media' and public.can_manage_site_content());

drop policy if exists "staff delete website media" on storage.objects;
create policy "staff delete website media" on storage.objects
for delete to authenticated
using (bucket_id='website-media' and public.can_manage_site_content());

grant select on public.projects,public.announcements to anon,authenticated;
grant insert,update,delete on public.projects,public.announcements to authenticated;
