
let supabase=null;
let logUserEvent=async()=>({skipped:true});
if(navigator.onLine){
  try{({supabase,logUserEvent}=await import("./supabase.js"));}
  catch(error){console.warn("Online account services are unavailable:",error);}
}

const $ = id => document.getElementById(id);

let redirecting = false;
let routing = false;
const showLoader = message => window.showAppLoader?.(message || 'جاري التحميل...');
const hideLoader = () => window.hideAppLoader?.();

function showMessage(id, text) {
  const element = $(id);
  if (element) element.textContent = text || "";
}

function setLoading(button, loading, normalText) {
  if (!button) return;
  button.disabled = loading;
  button.textContent = loading ? "جاري التنفيذ..." : normalText;
}

/* =====================================
   توجيه المستخدم حسب نوع الحساب
===================================== */

async function routeUser() {
  if (redirecting || routing) return;
  if (!supabase || !navigator.onLine) {
    redirecting = true;
    location.replace("./offline.html");
    return;
  }
  routing = true;
  showLoader('جاري التحقق من بيانات حسابك...');

  try {
  const { data: sessionData, error: sessionError } =
    await supabase.auth.getSession();

  if (sessionError || !sessionData.session) return;

  showMessage("accountMessage", "جاري التحقق من بيانات حسابك...");

  const user = sessionData.session.user;

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("full_name,role,approval_status")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    showMessage("accountMessage", "تعذر تحميل بيانات الحساب: " + error.message);
    return;
  }

  if (!profile) {
    showMessage("accountMessage", "لم يتم العثور على ملفك الشخصي. تواصل مع مسؤول الخدمة.");
    return;
  }

  if (profile.approval_status === "pending") {
    showMessage("accountMessage", "حسابك في انتظار موافقة مسؤول الخدمة.");
    return;
  }

  if (profile.approval_status === "rejected") {
    showMessage("accountMessage", "عذرًا، لم تتم الموافقة على حسابك. تواصل مع الإدارة.");
    return;
  }

  if (profile.approval_status !== "approved") {
    showMessage("accountMessage", "حالة الحساب غير معروفة. تواصل مع الإدارة.");
    return;
  }

  const destinations = {
    admin: "./admin.html",
    servant: "./servant.html",
    member: "./dashboard.html"
  };

  const destination = destinations[profile.role] || "./dashboard.html";

  redirecting = true;
  showLoader('جاري فتح حسابك...');
  location.replace(destination);
  } catch (error) {
    showMessage("accountMessage", "تعذر تحميل حسابك: " + (error?.message || "خطأ في الاتصال"));
  } finally {
    routing = false;
    if (!redirecting) hideLoader();
  }
}

/* =====================================
   التبديل بين تسجيل الدخول وإنشاء الحساب
===================================== */

$("loginTab")?.addEventListener("click", () => {
  $("loginForm")?.classList.remove("hidden");
  $("signupForm")?.classList.add("hidden");

  $("loginTab")?.classList.add("active");
  $("signupTab")?.classList.remove("active");

  showMessage("accountMessage", "");
});

$("signupTab")?.addEventListener("click", () => {
  $("signupForm")?.classList.remove("hidden");
  $("loginForm")?.classList.add("hidden");

  $("signupTab")?.classList.add("active");
  $("loginTab")?.classList.remove("active");

  showMessage("accountMessage", "");
});

/* =====================================
   إنشاء حساب جديد
===================================== */

