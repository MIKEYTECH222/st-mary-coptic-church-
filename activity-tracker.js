import { supabase } from "./supabase.js";

if (!window.__shababnaActivityTrackerStarted) {
window.__shababnaActivityTrackerStarted = true;

// One shared tracker is loaded by every page. Database triggers separately
// record successful INSERT/UPDATE/DELETE operations on all current app tables.
let pageViewRecorded = false;
let pageViewPending = false;
let currentUserId = null;
let currentRole = "unknown";

const page = () => (location.pathname.split("/").pop() || "index.html").toLowerCase();

function cleanLabel(value) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, 100);
}

async function getActor() {
  const { data, error } = await supabase.auth.getSession();
  if (error || !data?.session?.user) return null;
  const user = data.session.user;
  if (currentUserId === user.id && currentRole !== "unknown") return user;
  currentUserId = user.id;
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  currentRole = profile?.role || "pending";
  return user;
}

async function writeEvent(action, tableName, recordId, details = {}) {
  try {
    const user = await getActor();
    if (!user) return { skipped: true };
    const { error } = await supabase.from("activity_logs").insert({
      actor_id: user.id,
      action,
      table_name: tableName,
      record_id: recordId || page(),
      new_data: { page: page(), page_title: cleanLabel(document.title), role: currentRole, ...details }
    });
    if (error) console.warn("Activity event could not be saved:", error.message);
    return { error: error || null };
  } catch (error) {
    console.warn("Activity event could not be saved:", error);
    return { error };
  }
}

async function recordPageView() {
  if (pageViewRecorded || pageViewPending) return;
  pageViewPending = true;
  try {
    const user = await getActor();
    if (!user) return;
    const result = await writeEvent("PAGE_VIEW", "page_views", page(), {
      title: cleanLabel(document.title) || page(),
      role: currentRole,
      path: location.pathname
    });
    if (!result?.error && !result?.skipped) pageViewRecorded = true;
  } finally {
    pageViewPending = false;
  }
}

// Page visits are recorded on normal loads, restored tabs, and auth callbacks.
// A sign-in on account.html is therefore followed by a page-view record too.
supabase.auth.onAuthStateChange((event, session) => {
  if ((event === "INITIAL_SESSION" || event === "SIGNED_IN" || event === "TOKEN_REFRESHED") && session) {
    setTimeout(recordPageView, 0);
  }
});
recordPageView();

window.addEventListener("pageshow", event => {
  if (event.persisted) {
    pageViewRecorded = false;
    recordPageView();
  }
});

// Record leaving and returning to the exam/site tab without reading other apps or private data.
let lastVisibilityEvent = "";
document.addEventListener("visibilitychange", () => {
  const action = document.visibilityState === "hidden" ? "PAGE_HIDDEN" : "PAGE_VISIBLE";
  if (action === lastVisibilityEvent) return;
  lastVisibilityEvent = action;
  void writeEvent(action, "page_events", page(), {
    path: location.pathname,
    title: cleanLabel(document.title),
    visibility: document.visibilityState
  });
});

// Record meaningful button/control clicks, but never read form fields or values.
// Actual successful data changes are recorded independently by database triggers.
document.addEventListener("click", event => {
  const link = event.target?.closest?.("a[href]");
  if (link && !link.closest("[data-activity-ignore]")) {
    const href = link.getAttribute("href") || "";
    const label = cleanLabel(link.getAttribute("aria-label") || link.innerText || link.title || href);
    if (href && !href.startsWith("#") && !href.toLowerCase().startsWith("javascript:")) {
      void writeEvent("LINK_CLICK", "page_links", link.id || href, {
        label: label || "رابط",
        href: href.slice(0, 300),
        target: link.target || "_self"
      });
    }
  }
  const control = event.target?.closest?.("button, input[type='button'], input[type='submit'], [role='button']");
  if (!control || control.disabled || control.closest("[data-activity-ignore]")) return;
  const label = cleanLabel(
    control.getAttribute("aria-label") ||
    control.getAttribute("title") ||
    control.innerText ||
    control.value ||
    control.id
  );
  if (!label && !control.id) return;
  void writeEvent("UI_ACTION", "page_actions", control.id || control.tagName.toLowerCase(), {
    control_id: control.id || null,
    control_type: control.getAttribute("type") || control.tagName.toLowerCase(),
    label: label || "تفاعل مع عنصر"
  });
}, true);

// Track non-sensitive selection changes only; never store entered values.
document.addEventListener("change", event => {
  const field=event.target;
  if (!(field instanceof HTMLElement) || field.closest("[data-activity-ignore]")) return;
  if (!field.matches("select,input[type='checkbox'],input[type='radio']")) return;
  const type=field.getAttribute("type") || field.tagName.toLowerCase();
  const label=cleanLabel(field.getAttribute("aria-label") || field.labels?.[0]?.innerText || field.name || field.id || "اختيار");
  void writeEvent("FIELD_CHANGE","page_actions",field.id || field.name || type,{
    label:"تغيير اختيار: "+label,
    field_id:field.id || null,
    field_type:type
  });
});

// Track form submission intent only. Passwords, email addresses, and field values
// are deliberately never read or written to the activity log.
document.addEventListener("submit", event => {
  const form = event.target;
  if (!(form instanceof HTMLFormElement)) return;
  const id = form.id || form.getAttribute("name") || "form";
  if (/login|signup|password|reset/i.test(id)) return;
  const submitter = event.submitter;
  void writeEvent("FORM_SUBMIT", "page_forms", id, {
    form_id: id,
    submitter: cleanLabel(submitter?.innerText || submitter?.value || submitter?.id)
  });
}, true);

}
