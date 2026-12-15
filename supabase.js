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
      storage: window.localStorage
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

// Restore a saved account without losing the currently active account if restoration fails.
// Supabase refresh tokens rotate, so always verify the resulting user and save the newest pair.
export async function activateRememberedAccount(userId) {
  const saved = readRememberedAccounts().find(item => item.userId === userId);
  if (!saved) throw new Error("الحساب غير موجود في قائمة الحسابات المحفوظة.");
  if (!navigator.onLine) throw new Error("تبديل الحساب يحتاج اتصالًا بالإنترنت.");

  const first = await supabase.auth.setSession({
    access_token: saved.access_token,
    refresh_token: saved.refresh_token
  });

  let result = first;
  if (first.error && /Auth session missing/i.test(first.error.message || "")) {
    // Clear only the active local session, not the remembered-account vault, then retry once.
    const signedOut = await supabase.auth.signOut({ scope: "local" });
    if (signedOut.error) throw signedOut.error;
    result = await supabase.auth.setSession({
      access_token: saved.access_token,
      refresh_token: saved.refresh_token
    });
  }

  if (result.error) throw result.error;
  const session = result.data?.session;
  if (!session?.user?.id || session.user.id !== userId) {
    throw new Error("لم يتم استرجاع الحساب المطلوب. سجّل الدخول إليه مرة أخرى لتحديث الجلسة المحفوظة.");
  }
  rememberSession(session);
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

// Activity logging has been disabled at the user's request.
// Keep this export because other pages import it before logout or form actions.
export async function logUserEvent() {
  return { skipped: true, disabled: true };
}

export const pageViewLogged = Promise.resolve({ skipped: true, disabled: true });
