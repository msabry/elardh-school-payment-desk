import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ getValues: vi.fn(), from: vi.fn(), limit: vi.fn(), eq: vi.fn(), fetch: vi.fn() }));
vi.mock("@/lib/google-gateway", () => mocks);
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mocks.from } }));
import { notifyNewEntry } from "@/lib/notifications.server";
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("LOVABLE_API_KEY", "test-gateway-key");
  vi.stubEnv("FIREBASE_MESSAGING_API_KEY", "test-connection-key");
  vi.stubGlobal("fetch", mocks.fetch);
  mocks.getValues.mockResolvedValue([["first@example.com", "First", "accountant1"], ["second@example.com", "Second", "accountant2"]]);
  const chain = { select: () => chain, in: () => chain, gt: () => chain, order: () => chain, limit: mocks.limit, delete: () => chain, eq: mocks.eq };
  mocks.from.mockReturnValue(chain);
  mocks.eq.mockResolvedValue({ error: null });
  mocks.limit.mockResolvedValueOnce({ data: [{ token: "test-device-token" }], error: null }).mockResolvedValue({ data: [], error: null });
  mocks.fetch.mockResolvedValue(new Response('{"name":"test-message"}', { status: 200 }));
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
it("sends a collection alert through Firebase with review destination and no private customer data", async () => {
  expect(await notifyNewEntry("first@example.com", "TXN-TEST", "collection")).toBe("sent");
  const [url, options] = mocks.fetch.mock.calls[0]!;
  expect(url).toBe("https://connector-gateway.lovable.dev/firebase_messaging/v1/projects/_/messages:send");
  const body = JSON.parse(options.body);
  expect(body.message.token).toBe("test-device-token");
  expect(body.message.data).toEqual({ path: "/review", entryId: "TXN-TEST" });
  expect(body.message.notification.body).toContain("تحصيلاً");
  expect(body.message.notification.body).toContain("المحاسب الأول");
  expect(body.message.notification.body).not.toContain("first@example.com");
});
it("sends an alert to Accountant 1 when Accountant 2 records an entry", async () => {
  expect(await notifyNewEntry("second@example.com", "TXN-TEST", "collection")).toBe("sent");
  const body = JSON.parse(mocks.fetch.mock.calls[0]![1].body);
  expect(body.message.notification.body).toContain("المحاسب الثاني");
  expect(body.message.notification.body).not.toContain("second@example.com");
});
it("names the recording accountant in a supplier payment alert", async () => {
  expect(await notifyNewEntry("second@example.com", "PY-TEST", "payment")).toBe("sent");
  const body = JSON.parse(mocks.fetch.mock.calls[0]![1].body);
  expect(body.message.notification.body).toContain("دفعة لمورّد");
  expect(body.message.notification.body).toContain("المحاسب الثاني");
});
it("removes an unregistered token without retrying it", async () => {
  mocks.fetch.mockResolvedValue(new Response(JSON.stringify({ error: { details: [{ "@type": "type.googleapis.com/google.firebase.fcm.v1.FcmError", errorCode: "UNREGISTERED" }] } }), { status: 404 }));
  expect(await notifyNewEntry("first@example.com", "PY-TEST", "payment")).toBe("failed");
  expect(mocks.eq).toHaveBeenCalledWith("token", "test-device-token");
  expect(mocks.fetch).toHaveBeenCalledTimes(1);
});
it("does not immediately retry or delete a token on quota errors", async () => {
  mocks.fetch.mockResolvedValue(new Response('{"error":{"status":"RESOURCE_EXHAUSTED"}}', { status: 429 }));
  expect(await notifyNewEntry("first@example.com", "PY-TEST", "payment")).toBe("failed");
  expect(mocks.fetch).toHaveBeenCalledTimes(1);
  expect(mocks.eq).not.toHaveBeenCalled();
});
it("does not report acceptance when Firebase returns no message acknowledgement", async () => {
  mocks.fetch.mockResolvedValue(new Response("{}", { status: 200 }));
  expect(await notifyNewEntry("first@example.com", "PY-TEST", "payment")).toBe("failed");
});
