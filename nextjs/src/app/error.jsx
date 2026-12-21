"use client";

export default function GlobalError({ reset }) {
  return (
    <main className="portal-shell">
      <section className="portal-card">
        <h1>حصل خطأ غير متوقع</h1>
        <p>جرّب تحديث الصفحة.</p>
        <button className="primary-button" onClick={() => reset()}>إعادة المحاولة</button>
      </section>
    </main>
  );
}
