import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const roleLabels = {
  admin: "الأدمن",
  servant: "الخادم",
  member: "المخدوم"
};

export default async function PortalPage() {
  const supabase = await createClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claimsData?.claims?.sub) redirect("/");

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("full_name,role,approval_status")
    .eq("id", claimsData.claims.sub)
    .maybeSingle();

  if (error || !profile) {
    return <main className="portal-shell"><section className="portal-card"><h1>تعذر تحميل بيانات الحساب</h1><p>حدّث الصفحة أو تواصل مع مسؤول الخدمة.</p></section></main>;
  }
  if (profile.approval_status !== "approved") redirect("/");

  return (
    <main className="portal-shell">
      <section className="portal-card">
        <p className="eyebrow">تم تسجيل الدخول بنجاح</p>
        <h1>أهلًا {profile.full_name || "بيك"} 👋</h1>
        <p>نوع الحساب: {roleLabels[profile.role] || "عضو"}</p>
        <p className="migration-note">دي بداية نقل الخدمة إلى Next.js. هننقل كل الوحدات مع الحفاظ على نفس قاعدة البيانات والصلاحيات قبل تحويل الموقع الأساسي.</p>
        <a className="primary-link" href="/">العودة لتسجيل الدخول</a>
      </section>
    </main>
  );
}
