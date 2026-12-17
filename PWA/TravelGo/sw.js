const CACHE = "travelgo-shell-v1";
const DATA = "travelgo-data-v1";
const API = "https://www.apicountries.com/countries";
const ASSETS = [
  "./",
  "./index.html",
  "./app.js",
  "./style.css",
  "./manifest.webmanifest",
  "./vendor/bootstrap.min.css",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll(ASSETS);
      await self.skipWaiting();
    })(),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith("travelgo-") && ![CACHE, DATA].includes(key)) {
          await caches.delete(key);
        }
      }
      await self.clients.claim();
    })(),
  );
});

// API: önce ağ, ağ hatasında saklanan son veri.
async function networkFirst(request) {
  const cache = await caches.open(DATA);
  try {
    const response = await fetch(request);
    if (!response.ok) throw new Error("HTTP " + response.status);
    await cache.put(request, response.clone()).catch(() => {});
    return response;
  } catch {
    return (
      (await cache.match(request)) ||
      new Response("[]", {
        status: 503,
        headers: { "Content-Type": "application/json" },
      })
    );
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.href === API) {
    event.respondWith(networkFirst(request));
  } else if (url.origin === self.location.origin) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        if (request.mode === "navigate") {
          return (await cache.match("./index.html")) || fetch(request);
        }
        return (await cache.match(request)) || fetch(request);
      })(),
    );
  } else if (
    request.destination === "image" &&
    url.hostname === "flagcdn.com"
  ) {
    // Basitlik için bayrakları önbelleğe almıyoruz.
    // Ağ kesilirse yerel uygulama simgesi gösterilir.
    event.respondWith(
      fetch(request).catch(async () =>
        (await caches.open(CACHE)).match("./icons/icon-192.png"),
      ),
    );
  }
});
