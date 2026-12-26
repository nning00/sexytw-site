-- sexytw.cc only. No grants on Storage or CMS records. Never DELETE Storage metadata.
-- Only normal admin uploads and verified old formats. Synced media is a separate lifecycle.
create function public.sexytw_managed_photo(path text) returns boolean
language sql immutable strict security invoker set search_path = '' as $$
  select length(path) <= 180 and (
    path ~ '^sexytw/copied/[0-9a-f]{64}\.webp$'
    or path ~ '^(settings|sexytw/(settings|services|profiles|articles/covers|(profiles|articles|regions)/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}))/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(webp|png|jpe?g|gif|avif|ico)$'
  )
$$;

-- Decode ASCII path characters in URLs/JSON/HTML before comparing references.
-- Unrelated encoded prose must not prevent cleanup everywhere.
create function public.sexytw_photo_text(body text) returns text
language plpgsql immutable strict security invoker set search_path = '' as $$
declare
  val text := lower(body);
  prior text;
  token text[];
  code integer;
begin
  for n in 1..3 loop
    exit when val !~ '(%|\\u00|&#)';
    prior := val;
    for token in select distinct m from regexp_matches(val,
       '((?:%|\\+u00|&#x0*)([0-7][a-f0-9])|&#0*([0-9]{1,3});)', 'g') m loop
      code := coalesce(('x'||token[2])::bit(8)::int, token[3]::int);
      if code between 32 and 126 then
        val := replace(val, token[1] || case when token[1] like '&#x%' then ';' else '' end,
          lower(chr(code)));
      end if;
    end loop;
    exit when val=prior;
  end loop;
  return val;
end $$;

-- Content writers share a short transaction lock. An in-flight write causes cleanup
-- to skip, not wait. A stale editor cannot save an already removed managed path.
create function public.sexytw_validate_photo_write() returns trigger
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
      '((?:sexytw/(?:copied|settings|services|profiles|articles|regions)|settings)/(?:[0-9a-f-]{36}/|covers/)?[0-9a-f-]{36,64}\.[a-z0-9]+)', 'g') m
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

-- Public RPC: true only when we have positive proof of every replacement AND
-- negative proof across the whole CMS. Volatile so reads see commits after locking.
create function public.sexytw_media_removable(old_path text, new_paths text[]) returns boolean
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

revoke execute on function public.sexytw_managed_photo(text) from public, anon;
revoke execute on function public.sexytw_photo_text(text) from public, anon;
grant execute on function public.sexytw_photo_text(text) to authenticated, service_role;
revoke execute on function public.sexytw_validate_photo_write() from public, anon, authenticated;
revoke execute on function public.sexytw_media_removable(text,text[]) from public, anon, service_role;
grant execute on function public.sexytw_managed_photo(text) to authenticated, service_role;
grant execute on function public.sexytw_media_removable(text,text[]) to authenticated;

do $guards$
declare rel text;
begin
  foreach rel in array array['site_settings','articles','article_images','article_categories',
     'profiles','profile_images','profile_source_images','regions','cities'] loop
    execute format('create trigger sexytw_photo_write before insert or update on public.%I
      for each row execute function public.sexytw_validate_photo_write()',rel);
  end loop;
end $guards$;

-- Restrictive: never adds DELETE rights. Even stale clients are checked inside
-- the Storage API delete transaction, not just during browser preflight.
create policy sexytw_guard_admin_photo_delete on storage.objects as restrictive
for delete to authenticated using (
  bucket_id <> 'site-media' or (
    storage.allow_only_operation('storage.object.delete_many')
    and public.sexytw_media_removable(name, array[]::text[])
  )
);
