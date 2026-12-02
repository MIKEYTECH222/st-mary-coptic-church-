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
    global: {
      headers: { "X-Client-Info": "shababna-web/1.0.8" }
    }
  }
);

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

let lastLogoutLoggedAt = 0;

export async function logUserEvent(action, details = {}) {
  try {
    if (action === "LOGOUT" && Date.now() - lastLogoutLoggedAt < 1500) {
      return { skipped: true, duplicate: true };
    }
    const { data, error } = await supabase.auth.getSession();
    const user = data?.session?.user;
    if (error || !user) return { skipped: true };
    const accountType = await getAccountType(user);
    const { error: logError } = await supabase.from("activity_logs").insert({
      actor_id: user.id,
      action,
      table_name: "auth_events",
      record_id: location.pathname.split("/").pop() || "account.html",
      new_data: { event: action, account_type: accountType, ...details }
    });
    if (logError) console.warn("Auth activity logging failed:", logError.message);
    else if (action === "LOGOUT") lastLogoutLoggedAt = Date.now();
    return { error: logError || null };
  } catch (error) {
    console.warn("Auth activity logging failed:", error);
    return { error };
  }
}

// Record logout before Supabase clears the current user session.
const originalSignOut = supabase.auth.signOut.bind(supabase.auth);
supabase.auth.signOut = async (...args) => {
  await logUserEvent("LOGOUT");
  return originalSignOut(...args);
};

// Kept for compatibility with the existing Activity Log page. Page views are
// recorded once by activity-tracker.js, shared by every HTML page.
export const pageViewLogged = Promise.resolve({ skipped: true });
