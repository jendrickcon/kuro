import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const origin = "https://kuro.test";
const handlers = {};
const entries = new Map();
const cache = {
  match: async (key) => entries.get(String(key))?.clone(),
  put: async (key, response) => entries.set(String(key), response.clone()),
};
let offline = false;
let broken = false;
const removed = [];
const fetch = async (request) => {
  if (offline) throw new Error("Offline");
  const url = new URL(request.url ?? request, origin);
  if (url.pathname === "/") {
    const script = broken ? "missing" : "main";
    return new Response('<script src="/_next/static/' + script + '.js"></script>' +
      '<link href="/_next/static/app.css"><link href="/api/episodes">', {
      headers: { "Content-Type": "text/html" },
    });
  }
  if (url.pathname.endsWith(".css")) {
    return new Response("url(./font.woff2)", { headers: { "Content-Type": "text/css" } });
  }
  if (url.pathname.endsWith("missing.js")) return new Response(null, { status: 404 });
  return new Response("asset");
};
runInNewContext(readFileSync("public/sw.js", "utf8"), {
  self: {
    location: { origin },
    addEventListener: (name, handler) => { handlers[name] = handler; },
    clients: { claim: async () => {} },
  },
  caches: {
    keys: async () => ["kuro-shell-old", "other-cache"],
    delete: async (key) => removed.push(key),
    open: async () => cache,
  },
  fetch, URL, Response,
});
async function dispatch(name, path = "/", overrides = {}) {
  let result;
  const work = [];
  handlers[name]({
    request: { url: new URL(path, origin).href, mode: "navigate", method: "GET", headers: new Headers(), ...overrides },
    waitUntil: (promise) => work.push(promise),
    respondWith: (promise) => { result = promise; },
  });
  await Promise.all(work);
  return result;
}

await dispatch("install");
await dispatch("activate");
assert.deepEqual(removed, ["kuro-shell-old"]);
assert.equal(entries.has(origin + "/api/episodes"), false);
broken = true;
await dispatch("fetch");
offline = true;
assert.match(await (await dispatch("fetch")).text(), /main\.js/);
for (const path of ["/icon.svg", "/manifest.webmanifest", "/_next/static/font.woff2", "/_next/static/main.js"]) {
  assert.equal((await dispatch("fetch", path)).status, 200);
}
for (const path of ["/api/episodes", "/api/tts", "/api/modules/analyze", "/?private=1", "https://other.test/icon.svg"]) {
  assert.equal(await dispatch("fetch", path), undefined);
}
const demo = "/meet-kuro-v1.mp3";
const range = (value) => ({ mode: "cors", headers: new Headers({ range: value }) });
const clip = await dispatch("fetch", demo, range("bytes=1-3"));
assert.equal(clip.status, 206);
assert.equal(clip.headers.get("content-range"), "bytes 1-3/5");
assert.equal(await clip.text(), "sse");
assert.equal(await (await dispatch("fetch", demo, range("bytes=3-"))).text(), "et");
assert.equal((await dispatch("fetch", demo, range("bytes=7-"))).status, 416);
assert.equal(await dispatch("fetch", demo + "?private=1", range("bytes=0-")), undefined);
assert.equal(await dispatch("fetch", "/api/tts", range("bytes=0-")), undefined);
assert.equal(await dispatch("fetch", "/", { method: "POST" }), undefined);
assert.equal(await dispatch("fetch", "/", { mode: "cors" }), undefined);
console.log("Cold launch, assets, interrupted update, cache isolation and network-only routes passed.");
