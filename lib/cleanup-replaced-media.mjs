const bucket = 'site-media';
const base = 'https://lsxrpubpbnshlqnnddgu.supabase.co/storage/v1/object/public/site-media/';
const uuid = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const directory = '(?:settings|sexytw/(?:settings|services|profiles|articles/covers|(?:articles|profiles|regions)/' + uuid + '))';
const managed = new RegExp('^(?:' + directory + '/' + uuid + '\\.(?:webp|png|jpe?g|avif|gif|ico)|sexytw/copied/[a-f0-9]{64}\\.webp)$');

const synced = new RegExp('^sexytw/profiles/synced/(' + uuid + ')/[0-9a-f]{24}\\.webp$');

function key(value, scope) {
  if (typeof value !== 'string' || /[\s\\%?#]/.test(value)) return null;
  const path = value.startsWith(base) ? value.slice(base.length) : value;
  if (managed.test(path)) return path;
  const match = synced.exec(path);
  return match && match[1] === scope?.profileId && Array.isArray(scope.sourcePaths) &&
    scope.sourcePaths.includes(path) ? path : null;
}

// No deletion on missing RPC, ambiguous storage state, cross-project configuration,
// stale form values or network failure. Never turn successful saves into failures.
// The definitive, concurrent reference check is at DELETE time in Storage RLS.
/** @param {{profileId:string,sourcePaths:string[]}} [scope] Verified before the admin save. */
export async function cleanupReplacedMedia(client, oldPaths, newPaths, scope) {
  try {
    if (!Array.isArray(oldPaths) || !Array.isArray(newPaths) || !oldPaths.length) return;
    const next = [...new Set(newPaths.map(value => key(value)))];
    if (next.includes(null) || next.length > 32) return;
    const candidates = [...new Set(oldPaths.map(value => key(value, scope)).filter(k => k && !next.includes(k)))];
    if (!candidates.length || candidates.length > 32) return;
    const storage = client.storage.from(bucket);
    if (storage.getPublicUrl('target').data.publicUrl !== base + 'target') return;

    const eligible = [];
    const deadline = Date.now() + 6000;
    for (const path of candidates) {
      if (Date.now() >= deadline) return;
      const imported = synced.test(path);
      const { data, error } = await client.rpc(imported ? 'sexytw_release_synced_photo' : 'sexytw_media_removable', {
        old_path: path, new_paths: next, ...(imported ? { owner_profile: scope.profileId } : {}),
      }).abortSignal(AbortSignal.timeout(Math.max(1, deadline - Date.now())));
      if (error || typeof data !== 'boolean') return;
      if (data === true) eligible.push(path);
    }
    if (eligible.length) {
      // No retries on uncertain responses; the Storage client has no abortSignal.
      let timer;
      try {
        const result = await Promise.race([
          storage.remove(eligible),
          new Promise(resolve => { timer = setTimeout(() => resolve(null), 5000); }),
        ]);
        if (!result || result.error || result.data?.length !== eligible.length) {
          console.warn('圖片已儲存，舊圖清理結果未完全確認。');
        }
      } finally {
        clearTimeout(timer);
      }
    }
  } catch {
    console.warn('圖片已儲存，無法確認舊圖清理結果。');
  }
}
