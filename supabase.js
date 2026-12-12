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
