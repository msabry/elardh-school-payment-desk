import { Split } from "lucide-react";

export function SplitPaymentLabel({ splitFlag, paymentTotal, paymentGroupId }: {
  splitFlag: string; paymentTotal: string; paymentGroupId: string;
}) {
  if (splitFlag !== "splitted") return null;
  return (
    <div className="mt-2 space-y-1 border-s-2 border-primary ps-2 text-xs">
      <p className="flex items-center gap-1 font-semibold text-primary"><Split className="h-3.5 w-3.5" />تحصيل مقسّم</p>
      <p className="text-muted-foreground">إجمالي التحويل الأصلي: {Number(paymentTotal).toLocaleString("ar-EG")} ج.م</p>
      <p className="break-all text-muted-foreground">رقم التحويل المشترك: {paymentGroupId}</p>
    </div>
  );
}