import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import NotificationBell from "./notification-bell";

export const dynamic = "force-dynamic";

const roleLabels = { admin: "الأدمن", servant: "الخادم", member: "المخدوم" };

const modules = [
  { title: "الكتاب المقدس", description: "قراءة الكتاب المقدس", icon: "✝", file: "bible.html", roles: ["admin", "servant", "member"] },
  { title: "الأجبية", description: "صلوات السواعي", icon: "📖", file: "agpeya.html", roles: ["admin", "servant", "member"] },
  { title: "النوته الروحية", description: "متابعة الحياة الروحية والنقاط", icon: "🕯", file: "spiritual-journal.html", roles: ["admin", "servant", "member"] },
  { title: "مواعيد القداسات", description: "مواعيد القداسات والتسبحة", icon: "⛪", file: "liturgy-times.html", roles: ["admin", "servant", "member"] },
  { title: "الدروس", description: "الدروس والمواد التعليمية", icon: "🎓", file: "lessons.html", roles: ["admin", "servant", "member"] },
  { title: "الامتحانات", description: "المسابقات والامتحانات", icon: "📝", file: "quizzes.html", roles: ["admin", "servant", "member"] },
  { title: "أهداف الخدمة", description: "الأهداف والمتابعة", icon: "🎯", file: "goals.html", roles: ["admin", "servant", "member"] },
  { title: "صندوق الأسئلة", description: "إرسال الأسئلة ومتابعتها", icon: "💬", file: "questions.html", roles: ["admin", "servant", "member"] },
  { title: "الرحلات", description: "الرحلات والحجز واختيار الكرسي", icon: "🚌", file: "trip.html", roles: ["admin", "servant", "member"] },
  { title: "الشات", description: "التواصل مع الخدام والمجموعات", icon: "✉", file: "chat.html", roles: ["admin", "servant", "member"] },
  { title: "الحضور", description: "متابعة حضور الاجتماعات", icon: "📋", file: "attendance.html", roles: ["admin", "servant"] },
  { title: "إدارة المخدومين", description: "بيانات الأعضاء والموافقة عليهم", icon: "👥", file: "admin-members.html", roles: ["admin"] },
  { title: "إدارة الخدمة", description: "لوحة تحكم الإدارة", icon: "⚙", file: "admin.html", roles: ["admin"] },
  { title: "لوحة الخادم", description: "متابعة الفصل والمخدومين", icon: "🧑‍🏫", file: "servant.html", roles: ["servant"] }
];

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

  const visibleModules = modules.filter((item) => item.roles.includes(profile.role));

  return (
    <main className="portal-home">
      <header className="portal-header">
        <div>
          <p className="eyebrow">كنيسة العذراء مريم والبابا كيرلس السادس – باغخان</p>
          <h1>أهلًا {profile.full_name || "بيك"} 👋</h1>
          <p className="portal-role">حساب {roleLabels[profile.role] || "عضو"}</p>
        </div>
        <div className="portal-header-actions"><NotificationBell userId={claimsData.claims.sub} role={profile.role} /><form action="/auth/signout" method="post"><button className="logout-button" type="submit">تسجيل الخروج</button></form></div>
      </header>
      <section className="portal-section">
        <div className="section-heading"><h2>خدمات الكنيسة</h2><span>{visibleModules.length} خدمة</span></div>
        <div className="module-grid">
          {visibleModules.map((item) => (
            <a className="module-card" href={`/${item.file}`} key={item.file}>
              <span className="module-icon" aria-hidden="true">{item.icon}</span>
              <span className="module-title">{item.title}</span>
              <span className="module-description">{item.description}</span>
              <span className="module-arrow" aria-hidden="true">←</span>
            </a>
          ))}
        </div>
      </section>
      <footer className="portal-footer">نسخة Next.js التجريبية · v0.2.0 · وحدات الخدمة تُنقل تدريجيًا دون إيقاف الموقع الحالي</footer>
    </main>
  );
}
