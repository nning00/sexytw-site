-- sexytw.cc only. No import/backfill, new schedule or changes to Storage grants.
-- A short-lived receipt is minted only by a real administrator's profile edit.
-- It survives cascading deletes and binds cleanup to the original Storage version.
create schema sexytw_photo_guard;
revoke all on schema sexytw_photo_guard from public, anon, authenticated, service_role;
grant usage on schema sexytw_photo_guard to authenticated;

create table sexytw_photo_guard.detached (
  actor uuid not null,
  owner_profile uuid not null,
  storage_path text not null,
  object_id uuid not null,
  object_version text not null,
  approved boolean not null default false,
  removed_at timestamptz not null default clock_timestamp()
);
create index detached_lookup on sexytw_photo_guard.detached(actor,storage_path);
alter table sexytw_photo_guard.detached enable row level security;
revoke all on sexytw_photo_guard.detached from public, anon, authenticated, service_role;
grant select, insert, delete, update (approved) on sexytw_photo_guard.detached to authenticated;
create policy own_approval on sexytw_photo_guard.detached for update to authenticated
  using (actor=(select auth.uid()) and (select public.is_admin()))
  with check (actor=(select auth.uid()) and (select public.is_admin()));
create policy own_detachment on sexytw_photo_guard.detached for select to authenticated
  using (actor=(select auth.uid()) and (select public.is_admin()));
create policy event_only on sexytw_photo_guard.detached for insert to authenticated
  with check (pg_trigger_depth()>0 and actor=(select auth.uid()) and (select public.is_admin()));
create policy expire_only on sexytw_photo_guard.detached for delete to authenticated
  using (removed_at < now()-interval '15 minutes' and (select public.is_admin()));

create function sexytw_photo_guard.record_edit() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  subject_id uuid;
  previous_path text;
begin
  if current_user='authenticated' and auth.uid() is not null and public.is_admin() then
    if tg_table_name='profiles' then
      subject_id := old.id;
      if tg_op='UPDATE' then previous_path := old.card_image_path; end if;
    else
      subject_id := old.profile_id;
      previous_path := old.storage_path;
    end if;
    if (tg_table_name='profiles' and tg_op='DELETE') or
        previous_path like 'sexytw/profiles/synced/%' then
      perform pg_catalog.pg_advisory_xact_lock_shared(881562,4411);
      delete from sexytw_photo_guard.detached where removed_at < now()-interval '15 minutes';
      insert into sexytw_photo_guard.detached(actor,owner_profile,storage_path,object_id,object_version)
        select auth.uid(), p.id, s.storage_path, o.id, o.version
        from public.profiles p
        join public.profile_source_images s on s.profile_id=p.id
        join storage.objects o on o.bucket_id='site-media' and o.name=s.storage_path
        where p.id=subject_id and p.source_provider='edc-public-catalog'
          and (previous_path is null or s.storage_path=previous_path)
          and s.storage_path ~ ('^sexytw/profiles/synced/'||p.id::text||'/[a-f0-9]{24}\.webp$')
          and o.version is not null and not o.is_versioned and not o.is_delete_marker
          and o.archived_at is null and o.metadata->>'mimetype'='image/webp'
          and (o.metadata->>'size')::bigint > 0;
    end if;
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end $$;
revoke execute on function sexytw_photo_guard.record_edit() from public, anon, authenticated, service_role;

create trigger sexytw_record_profile_delete before delete on public.profiles
  for each row execute function sexytw_photo_guard.record_edit();
create trigger sexytw_record_card_change before update of card_image_path on public.profiles
  for each row when (old.card_image_path is distinct from new.card_image_path)
  execute function sexytw_photo_guard.record_edit();
create trigger sexytw_record_gallery_delete before delete on public.profile_images
  for each row execute function sexytw_photo_guard.record_edit();

create or replace function public.sexytw_managed_photo(path text) returns boolean
language sql immutable strict security invoker set search_path = '' as $$
  select length(path) <= 180 and (
    path ~ '^sexytw/profiles/synced/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{24}\.webp$'
    or path ~ '^sexytw/copied/[0-9a-f]{64}\.webp$'
    or path ~ '^(settings|sexytw/(settings|services|profiles|articles/covers|(profiles|articles|regions)/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}))/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(webp|png|jpe?g|gif|avif|ico)$'
  )
$$;

create or replace function public.sexytw_validate_photo_write() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  body text;
  path text;
begin
  perform pg_catalog.pg_advisory_xact_lock_shared(881562, 4411);
  body := public.sexytw_photo_text(to_jsonb(new)::text);
  if body !~ '(sexytw|settings)/' then return new; end if;
  for path in
    select distinct m[1] from regexp_matches(body,
      '(sexytw/profiles/synced/[0-9a-f-]{36}/[0-9a-f]{24}\.webp|(?:sexytw/(?:copied|settings|services|profiles|articles|regions)|settings)/(?:[0-9a-f-]{36}/|covers/)?[0-9a-f-]{36,64}\.[a-z0-9]+)', 'g') m
  loop
    if public.sexytw_managed_photo(path) and not exists (
      select from storage.objects o where o.bucket_id='site-media' and o.name=path
        and o.archived_at is null and not o.is_delete_marker
    ) then
      raise exception '圖片已不存在，請重新整理後再儲存。' using errcode='23514';
    end if;
  end loop;
  return new;
end $$;

create or replace function public.sexytw_media_removable(old_path text, new_paths text[]) returns boolean
language plpgsql volatile security invoker set search_path = '' as $$
declare
  target text;
  stem text;
