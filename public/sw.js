/* Only the public shell belongs here. User episodes and audio live in IndexedDB. */
const CACHE_PREFIX = "kuro-shell-";
const CACHE = CACHE_PREFIX + "v4";
const icons = ["/manifest.webmanifest", "/icon.svg", "/kuro-192.png", "/kuro-512.png", "/kuro-splash-3d.png", "/kuro-splash-3d-sheet.webp"];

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

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin ||
      url.pathname.startsWith("/api/") || request.headers.has("range")) return;

  if (request.mode === "navigate" && url.pathname === "/" && !url.search) {
    const network = fetch(request);
    // Keep online launches fresh, but never replace a working shell on a failed update.
    event.waitUntil(network.then((response) => updateShell(response.clone())).catch(() => {}));
    event.respondWith(network.catch(async () => (await caches.open(CACHE)).match("/")));
  } else if (isAsset(url)) {
    event.respondWith(caches.open(CACHE).then((cache) => loadAsset(cache, url.href)));
  }
});
