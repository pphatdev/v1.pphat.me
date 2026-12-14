import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";
import { withRegionalCache } from "@opennextjs/cloudflare/overrides/incremental-cache/regional-cache";
import memoryQueue from "@opennextjs/cloudflare/overrides/queue/memory-queue";

// https://opennext.js.org/cloudflare/caching
const config = defineCloudflareConfig({
    // Page and fetch cache (e.g. `next: { revalidate: 3600 }`) persisted in R2
    // (binding NEXT_INC_CACHE_R2_BUCKET), with hot entries kept in Cloudflare's
    // per-region cache so most requests skip the R2 read.
    incrementalCache: withRegionalCache(r2IncrementalCache, { mode: "long-lived" }),
    // Refreshes stale entries in the background once `revalidate` expires.
    // Calls the worker through the WORKER_SELF_REFERENCE service binding.
    queue: memoryQueue,
    // No tag cache: the site never calls revalidateTag/revalidatePath.
});

// OpenNext shells out to the package manager to run the Next build, defaulting
// to `pnpm build` (@opennextjs/aws build/buildNextApp.js). Workers Builds runs
// `pnpm run build`, so `build` has to produce the worker -- which means it runs
// this very pipeline, and without an override OpenNext would re-enter it and
// loop forever. Point it at the plain Next build instead.
export default { ...config, buildCommand: "pnpm run build:next" };