begin
  if auth.uid() is null or public.is_admin() is not true or
     public.sexytw_managed_photo(old_path) is not true or new_paths is null or
     cardinality(new_paths)>32 or array_position(new_paths,null) is not null or
     old_path = any(new_paths) then return false; end if;
  if not exists (
    select from pg_catalog.pg_policy p join pg_catalog.pg_class c on c.oid=p.polrelid
    where p.polrelid='storage.objects'::regclass and c.relrowsecurity
      and p.polname='sexytw_guard_admin_photo_delete' and not p.polpermissive and p.polcmd='d'
  ) then return false; end if;
  if not pg_catalog.pg_try_advisory_xact_lock(881562,4411) then return false; end if;

  -- Checked both at preflight and *inside* the Storage DELETE policy.
  if old_path like 'sexytw/profiles/synced/%' and not exists (
    select from sexytw_photo_guard.detached d
      join storage.objects o on o.id=d.object_id and o.version=d.object_version
        and o.bucket_id='site-media' and o.name=d.storage_path
    where d.actor=auth.uid() and d.storage_path=old_path and d.approved
      and d.owner_profile::text=split_part(old_path,'/',4)
      and d.removed_at >= clock_timestamp()-interval '15 minutes'
      and o.metadata->>'mimetype'='image/webp'
  ) then return false; end if;

  foreach target in array array_prepend(old_path, new_paths) loop
    if public.sexytw_managed_photo(target) is not true or not exists (
      select from storage.objects o where o.bucket_id='site-media' and o.name=target
        and o.version is not null and o.archived_at is null and not o.is_delete_marker and not o.is_versioned
        and (o.metadata->>'size')::bigint > 0 and o.metadata->>'mimetype' like 'image/%'
        and (target like 'sexytw/%' or o.owner_id=auth.uid()::text)
    ) then return false; end if;
  end loop;

  foreach target in array new_paths loop
    if not (
      exists (select from public.site_settings s cross join lateral
        jsonb_path_query(s.value::jsonb,'$.** ? (@.type() == "string")') item where item#>>'{}'=target)
      or exists(select from public.regions where image_path=target)
      or exists(select from public.profiles where card_image_path=target)
      or exists(select from public.profile_images where storage_path=target)
      or exists(select from public.articles where cover_image_path=target)
      or exists(select from public.article_images where storage_path=target)
    ) then return false; end if;
  end loop;

  -- Match the unique file stem, even in embedded HTML, absolute URLs or
  -- transformed CDN paths. Unresolved encodings fail closed.
  stem := split_part(regexp_replace(old_path,'.*/',''),'.',1);
  if exists (
    select from (
      select to_jsonb(s)::text b from public.site_settings s
      union all select to_jsonb(a)::text from public.articles a
      union all select to_jsonb(i)::text from public.article_images i
      union all select to_jsonb(c)::text from public.article_categories c
      union all select to_jsonb(r)::text from public.regions r
      union all select to_jsonb(c)::text from public.cities c
      union all select to_jsonb(p)::text from public.profiles p
      union all select to_jsonb(i)::text from public.profile_images i
      union all select to_jsonb(i)::text from public.profile_source_images i
    ) as refs
    where strpos(public.sexytw_photo_text(b),stem)>0
       or (b ~ '(%25|&#|\\u00)' and public.sexytw_photo_text(b)
           ~ '(%(25|2d|3[0-9]|[46][1-6])|\\u00(2d|3[0-9]|[46][1-6])|&#(x0*[2-7][0-9a-f]|0*[0-9]{2,3});)')
  ) then return false; end if;
  return true;
end $$;

-- Only the detached owner's tracking row may be retired. If validation fails,
-- roll back that row too. Files are removed via the Storage API, never SQL.
create function public.sexytw_release_synced_photo(old_path text, new_paths text[], owner_profile uuid)
returns boolean language plpgsql volatile security invoker set search_path = '' as $$
declare
  affected integer;
begin
  if auth.uid() is null or public.is_admin() is not true or owner_profile is null
     or old_path is null or old_path !~ ('^sexytw/profiles/synced/'||owner_profile::text||'/[0-9a-f]{24}\.webp$')
     or new_paths is null or cardinality(new_paths)>32 then return false; end if;
  if not pg_catalog.pg_try_advisory_xact_lock(881562,4411) then return false; end if;
  if exists (select from public.profiles where card_image_path=old_path)
     or exists (select from public.profile_images where storage_path=old_path)
     then return false; end if;

  if exists (select from public.profiles where id=owner_profile) then
    if not exists (select from public.profiles where id=owner_profile and source_provider='edc-public-catalog')
      or exists (select from unnest(new_paths) t where not (
        exists (select from public.profiles where id=owner_profile and card_image_path=t)
        or exists (select from public.profile_images where profile_id=owner_profile and storage_path=t)
      )) then return false; end if;
    delete from public.profile_source_images
      where profile_id=owner_profile and storage_path=old_path;
    get diagnostics affected = row_count;
    if affected<>1 then raise exception using errcode='PT409',message='Ambiguous mapping'; end if;
  elsif cardinality(new_paths)<>0 then
    return false;
  end if;

  -- The approval and any tracking change commit only if the full check passes.
  update sexytw_photo_guard.detached as d set approved=true
    where actor=auth.uid() and d.owner_profile=sexytw_release_synced_photo.owner_profile
      and storage_path=old_path and removed_at>=clock_timestamp()-interval '15 minutes';
  if not found or public.sexytw_media_removable(old_path,new_paths) is not true then
    raise exception using errcode='PT409',message='Retain photo';
  end if;
  return true;
exception when sqlstate 'PT409' then
  return false;
end $$;

revoke execute on function public.sexytw_release_synced_photo(text,text[],uuid) from public, anon, service_role;
grant execute on function public.sexytw_release_synced_photo(text,text[],uuid) to authenticated;
