const PREFIX = "seniorease-offline-";
const CACHE = PREFIX + (new URL(self.location.href).searchParams.get("v") ?? "0");
const OFFLINE_PAGE = "/offline.html";
const OFFLINE_FILES = [OFFLINE_PAGE, "/offline.js", "/fonts/atkinson-hyperlegible-next.woff2"];

async function saveOfflineFiles() {
  const cache = await caches.open(CACHE);
  await cache.addAll(OFFLINE_FILES.map((path) => new Request(path, { cache: "reload" })));
  await self.skipWaiting();
}

async function removeOldFiles() {
  const names = await caches.keys();
  await Promise.all(names.filter((name) => name.startsWith(PREFIX) && name !== CACHE).map((name) => caches.delete(name)));
  await self.clients.claim();
}

async function fromNetworkOr(savedPath, request) {
  try {
    return await fetch(request);
  } catch (failure) {
    const saved = await caches.match(savedPath);
    if (saved) return saved;
    throw failure;
  }
}

self.addEventListener("install", (event) => event.waitUntil(saveOfflineFiles()));

self.addEventListener("activate", (event) => event.waitUntil(removeOldFiles()));

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const { origin, pathname } = new URL(request.url);
  if (request.method !== "GET" || origin !== self.location.origin) return;
  if (request.mode === "navigate") event.respondWith(fromNetworkOr(OFFLINE_PAGE, request));
  else if (OFFLINE_FILES.includes(pathname)) event.respondWith(fromNetworkOr(pathname, request));
});
