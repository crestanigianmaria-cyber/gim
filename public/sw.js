const CACHE_NAME = "gfit-ghisa-cache-v2";
const STATIC_ASSETS = ["/", "/manifest.json"];

let pendingRestTimer = null;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || typeof data !== "object") return;

  if (data.type === "CANCEL_REST_NOTIFICATION") {
    if (pendingRestTimer) {
      clearTimeout(pendingRestTimer);
      pendingRestTimer = null;
    }
    return;
  }

  if (data.type === "SCHEDULE_REST_NOTIFICATION") {
    if (pendingRestTimer) {
      clearTimeout(pendingRestTimer);
      pendingRestTimer = null;
    }
    const delayMs = Math.max(0, Number(data.endsAt || 0) - Date.now());
    if (delayMs <= 0) return;

    const title = data.title || "Pausa terminata";
    const body = data.body || "Pronto per la prossima serie.";

    pendingRestTimer = setTimeout(() => {
      pendingRestTimer = null;
      self.clients
        .matchAll({ type: "window", includeUncontrolled: true })
        .then((clients) => {
          const anyVisible = clients.some(
            (c) => c.visibilityState === "visible"
          );
          if (!anyVisible && self.registration && self.registration.showNotification) {
            return self.registration.showNotification(title, {
              body,
              tag: "ghisa-rest-complete",
              icon: "/icons/icon-192.png",
              badge: "/icons/icon-192.png",
              vibrate: [220, 80, 220, 80, 320],
              renotify: true,
            });
          }
        })
        .catch(() => {});
    }, delayMs);
  }
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clients) => {
        for (const client of clients) {
          if ("focus" in client) return client.focus();
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow("/");
        }
      })
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api")) return;

  event.respondWith(
    fetch(req)
      .then((res) => {
        const clone = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
        return res;
      })
      .catch(() => caches.match(req))
  );
});
