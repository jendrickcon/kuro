/* Only the public shell belongs here. User episodes and audio live in IndexedDB. */
const CACHE_PREFIX = "kuro-shell-";
const CACHE = CACHE_PREFIX + "v1";
const showcase = "/meet-kuro-v1.mp3";
const icons = ["/manifest.webmanifest", "/icon.svg", "/kuro-192.png", "/kuro-512.png"];

function isAsset(url) {
  return url.origin === self.location.origin &&
    (url.pathname.startsWith("/_next/static/") || icons.includes(url.pathname));
}

async function loadAsset(cache, url) {
  const saved = await cache.match(url);
  if (saved) return saved;
  const response = await fetch(url);
  if (!response.ok || response.redirected || response.headers.get("content-type")?.includes("text/html")) {
    throw new Error("Shell asset unavailable");
  }
  await cache.put(url, response.clone());
  return response;
}

async function updateShell(response) {
  if (!response.ok || response.redirected || !response.headers.get("content-type")?.includes("text/html")) {
    throw new Error("Expected Kuro HTML");
  }
  const cache = await caches.open(CACHE);
  const html = await response.clone().text();
  const assets = new Set(icons.map((path) => new URL(path, self.location.origin).href));
  for (const [, path] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    const url = new URL(path.replaceAll("&amp;", "&"), self.location.origin);
    if (isAsset(url)) assets.add(url.href);
  }
  if (assets.size === icons.length) throw new Error("Missing app scripts");
  await Promise.all([...assets].map(async (asset) => {
    const file = await loadAsset(cache, asset);
    if (!file.headers.get("content-type")?.includes("text/css")) return;
    const css = await file.text();
    const fonts = new Set();
    for (const [, path] of css.matchAll(/url\(["']?([^)"']+\.woff2(?:\?[^)"']*)?)/g)) {
      const url = new URL(path, asset);
      if (isAsset(url)) fonts.add(url.href);
    }
    await Promise.all([...fonts].map((url) => loadAsset(cache, url)));
  }));
  // The demo is optional. Missing audio must never prevent a cold launch.
  await loadAsset(cache, new URL(showcase, self.location.origin).href).catch(() => {});
  // Commit HTML last so an interrupted deployment keeps the previous shell usable.
  await cache.put("/", response);
}

self.addEventListener("install", (event) => {
  event.waitUntil(fetch("/", { cache: "reload" }).then(updateShell));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

// Browsers seek in media using byte ranges. Cache only the full public recording.
async function serveShowcase(request) {
  const cache = await caches.open(CACHE);
  const response = await cache.match(request.url);
  if (!response) return fetch(request);
  const range = request.headers.get("range");
  if (!range) return response;
  const match = /^bytes=(\d+)-(\d*)$/.exec(range);
  if (!match) return fetch(request);
  const bytes = await response.arrayBuffer();
  const start = Number(match[1]);
  const end = Math.min(match[2] ? Number(match[2]) : bytes.byteLength - 1, bytes.byteLength - 1);
  if (start > end) {
    return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${bytes.byteLength}` } });
  }
  return new Response(bytes.slice(start, end + 1), {
    status: 206,
    headers: {
      "Accept-Ranges": "bytes",
      "Content-Type": "audio/mpeg",
      "Content-Length": String(end - start + 1),
      "Content-Range": `bytes ${start}-${end}/${bytes.byteLength}`,
    },
  });
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin ||
      url.pathname.startsWith("/api/")) return;
  if (url.pathname === showcase && !url.search) {
    event.respondWith(serveShowcase(request));
    return;
  }
  if (request.headers.has("range")) return;

  if (request.mode === "navigate" && url.pathname === "/" && !url.search) {
    const network = fetch(request);
    // Keep online launches fresh, but never replace a working shell on a failed update.
    event.waitUntil(network.then((response) => updateShell(response.clone())).catch(() => {}));
    event.respondWith(network.catch(async () => (await caches.open(CACHE)).match("/")));
  } else if (isAsset(url)) {
    event.respondWith(caches.open(CACHE).then((cache) => loadAsset(cache, url.href)));
  }
});
