// SPDX-License-Identifier: GPL-3.0-or-later
//
// Service worker do GCompris Online: deixa o site instalável e faz as
// atividades já abertas funcionarem sem internet.
//
// - Página (navegação): rede primeiro, cache se estiver offline.
// - assets/ (arquivos do Vite, com hash no nome, nunca mudam): cache primeiro.
// - Demais arquivos (níveis, imagens, sons, traduções): devolve o cache na
//   hora e atualiza em segundo plano.
// - Sons e vídeos pedidos com Range recebem a fatia certa (206) a partir do
//   arquivo inteiro guardado, senão o Safari não toca do cache.

const CACHE = "gcompris-online-v1";
const SHELL = ["./", "manifest.webmanifest", "icon-192.png", "icon-512.png",
  "gcompris/activities.json", "gcompris/ui-strings.json", "gcompris/voices.json"];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(SHELL);
    // Os scripts e estilos da página inicial (nomes com hash, lidos do HTML).
    const html = await (await cache.match("./")).text();
    const files = [...html.matchAll(/(?:src|href)="\.?\/?(assets\/[^"]+)"/g)].map((m) => m[1]);
    await cache.addAll(files);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

async function sliced(response, range) {
  const m = /bytes=(\d*)-(\d*)/.exec(range ?? "");
  if (!m || response.status !== 200) return response;
  const blob = await response.blob();
  const start = m[1] ? Number(m[1]) : Math.max(0, blob.size - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(Number(m[2]), blob.size - 1) : blob.size - 1;
  return new Response(blob.slice(start, end + 1), {
    status: 206,
    headers: {
      "Content-Type": response.headers.get("Content-Type") ?? "application/octet-stream",
      "Content-Range": `bytes ${start}-${end}/${blob.size}`,
      "Content-Length": String(end - start + 1),
      "Accept-Ranges": "bytes",
    },
  });
}

async function fetchAndStore(cache, request) {
  const response = await fetch(request.url, { credentials: "same-origin" });
  if (response.ok && response.status === 200) await cache.put(request.url, response.clone());
  return response;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin) return;
  // Downloads of the "offline" button and the file list go to the network.
  if (["reload", "no-store"].includes(request.cache)) return;
  const range = request.headers.get("Range");

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (request.mode === "navigate") {
      try {
        const response = await fetch(request);
        if (response.ok) await cache.put("./", response.clone());
        return response;
      } catch {
        return (await cache.match("./")) ?? Response.error();
      }
    }
    const cached = await cache.match(request.url);
    if (cached) {
      if (!url.pathname.includes("/assets/")) event.waitUntil(fetchAndStore(cache, request).catch(() => {}));
      return range ? sliced(cached, range) : cached;
    }
    const response = await fetchAndStore(cache, request);
    return range ? sliced(response.clone(), range) : response;
  })());
});
