import { notificationRecipients, senderRoleLabel, stalePushToken, type NotificationStatus } from "./notifications";

// Called only after an authenticated save has succeeded. Failure cannot roll back the saved entry.
export async function notifyNewEntry(senderEmail: string, entryId: string, kind: "collection" | "payment"): Promise<NotificationStatus> {
  try {
    const gw = await import("./google-gateway");
    const rows = await gw.getValues("Accountants!A2:C100");
    const recipients = notificationRecipients(rows, senderEmail);
    if (!recipients.length) return "not-needed";
    const senderLabel = senderRoleLabel(rows, senderEmail);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let sent = 0;
    let failed = false;
    // Page registrations; keep each invocation's outbound requests sequential and bounded in memory.
    let cursor = "";
    while (true) {
      const { data: devices, error } = await supabaseAdmin.from("accountant_push_devices")
        .select("token").in("email", recipients).gt("token", cursor).order("token").limit(100);
      if (error) throw error;
      if (!devices?.length) break;
      for (const device of devices) {
        const accepted = await sendPushMessage(device.token, {
          title: "عملية جديدة بانتظار المراجعة",
          body: kind === "collection" ? `سجّل ${senderLabel} تحصيلاً جديداً. افتح التطبيق للمراجعة.` : `سجّل ${senderLabel} دفعة لمورّد. افتح التطبيق للمراجعة.`,
        }, entryId);
        if (accepted) sent++; else failed = true;
      }
      cursor = devices.at(-1)!.token;
    }
    return failed ? "failed" : sent ? "sent" : "no-devices";
  } catch (error) {
    console.error("New entry notification failed", error);
    return "failed";
  }
}

// Call only after checking the caller's role and the device's owner in authenticated server code.
// Acceptance by Firebase is not proof that Android displayed the notification.
export async function sendPushMessage(token: string, notification: { title: string; body: string }, entryId: string): Promise<boolean> {
  try {
    const apiKey = process.env["LOVABLE_API_KEY"];
    const connectionKey = process.env["FIREBASE_MESSAGING_API_KEY"];
    if (!apiKey || !connectionKey) throw new Error("Firebase notification connection is not configured");
    const response = await fetch("https://connector-gateway.lovable.dev/firebase_messaging/v1/projects/_/messages:send", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "X-Connection-Api-Key": connectionKey, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({ message: {
        token, notification, data: { path: "/review", entryId },
        webpush: { fcm_options: { link: "https://elardh-school-payment-desk.lovable.app/review" }, headers: { TTL: "86400" }, notification: { tag: entryId, icon: "/app-icon-192.png" } },
      } }),
    });
    if (!response.ok) {
      const body = await response.text();
      console.error(`Firebase send failed [${response.status}]: ${body.replaceAll(token, "[redacted]")}`);
      if (stalePushToken(response.status, body)) {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { error } = await supabaseAdmin.from("accountant_push_devices").delete().eq("token", token);
        if (error) throw error;
      }
      return false; // No immediate retries on quota, server or other provider failures.
    }
    const result = await response.json() as { name?: unknown };
    return typeof result.name === "string" && result.name.length > 0;
  } catch (error) {
    console.error("Firebase notification delivery failed", error instanceof Error ? error.name : "Unknown error");
    return false;
  }
}