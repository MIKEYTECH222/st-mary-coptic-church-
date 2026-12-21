"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function LoginForm() {
  const [mode, setMode] = useState("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const supabase = createClient();
      if (mode === "signup") {
        if (fullName.trim().length < 3) {
          setMessage("اكتب اسمك بالكامل.");
          return;
        }
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { full_name: fullName.trim() },
            emailRedirectTo: window.location.origin + "/auth/callback"
          }
        });
        if (error) throw error;
        if (data.session) window.location.assign("/portal");
        else setMessage("تم إرسال طلب إنشاء الحساب. راجع بريدك الإلكتروني لتأكيده، ثم انتظر موافقة الإدارة.");
        return;
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password
      });
      if (error) throw error;
      if (!data.user) throw new Error("تعذر التحقق من الحساب.");

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("approval_status")
        .eq("id", data.user.id)
        .maybeSingle();
      if (profileError) throw profileError;

      if (!profile || profile.approval_status !== "approved") {
        await supabase.auth.signOut({ scope: "local" });
        setMessage(
          profile?.approval_status === "pending"
            ? "حسابك في انتظار موافقة مسؤول الخدمة."
            : "الحساب غير معتمد حاليًا. تواصل مع الإدارة."
        );
        return;
      }
      window.location.assign("/portal");
    } catch (error) {
      setMessage(error?.message || "حدث خطأ أثناء تسجيل الدخول. حاول مرة أخرى.");
    } finally {
      setBusy(false);
    }
  }

  async function googleSignIn() {
    setBusy(true);
    setMessage("");
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: window.location.origin + "/auth/callback" }
      });
      if (error) throw error;
    } catch (error) {
      setMessage(error?.message || "تعذر تسجيل الدخول باستخدام Google.");
      setBusy(false);
    }
  }

  return (
    <>
      <div className="auth-tabs" role="tablist" aria-label="نوع الحساب">
        <button type="button" className={mode === "login" ? "active" : ""} onClick={() => { setMode("login"); setMessage(""); }}>
          تسجيل الدخول
        </button>
        <button type="button" className={mode === "signup" ? "active" : ""} onClick={() => { setMode("signup"); setMessage(""); }}>
          إنشاء حساب
        </button>
      </div>
      <form className="auth-form" onSubmit={submit}>
        {mode === "signup" && (
          <label>الاسم بالكامل
            <input value={fullName} onChange={event => setFullName(event.target.value)} autoComplete="name" required minLength={3} />
          </label>
        )}
        <label>البريد الإلكتروني
          <input type="email" value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" required inputMode="email" />
        </label>
        <label>كلمة المرور
          <input type="password" value={password} onChange={event => setPassword(event.target.value)} autoComplete={mode === "login" ? "current-password" : "new-password"} required minLength={8} />
        </label>
        <button className="primary-button" type="submit" disabled={busy}>
          {busy ? "جاري التحقق..." : mode === "login" ? "دخول" : "إنشاء الحساب"}
        </button>
      </form>
      <button className="google-button" type="button" disabled={busy} onClick={googleSignIn}>
        المتابعة باستخدام Google
      </button>
      <p className="status-message" role="status" aria-live="polite">{message}</p>
    </>
  );
}
