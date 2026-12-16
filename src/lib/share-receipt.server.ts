import { MAX_RECEIPT_BYTES, SHARE_PREFIX, validReceiptFile } from "./shared-receipt";
import { z } from "zod";

// Receiving a share never reads/writes app data or calls Drive. The normal
// authenticated collection-save handler is the only place that saves it.
export async function receiveReceiptShare(request: Request): Promise<Response> {
  const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" };
  const origin = request.headers.get("origin");
  if (origin && origin !== "null" && origin !== new URL(request.url).origin) {
    return new Response("Invalid share origin", { status: 403, headers });
  }
  if (!request.headers.get("content-type")?.startsWith("multipart/form-data")) {
    return new Response("Share one PNG, JPEG or WebP picture", { status: 415, headers });
  }
  // Bound the body while reading, not just by the caller's Content-Length.
  const reader = request.body?.getReader();
  if (!reader) return new Response("No picture received", { status: 400, headers });
  const chunks: Uint8Array[] = [];
  let length = 0;
  while (true) {
    const result = await reader.read();
    if (result.done) break;
    length += result.value.byteLength;
    if (length > MAX_RECEIPT_BYTES + 64 * 1024) {
      await reader.cancel();
      return new Response("Picture is too large (maximum 5 MB)", { status: 413, headers });
    }
    chunks.push(result.value);
  }
  let form: FormData;
  try {
    form = await new Response(new Blob(chunks as BlobPart[]), { headers: { "Content-Type": request.headers.get("content-type")! } }).formData();
  } catch {
    return new Response("Invalid picture share", { status: 400, headers });
  }
  const files = form.getAll("receipt");
  const file = files[0];
  if (files.length !== 1 || !file || typeof file === "string" || !validReceiptFile(file.type, file.size)) {
    return new Response("Share one PNG, JPEG or WebP picture (maximum 5 MB)", { status: 400, headers });
  }
  const metadata = z.object({ name: z.string().min(1).max(1024), type: z.enum(["image/png", "image/jpeg", "image/webp"]), size: z.number().positive().max(MAX_RECEIPT_BYTES) }).safeParse({ name: file.name, type: file.type, size: file.size });
  if (!metadata.success) return new Response("Invalid picture details", { status: 400, headers });
  const bytes = new Uint8Array(await file.arrayBuffer());
  // Verify image signatures, not just the supplied MIME type.
  const matches = file.type === "image/png" ? bytes.slice(0, 8).join(",") === "137,80,78,71,13,10,26,10"
    : file.type === "image/jpeg" ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
    : new TextDecoder().decode(bytes.slice(0, 4)) === "RIFF" && new TextDecoder().decode(bytes.slice(8, 12)) === "WEBP";
  if (!matches) return new Response("Invalid image file", { status: 400, headers });
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  const payload = SHARE_PREFIX + JSON.stringify({ name: file.name.slice(0, 200), mimeType: file.type, dataBase64: btoa(binary) });
  const nonce = crypto.randomUUID();
  const safeJson = JSON.stringify(payload).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
  return new Response(`<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>إرفاق إيصال التحويل</title><body><p>جارٍ فتح نموذج التحصيل مع الصورة…</p><noscript>فعّل JavaScript لفتح الصورة.</noscript><script nonce="${nonce}">window.name=${safeJson};window.location.replace('/');</script></body></html>`, {
    headers: { ...headers, "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": `default-src 'none'; script-src 'nonce-${nonce}'; base-uri 'none'; frame-ancestors 'none'` },
  });
}