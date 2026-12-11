import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import webpush from "npm:web-push@3.6.7";

const PROJECT_URL = "https://gqbtgkshqjvohezbedcz.supabase.co";
const VAPID_SUBJECT = "https://mikeytech222.github.io/st-mary-coptic-church-/";

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  try {
    const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
    const serviceKey = secretKeys.default || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!serviceKey) {
      return Response.json({ error: "Server database key is unavailable" }, { status: 500 });
    }

    const admin = createClient(PROJECT_URL, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: secrets, error: secretError } = await admin.rpc("get_liturgy_push_secrets");
    if (secretError || !secrets) {
      console.error("Could not load push secrets:", secretError?.message);
      return Response.json({ error: "Push settings are not ready" }, { status: 503 });
    }

    const providedToken = req.headers.get("x-liturgy-cron-token") || "";
    if (!providedToken || providedToken !== secrets.liturgy_cron_token) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!secrets.liturgy_vapid_public_key || !secrets.liturgy_vapid_private_key) {
      return Response.json({ error: "VAPID keys are not configured" }, { status: 503 });
    }

    webpush.setVapidDetails(
      VAPID_SUBJECT,
      secrets.liturgy_vapid_public_key,
      secrets.liturgy_vapid_private_key,
    );

    const now = new Date();
    const nowIso = now.toISOString();
    const staleClaim = new Date(now.getTime() - 5 * 60 * 1000).toISOString();

    const { data: due, error: dueError } = await admin
      .from("liturgy_reminders")
      .select("*")
      .is("sent_at", null)
      .lte("reminder_at", nowIso)
      .or(`processing_at.is.null,processing_at.lt.${staleClaim}`)
      .order("reminder_at", { ascending: true })
      .limit(100);

    if (dueError) throw dueError;

    let sent = 0;
    let retried = 0;
    let removedSubscriptions = 0;

    for (const reminder of due || []) {
      const { data: claimed, error: claimError } = await admin
        .from("liturgy_reminders")
        .update({ processing_at: nowIso })
        .eq("id", reminder.id)
        .is("sent_at", null)
        .or(`processing_at.is.null,processing_at.lt.${staleClaim}`)
        .select("id,user_id,title,body")
        .maybeSingle();

      if (claimError || !claimed) continue;

      const { data: subscriptions, error: subscriptionsError } = await admin
        .from("push_subscriptions")
        .select("id,endpoint,p256dh,auth")
        .eq("user_id", reminder.user_id);

      if (subscriptionsError) {
        await admin.from("liturgy_reminders").update({ processing_at: null }).eq("id", reminder.id);
        retried++;
        continue;
      }

      if (!subscriptions?.length) {
        await admin.from("liturgy_reminders")
          .update({ sent_at: nowIso, processing_at: null })
          .eq("id", reminder.id);
        continue;
      }

      let delivered = 0;
      let transientFailures = 0;

      for (const subscription of subscriptions) {
        try {
          await webpush.sendNotification(
            {
              endpoint: subscription.endpoint,
              expirationTime: null,
              keys: { p256dh: subscription.p256dh, auth: subscription.auth },
            },
            JSON.stringify({
              title: claimed.title || "⏰ ميعاد كنسي قرب",
              body: claimed.body || "ميعاد القداس أو التسبحة قرب.",
              url: "./liturgy-times.html",
              tag: "liturgy-" + reminder.id,
            }),
            {
              TTL: 3600,
              urgency: "high",
              topic: "lit" + String(reminder.id).replaceAll("-", "").slice(0, 20),
            },
          );
          delivered++;
        } catch (pushError) {
          const statusCode = Number((pushError as { statusCode?: number })?.statusCode || 0);
          if (statusCode === 404 || statusCode === 410) {
            await admin.from("push_subscriptions").delete().eq("id", subscription.id);
            removedSubscriptions++;
          } else {
            console.error("Push delivery failed:", statusCode, String(pushError));
            transientFailures++;
          }
        }
      }

      if (delivered > 0 || transientFailures === 0) {
        const { error: finishError } = await admin.from("liturgy_reminders")
          .update({ sent_at: nowIso, processing_at: null })
          .eq("id", reminder.id);
        if (!finishError) sent++;
      } else {
        await admin.from("liturgy_reminders")
          .update({ processing_at: null })
          .eq("id", reminder.id);
        retried++;
      }
    }

    return Response.json({
      ok: true,
      checked: due?.length || 0,
      sent,
      retried,
      removedSubscriptions,
      at: nowIso,
    });
  } catch (error) {
    console.error("Liturgy push worker error:", error);
    return Response.json({ error: "Push worker failed" }, { status: 500 });
  }
});
