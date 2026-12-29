import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const savePushDevice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ token: z.string().min(1).max(4096), enabled: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    const email = (context.claims.email as string | undefined)?.trim().toLowerCase() ?? "";
    const gw = await import("./google-gateway");
    const rows = await gw.getValues("Accountants!A2:C100");
    const role = rows.find(row => (row[0] ?? "").trim().toLowerCase() === email)?.[2]?.trim().toLowerCase();
    // Removal remains possible after a role change, but only for the caller's registration.
    if (data.enabled && (!email || role !== "accountant2")) throw new Error("التنبيهات متاحة للمحاسب الثاني فقط");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const result = data.enabled
      ? await supabaseAdmin.from("accountant_push_devices").upsert({ token: data.token, user_id: context.userId, email, updated_at: new Date().toISOString() })
      : await supabaseAdmin.from("accountant_push_devices").delete().eq("token", data.token).eq("user_id", context.userId);
    if (result.error) throw new Error("تعذر حفظ إعداد التنبيهات. حاول مرة أخرى.");
    return { enabled: data.enabled };
  });

export const sendTestPush = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ token: z.string().min(1).max(4096) }).parse(input))
  .handler(async ({ data, context }) => {
    const email = (context.claims.email as string | undefined)?.trim().toLowerCase() ?? "";
    const gw = await import("./google-gateway");
    const rows = await gw.getValues("Accountants!A2:C100");
    const role = rows.find(row => (row[0] ?? "").trim().toLowerCase() === email)?.[2]?.trim().toLowerCase();
    if (!email || role !== "accountant2") throw new Error("التنبيهات متاحة للمحاسب الثاني فقط");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: device, error } = await supabaseAdmin.from("accountant_push_devices")
      .select("token").eq("token", data.token).eq("user_id", context.userId).maybeSingle();
    if (error || !device) throw new Error("فعّل التنبيهات على هذا الهاتف أولاً.");
    const { sendPushMessage } = await import("./notifications.server");
    const accepted = await sendPushMessage(device.token, {
      title: "اختبار تنبيهات التحصيل",
      body: "وصل إشعار الاختبار. اضغط لفتح صفحة المراجعة. لم يتم تسجيل أي عملية.",
    }, `PUSH-TEST-${crypto.randomUUID()}`);
    return { accepted };
  });