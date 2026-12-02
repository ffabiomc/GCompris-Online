// SPDX-License-Identifier: GPL-3.0-or-later
// "Make available offline": downloads every file of the site (listed in
// offline.json at build time, see vite.config.ts) into the cache the
// service worker (public/sw.js) serves from.

import { load, save } from "./storage";

/** Same name as in public/sw.js. */
export const CACHE = "gcompris-online-v1";

interface OfflineFile {
  path: string;
  size: number;
  hash: string;
}

export interface OfflineList {
  version: string;
  files: OfflineFile[];
}

export interface Progress {
  done: number;
  total: number;
  bytes: number;
  totalBytes: number;
}

export const offlineSupported = (): boolean =>
  import.meta.env.PROD && "caches" in window && "serviceWorker" in navigator;

/** Version of the site that is fully stored, or null. */
export const offlineVersion = (): string | null => load<string | null>("offline", null);

const base = () => new URL(import.meta.env.BASE_URL, location.href.split("#")[0]);
const urlOf = (path: string) => new URL(path, base()).href;
/** Where the list of the stored version is kept (never served to the page). */
const storedListKey = () => urlOf("offline.json?stored");

export async function fetchList(): Promise<OfflineList> {
  const res = await fetch(urlOf("offline.json"), { cache: "no-store" });
  if (!res.ok) throw new Error(`offline.json: ${res.status}`);
  return (await res.json()) as OfflineList;
}

/** Files of `list` that are not stored yet, or changed since they were. */
async function pending(cache: Cache, list: OfflineList): Promise<OfflineFile[]> {
  const keys = new Set((await cache.keys()).map((r) => r.url));
  const old = await cache.match(storedListKey());
  const oldHash = new Map<string, string>();
  if (old) for (const f of ((await old.json()) as OfflineList).files) oldHash.set(f.path, f.hash);
  return list.files.filter((f) => !keys.has(urlOf(f.path)) || (oldHash.has(f.path) && oldHash.get(f.path) !== f.hash));
}

/** How much is still to download. */
export async function missing(list: OfflineList): Promise<{ files: number; bytes: number }> {
  const todo = await pending(await caches.open(CACHE), list);
  return { files: todo.length, bytes: todo.reduce((s, f) => s + f.size, 0) };
}

/** Downloads every missing or changed file, 6 at a time. */
export async function downloadAll(list: OfflineList, onProgress: (p: Progress) => void, signal?: AbortSignal): Promise<void> {
  // Ask the browser not to evict the data when space runs low.
  await navigator.storage?.persist?.().catch(() => false);
  const cache = await caches.open(CACHE);
  const todo = await pending(cache, list);
  const totalBytes = list.files.reduce((s, f) => s + f.size, 0);
  const p: Progress = {
    done: list.files.length - todo.length,
    total: list.files.length,
    bytes: totalBytes - todo.reduce((s, f) => s + f.size, 0),
    totalBytes,
  };
  onProgress({ ...p });

  let next = 0;
  let failed = 0;
  const worker = async () => {
    while (next < todo.length) {
      if (signal?.aborted) throw new DOMException("aborted", "AbortError");
      const f = todo[next++];
      let ok = false;
      for (let attempt = 0; attempt < 3 && !ok; attempt++) {
        try {
          const res = await fetch(urlOf(f.path), { signal, cache: "reload" });
          if (res.ok) {
            await cache.put(urlOf(f.path), res);
            ok = true;
          }
        } catch (e) {
          if (signal?.aborted) throw e;
        }
      }
      if (!ok) failed++;
      p.done++;
      p.bytes += f.size;
      onProgress({ ...p });
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  if (failed) throw new Error(`${failed} files failed`);

  // The page itself, under the key the service worker uses for navigations.
  const page = await fetch(base().href, { cache: "reload" });
  if (page.ok) await cache.put(base().href, page);

  // Old builds' scripts are no longer needed.
  const wanted = new Set(list.files.map((f) => urlOf(f.path)));
  for (const req of await cache.keys()) {
    if (new URL(req.url).pathname.includes("/assets/") && !wanted.has(req.url)) await cache.delete(req);
  }
  await cache.put(storedListKey(), new Response(JSON.stringify(list), { headers: { "Content-Type": "application/json" } }));
  save("offline", list.version);
}

/** Removes everything stored for offline use. */
export async function removeOffline(): Promise<void> {
  await caches.delete(CACHE);
  save("offline", null);
}

/**
 * After a new version of the site is published, a device that had
 * everything offline downloads what changed, quietly, on the next visit.
 */
export async function keepOfflineUpToDate(): Promise<void> {
  if (!offlineSupported() || !offlineVersion() || !navigator.onLine) return;
  try {
    const list = await fetchList();
    if (list.version !== offlineVersion()) await downloadAll(list, () => {});
  } catch {
    // Try again next time.
  }
}
