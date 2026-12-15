// Офлайн-кэш AR-инструктажа. Меняйте VERSION при каждом обновлении файлов.
const VERSION = "ar-vysota-v1";
const FILES = ["./", "index.html", "manifest.webmanifest", "target.mind", "video_ru.mp4", "video_kz.mp4",
  "lib/aframe.min.js", "lib/mindar-image-aframe.prod.js", "icon-192.png", "icon-512.png", "icon-180.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Видео в Safari запрашивается кусками (Range) — отдаём нужный кусок из кэша.
async function rangeResponse(req, res) {
  const buf = await res.arrayBuffer(), size = buf.byteLength;
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.get("range") || "");
  let start = m && m[1] ? +m[1] : 0, end = m && m[2] ? +m[2] : size - 1;
  if (!m || !m[1] && m[2]) { start = size - +m[2]; end = size - 1; }
  end = Math.min(end, size - 1);
  return new Response(buf.slice(start, end + 1), { status: 206, headers: {
    "Content-Type": res.headers.get("Content-Type") || "video/mp4",
    "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1), "Accept-Ranges": "bytes" } });
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cached = await caches.match(req, { ignoreSearch: true, ignoreVary: true });
    if (cached) return req.headers.has("range") ? rangeResponse(req, cached) : cached;
    try {
      const res = await fetch(req);
      if (res.ok && res.status === 200) { const c = await caches.open(VERSION); c.put(req, res.clone()); }
      return res;
    } catch (err) {
      if (req.mode === "navigate") return caches.match("index.html");
      throw err;
    }
  })());
});
