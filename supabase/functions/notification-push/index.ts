import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import webpush from "npm:web-push@3.6.7";

const PROJECT_URL = "https://gqbtgkshqjvohezbedcz.supabase.co";
const VAPID_SUBJECT = "https://mikeytech222.github.io/st-mary-coptic-church-/";

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405 });
  try {
    const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
    const serviceKey = secretKeys.default || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!serviceKey) return Response.json({ error: "Server database key is unavailable" }, { status: 500 });
    const admin = createClient(PROJECT_URL, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: secrets, error: secretError } = await admin.rpc("get_liturgy_push_secrets");
    if (secretError || !secrets) return Response.json({ error: "Push settings are not ready" }, { status: 503 });
    const supplied = req.headers.get("x-liturgy-cron-token") || "";
    if (!supplied || supplied !== secrets.liturgy_cron_token) return Response.json({ error: "Unauthorized" }, { status: 401 });
    if (!secrets.liturgy_vapid_public_key || !secrets.liturgy_vapid_private_key) return Response.json({ error: "VAPID keys are not configured" }, { status: 503 });
    webpush.setVapidDetails(VAPID_SUBJECT, secrets.liturgy_vapid_public_key, secrets.liturgy_vapid_private_key);

    const now = new Date(), nowIso = now.toISOString();
    const staleClaim = new Date(now.getTime() - 5 * 60 * 1000).toISOString();
    const { data: pending, error: pendingError } = await admin.from("push_notification_queue")
      .select("id,notification_id,attempts,delivered_subscription_ids")
      .is("sent_at", null)
      .or(`processing_at.is.null,processing_at.lt.${staleClaim}`)
      .order("created_at", { ascending: true }).limit(100);
    if (pendingError) throw pendingError;

    let processed = 0, delivered = 0, retried = 0, removedSubscriptions = 0;
    for (const item of pending || []) {
      const { data: claim, error: claimError } = await admin.from("push_notification_queue")
        .update({ processing_at: nowIso, attempts: (item.attempts || 0) + 1 })
        .eq("id", item.id).is("sent_at", null)
        .or(`processing_at.is.null,processing_at.lt.${staleClaim}`)
        .select("id").maybeSingle();
      if (claimError || !claim) continue;

      const { data: notice, error: noticeError } = await admin.from("servant_notifications")
        .select("id,servant_id,message,notification_type").eq("id", item.notification_id).maybeSingle();
      if (noticeError || !notice) {
        await admin.from("push_notification_queue").update({ sent_at: nowIso, processing_at: null, last_error: noticeError?.message || "Notification no longer exists" }).eq("id", item.id);
        processed++; continue;
      }

      const { data: subscriptions, error: subscriptionsError } = await admin.from("push_subscriptions")
        .select("id,endpoint,p256dh,auth").eq("user_id", notice.servant_id);
      if (subscriptionsError) {
        await admin.from("push_notification_queue").update({ processing_at: null, last_error: subscriptionsError.message }).eq("id", item.id);
        retried++; continue;
      }
      if (!subscriptions?.length) {
        await admin.from("push_notification_queue").update({ sent_at: nowIso, processing_at: null, last_error: null }).eq("id", item.id);
        processed++; continue;
      }

      const completedIds = new Set<string>(item.delivered_subscription_ids || []);
      const remaining = subscriptions.filter((sub: { id: string }) => !completedIds.has(sub.id));
      if (!remaining.length) {
        await admin.from("push_notification_queue").update({ sent_at: nowIso, processing_at: null, last_error: null }).eq("id", item.id);
        processed++; continue;
      }

      const type = String(notice.notification_type || "");
      let title = "🔔 تنبيه جديد من الكنيسة";
      if (type === "birthday") title = "🎂 عيد ميلاد سعيد";
      else if (type.startsWith("birthday_reminder")) title = "🎂 تذكير بعيد ميلاد";
      else if (type.startsWith("liturgy")) title = "⛪ تذكير بميعاد كنسي";
      else if (type.includes("absence")) title = "📋 تنبيه بخصوص الحضور";
      else if (type.includes("chat") || type.includes("message")) title = "💬 رسالة جديدة";
      const payload = JSON.stringify({ title, body: String(notice.message || "لديك إشعار جديد من خدمة الشباب.").slice(0, 240), url: "./notifications.html", tag: "notice-" + notice.id });

      let transientFailures = 0;
      for (const sub of remaining) {
        try {
          await webpush.sendNotification(
            { endpoint: sub.endpoint, expirationTime: null, keys: { p256dh: sub.p256dh, auth: sub.auth } },
            payload,
            { TTL: 86400, urgency: "high", topic: "n" + String(notice.id).slice(-20) },
          );
          completedIds.add(sub.id); delivered++;
          await admin.from("push_notification_queue").update({ delivered_subscription_ids: [...completedIds] }).eq("id", item.id);
        } catch (pushError) {
          const statusCode = Number((pushError as { statusCode?: number })?.statusCode || 0);
          if (statusCode === 404 || statusCode === 410) {
            await admin.from("push_subscriptions").delete().eq("id", sub.id);
            completedIds.add(sub.id); removedSubscriptions++;
            await admin.from("push_notification_queue").update({ delivered_subscription_ids: [...completedIds] }).eq("id", item.id);
          } else {
            console.error("Notification push failed:", statusCode, String(pushError));
            transientFailures++;
          }
        }
      }

      if (transientFailures === 0) {
        await admin.from("push_notification_queue").update({ sent_at: nowIso, processing_at: null, last_error: null }).eq("id", item.id);
        processed++;
      } else {
        await admin.from("push_notification_queue").update({ processing_at: null, last_error: "Temporary push delivery failure" }).eq("id", item.id);
        retried++;
      }
    }
    return Response.json({ ok: true, checked: pending?.length || 0, processed, delivered, retried, removedSubscriptions, at: nowIso });
  } catch (error) {
    console.error("Notification push worker error:", error);
    return Response.json({ error: "Push delivery failed" }, { status: 500 });
  }
});
