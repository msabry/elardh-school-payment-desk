import { describe, expect, it } from "vitest";
import { MAX_RECEIPT_BYTES, SHARE_PREFIX, parseSharedReceipt, takeSharedReceipt, validReceiptFile } from "@/lib/shared-receipt";

describe("Android picture handoff", () => {
  it("accepts supported pictures up to 5 MB", () => {
    expect(validReceiptFile("image/png", MAX_RECEIPT_BYTES)).toBe(true);
    expect(validReceiptFile("image/jpeg", 1)).toBe(true);
    expect(validReceiptFile("image/webp", 1)).toBe(true);
  });
  it("rejects empty, oversized and non-picture shares", () => {
    expect(validReceiptFile("image/png", 0)).toBe(false);
    expect(validReceiptFile("image/png", MAX_RECEIPT_BYTES + 1)).toBe(false);
    expect(validReceiptFile("image/svg+xml", 100)).toBe(false);
    expect(validReceiptFile("text/html", 100)).toBe(false);
  });
  it("consumes the image once and clears the transient handoff", async () => {
    window.name = SHARE_PREFIX + JSON.stringify({ name: "bank.png", mimeType: "image/png", dataBase64: "AQID" });
    const file = takeSharedReceipt();
    expect(file?.name).toBe("bank.png");
    expect(file?.size).toBe(3);
    expect(file?.type).toBe("image/png");
    expect(window.name).toBe("");
    expect(takeSharedReceipt()).toBeNull();
  });
  it("rejects corrupted handoffs and clears only its own payload", () => {
    expect(parseSharedReceipt(SHARE_PREFIX + "invalid")).toBeNull();
    expect(parseSharedReceipt(SHARE_PREFIX + JSON.stringify({ name: "bank", mimeType: "image/png", dataBase64: "bad!" }))).toBeNull();
    window.name = SHARE_PREFIX + "invalid";
    expect(takeSharedReceipt()).toBeNull();
    expect(window.name).toBe("");
    window.name = "other-app";
    expect(takeSharedReceipt()).toBeNull();
    expect(window.name).toBe("other-app");
    window.name = "";
  });
});