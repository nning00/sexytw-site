import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanupReplacedMedia } from '../lib/cleanup-replaced-media.mjs';

const base = 'https://lsxrpubpbnshlqnnddgu.supabase.co/storage/v1/object/public/site-media/';
const id = n => '10000000-0000-4000-8000-' + String(n).padStart(12, '0');
const settings = n => 'sexytw/settings/' + id(n) + '.webp';
const old = settings(1);
const next = settings(2);
const legacy = 'settings/' + id(3) + '.webp';
const copied = 'sexytw/copied/' + 'a'.repeat(64) + '.webp';

// A purely in-process client. The separate SQL fixture exercises the real
// reference lookup and Storage RLS, including an edit between check and removal.
function fixture({ origin = base, check = () => ({ data: true }), remove } = {}) {
  const buckets = [], checks = [], deletions = [];
  const client = {
    storage: {
      from(bucket) {
        buckets.push(bucket);
        return {
          getPublicUrl: key => ({ data: { publicUrl: origin + key } }),
          async remove(keys) {
            deletions.push([...keys]);
            return remove ? remove(keys) : { data: keys.map(name => ({ name })), error: null };
          },
        };
      },
    },
    rpc(name, args) {
      return {
        async abortSignal(signal) {
          checks.push({ name, args, bounded: signal instanceof AbortSignal });
          return check(args);
        },
      };
    },
  };
  return { buckets, checks, deletions, run: (before, after, scope) => cleanupReplacedMedia(client, before, after, scope) };
}

const profileId = id(11);
const syncedKey = (profile = profileId, hex = 'abcdef0123456789abcdef01') =>
  'sexytw/profiles/synced/' + profile + '/' + hex + '.webp';
const synced = syncedKey();
const scope = { profileId, sourcePaths: [synced] };
const replacement = 'sexytw/profiles/' + profileId + '/' + id(12) + '.webp';

test('an exact, source-backed synced photo uses its own owner-bound RPC once', async () => {
  const f = fixture();
  await f.run([synced, synced], [replacement, base + replacement], scope);
  assert.deepEqual(f.buckets, ['site-media']);
  assert.deepEqual(f.checks, [{
    name: 'sexytw_release_synced_photo', bounded: true,
    args: { old_path: synced, new_paths: [replacement], owner_profile: profileId },
  }]);
  assert.deepEqual(f.deletions, [[synced]]);
});

test('a guessed synced filename, absent source proof or different owner cannot even reach the release RPC', async () => {
  const guessed = syncedKey(profileId, '0'.repeat(24));
  const other = syncedKey(id(13));
  const f = fixture();
  for (const proof of [undefined, null, {}, { profileId }, { sourcePaths: [synced] },
    { profileId, sourcePaths: synced }, { profileId, sourcePaths: [] },
    { profileId, sourcePaths: [guessed, other, synced + '.bak'] },
    { profileId: id(13), sourcePaths: [synced, other] }]) {
    await f.run([synced], [replacement], proof);
  }
  await f.run([guessed, other], [], { profileId, sourcePaths: [synced, other] });
  assert.deepEqual(f.checks, []);
  assert.deepEqual(f.deletions, []);
});

test('even an allowlist entry cannot authorize malformed synced paths or a foreign project', async () => {
  const invalid = [syncedKey(profileId, 'a'.repeat(23)), syncedKey(profileId, 'a'.repeat(25)),
    syncedKey(profileId, 'A'.repeat(24)), syncedKey(profileId, 'g'.repeat(24)), syncedKey(profileId, id(7)),
    synced.replace('.webp', '.jpg'), synced.replace('.webp', '.WEBP'), synced + '?x=1', synced + '#v2',
    synced.replace('/synced/', '/synced/../synced/'), synced.replace('/synced/', '/synced%2F'),
    synced.replace('sexytw/', 'foreign/'), '/' + synced, base.replace('lsxrpubpbnshlqnnddgu', 'foreign') + synced];
  const f = fixture();
  await f.run(invalid, [], { profileId, sourcePaths: invalid });
  const malformedOwner = syncedKey('not-a-uuid');
  await f.run([malformedOwner], [], { profileId: 'not-a-uuid', sourcePaths: [malformedOwner] });
  const foreign = fixture({ origin: base.replace('lsxrpubpbnshlqnnddgu', 'foreign') });
  await foreign.run([synced], [replacement], scope);
  for (const client of [f, foreign]) {
    assert.deepEqual(client.checks, []);
    assert.deepEqual(client.deletions, []);
  }
});

