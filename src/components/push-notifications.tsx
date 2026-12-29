import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { savePushDevice } from "@/lib/notifications.functions";
import { preparePush, type PushStatus } from "@/lib/firebase-push";

const messages: Record<PushStatus, string> = {
  registered: "تم تفعيل التنبيهات على هذا الهاتف لعمليات المحاسب الأول الجديدة.",
  "open-in-new-tab": "افتح التطبيق في تبويب مستقل أو استخدم التطبيق المنشور لتفعيل التنبيهات.",
  "not-configured": "حدّث اتصال Firebase واختر Include web push لإعداد التنبيهات.",
  unsupported: "هذا المتصفح لا يدعم التنبيهات. استخدم Chrome على هاتف Android.",
  denied: "لم يُسمح بالتنبيهات. فعّلها من إعدادات الموقع في المتصفح ثم حاول مرة أخرى.",
};

export function PushNotifications() {
  const [message, setMessage] = useState("");
  const [token, setToken] = useState<string | undefined>();
  const save = useServerFn(savePushDevice);
  const mutation = useMutation({
    mutationFn: async (enabled: boolean) => {
      let currentToken = token;
      if (!currentToken) {
        const result = await preparePush(enabled);
        if (result.status !== "registered" || !result.token) { setMessage(messages[result.status]); return; }
        currentToken = result.token;
      }
      await save({ data: { token: currentToken, enabled } });
      setToken(enabled ? currentToken : undefined);
      setMessage(enabled ? messages.registered : "تم إيقاف التنبيهات لهذا الحساب على هذا الهاتف.");
    },
    onError: () => setMessage("تعذر إعداد التنبيهات. تحقق من الاتصال وحاول مرة أخرى."),
  });
  return <section aria-label="تنبيهات المحاسب الثاني" className="my-4 rounded-xl border border-border bg-card p-3 text-sm">
    <p className="mb-2 text-muted-foreground">تنبيه عند تسجيل المحاسب الأول تحصيلاً أو دفعة جديدة.</p>
    <div className="flex flex-wrap gap-2">
      <Button type="button" disabled={mutation.isPending} onClick={() => mutation.mutate(true)}>تفعيل التنبيهات</Button>
      <Button type="button" variant="outline" disabled={mutation.isPending} onClick={() => mutation.mutate(false)}>إيقاف التنبيهات</Button>
    </div>
    {message && <p role="status" className="mt-2 text-muted-foreground">{message}</p>}
  </section>;
}