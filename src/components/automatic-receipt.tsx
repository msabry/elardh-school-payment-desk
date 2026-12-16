import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
import { analyzeScreenshot } from "@/lib/collections.functions";
import { receiptPayload, validReceiptFile } from "@/lib/shared-receipt";
import { ReceiptAttachment } from "./receipt-attachment";
import type { Extraction } from "./smart-read";

/** One automatic attempt per selected file; stale results never fill a new receipt. */
export function AutomaticReceipt({ file, onChange, onExtract, onBusy }: {
  file: File | null;
  onChange: (file: File | null) => void;
  onExtract: (result: Extraction) => void;
  onBusy: (busy: boolean) => void;
}) {
  const analyze = useServerFn(analyzeScreenshot);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const latest = useRef({ file, onExtract, onBusy });
  latest.current = { file, onExtract, onBusy };
  const attempted = useRef<File | null>(null);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  async function scan(image: File) {
    if (!validReceiptFile(image.type, image.size)) {
      setStatus("القراءة التلقائية تدعم صور PNG وJPEG وWebP حتى ٥ ميجابايت؛ أدخل البيانات يدوياً");
      return;
    }
    setBusy(true);
    latest.current.onBusy(true);
    setStatus("جارٍ قراءة الإيصال وتعبئة الحقول…");
    try {
      const imageData = await receiptPayload(image);
      const result = await analyze({ data: { image: imageData } });
      if (!mounted.current || latest.current.file !== image) return;
      latest.current.onExtract(result);
      setStatus("تمت قراءة الإيصال. راجع البيانات وعدّلها قبل الحفظ؛ الحقول غير المقروءة تُدخل يدوياً.");
    } catch (error) {
      if (mounted.current && latest.current.file === image) {
        setStatus(error instanceof Error ? error.message : "تعذر قراءة الإيصال؛ أدخل البيانات يدوياً");
      }
    } finally {
      if (mounted.current && latest.current.file === image) {
        setBusy(false);
        latest.current.onBusy(false);
      }
    }
  }

  useEffect(() => {
    if (file && attempted.current === file) return;
    setBusy(false);
    latest.current.onBusy(false);
    setStatus("");
    if (!file) { attempted.current = null; return; }
    if (!file.type.startsWith("image/")) {
      setStatus("ملفات PDF تُرفق فقط؛ أدخل البيانات يدوياً أو أرفق صورة للقراءة التلقائية");
      return;
    }
    attempted.current = file;
    void scan(file);
  }, [file]);

  return <div className="space-y-2">
    <ReceiptAttachment file={file} onChange={onChange} />
    {status && <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
      {busy && <Loader2 aria-hidden="true" className="h-4 w-4 shrink-0 animate-spin" />}{status}
    </p>}
    {file?.type.startsWith("image/") && !busy && status &&
      <button type="button" onClick={() => void scan(file)} className="text-sm text-primary underline">إعادة قراءة الإيصال</button>}
  </div>;
}