test('mixed removal preserves shared and unproven synced objects without changing the ordinary RPC', async () => {
  const shared = syncedKey(profileId, 'f'.repeat(24));
  const guessed = syncedKey(profileId, '1'.repeat(24));
  const f = fixture({ check: ({ old_path }) => ({ data: old_path !== shared }) });
  await f.run([old, shared, guessed, synced], [], { profileId, sourcePaths: [shared, synced] });
  assert.deepEqual(f.checks, [
    { name: 'sexytw_media_removable', args: { old_path: old, new_paths: [] }, bounded: true },
    ...[shared, synced].map(old_path => ({
      name: 'sexytw_release_synced_photo', args: { old_path, new_paths: [], owner_profile: profileId }, bounded: true,
    })),
  ]);
  assert.deepEqual(f.deletions, [[old, synced]]);
});

test('synced source proof cannot authorize a replacement; missing or unlinked new photos retain the old file', async () => {
  const f = fixture({ check: ({ new_paths }) => ({ data: new_paths.every(key => key === replacement) }) });
  const another = syncedKey(profileId, '2'.repeat(24));
  for (const bad of [synced, another, null, '../image.webp', replacement + '?bad']) {
    await f.run([synced, old], [replacement, bad], { profileId, sourcePaths: [synced, another] });
  }
  assert.deepEqual(f.checks, []);
  await f.run([synced], [replacement, settings(99)], scope);
  assert.deepEqual(f.checks.map(c => c.args.new_paths), [[replacement, settings(99)]]);
  assert.deepEqual(f.deletions, []);
});

test('an uncertain synced release RPC prevents removal of the whole batch, with no ordinary fallback', async t => {
  t.mock.method(console, 'warn', () => {});
  for (const fail of [() => ({ data: true, error: { code: 'denied' } }), () => ({ data: null }),
    () => ({ data: 'true' }), () => { throw new Error('network error'); }]) {
    const f = fixture({ check: ({ old_path }) => old_path === synced ? fail() : { data: true } });
    await assert.doesNotReject(f.run([old, synced, legacy], [replacement], scope));
    assert.deepEqual(f.checks.map(c => c.name), ['sexytw_media_removable', 'sexytw_release_synced_photo']);
    assert.deepEqual(f.deletions, []);
  }
});

test('only detached, approved objects are removed; aliases and replacement paths are deduplicated', async () => {
  const f = fixture({ check: ({ old_path }) => ({ data: old_path !== legacy }) });
  await f.run([old, base + old, next, legacy, copied], [base + next, next]);
  assert.deepEqual(f.buckets, ['site-media']);
  assert.deepEqual(f.checks, [old, legacy, copied].map(old_path => ({
    name: 'sexytw_media_removable', args: { old_path, new_paths: [next] }, bounded: true,
  })));
  assert.deepEqual(f.deletions, [[old, copied]]);
});

test('explicit removal without a replacement still checks old settings and every supported admin image location', async () => {
  const paths = [legacy, copied, old, 'sexytw/services/' + id(4) + '.jpg',
    'sexytw/articles/covers/' + id(5) + '.png', 'sexytw/profiles/' + id(6) + '.jpeg',
    ...['regions', 'articles', 'profiles'].map(dir => 'sexytw/' + dir + '/' + id(7) + '/' + id(8) + '.webp')];
  const f = fixture();
  await f.run(paths.map(key => base + key), []);
  assert.deepEqual(f.checks.map(c => c.args), paths.map(old_path => ({ old_path, new_paths: [] })));
  assert.deepEqual(f.deletions, [paths]);
});

