import { supabase } from "./supabase.js";

let recorded = false;
let recording = false;

async function recordPageView() {
  if (recorded || recording) return;
  recording = true;
  try {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) return;
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();
    const page = (location.pathname.split("/").pop() || "index.html").toLowerCase();
    const { error: logError } = await supabase.from("activity_logs").insert({
      actor_id: user.id,
      action: "PAGE_VIEW",
      table_name: "page_views",
      record_id: page,
      new_data: {
        page,
        title: document.title || page,
        account_type: profile?.role || "pending"
      }
    });
    if (logError) console.warn("Page view logging failed:", logError.message);
    else recorded = true;
  } catch (error) {
    console.warn("Page view logging failed:", error);
  } finally {
    recording = false;
  }
}

// Also catch sign-in on account.html, where the page started without a session.
supabase.auth.onAuthStateChange((event, session) => {
  if (event === "INITIAL_SESSION" && session) setTimeout(recordPageView, 0);
  if (event === "SIGNED_IN" && session) setTimeout(recordPageView, 0);
});
recordPageView();
window.addEventListener("pageshow", event => {
  if (event.persisted) {
    recorded = false;
    recordPageView();
  }
});
