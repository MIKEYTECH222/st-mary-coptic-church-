"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const titleFor = (type) => ({
  trip_seat_change: "طلب تغيير كرسي في الباص",
  trip_payment: "مراجعة تحويل رحلة",
  birthday: "تهنئة بعيد الميلاد",
  birthday_reminder_7: "تذكير بعيد ميلاد بعد أسبوع",
  birthday_reminder_3: "تذكير بعيد ميلاد بعد 3 أيام",
  birthday_reminder_week: "عيد ميلاد خلال الأسبوع",
}[type] || "تنبيه جديد");

export default function NotificationBell({ userId, role }) {
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const rootRef = useRef(null);
  const supabase = useRef(null);
  if (!supabase.current) supabase.current = createClient();

  const load = useCallback(async () => {
    // The current notification system stores actionable notifications for servants/admins.
    if (role === "member") { setItems([]); setLoading(false); return; }
    const { data, error: queryError } = await supabase.current
      .from("servant_notifications")
      .select("id,message,notification_type,event_id,created_at,read_at")
      .eq("servant_id", userId)
      .order("created_at", { ascending: false })
      .limit(30);
    if (queryError) setError("تعذر تحميل الإشعارات");
    else { setItems(data || []); setError(""); }
    setLoading(false);
  }, [role, userId]);

  useEffect(() => {
    void load();
    if (role === "member") return;
    const channel = supabase.current
      .channel("portal-notifications-" + userId)
      .on("postgres_changes", {
        event: "*", schema: "public", table: "servant_notifications",
        filter: "servant_id=eq." + userId
      }, () => { void load(); })
      .subscribe();
    return () => { void supabase.current.removeChannel(channel); };
  }, [load, role, userId]);

  useEffect(() => {
    const close = (event) => { if (!rootRef.current?.contains(event.target)) setOpen(false); };
    const key = (event) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", key); };
  }, []);

  const unread = items.filter((item) => !item.read_at).length;
  async function markRead(item) {
    const { error: updateError } = await supabase.current
      .from("servant_notifications").update({ read_at: new Date().toISOString() })
      .eq("id", item.id).eq("servant_id", userId);
    if (!updateError) await load();
  }
  async function markAllRead() {
    const { error: updateError } = await supabase.current
      .from("servant_notifications").update({ read_at: new Date().toISOString() })
      .eq("servant_id", userId).is("read_at", null);
    if (!updateError) await load();
  }

  return (
    <div className="notification-root" ref={rootRef}>
      <button className="notification-bell" type="button" aria-label={`الإشعارات، ${unread} غير مقروء`}
        aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>
        {unread > 0 && <span className="notification-badge">{unread > 99 ? "99+" : unread}</span>}
      </button>
      {open && <section className="notification-popover" aria-label="قائمة الإشعارات">
        <header className="notification-popover-head"><strong>الإشعارات</strong>
          {unread > 0 && <button type="button" onClick={markAllRead}>تحديد الكل كمقروء</button>}
        </header>
        <div className="notification-list">
          {loading ? <p className="notification-empty">جاري تحميل الإشعارات...</p>
            : error ? <p className="notification-empty">{error}</p>
            : items.length === 0 ? <p className="notification-empty">{role === "member" ? "لا توجد إشعارات جديدة لحسابك حاليًا." : "أنت على اطلاع بكل شيء. لا توجد إشعارات."}</p>
            : items.slice(0, 12).map((item) => <article className={"notification-item" + (item.read_at ? " is-read" : " is-unread")} key={item.id}>
                <span className="notification-dot" />
                <div><strong>{titleFor(item.notification_type)}</strong><p>{item.message}</p>
                  <time dateTime={item.created_at}>{new Date(item.created_at).toLocaleString("ar-EG", { dateStyle: "medium", timeStyle: "short" })}</time>
                  {item.event_id && <a href={"/trip.html?id=" + encodeURIComponent(item.event_id)}>فتح الرحلة</a>}
                  {!item.read_at && <button className="notification-read" type="button" onClick={() => markRead(item)}>تحديد كمقروء</button>}
                </div>
              </article>)}
        </div>
        {role !== "member" && <a className="notification-all" href="/notifications.html">عرض كل الإشعارات</a>}
      </section>}
    </div>
  );
}
