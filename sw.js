const CACHE_NAME = "fitness-pwa-v10";
const ASSETS = [
  "../",
  "../index.html",
  "../manifest.json",
  "../icon.svg",
  "./app.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  event.respondWith(
    caches.match(event.request).then((res) => res || fetch(event.request))
  );
});

self.addEventListener("push", (event) => {
  const title = "Fitness Tracker";
  const options = {
    body: "Tijd om je creatine of dagelijkse activiteiten af te vinken!",
    icon: "../icon.svg",
    tag: "fitness-reminder"
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(clients.openWindow("../"));
});