test('wrong project, bucket or URL prefix never reaches RPC or Storage deletion', async () => {
  for (const origin of [base.replace('lsxrpubpbnshlqnnddgu', 'foreign'), base.replace('site-media', 'another'), base.replace('https:', 'http:')]) {
    const f = fixture({ origin });
    await f.run([old], [next]);
    assert.deepEqual(f.checks, []);
    assert.deepEqual(f.deletions, []);
  }
});

test('unknown old paths are not candidates, and any unknown new path prevents cleanup', async () => {
  const invalid = [null, undefined, '', 1, {}, '/placeholders/hero.svg', '/' + old, old + '?v=1', old + '#fragment',
    old + '\n', old.replace('/', '\\'), old.replace('/', '%2F'), '../' + old, 'sexytw/../' + old,
    base.replace('lsxrpubpbnshlqnnddgu', 'foreign') + old, 'https://example.invalid/' + old,
    'sexytw/profiles/synced/' + id(8) + '/' + id(9) + '.webp', old.replace('webp', 'mp4'),
    'settings/name.webp', 'foreign/settings/' + id(5) + '.png', copied.slice(1)];
  const f = fixture();
  await f.run(invalid, [next]);
  for (const bad of invalid) await f.run([old], [next, bad]);
  await f.run([old], undefined);
  await f.run([old], [base + old]);
  await f.run([], [next]);
  assert.deepEqual(f.checks, []);
  assert.deepEqual(f.deletions, []);
});

test('oversized batches are retained, not silently truncated', async () => {
  const f = fixture();
  const tooMany = Array.from({ length: 33 }, (_, i) => settings(i + 100));
  await f.run(tooMany, [next]);
  await f.run([old], tooMany);
  assert.deepEqual(f.checks, []);
  assert.deepEqual(f.deletions, []);
});

test('a missing or unlinked new image blocks deletion even if other replacements succeeded', async () => {
  const available = new Set([next]);
  const f = fixture({ check: ({ new_paths }) => ({ data: new_paths.every(path => available.has(path)) }) });
  await f.run([old], [next, settings(99)]);
  assert.deepEqual(f.checks[0].args.new_paths, [next, settings(99)]);
  assert.deepEqual(f.deletions, []);
});

test('an unavailable, errored or ambiguous RPC stops the whole batch, including earlier approvals', async t => {
  t.mock.method(console, 'warn', () => {});
  for (const failure of [() => ({ data: true, error: { code: 'denied' } }), () => ({ data: null }),
    () => ({ data: 'true' }), () => ({ data: 1 }), () => { throw new Error('request failed'); }]) {
    const f = fixture({ check: ({ old_path }) => old_path === old ? { data: true } : failure() });
    await assert.doesNotReject(f.run([old, legacy, copied], [next]));
    assert.deepEqual(f.checks.map(c => c.args.old_path), [old, legacy]);
    assert.deepEqual(f.deletions, []);
  }
});

test('Storage errors or partial replies cannot fail a completed save or trigger a second delete', async t => {
  t.mock.method(console, 'warn', () => {});
  for (const remove of [() => ({ error: { code: 'denied' } }), () => ({ data: [] }),
    () => { throw new Error('unknown outcome'); }]) {
    const f = fixture({ remove });
    await assert.doesNotReject(f.run([old], [next]));
    assert.deepEqual(f.deletions, [[old]]);
  }
});

test('all five editors use guarded cleanup after cache refresh; no direct delete or speculative rollback', () => {
  const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
  for (const form of ['SettingsForm', 'ContentSettingsForm', 'RegionEditor', 'ProfileForm', 'ArticleForm']) {
    const src = read('components/admin/' + form + '.tsx');
    assert.match(src, /from ["']@\/lib\/cleanup-replaced-media(?:\.mjs)?["']/, form);
    const refresh = src.indexOf('await refreshPublicContent(');
    const cleanup = src.indexOf('await cleanupReplacedMedia(');
    assert.ok(refresh >= 0 && cleanup > refresh, form + ' must revalidate before cleanup');
    assert.doesNotMatch(src, /\.remove\s*\(/, form);
  }
  const route = read('app/api/admin/articles/save/route.ts');
  assert.doesNotMatch(route, /\.remove\s*\(/);
  assert.match(route, /cleanup:\s*\{\s*oldPaths,\s*newPaths\s*\}/);
});
