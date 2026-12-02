
(function () {
  const manifest = document.createElement("link");
  manifest.rel = "manifest";
  manifest.href = "./manifest.json";
  document.head.appendChild(manifest);

  const appleIcon = document.createElement("link");
  appleIcon.rel = "apple-touch-icon";
  appleIcon.href = "./Untitled-1.png";
  document.head.appendChild(appleIcon);

  const theme = document.createElement("meta");
  theme.name = "theme-color";
  theme.content = "#080b16";
  document.head.appendChild(theme);

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js")
        .catch(error => console.error("PWA error:", error));
    });
  }


  // مؤشر حالة الاتصال؛ لا يعرض بيانات خاصة ولا يتطلب اتصالًا بالخادم.
  const offlineNotice = document.createElement("div");
  offlineNotice.id = "shababnaOfflineNotice";
  offlineNotice.textContent = "أنت غير متصل بالإنترنت — تعرض الصفحات المحفوظة على جهازك";
  Object.assign(offlineNotice.style, {
    position: "fixed", top: "78px", right: "14px", zIndex: "100050",
    maxWidth: "min(420px, calc(100vw - 28px))", padding: "10px 14px",
    borderRadius: "13px", background: "#8b4b16", color: "#fff",
    boxShadow: "0 8px 25px rgba(0,0,0,.22)", font: "bold 12px Arial",
    lineHeight: "1.7", display: "none", direction: "rtl"
  });
  document.body.appendChild(offlineNotice);
  const updateConnectionState = () => {
    offlineNotice.style.display = navigator.onLine ? "none" : "block";
  };
  window.addEventListener("online", updateConnectionState);
  window.addEventListener("offline", updateConnectionState);
  updateConnectionState();


  // زر تحميل نسخة أوفلاين مع شريط تقدم حقيقي حسب الملفات المحفوظة.
  const offlineButton = document.createElement("button");
  offlineButton.id = "downloadOfflineVersion";
  offlineButton.type = "button";
  offlineButton.textContent = "⬇️ نسخة أوفلاين";
  Object.assign(offlineButton.style, {
    position: "fixed", bottom: "calc(20px + env(safe-area-inset-bottom))", right: "20px", zIndex: "100000",
    padding: "13px 18px", border: "1px solid rgba(255,255,255,.22)",
    borderRadius: "15px", background: "linear-gradient(135deg,#168b72,#24b99a)",
    color: "#fff", fontSize: "14px", fontWeight: "bold", cursor: "pointer",
    boxShadow: "0 8px 25px rgba(20,150,120,.3)", fontFamily: "Arial,Tahoma,sans-serif"
  });

  const offlinePanel = document.createElement("section");
  offlinePanel.id = "offlineDownloadPanel";
  offlinePanel.dir = "rtl";
  Object.assign(offlinePanel.style, {
    display: "none", position: "fixed", right: "20px", bottom: "calc(76px + env(safe-area-inset-bottom))",
    zIndex: "100001", width: "min(340px, calc(100vw - 40px))",
    padding: "16px", borderRadius: "18px", color: "#f8fafc",
    background: "rgba(14,23,42,.97)", border: "1px solid rgba(255,255,255,.15)",
    boxShadow: "0 16px 45px rgba(0,0,0,.35)", fontFamily: "Arial,Tahoma,sans-serif"
  });
  offlinePanel.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px">
      <strong style="font-size:14px">تجهيز النسخة بدون إنترنت</strong>
      <span id="offlinePercent" style="font-size:13px;font-weight:bold">0%</span>
    </div>
    <div style="height:10px;border-radius:20px;background:#334155;overflow:hidden">
      <div id="offlineProgressFill" style="height:100%;width:0%;border-radius:20px;background:linear-gradient(90deg,#16a085,#5eead4);transition:width .2s"></div>
    </div>
    <div id="offlineProgressText" style="font-size:12px;color:#cbd5e1;margin-top:10px;line-height:1.8">اضغط على الزر لتحميل صفحات وملفات الموقع.</div>
    <div id="offlineProgressDetails" style="font-size:11px;color:#94a3b8;margin-top:3px"></div>
  `;
  document.body.append(offlineButton, offlinePanel);

  const percentEl = offlinePanel.querySelector("#offlinePercent");
  const fillEl = offlinePanel.querySelector("#offlineProgressFill");
  const progressText = offlinePanel.querySelector("#offlineProgressText");
  const detailsEl = offlinePanel.querySelector("#offlineProgressDetails");
  let offlineDownloadRunning = false;

  function updateOfflineProgress(data) {
    const percent = Math.max(0, Math.min(100, Number(data.percent) || 0));
    percentEl.textContent = percent + "%";
    fillEl.style.width = percent + "%";

    if (data.status === "started") {
      progressText.textContent = "جاري تجهيز الملفات...";
      detailsEl.textContent = "إجمالي الملفات: " + data.total;
    } else if (data.status === "progress") {
      progressText.textContent = "تم تجهيز " + data.completed + " من " + data.total + " ملف";
      detailsEl.textContent = "تم تنزيل: " + (data.downloaded || 0) +
        " • محفوظ مسبقًا: " + (data.alreadySaved || 0) +
        " • تعذر: " + (data.failed || 0);
    } else if (data.status === "done") {
      offlineDownloadRunning = false;
      offlineButton.disabled = false;
      offlineButton.textContent = data.failed
        ? "🔄 إعادة محاولة تحميل النسخة"
        : "✓ النسخة الأوفلاين جاهزة";
      progressText.textContent = data.failed
        ? "اكتمل التحميل مع وجود ملفات لم يتم تنزيلها."
        : "تم تجهيز النسخة الأوفلاين بنجاح! تقدر تفتح الملفات المحفوظة بدون إنترنت.";
      detailsEl.textContent = "تم تنزيل: " + (data.downloaded || 0) +
        " • كان محفوظًا: " + (data.alreadySaved || 0) +
        " • تعذر: " + (data.failed || 0);
    }
  }

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.addEventListener("message", event => {
      if (event.data?.type === "OFFLINE_DOWNLOAD_PROGRESS") {
        updateOfflineProgress(event.data);
      }
    });
  }

  offlineButton.addEventListener("click", async () => {
    if (offlineDownloadRunning) return;
    if (!("serviceWorker" in navigator)) {
      offlinePanel.style.display = "block";
      progressText.textContent = "المتصفح لا يدعم تشغيل النسخة بدون إنترنت.";
      return;
    }
    if (!navigator.onLine) {
      offlinePanel.style.display = "block";
      progressText.textContent = "اتصل بالإنترنت أولًا حتى نقدر نحمل النسخة الأوفلاين.";
      return;
    }

    offlinePanel.style.display = "block";
    offlineDownloadRunning = true;
    offlineButton.disabled = true;
    offlineButton.textContent = "⏳ جاري التحميل...";
    progressText.textContent = "جاري الاتصال بخدمة التحميل...";
    detailsEl.textContent = "";

    try {
      const registration = await navigator.serviceWorker.ready;
      const worker = navigator.serviceWorker.controller ||
        registration.active || registration.waiting || registration.installing;
      if (!worker) throw new Error("خدمة الأوفلاين لم تجهز بعد. انتظر لحظات ثم حاول مرة أخرى.");

      // تجهيز كل صلوات الأجبية (وليس الساعة المفتوحة فقط) داخل كاش الخدمة.
      progressText.textContent = "جاري حفظ صلوات الأجبية على الجهاز...";
      const { supabase } = await import("./supabase.js");
      const { data: hours, error: hoursError } = await supabase.from("agpeya_hours")
        .select("id,code,title,description,sort_order").neq("code","veil").order("sort_order");
      if (hoursError) throw new Error("تعذر تجهيز الأجبية: " + hoursError.message);
      for (const hour of (hours || [])) {
        const { error } = await supabase.from("agpeya_sections")
          .select("id,title,content,sort_order,section_type").eq("hour_id",hour.id).order("sort_order");
        if (error) throw new Error("تعذر حفظ " + hour.title + ": " + error.message);
      }
      worker.postMessage({ type: "DOWNLOAD_OFFLINE_VERSION" });
    } catch (error) {
      offlineDownloadRunning = false;
      offlineButton.disabled = false;
      offlineButton.textContent = "🔄 إعادة المحاولة";
      progressText.textContent = error.message || "حدث خطأ أثناء بدء التحميل.";
    }
  });

  let installPrompt = null;

  const button = document.createElement("button");
  button.id = "installAppButton";
  button.textContent = "📲 تثبيت التطبيق";

  Object.assign(button.style, {
    position: "fixed",
    bottom: "calc(20px + env(safe-area-inset-bottom))",
    left: "20px",
    zIndex: "99999",
    padding: "13px 19px",
    border: "1px solid rgba(255,255,255,.2)",
    borderRadius: "15px",
    background: "linear-gradient(135deg,#596be8,#8795ff)",
    color: "#fff",
    fontSize: "14px",
    fontWeight: "bold",
    cursor: "pointer",
    boxShadow: "0 8px 25px rgba(60,80,200,.35)",
    fontFamily: "Arial,Tahoma,sans-serif"
  });

  document.body.appendChild(button);

  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    navigator.standalone === true;

  if (isStandalone) {
    button.style.display = "none";
  }

  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    installPrompt = event;
  });

  button.addEventListener("click", async () => {
    if (isStandalone) return;

    if (isIOS) {
      alert(
        "لتثبيت تطبيق شبابنا على iPhone:\n\n" +
        "1- اضغط على زر المشاركة في Safari.\n" +
        "2- اختار إضافة إلى الشاشة الرئيسية.\n" +
        "3- اضغط إضافة."
      );
      return;
    }

    if (installPrompt) {
      installPrompt.prompt();

      const result = await installPrompt.userChoice;

      if (result.outcome === "accepted") {
        button.style.display = "none";
      }

      installPrompt = null;
      return;
    }

    alert(
      "لو بتستخدم Chrome:\n" +
      "افتح قائمة المتصفح واختار تثبيت التطبيق أو إضافة إلى الشاشة الرئيسية."
    );
  });

  window.addEventListener("appinstalled", () => {
    button.style.display = "none";
    installPrompt = null;
  });
  const mobileDockFix = document.createElement("style");
  mobileDockFix.textContent = "@media (max-width:700px) {" +
    "#downloadOfflineVersion,#installAppButton{bottom:calc(88px + env(safe-area-inset-bottom))!important;padding:10px 12px!important;font-size:12px!important;border-radius:13px!important;max-width:46vw}" +
    "#offlineDownloadPanel{bottom:calc(145px + env(safe-area-inset-bottom))!important;right:10px!important;width:min(330px,calc(100vw - 20px))!important}" +
    "#shababnaOfflineNotice{top:calc(10px + env(safe-area-inset-top))!important;right:10px!important}" +
    "}";
  document.head.appendChild(mobileDockFix);

})();
