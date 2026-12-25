import { markPublicReadFailure } from "./public-read-scope.mjs";

const transientStatus = new Set([0, 408, 500, 502, 503, 504, 520, 521, 522, 523, 524]);
const legacySchema = new Set(["42703", "42P01", "PGRST200", "PGRST204", "PGRST205"]);

async function attempt(build, timeoutMs) {
  const controller = new AbortController();
  let timer;
  try {
    const query = build();
    // postgrest-js retries GETs by default; never multiply that budget here.
    query.retry?.(false);
    query.abortSignal?.(controller.signal);
    return await Promise.race([
      query,
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new DOMException("Read timeout", "TimeoutError"));
        }, timeoutMs);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

function validResult(stage, result) {
  if (!result || result.error || result.success === false) return false;
  // A 204 (including an empty upstream 404 normalized by the SDK) is not a
  // confirmed zero-row JSON result from these SELECT queries.
  if (result.status !== undefined && result.status !== 200 && result.status !== 206) return false;
  const { data, count } = result;
  if (stage === "city-page") return Array.isArray(data) && Number.isSafeInteger(count) && count >= data.length;
  if (stage === "article-categories") return Array.isArray(data);
  return data === null || (typeof data === "object" && !Array.isArray(data));
}

/**
 * Critical, idempotent public SELECTs only. Build a fresh query on each attempt.
 * An optional legacy projection may replace the retry for known schema errors.
 * @template T, [L=never]
 * @param {"region" | "city" | "city-page" | "profile" | "article" | "article-categories"} stage
 * @param {() => PromiseLike<T>} build
 * @param {() => PromiseLike<L>} [legacy]
 * @returns {Promise<T | L>}
 */
export async function publicRead(stage, build, legacy) {
  // Deep city pages perform an exact count as well as an ordered range read.
  const timeoutMs = stage === "city-page" ? 6500 : 4000;
  let query = build;
  for (let n = 1; n <= 2; n++) {
    let transient = false;
    try {
      const result = await attempt(query, timeoutMs);
      if (validResult(stage, result)) return result;
      if (stage === "city-page" && result?.error?.code === "PGRST103" &&
          (result.status === undefined || result.status === 416)) return result;
      if (n === 1 && legacy && legacySchema.has(result?.error?.code) &&
          (result.status === 400 || result.status === 404)) {
        query = legacy;
        continue;
      }
      transient = transientStatus.has(result?.status);
    } catch (error) {
      transient = error?.name === "TimeoutError" || error?.name === "AbortError" ||
        (error instanceof TypeError && /fetch|network/i.test(error.message));
    }
    if (!transient || n === 2) break;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  // Only the fixed stage name is logged. Never rethrow an upstream payload.
  markPublicReadFailure(stage);
  throw new Error(stage === "city-page" ? "City profile query failed" : "Public database read failed");
}
