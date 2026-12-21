import LoginForm from "./components/login-form";

export const dynamic = "force-static";

export default function HomePage() {
  return (
    <main className="auth-shell">
      <section className="auth-card">
        <div className="brand-mark" aria-hidden="true"><span>✝</span></div>
        <p className="eyebrow">خدمة الشباب</p>
        <h1>كنيسة العذراء مريم والبابا كيرلس السادس</h1>
        <p className="subheading">باغخان · إيمان يجمعنا، ومحبة تكبر بينا.</p>
        <LoginForm />
        <footer className="auth-footer">نسخة Next.js التجريبية · تسجيل الدخول السريع</footer>
      </section>
    </main>
  );
}
