
import { supabase, logUserEvent } from "./supabase.js";

const $ = id => document.getElementById(id);

let redirecting = false;
let routing = false;

function showMessage(id, text) {
  const element = $(id);
  if (element) element.textContent = text || "";
}

function setLoading(button, loading, normalText) {
  if (!button) return;
  button.disabled = loading;
  button.textContent = loading ? "جاري التنفيذ..." : normalText;
}

function normalizeEgyptianPhone(value) {
  let phone = String(value || "").replace(/[\s()-]/g, "");
  if (phone.startsWith("0020")) phone = "+" + phone.slice(2);
  else if (phone.startsWith("01")) phone = "+20" + phone.slice(1);
  else if (phone.startsWith("20")) phone = "+" + phone;
  return phone;
}

/* =====================================
   توجيه المستخدم حسب نوع الحساب
===================================== */

async function routeUser() {
  if (redirecting || routing) return;
  routing = true;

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
  location.replace(destination);
  } catch (error) {
    showMessage("accountMessage", "تعذر تحميل حسابك: " + (error?.message || "خطأ في الاتصال"));
  } finally {
    routing = false;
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

  const button = $("signupForm").querySelector("button[type='submit']");

  const fullName = $("signupName").value.trim();
  const email = $("signupEmail").value.trim();
  const password = $("signupPassword").value;

  if (!fullName || !email || password.length < 8) {
    showMessage("signupMessage", "راجع البيانات وتأكد أن كلمة المرور 8 أحرف على الأقل.");
    return;
  }

  setLoading(button, true, "إنشاء الحساب");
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
  }
});

/* =====================================
   تسجيل الدخول
===================================== */

$("loginForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  const button = $("loginForm").querySelector("button[type='submit']");

  const identifier = $("loginEmail").value.trim();
  const password = $("loginPassword").value;
  const isEmail = identifier.includes("@");
  const credentials = isEmail
    ? { email: identifier, password }
    : { phone: normalizeEgyptianPhone(identifier), password };

  if (!isEmail && !/^\+20\d{10}$/.test(credentials.phone)) {
    showMessage("loginMessage", "اكتب بريدًا إلكترونيًا صحيحًا أو رقم موبايل مصري صحيحًا.");
    return;
  }

  setLoading(button, true, "تسجيل الدخول");
  showMessage("loginMessage", "");

  try {
    const { error } = await supabase.auth.signInWithPassword(credentials);
    if (error) {
      showMessage("loginMessage", "فشل تسجيل الدخول: " + error.message);
      return;
    }

    void logUserEvent("LOGIN", { method: isEmail ? "email" : "phone" });
    showMessage("loginMessage", "تم تسجيل الدخول بنجاح. جاري فتح حسابك...");
    await routeUser();
  } catch (error) {
    showMessage("loginMessage", "تعذر إكمال تسجيل الدخول: " + (error?.message || "خطأ غير متوقع"));
  } finally {
    setLoading(button, false, "تسجيل الدخول");
  }
});

/* =====================================
   تسجيل الدخول باستخدام Google
===================================== */

$("googleLoginBtn")?.addEventListener("click", async () => {
  const button = $("googleLoginBtn");

  setLoading(button, true, "تسجيل الدخول باستخدام Google");

  try {
    try { sessionStorage.setItem("youth-oauth-login", "1"); } catch (e) {}
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: location.origin + location.pathname
      }
    });
    if (error) showMessage("accountMessage", "فشل تسجيل الدخول: " + error.message);
  } catch (error) {
    showMessage("accountMessage", "تعذر بدء تسجيل الدخول باستخدام Google: " + (error?.message || "خطأ غير متوقع"));
  } finally {
    setLoading(button, false, "تسجيل الدخول باستخدام Google");
  }
});

/* =====================================
   تسجيل الخروج من صفحة تسجيل الدخول
===================================== */

async function logoutIfNeeded() {
  try {
    const { data } = await supabase.auth.getSession();
    if (data.session) {
      showMessage("accountMessage", "يوجد حساب مسجل بالفعل. جاري فتح صفحتك...");
      await routeUser();
    }
  } catch (error) {
    showMessage("accountMessage", "تعذر فحص الجلسة: " + (error?.message || "خطأ في الاتصال"));
  }
}

/* =====================================
   متابعة حالة تسجيل الدخول
===================================== */

supabase.auth.onAuthStateChange((event, session) => {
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

await logoutIfNeeded();
