import { useEffect, useId, useState } from "react";
import { Paperclip } from "lucide-react";

export function ReceiptAttachment({ file, onChange }: { file: File | null; onChange: (file: File | null) => void }) {
  const id = useId();
  const [preview, setPreview] = useState("");
  useEffect(() => {
    if (!file?.type.startsWith("image/")) { setPreview(""); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-foreground">الإيصال (اختياري)</label>
      <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-input bg-background px-3 py-3 text-sm text-muted-foreground">
        <Paperclip className="h-4 w-4 shrink-0" />
        <span className="min-w-0 break-all">{file ? file.name : "أرفق إيصال التحويل…"}</span>
        <input id={id} type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => onChange(e.target.files?.[0] ?? null)} />
      </label>
      {preview && <img src={preview} alt="صورة إيصال التحويل" width={400} height={300} className="h-56 w-full rounded-xl border border-border bg-muted object-contain" />}
      {file && <button type="button" onClick={() => onChange(null)} className="text-sm text-destructive underline">إزالة الإيصال</button>}
    </div>
  );
}