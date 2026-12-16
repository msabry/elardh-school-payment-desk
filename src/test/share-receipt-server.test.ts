// @vitest-environment node
import { expect, it } from "vitest";
import { receiveReceiptShare } from "@/lib/share-receipt.server";
const png = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, 0]);
function request(files: { type: string; name: string; bytes: Uint8Array }[], origin?: string) {
  const form = new FormData();
  for (const file of files) form.append("receipt", new Blob([file.bytes as BlobPart], { type: file.type }), file.name);
  return new Request("https://collections.example/api/public/share-receipt", { method: "POST", body: form, ...(origin ? { headers: { Origin: origin } } : {}) });
}
it("returns a no-store same-origin handoff, not a transaction or public file URL", async () => {
  const res = await receiveReceiptShare(request([{ type: "image/png", name: "bank.png", bytes: png }]));
  expect(res.status).toBe(200);
  expect(res.headers.get("cache-control")).toBe("no-store");
  expect(res.headers.get("content-security-policy")).toContain("default-src 'none'");
  const html = await res.text();
  expect(html).toContain("window.name=");
  expect(html).toContain("window.location.replace('/')");
  expect(html).not.toContain("http");
});
it("escapes malicious filenames instead of executing them", async () => {
  const res = await receiveReceiptShare(request([{ type: "image/png", name: "</script><script>alert(1)</script>.png", bytes: png }]));
  expect(await res.text()).not.toContain("<script>alert(1)");
});
it("rejects foreign browser origins", async () => {
  const res = await receiveReceiptShare(request([{ type: "image/png", name: "bank.png", bytes: png }], "https://attacker.example"));
  expect(res.status).toBe(403);
});
it("rejects multiple pictures", async () => {
  const file = { type: "image/png", name: "bank.png", bytes: png };
  expect((await receiveReceiptShare(request([file, file]))).status).toBe(400);
});
it("rejects executable files and fake images", async () => {
  expect((await receiveReceiptShare(request([{ type: "image/svg+xml", name: "bank.svg", bytes: png }]))).status).toBe(400);
  expect((await receiveReceiptShare(request([{ type: "image/png", name: "bank.png", bytes: new TextEncoder().encode("<script>alert(1)</script>") }]))).status).toBe(400);
});
it("rejects oversized request bodies even without Content-Length", async () => {
  const req = request([{ type: "image/png", name: "large.png", bytes: new Uint8Array(6 * 1024 * 1024) }]);
  expect((await receiveReceiptShare(req)).status).toBe(413);
});