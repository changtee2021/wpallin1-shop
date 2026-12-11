/* Shop shell. Navigations stay network-first so a new deploy is not stuck
   behind an old page. Icons are precached; pages are stored after a
   successful visit and reused only when the network is down. */
const SHELL = "wpall-shop-shell-v4";
const APP_ROOTS = ["/shop", "/order", "/cart", "/checkout"];

function isAppPath(pathname) {
  return APP_ROOTS.some(
    (root) => pathname === root || pathname.startsWith(`${root}/`),
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL).then((cache) =>
      cache.addAll([
        "/icon-192.png",
        "/icon-512.png",
        "/apple-touch-icon.png",
        "/favicon.ico",
      ]),
    ),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== SHELL).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;
  if (url.pathname.startsWith("/assets/")) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok && request.mode === "navigate" && isAppPath(url.pathname)) {
          const copy = response.clone();
          caches.open(SHELL).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        if (request.mode === "navigate") {
          const home = await caches.match("/shop");
          if (home) return home;
        }
        return new Response("ออฟไลน์", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        });
      }),
  );
});
