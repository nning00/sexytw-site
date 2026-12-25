import test from "node:test";
import assert from "node:assert/strict";
import { setImmediate } from "node:timers/promises";
import { createClient } from "@supabase/supabase-js";
import { publicRead } from "../lib/public-read.mjs";
import { publicReadOnce, withPublicReadScope } from "../lib/public-read-scope.mjs";
import { queryCityProfilePage } from "../lib/city-pagination.mjs";

// Exercise the installed SDK, including its built-in retry setting, without HTTP.
function fixture(reply) {
  const requests = [];
  const client = createClient("https://fixture.invalid", "fixture-public-key", {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: async (url, init) => {
      requests.push({ url: new URL(url), init });
      return reply(requests.length);
    } },
  });
  return { client, requests };
}

test("one 57014 timeout retries the same live city query with its visibility filters", async () => {
  const { client, requests } = fixture(n => n === 1
    ? Response.json({ code: "57014", message: "statement timeout" }, { status: 500 })
    : Response.json([{ profiles: { id: "visible" } }], { status: 206, headers: { "Content-Range": "20-20/21" } }));
  const result = await queryCityProfilePage(client, "test-city", 2);
  assert.deepEqual(result, { profiles: [{ id: "visible" }], total: 21 });
  assert.equal(requests.length, 2);
  assert.equal(requests[0].url.href, requests[1].url.href);
  assert.notEqual(requests[0].init.signal, requests[1].init.signal);
  for (const { url, init } of requests) {
    assert.equal(init.method, "GET");
    assert.equal(url.searchParams.get("profiles.status"), "eq.published");
    assert.equal(url.searchParams.get("profiles.source_missing_at"), "is.null");
    assert.equal(url.searchParams.get("offset"), "20");
  }
});

test("SDK 503 retries stop at two total requests, even if metadata and page both render", async t => {
  const messages = [];
  t.mock.method(console, "warn", line => messages.push(line));
  const { client, requests } = fixture(() => Response.json({ message: "private-db-message" }, { status: 503 }));
  const load = () => publicReadOnce("profiles:private-slug", () => publicRead("profile",
    () => client.from("profiles").select("id").eq("slug", "private-slug").maybeSingle()));
  const { response } = await withPublicReadScope(async () => {
    await assert.rejects(load(), /^Error: Public database read failed$/);
    await assert.rejects(load(), /^Error: Public database read failed$/);
    return new Response("framework fallback", { status: 404 });
  });
  assert.equal(requests.length, 2);
  assert.equal(response.status, 503);
  assert.match(response.headers.get("Cache-Control"), /no-store/);
  assert.doesNotMatch(await response.text(), /private-|framework fallback/);
  assert.equal(messages.length, 1);
  assert.equal(JSON.parse(messages[0]).stage, "profile");
  assert.doesNotMatch(messages[0], /private-|fixture-public-key/);
});

test("genuine zero rows are not retried, but a normalized empty upstream 404 is not a missing row", async () => {
  const { client, requests } = fixture(n => n === 1 ? Response.json([]) : new Response(null, { status: 404 }));
  const lookup = () => client.from("articles").select("id").maybeSingle();
  const unexpected = () => { throw Error("unexpected fallback"); };
  assert.equal((await publicRead("article", lookup, unexpected)).data, null);
  assert.equal(requests.length, 1);
  await assert.rejects(publicRead("article", lookup, unexpected), /Public database read failed/);
  assert.equal(requests.length, 2);
});

test("known schema drift can use a legacy projection; permissions and rate limits never do", async () => {
  let legacyCalls = 0;
  const legacy = async () => { legacyCalls++; return { data: { id: "legacy" }, error: null }; };
  const read = status => publicRead("article", async () => ({ status, error: { code: "42703" } }), legacy);
  assert.equal((await read(400)).data.id, "legacy");
  for (const status of [401, 403, 429]) await assert.rejects(read(status), /Public database read failed/);
  assert.equal(legacyCalls, 1);
});

test("both hung attempts are aborted and bounded even if the fetch implementation ignores abort", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { client, requests } = fixture(() => new Promise(() => {}));
  const done = assert.rejects(queryCityProfilePage(client, "city", 3), /City profile query failed/);
  await setImmediate();
  for (let n = 0; n < 2; n++) {
    t.mock.timers.tick(6499);
    assert.equal(requests[n].init.signal.aborted, false);
    t.mock.timers.tick(1);
    assert.equal(requests[n].init.signal.aborted, true);
    await setImmediate();
    t.mock.timers.tick(100);
    await setImmediate();
  }
  await done;
  assert.equal(requests.length, 2);
});

test("malformed counts, bad category results and ambiguous matches do not produce false 404s", async () => {
  await assert.rejects(publicRead("city-page", async () => ({ data: [], count: null })), /City profile query failed/);
  await assert.rejects(publicRead("article-categories", async () => ({ data: null })), /Public database read failed/);
  await assert.rejects(publicRead("region", async () => ({ status: 406, error: { code: "PGRST116" } })), /Public database read failed/);
});
