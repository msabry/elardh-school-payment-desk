import { createContext, useContext, useEffect, useState, type ReactNode, type Dispatch, type SetStateAction } from "react";
import { Link } from "@tanstack/react-router";
import { takeSharedReceipt } from "@/lib/shared-receipt";

const ReceiptDraft = createContext<{ receipt: File | null; setReceipt: Dispatch<SetStateAction<File | null>> } | null>(null);

/** Memory-only attachment shared by collection and payment forms; cleared on removal/save. */
export function ReceiptDraftProvider({ children }: { children: ReactNode }) {
  const [receipt, setReceipt] = useState<File | null>(null);
  useEffect(() => {
    const shared = takeSharedReceipt();
    if (shared) setReceipt(shared);
  }, []);
  return <ReceiptDraft.Provider value={{ receipt, setReceipt }}>{children}</ReceiptDraft.Provider>;
}

export function useReceiptDraft() {
  const draft = useContext(ReceiptDraft);
  if (!draft) throw new Error("ReceiptDraftProvider is required");
  return draft;
}

export function ReceiptTypeChoice({ type }: { type: "collection" | "payment" }) {
  const choice = "flex-1 rounded-lg border px-3 py-2 text-center text-sm font-medium";
  return <section aria-label="نوع الإيصال" className="space-y-2">
    <p className="text-sm font-medium">نوع الإيصال</p>
    <div className="flex gap-2">
      <Link to="/" aria-current={type === "collection" ? "page" : undefined} className={`${choice} ${type === "collection" ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card text-foreground"}`}>إيصال تحصيل</Link>
      <Link to="/payments" aria-current={type === "payment" ? "page" : undefined} className={`${choice} ${type === "payment" ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card text-foreground"}`}>إيصال دفعة</Link>
    </div>
    <p className="text-xs text-muted-foreground">اختر تحصيلاً من عميل أو دفعة لمورّد. يبقى الإيصال مرفقاً عند التغيير؛ راجع البيانات قبل الحفظ.</p>
  </section>;
}