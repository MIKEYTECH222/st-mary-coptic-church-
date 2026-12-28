import { supabase } from "./supabase.js";

(() => {
  if (window.__shababnaActivityTrackerStarted) return;
  window.__shababnaActivityTrackerStarted = true;

  const API_URL = "https://gqbtgkshqjvohezbedcz.supabase.co";
  const API_KEY = "sb_publishable_RtAvx2vs11ReW7_-Y1hFfA_mNOOo6Ag";
  const SESSION_KEY = "shababna-activity-tab-session-v1";
  const QUEUE_KEY = "shababna-activity-pending-v1";
  const HEARTBEAT_MS = 20000;

  const now = () => new Date().toISOString();
  const pagePath = () => (location.pathname.split("/").pop() || "index.html").slice(0, 250);
  const randomId = () => {
    try { return crypto.randomUUID(); }
    catch (_) { return "tab-" + Date.now() + "-" + Math.random().toString(36).slice(2); }
  };
  let sessionId = (() => {
    try {
      let value = sessionStorage.getItem(SESSION_KEY);
      if (!value) { value = randomId(); sessionStorage.setItem(SESSION_KEY, value); }
      return value;
    } catch (_) { return randomId(); }
  })();
  let sessionStartedAt = (() => {
    try {
      const key = SESSION_KEY + "-started";
      let value = sessionStorage.getItem(key);
      if (!value) { value = now(); sessionStorage.setItem(key, value); }
      return value;
    } catch (_) { return now(); }
  })();

  let currentUser = null;
  let accessToken = null;
  let heartbeatTimer = null;
  let leaving = false;
  let navigationInProgress = false;
  let visibilityState = document.visibilityState === "visible";
  let tabIdentityChannel = null;

  async function ensureUniqueTabSession() {
    if (typeof BroadcastChannel !== "function") return;
    try {
      tabIdentityChannel = new BroadcastChannel("shababna-activity-tabs-v1");
      const requestId = randomId();
      let collision = false;
      tabIdentityChannel.addEventListener("message", event => {
        const message = event.data || {};
        if (message.type === "probe" && message.tab_id === sessionId && message.request_id !== requestId) {
          tabIdentityChannel.postMessage({ type: "collision", request_id: message.request_id });
        } else if (message.type === "collision" && message.request_id === requestId) {
          collision = true;
        }
      });
      tabIdentityChannel.postMessage({ type: "probe", tab_id: sessionId, request_id: requestId });
      await new Promise(resolve => setTimeout(resolve, 160));
      if (collision) {
        sessionId = randomId();
        sessionStartedAt = now();
        try {
          sessionStorage.setItem(SESSION_KEY, sessionId);
          sessionStorage.setItem(SESSION_KEY + "-started", sessionStartedAt);
          sessionStorage.removeItem(SESSION_KEY + "-opened-user");
        } catch (_) {}
      }
    } catch (error) {
      try { tabIdentityChannel?.close(); } catch (_) {}
      tabIdentityChannel = null;
    }
  }

  function readQueue() {
    try {
      const value = JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]");
      return Array.isArray(value) ? value.slice(-150) : [];
    } catch (_) { return []; }
  }
  function writeQueue(value) {
    try { localStorage.setItem(QUEUE_KEY, JSON.stringify(value.slice(-150))); } catch (_) {}
  }
  function safeMetadata(value) {
    const output = {};
    if (!value || typeof value !== "object" || Array.isArray(value)) return output;
    for (const [key, item] of Object.entries(value)) {
      if (/password|token|secret|answer|reflection|notes?|content|text|body|email|phone|address/i.test(key)) continue;
      if (["string", "number", "boolean"].includes(typeof item) || item === null) {
        output[key] = typeof item === "string" ? item.slice(0, 180) : item;
      }
    }
    return output;
  }

  async function insertEvent(row) {
    const { error } = await supabase.from("user_activity_events").insert(row);
    if (error) throw error;
  }

  function makeEvent(eventType, label, metadata = {}, entity = {}) {
    if (!currentUser?.id) return null;
    return {
      user_id: currentUser.id,
      actor_id: currentUser.id,
      session_id: sessionId,
      event_type: String(eventType || "UI_ACTION").toUpperCase().slice(0, 64),
      event_label: String(label || eventType || "نشاط").slice(0, 180),
      page_path: pagePath(),
      entity_type: entity.type ? String(entity.type).slice(0, 60) : null,
      entity_id: entity.id ? String(entity.id).slice(0, 120) : null,
      metadata: safeMetadata(metadata),
      created_at: now()
    };
  }

  async function record(eventType, label, metadata = {}, entity = {}) {
    const row = makeEvent(eventType, label, metadata, entity);
    if (!row) return { skipped: true };
    try {
      if (!navigator.onLine) throw new Error("offline");
      await insertEvent(row);
      return { success: true };
    } catch (error) {
      const queue = readQueue();
      queue.push(row);
      writeQueue(queue);
      return { queued: true, message: error?.message || "تعذر الاتصال" };
    }
  }

  window.shababnaTrack = (eventType, label, metadata = {}, entity = {}) =>
    record(eventType, label, metadata, entity);

  async function flushQueue() {
    if (!currentUser?.id || !navigator.onLine) return;
    const queue = readQueue();
    if (!queue.length) return;
    const mine = queue.filter(item => item.user_id === currentUser.id);
    const other = queue.filter(item => item.user_id !== currentUser.id);
    const pending = [];
    for (const row of mine) {
      try { await insertEvent(row); }
      catch (_) { pending.push(row); }
    }
    writeQueue([...other, ...pending]);
  }

  async function updatePresence(ended = false) {
    if (!currentUser?.id || !navigator.onLine) return;
    const timestamp = now();
    const payload = {
      user_id: currentUser.id,
      session_id: sessionId,
      page_path: pagePath(),
      is_visible: !ended && document.visibilityState === "visible",
      is_focused: !ended && document.hasFocus(),
      last_seen_at: timestamp,
      started_at: sessionStartedAt,
      ended_at: ended ? timestamp : null,
      updated_at: timestamp
    };
    const { error } = await supabase.from("user_activity_presence").upsert(payload, {
      onConflict: "user_id,session_id"
    });
    if (error) console.warn("Activity presence update failed:", error.message);
  }

  function keepaliveRequest(path, method, row) {
    if (!currentUser?.id || !accessToken) return;
    try {
      fetch(API_URL + "/rest/v1/" + path, {
        method,
        keepalive: true,
        headers: {
          apikey: API_KEY,
          Authorization: "Bearer " + accessToken,
          "Content-Type": "application/json",
          Prefer: "return=minimal"
        },
        body: JSON.stringify(row)
      }).catch(() => {});
    } catch (_) {}
  }

  function sendEndEvent(type, label) {
    if (leaving || !currentUser?.id) return;
    leaving = true;
    const row = makeEvent(type, label, { navigation: navigationInProgress ? "internal" : "browser_exit" });
    if (row) keepaliveRequest("user_activity_events", "POST", row);
    keepaliveRequest(
      "user_activity_presence?user_id=eq." + encodeURIComponent(currentUser.id) +
      "&session_id=eq." + encodeURIComponent(sessionId),
      "PATCH",
      { is_visible: false, is_focused: false, ended_at: now(), last_seen_at: now(), updated_at: now() }
    );
  }

  async function beginForSession(session, isNewSignIn = false) {
    const user = session?.user;
    if (!user?.id) return;
    const isSame = currentUser?.id === user.id;
    currentUser = user;
    accessToken = session.access_token || accessToken;
    if (!isSame) {
      leaving = false;
      let openedForThisTab = false;
      try { openedForThisTab = sessionStorage.getItem(SESSION_KEY + "-opened-user") === user.id; } catch (_) {}
      if (!openedForThisTab) {
        await record("SITE_OPEN", "فتح الموقع");
        await record("TAB_OPEN", "فتح تاب جديد", { entry_page: pagePath() });
        try { sessionStorage.setItem(SESSION_KEY + "-opened-user", user.id); } catch (_) {}
      }
      const nav = performance.getEntriesByType?.("navigation")?.[0];
      const referrer = (() => {
        try {
          const url = new URL(document.referrer);
          return url.origin === location.origin ? url.pathname.split("/").pop() : "";
        } catch (_) { return ""; }
      })();
      await record("PAGE_OPEN", "فتح صفحة: " + pagePath(), {
        navigation_type: nav?.type || "unknown",
        from_page: referrer
      });
      await updatePresence(false);
      await flushQueue();
    }
    if (heartbeatTimer) clearInterval(heartbeatTimer);
    heartbeatTimer = setInterval(() => { void updatePresence(false); }, HEARTBEAT_MS);
  }



  document.addEventListener("visibilitychange", () => {
    const visible = document.visibilityState === "visible";
    if (visible === visibilityState) return;
    visibilityState = visible;
    void record(visible ? "TAB_VISIBLE" : "TAB_HIDDEN", visible ? "إظهار التاب" : "إخفاء التاب / الانتقال إلى تاب آخر");
    void updatePresence(false);
  });
  window.addEventListener("focus", () => {
    void record("TAB_FOCUS", "الرجوع إلى التاب");
    void updatePresence(false);
  });
  window.addEventListener("blur", () => {
    void record("TAB_BLUR", "الخروج من التاب");
    void updatePresence(false);
  });

  document.addEventListener("click", event => {
    const target = event.target instanceof Element ? event.target : null;
    const anchor = target?.closest("a[href]");
    if (anchor) {
      let url;
      try { url = new URL(anchor.href, location.href); } catch (_) { return; }
      if (url.protocol !== "http:" && url.protocol !== "https:") return;
      if (url.origin !== location.origin) {
        void record("LINK_OPEN", "فتح رابط خارجي: " + url.hostname, { host: url.hostname });
        return;
      }
      const path = url.pathname.split("/").pop() || "index.html";
      const newTab = anchor.target === "_blank" || event.ctrlKey || event.metaKey || event.shiftKey || event.button === 1;
      if (newTab) {
        void record("TAB_OPEN", "فتح تاب: " + path, { target_page: path });
      } else if (url.href !== location.href && !url.hash) {
        navigationInProgress = true;
        void record("PAGE_NAVIGATE", "الانتقال إلى: " + path, { target_page: path });
      } else if (anchor.getAttribute("role") === "tab") {
        void record("UI_ACTION", "اختيار تبويب: " + (anchor.textContent || "").trim().slice(0, 90));
      }
      return;
    }

    const button = target?.closest("button,[role='button'],[role='tab'],input[type='submit']");
    if (!button) return;
    const label = (button.getAttribute("aria-label") || button.getAttribute("title") ||
      button.innerText || button.textContent || button.id || "زر").trim().replace(/\s+/g, " ").slice(0, 100);
    if (!label) return;
    if (/ابدأ القراءة|أنهيت القراءة|تسليم الامتحان|حفظ النقاط|حفظ النوتة|احفظ النوتة/i.test(label)) return;
    void record("BUTTON_CLICK", "ضغط زر: " + label, {
      element_id: button.id || "",
      element_role: button.getAttribute("role") || button.tagName.toLowerCase()
    });
  }, true);

  document.addEventListener("submit", event => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    void record("FORM_SUBMIT", "إرسال نموذج: " + (form.id || form.getAttribute("name") || "نموذج"), {
      form_id: form.id || "",
      method: (form.method || "get").toUpperCase()
    });
  }, true);

  const originalOpen = window.open.bind(window);
  window.open = function(url, ...args) {
    if (url) {
      try {
        const parsed = new URL(String(url), location.href);
        const label = parsed.origin === location.origin
          ? "فتح نافذة/تاب: " + (parsed.pathname.split("/").pop() || "صفحة")
          : "فتح رابط خارجي: " + parsed.hostname;
        void record("TAB_OPEN", label, {
          target_host: parsed.hostname,
          target_page: parsed.origin === location.origin ? parsed.pathname.split("/").pop() : ""
        });
      } catch (_) {}
    }
    return originalOpen(url, ...args);
  };

  window.addEventListener("beforeunload", () => {
    sendEndEvent(
      navigationInProgress ? "PAGE_LEAVE" : "SITE_CLOSE",
      navigationInProgress ? "مغادرة الصفحة أثناء الانتقال" : "إغلاق الموقع / التاب أو تحديث الصفحة"
    );
  });
  window.addEventListener("pagehide", () => {
    if (!leaving) {
      sendEndEvent(
        navigationInProgress ? "PAGE_LEAVE" : "SITE_CLOSE",
        navigationInProgress ? "مغادرة الصفحة أثناء الانتقال" : "انتهاء جلسة التاب"
      );
    }
  });

  window.addEventListener("online", () => { void flushQueue(); void updatePresence(false); });

  async function initializeTracking() {
    await ensureUniqueTabSession();
    supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        accessToken = session.access_token || accessToken;
        Promise.resolve().then(() => beginForSession(session, event === "SIGNED_IN"));
      } else if (event === "SIGNED_OUT") {
        currentUser = null;
        accessToken = null;
        try { sessionStorage.removeItem(SESSION_KEY + "-opened-user"); } catch (_) {}
        if (heartbeatTimer) clearInterval(heartbeatTimer);
        heartbeatTimer = null;
      }
    });
    const { data, error } = await supabase.auth.getSession();
    if (!error && data?.session?.user) await beginForSession(data.session, false);
  }
  void initializeTracking().catch(error => console.warn("Activity tracker could not start:", error?.message || error));
})();