$("signupForm")?.addEventListener("submit", async event => {
  event.preventDefault();
  if(!supabase || !navigator.onLine){showMessage("signupMessage","إنشاء حساب جديد يحتاج اتصالًا بالإنترنت.");return;}

  const button = $("signupForm").querySelector("button[type='submit']");

  const fullName = $("signupName").value.trim();
  const email = $("signupEmail").value.trim();
  const password = $("signupPassword").value;

  if (!fullName || !email || password.length < 8) {
    showMessage("signupMessage", "راجع البيانات وتأكد أن كلمة المرور 8 أحرف على الأقل.");
    return;
  }

  setLoading(button, true, "إنشاء الحساب");
  showLoader('جاري إنشاء الحساب...');
  showMessage("signupMessage", "");

  try {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
        emailRedirectTo: location.origin + location.pathname
      }
    });

    if (error) {
      showMessage("signupMessage", "فشل إنشاء الحساب: " + error.message);
      return;
    }

    if (data.session) {
      await logUserEvent("SIGNUP", { method: "email" });
      showMessage("signupMessage", "تم إنشاء الحساب بنجاح. حسابك الآن في انتظار موافقة الإدارة.");
      await routeUser();
    } else {
      showMessage(
        "signupMessage",
        "تم إرسال طلب إنشاء الحساب. راجع بريدك الإلكتروني لتأكيد الحساب، ثم انتظر موافقة الإدارة."
      );
    }
  } catch (error) {
    showMessage("signupMessage", "تعذر إنشاء الحساب: " + (error?.message || "خطأ غير متوقع"));
  } finally {
    setLoading(button, false, "إنشاء الحساب");
    if (!redirecting) hideLoader();
  }
});

/* =====================================
   تسجيل الدخول
===================================== */

$("loginForm")?.addEventListener("submit", async event => {
  event.preventDefault();
  if(!supabase || !navigator.onLine){showMessage("loginMessage","تسجيل الدخول يحتاج اتصالًا بالإنترنت. افتح الكتاب المقدس أو الأجبية أو النوتة من صفحة العمل دون إنترنت.");return;}

  const button = $("loginForm").querySelector("button[type='submit']");

  const email = $("loginEmail").value.trim();
  const password = $("loginPassword").value;

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    showMessage("loginMessage", "اكتب بريدًا إلكترونيًا صحيحًا.");
    return;
  }

  const credentials = { email, password };

  setLoading(button, true, "تسجيل الدخول");
  showLoader('جاري تسجيل الدخول...');
  showMessage("loginMessage", "");

  try {
    const { error } = await supabase.auth.signInWithPassword(credentials);
    if (error) {
      showMessage("loginMessage", "فشل تسجيل الدخول: " + error.message);
      return;
    }

    void logUserEvent("LOGIN", { method: "email" });
    showMessage("loginMessage", "تم تسجيل الدخول بنجاح. جاري فتح حسابك...");
    await routeUser();
  } catch (error) {
    showMessage("loginMessage", "تعذر إكمال تسجيل الدخول: " + (error?.message || "خطأ غير متوقع"));
  } finally {
    setLoading(button, false, "تسجيل الدخول");
    if (!redirecting) hideLoader();
  }
});

/* =====================================
   تسجيل الدخول باستخدام Google
===================================== */

$("googleLoginBtn")?.addEventListener("click", async () => {
  if(!supabase || !navigator.onLine){showMessage("accountMessage","تسجيل الدخول باستخدام Google يحتاج اتصالًا بالإنترنت.");return;}
  const button = $("googleLoginBtn");

  setLoading(button, true, "تسجيل الدخول باستخدام Google");
  showLoader('جاري تسجيل الدخول باستخدام Google...');

  try {
    try { sessionStorage.setItem("youth-oauth-login", "1"); } catch (e) {}
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: location.origin + location.pathname
      }
    });
    if (error) { showMessage("accountMessage", "فشل تسجيل الدخول: " + error.message); hideLoader(); }
  } catch (error) {
    showMessage("accountMessage", "تعذر بدء تسجيل الدخول باستخدام Google: " + (error?.message || "خطأ غير متوقع"));
    hideLoader();
  } finally {
    setLoading(button, false, "تسجيل الدخول باستخدام Google");
  }
});

/* =====================================
   تسجيل الخروج من صفحة تسجيل الدخول
===================================== */

async function logoutIfNeeded() {
  if(!supabase || !navigator.onLine){
    location.replace("./offline.html");
    return;
  }
  try {
    const { data } = await supabase.auth.getSession();
    if (data.session) {
      showMessage("accountMessage", "يوجد حساب مسجل بالفعل. جاري فتح صفحتك...");
      showLoader("جاري فتح حسابك...");
      await routeUser();
    }
  } catch (error) {
    showMessage("accountMessage", "تعذر فحص الجلسة: " + (error?.message || "خطأ في الاتصال"));
  }
}

