
const CACHE_NAME = "shababna-app-v140";

const APP_FILES = [
  "./",
  "./index.html",
  "./account.html",
  "./admin.html",
  "./servant.html",
  "./dashboard.html",
  "./profile.html",
  "./admin-members.html",
  "./servant-members.html",
  "./members.html",
  "./member-details.html",
  "./attendance.html",
  "./liturgy-times.html",
  "./points.html",
  "./points-history.html",
  "./activity.html",
  "./lessons.html",
  "./quizzes.html",
  "./quiz-manage.html",
  "./essay-review.html",
  "./essay-review.js",
  "./exam-review.html",
  "./questions.html",
  "./chat.html",
  "./goals.html",
  "./goals-manage.html",
  "./goal-reviews.html",
  "./events.html",
  "./trip.html",
  "./bible.html",
  "./agpeya-offline.json",
  "./agpeya.html",
  "./spiritual-journal.html",
  "./suggestions.html",
  "./notifications.html",
  "./seasonal-settings.html",
  "./offline.html",
  "./manifest.json",
  "./install.js",
  "./install.js?v=2",
  "./theme.js",
  "./theme.js?v=18",
  "./theme.js?v=24",
  "./theme.js?v=25",
  "./theme.js?v=26",
  "./theme.js?v=27",
  "./theme.js?v=28",
  "./theme.js?v=29",
  "./theme.js?v=30",
  "./theme.js?v=31",
  "./theme.js?v=32",
  "./theme.js?v=33",
  "./theme.js?v=34",
  "./theme.js?v=35",
  "./theme.js?v=36",
  "./theme.js?v=38",
  "./theme.js?v=39",
  "./theme.js?v=40",
  "./theme.js?v=41",
  "./theme.js?v=42",
  "./theme.js?v=43",
  "./theme.js?v=44",
  "./theme.js?v=45",
  "./theme.js?v=46",
  "./theme.js?v=47",
  "./theme.js?v=53",
  "./theme.js?v=54",
  "./theme.js?v=55",
  "./theme.js?v=56",
  "./theme.js?v=57",
  "./theme.js?v=58",
  "./theme.js?v=59",
  "./theme.js?v=60",
  "./theme.js?v=61",
  "./theme.js?v=62",
  "./theme.js?v=63",
  "./theme.js?v=64",
  "./theme.js?v=65",
  "./theme.js?v=52",
  "./theme.js?v=53",
  "./theme.css?v=19",
  "./theme.css?v=28",
  "./theme.css?v=29",
  "./theme.css?v=30",
  "./theme.css?v=33",
  "./theme.css?v=34",
  "./theme.css?v=35",
  "./theme.css?v=36",
  "./theme.css?v=37",
  "./theme.css?v=38",
  "./theme.css?v=39",
  "./app.js?v=8",
  "./app.js?v=9",
  "./app.js?v=10",
  "./app.js?v=11",
  "./app.js?v=12",
  "./admin-demo.js",
  "./admin-groups.js",
  "./points.js",
  "./exam-review.js",
  "./activity-tracker.js?v=1",
  "./activity-tracker.js?v=2",
  "./activity-tracker.js?v=3",
  "./activity-tracker.js?v=4",
  "./activity-tracker.js?v=5",
  "./activity-tracker.js?v=6",
  "./activity-tracker.js",
  "./theme.css",
  "./style.css",
  "./supabase.js",
  "./Untitled-1.png",
  "./app-icon.svg",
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
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // جهّز كل صفحات التطبيق وملفات الأسفار تلقائيًا، على دفعات لتجنب ضغط الشبكة.
    const files = [...new Set([...APP_FILES, ...BIBLE_FILES])];
    const batchSize = 6;
    for (let i = 0; i < files.length; i += batchSize) {
      await Promise.all(files.slice(i, i + batchSize).map(async file => {
        try {
          const response = await fetch(file, { cache: "no-store" });
          if (!response.ok) throw new Error("HTTP " + response.status);
          await cache.put(file, response);
        } catch (error) {
          console.warn("Cache skipped:", file, error);
        }
      }));
    }
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const currentCache = await caches.open(CACHE_NAME);
    const oldCaches = (await caches.keys()).filter(key =>
      key.startsWith("shababna-app-") && key !== CACHE_NAME
    );

    for (const oldCacheName of oldCaches) {
      const oldCache = await caches.open(oldCacheName);
      for (const request of await oldCache.keys()) {
        if (new URL(request.url).pathname.endsWith("/activity-log.html")) continue;
        if (await currentCache.match(request)) continue;
        const response = await oldCache.match(request);
        if (response) await currentCache.put(request, response);
      }
      await caches.delete(oldCacheName);
    }

    await self.clients.claim();
  })());
});


