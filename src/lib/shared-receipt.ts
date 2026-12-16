// Transient same-tab handoff only. No receipts are persisted in device storage.
export const SHARE_PREFIX = "school-receipt:";
export const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;
export const RECEIPT_TYPES = ["image/png", "image/jpeg", "image/webp"];

export type SharedReceipt = { name: string; mimeType: string; dataBase64: string };

export function validReceiptFile(type: string, size: number): boolean {
  return RECEIPT_TYPES.includes(type) && size > 0 && size <= MAX_RECEIPT_BYTES;
}

export function parseSharedReceipt(value: string): SharedReceipt | null {
  if (!value.startsWith(SHARE_PREFIX) || value.length > 7_000_000) return null;
  try {
    const data: unknown = JSON.parse(value.slice(SHARE_PREFIX.length));
    if (!data || typeof data !== "object") return null;
    const receipt = data as Record<string, unknown>;
    const name = receipt["name"], mimeType = receipt["mimeType"], base64 = receipt["dataBase64"];
    if (typeof name !== "string" || typeof mimeType !== "string" || typeof base64 !== "string") return null;
    if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(base64)) return null;
    const size = base64.length * 3 / 4 - (base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0);
    if (!validReceiptFile(mimeType, size)) return null;
    return { name: name.slice(0, 200), mimeType, dataBase64: base64 };
  } catch {
    return null;
  }
}

// Call only in a browser effect/event; SSR never touches window or File.
export function takeSharedReceipt(): File | null {
  if (!window.name.startsWith(SHARE_PREFIX)) return null;
  const receipt = parseSharedReceipt(window.name);
  window.name = "";
  if (!receipt) return null;
  const bytes = Uint8Array.from(atob(receipt.dataBase64), (c) => c.charCodeAt(0));
  return new File([bytes], receipt.name, { type: receipt.mimeType });
}

export async function receiptPayload(file: File): Promise<SharedReceipt> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return { name: file.name, mimeType: file.type, dataBase64: btoa(binary) };
}