import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://gqbtgkshqjvohezbedcz.supabase.co";

const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_RtAvx2vs11ReW7_-Y1hFfA_mNOOo6Ag";

export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);

export async function logUserEvent(action, details = {}) {
  try {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) return { skipped: true };
    const { error: logError } = await supabase.from("activity_logs").insert({
      actor_id: user.id,
      action,
      table_name: "auth_events",
      record_id: location.pathname.split("/").pop() || "account.html",
      new_data: { event: action, ...details }
    });
    if (logError) console.warn("Auth activity logging failed:", logError.message);
    return { error: logError || null };
  } catch (error) {
    console.warn("Auth activity logging failed:", error);
    return { error };
  }
}

// سجل زيارة الصفحات للمستخدمين المسجلين فقط.
// لا يتم تخزين query strings أو أي بيانات شخصية من الرابط.
// سجّل الخروج قبل إنهاء الجلسة حتى يظل actor_id متاحًا.
const originalSignOut = supabase.auth.signOut.bind(supabase.auth);
supabase.auth.signOut = async (...args) => {
  await logUserEvent("LOGOUT");
  return originalSignOut(...args);
};

export const pageViewLogged = (async () => {
  try {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) return { skipped: true };
    const path = (location.pathname.split("/").pop() || "index.html").toLowerCase();
    const pageTitle = document.title || path;
    const { error: logError } = await supabase.from("activity_logs").insert({
      actor_id: user.id,
      action: "PAGE_VIEW",
      table_name: "page_views",
      record_id: path,
      new_data: { page: path, title: pageTitle }
    });
    if (logError) console.warn("Page view logging failed:", logError.message);
    return { error: logError || null };
  } catch (error) {
    console.warn("Page view logging failed:", error);
    return { error };
  }
})();
