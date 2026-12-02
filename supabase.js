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
    }
  }
);

async function getAccountType(user) {
  if (!user) return "unknown";
  try {
    const { data } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
    return data?.role || "pending";
  } catch {
    return "unknown";
  }
}

export async function logUserEvent(action, details = {}) {
  try {
    const { data: { user }, error } = await supabase.auth.getUser();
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