/* =====================================
   متابعة حالة تسجيل الدخول
===================================== */

if(supabase) supabase.auth.onAuthStateChange((event, session) => {
  if (event === "SIGNED_IN" && session) {
    let isGoogleReturn = false;
    try {
      isGoogleReturn = sessionStorage.getItem("youth-oauth-login") === "1";
      if (isGoogleReturn) sessionStorage.removeItem("youth-oauth-login");
    } catch (e) {}
    if (isGoogleReturn) setTimeout(() => logUserEvent("LOGIN", { method: "google" }), 0);
    setTimeout(() => routeUser(), 0);
  } else if (event === "TOKEN_REFRESHED" && session) {
    setTimeout(() => routeUser(), 0);
  }
});

/* =====================================
   تشغيل الصفحة
===================================== */

const pageParams = new URLSearchParams(location.search);
if (pageParams.get("logged_out") === "1") {
  showMessage("accountMessage", "تم تسجيل الخروج من هذا الجهاز. يمكنك تسجيل الدخول مرة أخرى.");
} else if (pageParams.get("switch_account") === "1") {
  showMessage("accountMessage", "تم تبديل الحساب. سجّل الدخول بالبريد وكلمة مرور الحساب الآخر.");
}


async function renderRememberedAccounts() {
  if (!supabase || !navigator.onLine || !document.querySelector(".auth-container")) return;
  try {
    const { getRememberedAccounts, removeRememberedAccount } = await import("./supabase.js");
    const accounts = getRememberedAccounts();
    let panel = $("rememberedAccounts");
    if (!panel) {
      panel = document.createElement("section");
      panel.id = "rememberedAccounts";
      panel.className = "remembered-accounts hidden";
      panel.setAttribute("aria-label", "الحسابات المحفوظة");
      $("accountMessage")?.before(panel);
    }
    panel.replaceChildren();
    if (!accounts.length) { panel.classList.add("hidden"); return; }
    panel.classList.remove("hidden");
    const heading = document.createElement("h3");
    heading.textContent = "الحسابات المحفوظة على هذا الجهاز";
    panel.append(heading);
    accounts.forEach(account => {
      const row = document.createElement("div");
      row.className = "remembered-account";
      const use = document.createElement("button");
      use.type = "button";
      use.className = "remembered-account-use";
      use.textContent = (account.fullName && account.fullName !== account.email ? account.fullName + " · " : "") + account.email;
      use.addEventListener("click", async () => {
        if (!navigator.onLine) { showMessage("accountMessage", "تبديل الحساب يحتاج اتصالًا بالإنترنت."); return; }
        setLoading(use, true, "فتح الحساب");
        showLoader("جاري فتح الحساب المحفوظ...");
        try {
          const raw = JSON.parse(localStorage.getItem("shababna-remembered-accounts-v1") || "[]").find(item => item.userId === account.userId);
          if (!raw?.access_token || !raw?.refresh_token) throw new Error("بيانات الحساب المحفوظ غير مكتملة.");
          const { error } = await supabase.auth.setSession({ access_token: raw.access_token, refresh_token: raw.refresh_token });
          if (error) throw error;
          showMessage("accountMessage", "تم فتح الحساب المحفوظ. جاري التحويل...");
          setTimeout(() => routeUser(), 80);
        } catch (error) {
          showMessage("accountMessage", "تعذر فتح الحساب المحفوظ. احذفه من القائمة وسجّل الدخول به مرة أخرى. " + (error?.message || ""));
          hideLoader();
          setLoading(use, false, account.email);
        }
      });
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "remembered-account-remove";
      remove.textContent = "إزالة";
      remove.setAttribute("aria-label", "إزالة الحساب المحفوظ " + account.email);
      remove.addEventListener("click", () => {
        removeRememberedAccount(account.userId);
        row.remove();
        if (!panel.querySelector(".remembered-account")) panel.classList.add("hidden");
      });
      row.append(use, remove);
      panel.append(row);
    });
  } catch (error) {
    console.warn("Remembered accounts are unavailable:", error);
  }
}

await logoutIfNeeded();
await renderRememberedAccounts();
