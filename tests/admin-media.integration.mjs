// In-memory PostgreSQL only. No Supabase client, network, credentials or production data.
// Point PGLITE_ROOT at a separate directory with @electric-sql/pglite installed,
// then run: node --test tests/admin-media.integration.mjs
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';

const requireFixture = createRequire(process.env.PGLITE_ROOT
  ? process.env.PGLITE_ROOT + '/package.json'
  : import.meta.url);
const { PGlite } = requireFixture('@electric-sql/pglite');
const migrations = new URL('../supabase/migrations/', import.meta.url);
const sqlFiles = readdirSync(migrations).filter(name => name.endsWith('_sexytw_admin_media.sql'));
assert.equal(sqlFiles.length, 1, 'expected exactly one admin media migration');
const migration = readFileSync(new URL(sqlFiles[0], migrations), 'utf8');

const admin = '20000000-0000-4000-a000-000000000001';
const user = '20000000-0000-4000-a000-000000000002';
const key = n => 'sexytw/settings/10000000-0000-4000-8000-' + String(n).padStart(12, '0') + '.webp';
const old = key(1);
const next = key(2);
const unused = key(3);
const unknown = 'sexytw/unknown/' + key(4).split('/').pop();

const fixture = `
  create role anon;
  create role authenticated;
  create role service_role bypassrls;
  create schema storage;
  create schema auth;
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  create table public.admin_users(user_id uuid primary key);
  insert into public.admin_users values ('${admin}');
  create function public.is_admin() returns boolean language sql stable as $$
    select exists(select from public.admin_users where user_id=auth.uid())
  $$;
  create function storage.allow_only_operation(op text) returns boolean language sql stable as $$
    select op=current_setting('storage.operation', true)
  $$;
  create table storage.objects (
    id uuid default gen_random_uuid() primary key, name text not null, bucket_id text not null,
    version text default gen_random_uuid()::text, owner_id text default auth.uid()::text,
    metadata jsonb default '{"mimetype":"image/webp","size":512,"eTag":"fixture"}',
    created_at timestamptz default now(), updated_at timestamptz default now(),
    archived_at timestamptz, is_delete_marker boolean default false, is_versioned boolean default false,
    unique(bucket_id,name)
  );
  create table public.site_settings(key text primary key,value jsonb,updated_at timestamptz default now());
  create table public.profiles(id uuid primary key default gen_random_uuid(),card_image_path text,status text,introduction text);
  create table public.profile_images(id uuid primary key default gen_random_uuid(),profile_id uuid,storage_path text);
  create table public.profile_source_images(profile_id uuid,storage_path text,source_url text);
  create table public.articles(id uuid primary key default gen_random_uuid(),cover_image_path text,content jsonb,status text);
  create table public.article_images(id uuid primary key default gen_random_uuid(),article_id uuid,storage_path text);
  create table public.article_categories(id uuid primary key default gen_random_uuid(),published boolean);
  create table public.regions(id uuid primary key default gen_random_uuid(),image_path text,published boolean);
  create table public.cities(id uuid primary key default gen_random_uuid(),region_id uuid,summary text,published boolean);
  create table public.sexytw_media_cleanup_queue(storage_path text primary key,queued_at timestamptz default now());
  grant usage on schema public,auth,storage to anon,authenticated,service_role;
  grant select,insert,update,delete on all tables in schema public to authenticated;
  grant select on storage.objects to anon,authenticated;
  grant delete on storage.objects to authenticated;
  alter table storage.objects enable row level security;
  create policy public_read_media on storage.objects for select to anon,authenticated using (bucket_id='site-media');
  create policy admin_delete_media on storage.objects for delete to authenticated using (bucket_id='site-media' and public.is_admin());
  alter table public.articles enable row level security;
  create policy fixture_articles on public.articles for all to authenticated using (public.is_admin());
  select set_config('request.jwt.claim.sub','${admin}',false);
  select set_config('storage.operation','storage.object.delete_many',false);
  select set_config('request.method','DELETE',false);
`;

test('sexytw: admin replacement, reference checks and actual delete policy', async t => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(fixture);
  for (const path of [old, next, unused, unknown]) {
    await db.query("insert into storage.objects(bucket_id,name) values ('site-media',$1)", [path]);
  }
  await db.exec(migration);
  await db.exec('set role authenticated');

  const canRemove = async (path, replacements = [next]) =>
    (await db.query('select public.sexytw_media_removable($1::text,$2::text[]) as ok', [path, replacements])).rows[0].ok;
  // This DELETE exercises the fake table's RLS in PGlite, never a Storage API or a real bucket.
  const remove = async path =>
    (await db.query("delete from storage.objects where bucket_id='site-media' and name=$1 returning name", [path])).rows.map(r => r.name);
  const save = path => db.query("update site_settings set value=jsonb_build_object('hero_image',$1::text) where key='homepage'", [path]);

  await db.query("insert into site_settings(key,value) values('homepage', jsonb_build_object('hero_image',$1::text))", [old]);
  assert.equal(await canRemove(old, []), false);
  assert.deepEqual(await remove(old), []);
  await save(next);
  await db.query("insert into articles(status,content) values ('draft',to_jsonb($1::text))", ["I&#39;m not using this %31%2D image."]);
  assert.equal(await canRemove(old), true, 'valid replacement and old path detached');
  await db.exec('begin; reset role; drop policy sexytw_guard_admin_photo_delete on storage.objects; set role authenticated');
  assert.equal(await canRemove(old), false, 'no approval without delete-time protection');
  await db.exec('rollback');
  assert.equal(await canRemove(old, [key(99)]), false, 'missing object');
  assert.equal(await canRemove(old, [next, unused]), false, 'uploaded but not linked');
  assert.equal(await canRemove(unknown), false);
  assert.deepEqual(await remove(unknown), []);

  for (const [label, sql, path] of [
    ['draft cover', "insert into articles(status,cover_image_path) values ('draft',$1)", old],
    ['escaped stem', "insert into articles(status,content) values ('draft',to_jsonb($1::text))", old.replace('-', '%252d').replace('-', '&#x2d;').replace('-', '&#45;')],
    ['other settings', "insert into site_settings(key,value) values ('services',jsonb_build_array(jsonb_build_object('image',$1::text)))", old],
    ['encoded article body', "insert into articles(status,content) values ('draft',jsonb_build_array(jsonb_build_object('text',$1::text)))", '/_next/image?url=' + encodeURIComponent('/storage/v1/object/public/site-media/' + old)],
    ['profile source', 'insert into profile_source_images(storage_path) values ($1)', old],
    ['hidden region', 'insert into regions(image_path,published) values ($1,false)', old],
    ['article photo', 'insert into article_images(storage_path) values ($1)', old],
    ['profile photo', 'insert into profile_images(storage_path) values ($1)', old],
  ]) {
    await db.exec('begin');
    try {
      await db.query(sql, [path]);
      assert.equal(await canRemove(old), false, label);
      assert.deepEqual(await remove(old), [], 'second check at delete: ' + label);
    } finally {
      await db.exec('rollback');
    }
  }

  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [user]);
  assert.equal(await canRemove(old), false, 'authenticated non-admin');
  assert.deepEqual(await remove(old), []);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [admin]);
  assert.deepEqual(await remove(old), [old]);
  assert.deepEqual(await remove(next), []);
  await assert.rejects(save(old), 'stale editor must not reintroduce a removed file');
  await assert.rejects(save(old.replace('-', '%252d')), 'encoded stale path must not be reintroduced');
  const saved = await db.query("select value->>'hero_image' as path from site_settings where key='homepage'");
  assert.equal(saved.rows[0].path, next);
});
