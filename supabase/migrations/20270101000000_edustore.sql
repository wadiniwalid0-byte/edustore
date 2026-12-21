begin;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (btrim(full_name) <> ''),
  email text not null,
  student_code text,
  filiere text not null default '',
  niveau text not null default '',
  role text not null default 'student' check (role in ('admin', 'student')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index profiles_email_unique on public.profiles (lower(email));
create unique index profiles_student_code_unique on public.profiles (lower(student_code));

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (btrim(name) <> ''),
  filiere text not null check (btrim(filiere) <> ''),
  niveau text not null check (btrim(niveau) <> ''),
  unique (name, filiere, niveau)
);
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  title text not null check (btrim(title) <> ''),
  description text not null default '',
  type text not null check (type in ('Cours', 'Examen', 'Exercice')),
  category_id uuid not null references public.categories(id),
  academic_year text not null check (btrim(academic_year) <> ''),
  -- Path inside the private documents bucket, never a public URL.
  file_url text not null unique check (file_url ~ '^[a-f0-9-]{36}/[a-f0-9-]{36}\.(pdf|docx|zip)$'),
  file_name text not null,
  file_size bigint not null check (file_size between 1 and 26214400),
  downloads_count bigint not null default 0,
  visible boolean not null default true,
  created_at timestamptz not null default now()
);
create index documents_category_idx on public.documents(category_id);
create table public.favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, document_id)
);
create index favorites_document_idx on public.favorites(document_id);
create table public.download_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  document_id uuid references public.documents(id) on delete set null,
  document_title text not null,
  downloaded_at timestamptz not null default now()
);
create index download_logs_user_date_idx on public.download_logs(user_id, downloaded_at desc);
create index download_logs_document_idx on public.download_logs(document_id);

create schema edustore_private;
revoke all on schema edustore_private from public;
grant usage on schema edustore_private to authenticated;
create function edustore_private.active_user() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and is_active);
$$;
create function edustore_private.admin_user() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and is_active and role = 'admin');
$$;
revoke all on function edustore_private.active_user(), edustore_private.admin_user() from public;
grant execute on function edustore_private.active_user(), edustore_private.admin_user() to authenticated;

create function edustore_private.sync_profile_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end;
$$;
revoke all on function edustore_private.sync_profile_email() from public;
create trigger edustore_profile_email after update of email on auth.users
for each row when (old.email is distinct from new.email) execute function edustore_private.sync_profile_email();

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.documents enable row level security;
alter table public.favorites enable row level security;
alter table public.download_logs enable row level security;
revoke all on public.profiles, public.categories, public.documents, public.favorites, public.download_logs from public, anon, authenticated;
grant select on public.profiles, public.categories, public.documents, public.favorites, public.download_logs to authenticated;
grant select, insert, update on public.profiles to service_role;
grant insert, update, delete on public.categories to authenticated;
grant insert (id, title, description, type, category_id, academic_year, file_url, file_name, file_size, visible),
      update (title, description, type, category_id, academic_year, file_url, file_name, file_size, visible),
      delete on public.documents to authenticated;
grant insert (user_id, document_id), delete on public.favorites to authenticated;

create policy edustore_profiles_read on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select edustore_private.admin_user()));
create policy edustore_categories_read on public.categories for select to authenticated
  using ((select edustore_private.active_user()));
create policy edustore_categories_admin on public.categories for all to authenticated
  using ((select edustore_private.admin_user())) with check ((select edustore_private.admin_user()));
create policy edustore_documents_read on public.documents for select to authenticated
  using ((visible and (select edustore_private.active_user())) or (select edustore_private.admin_user()));
create policy edustore_documents_admin on public.documents for all to authenticated
  using ((select edustore_private.admin_user())) with check ((select edustore_private.admin_user()));
create policy edustore_favorites_read on public.favorites for select to authenticated
  using (user_id = (select auth.uid()) and (select edustore_private.active_user()));
create policy edustore_favorites_add on public.favorites for insert to authenticated
  with check (user_id = (select auth.uid()) and (select edustore_private.active_user())
    and exists (select 1 from public.documents where id = document_id and visible));
create policy edustore_favorites_remove on public.favorites for delete to authenticated
  using (user_id = (select auth.uid()) and (select edustore_private.active_user()));
create policy edustore_logs_read on public.download_logs for select to authenticated
  using (user_id = (select auth.uid()) and (select edustore_private.active_user()));

create function public.edustore_record_download(p_document uuid)
returns table(log_id uuid, downloaded_at timestamptz, total bigint)
language plpgsql security definer set search_path = '' as $$
declare
  doc_title text;
  doc_total bigint;
begin
  if not edustore_private.active_user() then
    raise exception 'Access denied' using errcode = '42501';
  end if;
  update public.documents d set downloads_count = d.downloads_count + 1
  where d.id = p_document and (d.visible or edustore_private.admin_user())
  returning d.title, d.downloads_count into doc_title, doc_total;
  if not found then
    raise exception 'Document unavailable' using errcode = '42501';
  end if;
  return query
  insert into public.download_logs as l (user_id, document_id, document_title)
    values (auth.uid(), p_document, doc_title)
    returning l.id, l.downloaded_at, doc_total;
end;
$$;
revoke all on function public.edustore_record_download(uuid) from public, anon, authenticated;
grant execute on function public.edustore_record_download(uuid) to authenticated;

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('documents', 'documents', false, 26214400, array[
  'application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/zip'
])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Restrictive guard also applies if another permissive policy exists on this bucket.
create policy edustore_storage_anon_guard on storage.objects as restrictive
  for all to anon using (bucket_id <> 'documents') with check (bucket_id <> 'documents');
create policy edustore_storage_read_guard on storage.objects as restrictive
  for select to authenticated using (bucket_id <> 'documents' or (
    (select edustore_private.admin_user()) or (
      (select edustore_private.active_user()) and exists (
        select 1 from public.documents d where d.file_url = objects.name and d.visible
      )
    )
  ));
create policy edustore_storage_write_guard_insert on storage.objects as restrictive
  for insert to authenticated with check (bucket_id <> 'documents' or (select edustore_private.admin_user()));
create policy edustore_storage_write_guard_update on storage.objects as restrictive
  for update to authenticated using (bucket_id <> 'documents' or (select edustore_private.admin_user()))
  with check (bucket_id <> 'documents' or (select edustore_private.admin_user()));
create policy edustore_storage_write_guard_delete on storage.objects as restrictive
  for delete to authenticated using (bucket_id <> 'documents' or (select edustore_private.admin_user()));
create policy edustore_storage_read on storage.objects for select to authenticated using (bucket_id = 'documents');
create policy edustore_storage_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and (select edustore_private.admin_user()));
create policy edustore_storage_delete on storage.objects for delete to authenticated
  using (bucket_id = 'documents' and (select edustore_private.admin_user()));

commit;
