const APP_CACHE = "qrferry-app";
const SHELL_CACHE = "qrferry-shell";
// Site base, e.g. /qr-data-transfer/ on GitHub Pages.
const BASE = new URL("./", self.registration.scope).pathname;
const APP_PREFIX = `${BASE}app/`;
const SHELL = [BASE, `${BASE}manifest.webmanifest`, `${BASE}favicon.svg`];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

async function fromAppCache(pathname) {
  const cache = await caches.open(APP_CACHE);
  const candidates = pathname.endsWith("/")
    ? [pathname, `${pathname}index.html`]
    : [pathname, `${pathname}/`, `${pathname}/index.html`];
  for (const candidate of candidates) {
    const hit = await cache.match(new Request(new URL(candidate, self.location.origin)));
    if (hit) return hit;
  }
  return new Response("QRFerry is not installed on this device. Open the launcher and unlock it.", {
    status: 404,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith(APP_PREFIX)) {
    event.respondWith(fromAppCache(url.pathname));
    return;
  }

  // The app's home-page RSC prefetch is requested as <base>/app.rsc, beside the app folder.
  if (url.pathname === `${BASE}app.rsc`) {
    event.respondWith(fromAppCache(`${APP_PREFIX}index.rsc`));
    return;
  }

  if (SHELL.includes(url.pathname)) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(SHELL_CACHE).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(() => caches.match(request)),
    );
  }
});
