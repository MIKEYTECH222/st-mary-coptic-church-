import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://gqbtgkshqjvohezbedcz.supabase.co";
const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_RtAvx2vs11ReW7_-Y1hFfA_mNOOo6Ag";

export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storage: window.localStorage,
      storageKey: "sb-gqbtgkshqjvohezbedcz-auth-token"
    },
  }
);


// Keep up to two signed-in accounts on this device. Only Supabase session
// tokens are stored (never passwords); the active session remains managed by Supabase.
const REMEMBERED_ACCOUNTS_KEY = "shababna-remembered-accounts-v1";
function readRememberedAccounts() {
  try {
    const value = JSON.parse(window.localStorage.getItem(REMEMBERED_ACCOUNTS_KEY) || "[]");
    return Array.isArray(value) ? value.filter(item =>
      item && typeof item.userId === "string" &&
      typeof item.email === "string" &&
      typeof item.access_token === "string" &&
      typeof item.refresh_token === "string"
    ).slice(0, 2) : [];
  } catch { return []; }
}
function rememberSession(session) {
  if (!session?.user?.id || !session.user.email || !session.access_token || !session.refresh_token) return;
  const user = session.user;
  const accounts = readRememberedAccounts().filter(item => item.userId !== user.id);
  accounts.unshift({
    userId: user.id,
    email: user.email,
    fullName: user.user_metadata?.full_name || user.user_metadata?.name || user.email,
    avatarUrl: user.user_metadata?.avatar_url || user.user_metadata?.picture || "",
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    savedAt: Date.now()
  });
  try { window.localStorage.setItem(REMEMBERED_ACCOUNTS_KEY, JSON.stringify(accounts.slice(0, 2))); }
  catch (error) { console.warn("Could not save remembered account on this device:", error); }
}
supabase.auth.onAuthStateChange((event, session) => {
  if (session && ["INITIAL_SESSION", "SIGNED_IN", "TOKEN_REFRESHED", "USER_UPDATED"].includes(event)) {
    rememberSession(session);
  }
});
export function getRememberedAccounts() {
  return readRememberedAccounts().map(({ userId, email, fullName, avatarUrl }) => ({
    userId, email, fullName, avatarUrl
  }));
}
export function removeRememberedAccount(userId) {
  const next = readRememberedAccounts().filter(item => item.userId !== userId);
  try { window.localStorage.setItem(REMEMBERED_ACCOUNTS_KEY, JSON.stringify(next)); }
  catch (error) { console.warn("Could not update remembered accounts:", error); }
}

// Restore through an isolated, short-lived Auth client. Never run setSession on the
// live app client: that client may be refreshing its current user's token at the same time.
// Once the selected session is validated, replace the single active-session storage entry
// and reload so every page starts with the selected account from a clean Auth state.
const SUPABASE_STORAGE_KEY = "sb-gqbtgkshqjvohezbedcz-auth-token";
function withAuthTimeout(promise, ms = 15000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("استغرق الاتصال بخدمة تسجيل الدخول أكثر من 15 ثانية. جرّب مرة أخرى.")), ms);
    promise.then(value => { clearTimeout(timer); resolve(value); }, error => { clearTimeout(timer); reject(error); });
  });
}
export async function activateRememberedAccount(userId) {
  const saved = readRememberedAccounts().find(item => item.userId === userId);
  if (!saved) throw new Error("الحساب غير موجود في قائمة الحسابات المحفوظة.");
  if (!navigator.onLine) throw new Error("تبديل الحساب يحتاج اتصالًا بالإنترنت.");

  const isolatedAuth = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: "shababna-switch-" + userId
    }
  });

  const { data, error } = await withAuthTimeout(isolatedAuth.auth.setSession({
    access_token: saved.access_token,
    refresh_token: saved.refresh_token
  }));
  if (error) {
    if (/refresh token.*(not found|invalid|already used)|session not found/i.test(error.message || "")) {
      throw new Error("جلسة هذا الحساب انتهت أو تم إبطالها. سجّل الدخول به مرة واحدة لتجديد الحفظ.");
    }
    throw error;
  }

  const session = data?.session;
  if (!session?.user?.id || session.user.id !== userId) {
    throw new Error("لم يتم التحقق من الحساب المطلوب. لم يتم تغيير الحساب الحالي.");
  }

  // Stop the old user's background refresh before replacing the active session key.
  try { await supabase.auth.stopAutoRefresh(); } catch (_) {}
  try {
    rememberSession(session);
    window.localStorage.setItem(SUPABASE_STORAGE_KEY, JSON.stringify(session));
  } catch (storageError) {
    try { await supabase.auth.startAutoRefresh(); } catch (_) {}
    throw new Error("تعذر حفظ جلسة الحساب على هذا الجهاز: " + (storageError?.message || "خطأ في التخزين"));
  }
  return session;
}

