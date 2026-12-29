import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { savePushDevice, sendTestPush } from "@/lib/notifications.functions";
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
  const sendTest = useServerFn(sendTestPush);
  const testMutation = useMutation({
    mutationFn: () => {
      if (!token) throw new Error("فعّل التنبيهات أولاً.");
      setMessage("جارٍ إرسال إشعار الاختبار…");
      return sendTest({ data: { token } });
    },
    onSuccess: result => setMessage(result.accepted
      ? "قبِل Firebase إشعار الاختبار. تحقق من إشعار الهاتف ثم اضغط عليه لفتح المراجعة. لم يتم تسجيل عملية."
      : "لم يتم إرسال الاختبار. حاول تفعيل التنبيهات مرة أخرى وتحقق من الاتصال."),
    onError: () => setMessage("تعذر إرسال الاختبار. فعّل التنبيهات وحاول مرة أخرى."),
  });
  const mutation = useMutation({
    mutationFn: async (enabled: boolean) => {
      setMessage(enabled ? "جارٍ تفعيل التنبيهات…" : "جارٍ إيقاف التنبيهات…");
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
    onError: (error) => {
      // Keep diagnostic evidence without leaking registration tokens or URL credentials.
      const reason = error.message.replace(/https?:\/\/\S+/g, "[url]").replace(/[A-Za-z0-9_-]{30,}/g, "[redacted]");
      console.error("Notification setup failed", { name: error.name, reason });
      setMessage(/permission denied/i.test(error.message)
        ? "المتصفح لم يسمح بتسجيل التنبيهات. افتح التطبيق المنشور في Chrome على Android وراجع إذن التنبيهات في إعدادات الموقع."
        : "تعذر إعداد التنبيهات. تحقق من الاتصال وحاول مرة أخرى.");
    },
  });
  const busy = mutation.isPending || testMutation.isPending;
  return <section aria-label="تنبيهات المحاسب الثاني" className="my-4 rounded-xl border border-border bg-card p-3 text-sm">
    <p className="mb-2 text-muted-foreground">تنبيه عند تسجيل المحاسب الأول تحصيلاً أو دفعة جديدة.</p>
    <div className="flex flex-wrap gap-2">
      <Button type="button" disabled={busy} onClick={() => mutation.mutate(true)}>تفعيل التنبيهات</Button>
      <Button type="button" variant="outline" disabled={busy} onClick={() => mutation.mutate(false)}>إيقاف التنبيهات</Button>
      <Button type="button" variant="outline" disabled={busy || !token} onClick={() => testMutation.mutate()}>إرسال إشعار اختبار</Button>
    </div>
    {message && <p role="status" className="mt-2 text-muted-foreground">{message}</p>}
  </section>;
}