
const CACHE_NAME = "shababna-app-v3";

const APP_FILES = [
  "./",
  "./index.html",
  "./account.html",
  "./bible.html",
  "./manifest.json",
  "./install.js",
  "./shababna-icon-192.png",
  "./shababna-icon-512.png",
  "./shababna-icon-180.png"
];

const BIBLE_FILES = [
  "./bible-data/Gen.json",
  "./bible-data/Exod.json",
  "./bible-data/Lev.json",
  "./bible-data/Num.json",
  "./bible-data/Deut.json",
  "./bible-data/Josh.json",
  "./bible-data/Judg.json",
  "./bible-data/Ruth.json",
  "./bible-data/1Sam.json",
  "./bible-data/2Sam.json",
  "./bible-data/1Kgs.json",
  "./bible-data/2Kgs.json",
  "./bible-data/1Chr.json",
  "./bible-data/2Chr.json",
  "./bible-data/Ezra.json",
  "./bible-data/Neh.json",
  "./bible-data/Esth.json",
  "./bible-data/Job.json",
  "./bible-data/Ps.json",
  "./bible-data/Prov.json",
  "./bible-data/Eccl.json",
  "./bible-data/Song.json",
  "./bible-data/Isa.json",
  "./bible-data/Jer.json",
  "./bible-data/Lam.json",
  "./bible-data/Ezek.json",
  "./bible-data/Dan.json",
  "./bible-data/Hos.json",
  "./bible-data/Joel.json",
  "./bible-data/Amos.json",
  "./bible-data/Obad.json",
  "./bible-data/Jonah.json",
  "./bible-data/Mic.json",
  "./bible-data/Nah.json",
  "./bible-data/Hab.json",
  "./bible-data/Zeph.json",
  "./bible-data/Hag.json",
  "./bible-data/Zech.json",
  "./bible-data/Mal.json",
  "./bible-data/Matt.json",
  "./bible-data/Mark.json",
  "./bible-data/Luke.json",
  "./bible-data/John.json",
  "./bible-data/Acts.json",
  "./bible-data/Rom.json",
  "./bible-data/1Cor.json",
  "./bible-data/2Cor.json",
  "./bible-data/Gal.json",
  "./bible-data/Eph.json",
  "./bible-data/Phil.json",
  "./bible-data/Col.json",
  "./bible-data/1Thess.json",
  "./bible-data/2Thess.json",
  "./bible-data/1Tim.json",
  "./bible-data/2Tim.json",
  "./bible-data/Titus.json",
  "./bible-data/Phlm.json",
  "./bible-data/Heb.json",
  "./bible-data/Jas.json",
  "./bible-data/1Pet.json",
  "./bible-data/2Pet.json",
  "./bible-data/1John.json",
  "./bible-data/2John.json",
  "./bible-data/3John.json",
  "./bible-data/Jude.json",
  "./bible-data/Rev.json"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async cache => {
      await Promise.all(
        [...APP_FILES, ...BIBLE_FILES].map(file =>
          cache.add(file).catch(error =>
            console.warn("Cache skipped:", file, error)
          )
        )
      );
      await self.skipWaiting();
    })
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key !== CACHE_NAME)
          .map(key => caches.delete(key))
      )
    )
  );

  self.clients.claim();
});

self.addEventListener("push", event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; }
  catch (_) { data = { body: event.data ? event.data.text() : "" }; }

  event.waitUntil(
    self.registration.showNotification(data.title || "شبابنا | تنبيه جديد", {
      body: data.body || "لديك إشعار جديد من خدمة الشباب.",
      icon: "./shababna-icon-192.png",
      badge: "./shababna-icon-192.png",
      data: { url: data.url || "./notifications.html" },
      tag: data.tag || "shababna-notification"
    })
  );
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "./notifications.html", self.location.origin).href;
  event.waitUntil((async () => {
    const clientsList = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of clientsList) {
      if (client.url.startsWith(self.location.origin) && "focus" in client) {
        await client.focus();
        if ("navigate" in client) await client.navigate(target);
        return;
      }
    }
    await self.clients.openWindow(target);
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // لا نتدخل في طلبات Supabase أو المواقع الخارجية
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(response => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache =>
            cache.put(request, copy)
          );
          return response;
        })
        .catch(async () => {
          return await caches.match(request) ||
                 await caches.match("./index.html");
        })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(cached => {
      if (cached) return cached;

      return fetch(request).then(response => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache =>
            cache.put(request, copy)
          );
        }
        return response;
      });
    })
  );
});