self.addEventListener("message", event => {
  if (event.data?.type !== "DOWNLOAD_OFFLINE_VERSION") return;

  const reply = async payload => {
    try {
      const client = event.source?.id
        ? await self.clients.get(event.source.id)
        : null;
      client?.postMessage({ type: "OFFLINE_DOWNLOAD_PROGRESS", ...payload });
    } catch (_) {}
  };

  event.waitUntil((async () => {
    const files = [...new Set([...APP_FILES, ...BIBLE_FILES])];
    const cache = await caches.open(CACHE_NAME);
    let completed = 0;
    let downloaded = 0;
    let alreadySaved = 0;
    let failed = 0;

    await reply({ status: "started", total: files.length, completed: 0, percent: 0 });

    for (const file of files) {
      try {
        const existing = await cache.match(file);
        if (existing) {
          alreadySaved++;
        } else {
          const response = await fetch(file, { cache: "no-store" });
          if (!response.ok) throw new Error("HTTP " + response.status);
          await cache.put(file, response.clone());
          downloaded++;
        }
      } catch (error) {
        failed++;
        console.warn("Offline download failed:", file, error);
      }

      completed++;
      await reply({
        status: "progress",
        total: files.length,
        completed,
        downloaded,
        alreadySaved,
        failed,
        percent: Math.round((completed / files.length) * 100),
        current: file.split("/").pop()
      });
    }

    await reply({
      status: "done",
      total: files.length,
      completed,
      downloaded,
      alreadySaved,
      failed,
      percent: 100
    });
  })());
});

self.addEventListener("push", event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; }
  catch (_) { data = { body: event.data ? event.data.text() : "" }; }

  event.waitUntil(
    self.registration.showNotification(data.title || "شبابنا | تنبيه جديد", {
      body: data.body || "لديك إشعار جديد من خدمة الشباب.",
      icon: "./Untitled-1.png",
      badge: "./Untitled-1.png",
      data: { url: data.url || "./notifications.html" },
      tag: data.tag || "shababna-notification",
      requireInteraction: true,
      renotify: true,
      silent: false,
      vibrate: [250, 120, 250, 120, 600]
    })
  );
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "./notifications.html", self.location.href).href;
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
  // كاش محدود لمحتوى الأجبية العام فقط، دون تخزين بيانات الحساب أو النوتة.
  const isAgpeyaPublicData =
    url.origin === "https://gqbtgkshqjvohezbedcz.supabase.co" &&
    request.method === "GET" &&
    (url.pathname === "/rest/v1/agpeya_hours" || url.pathname === "/rest/v1/agpeya_sections");

  if (isAgpeyaPublicData) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cacheHeaders = new Headers(request.headers);
      cacheHeaders.delete("authorization");
      cacheHeaders.delete("apikey");
      const cacheKey = new Request(url.href, { method: "GET", headers: cacheHeaders });
      try {
        const response = await fetch(request);
        if (response && response.ok && response.type !== "opaque") await cache.put(cacheKey, response.clone());
        return response;
      } catch (_) {
        const saved = await cache.match(cacheKey);
        if (saved) return saved;
        return new Response(JSON.stringify({ message: "محتوى الأجبية غير محفوظ على هذا الجهاز بعد." }), {
          status: 503, headers: { "Content-Type": "application/json; charset=utf-8" }
        });
      }
    })());
    return;
  }

  // Serve the current theme engine to pages that still reference the previous cache-busted URL.
  if (url.origin === self.location.origin && url.pathname.endsWith("/theme.js") && ["18","24","25","26","27","28","29","30","31","32","33","34","35","36","37","38","39","40","41","42","43","44","45","46","47","48","52","53","54","55","56","57","58","59","60","61","62","63","64","65"].includes(url.searchParams.get("v"))) {
    event.respondWith(fetch(new URL("./theme.js?v=64", self.location.href), { cache: "reload" }));
    return;
  }
  if (url.origin === self.location.origin && url.pathname.endsWith("/theme.css") && ["33","34","35","36","37","38"].includes(url.searchParams.get("v"))) {
    event.respondWith(fetch(new URL("./theme.css?v=39", self.location.href), { cache: "reload" }));
    return;
  }

  // لا نخزن أي طلبات API أخرى أو جلسات تسجيل الدخول.
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes("/rest/") || url.pathname.includes("/auth/")) return;

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response && response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }
        return response;
      } catch (_) {
        const cached = await caches.match(request);
        if (cached) return cached;
        return (await caches.match("./offline.html")) ||
          new Response("أنت غير متصل بالإنترنت. افتح الصفحات التي سبق تحميلها.", {
            status: 503,
            headers: { "Content-Type": "text/plain; charset=utf-8" }
          });
      }
    })());
    return;
  }

  // ملفات الموقع والكتاب المقدس: Cache First مع حفظ أي ملف تمت زيارته.
  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response && response.ok && response.type === "basic") {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(request, response.clone());
      }
      return response;
    } catch (_) {
      return new Response("", { status: 503, statusText: "Offline" });
    }
  })());
});