// The browser already has the signed Supabase session. Reuse it for UI routing
// instead of calling Auth GET /user on every page navigation. This is NOT an
// authorization boundary: every protected database read/write is still checked
// by Supabase using the signed JWT and the database RLS policies.
const remoteGetUser = supabase.auth.getUser.bind(supabase.auth);
supabase.auth.getUser = async function (jwt) {
  if (typeof jwt === "string" && jwt) return remoteGetUser(jwt);
  const { data, error } = await supabase.auth.getSession();
  return { data: { user: data?.session?.user ?? null }, error };
};

const accountTypeCache = new Map();

async function getAccountType(user) {
  if (!user) return "unknown";
  if (accountTypeCache.has(user.id)) return accountTypeCache.get(user.id);
  try {
    const { data } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
    const role = data?.role || "pending";
    accountTypeCache.set(user.id, role);
    return role;
  } catch {
    return "unknown";
  }
}

// Record important explicit application actions (login/logout and legacy form actions).
// The global activity tracker handles page, tab, focus, and navigation events.
export async function logUserEvent(action, details = {}) {
  try {
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !session?.user?.id) return { skipped: true };
    const rawAction = String(action || "UI_ACTION").toUpperCase().slice(0, 64);
    const eventType = ["LOGIN", "LOGOUT", "SIGNUP"].includes(rawAction) ? rawAction : "UI_ACTION";
    const metadata = {};
    if (details && typeof details === "object" && !Array.isArray(details)) {
      for (const [key, value] of Object.entries(details)) {
        if (/password|token|secret|answer|reflection|notes?|content|text|body|email|phone|address/i.test(key)) continue;
        if (["string", "number", "boolean"].includes(typeof value) || value === null) {
          metadata[key] = typeof value === "string" ? value.slice(0, 160) : value;
        }
      }
    }
    let sessionId = "";
    try {
      sessionId = sessionStorage.getItem("shababna-activity-tab-session-v1") || "";
    } catch (_) {}
    const { error } = await supabase.from("user_activity_events").insert({
      user_id: session.user.id,
      actor_id: session.user.id,
      session_id: sessionId || null,
      event_type: eventType,
      event_label: eventType === "UI_ACTION" ? "إجراء داخل الموقع: " + rawAction : (
        eventType === "LOGOUT" ? "تسجيل الخروج" :
        eventType === "SIGNUP" ? "إنشاء حساب" : "تسجيل الدخول"
      ),
      page_path: (location.pathname.split("/").pop() || "index.html").slice(0, 250),
      metadata: { legacy_action: rawAction, ...metadata }
    });
    if (error) return { error };
    if (eventType === "LOGOUT" && sessionId) {
      await supabase.from("user_activity_presence").update({
        is_visible: false, is_focused: false, ended_at: new Date().toISOString(),
        last_seen_at: new Date().toISOString(), updated_at: new Date().toISOString()
      }).eq("user_id", session.user.id).eq("session_id", sessionId);
    }
    return { success: true };
  } catch (error) {
    console.warn("Could not log user activity:", error?.message || error);
    return { error };
  }
}

export const pageViewLogged = Promise.resolve({ enabled: true });
