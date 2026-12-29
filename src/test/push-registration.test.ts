import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ getValues: vi.fn(), upsert: vi.fn(), eq: vi.fn(), delete: vi.fn(), from: vi.fn(), maybeSingle: vi.fn(), sendPushMessage: vi.fn(), appendRows: vi.fn(), appendRow: vi.fn() }));
vi.mock("@/lib/google-gateway", () => mocks);
vi.mock("@/lib/notifications.server", () => mocks);
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mocks.from } }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  let validate = (data: unknown) => data;
  const builder = { middleware: () => builder, inputValidator: (v: typeof validate) => { validate = v; return builder; }, handler: (handler: (input: unknown) => unknown) => (input: { data: unknown }) => handler({ data: validate(input.data), context: { claims: { email: "second@example.com" }, userId: "verified-user" } }) };
  return builder;
} }));
import { savePushDevice, sendTestPush } from "@/lib/notifications.functions";
beforeEach(() => {
  vi.clearAllMocks();
  mocks.getValues.mockResolvedValue([["second@example.com", "Second", "accountant2"]]);
  mocks.upsert.mockResolvedValue({ error: null });
  mocks.eq.mockReturnValue({ eq: mocks.eq, error: null, maybeSingle: mocks.maybeSingle });
  mocks.maybeSingle.mockResolvedValue({ data: { token: "device" }, error: null });
  mocks.sendPushMessage.mockResolvedValue(true);
  mocks.delete.mockReturnValue({ eq: mocks.eq });
  mocks.from.mockReturnValue({ upsert: mocks.upsert, delete: mocks.delete, select: () => ({ eq: mocks.eq }) });
});
it("stores the verified Accountant 2 identity, not an identity from input", async () => {
  await savePushDevice({ data: { token: "device", enabled: true, email: "fake@example.com" } } as never);
  expect(mocks.upsert).toHaveBeenCalledWith(expect.objectContaining({ token: "device", user_id: "verified-user", email: "second@example.com" }));
});
it("stores the verified Accountant 1 identity too", async () => {
  mocks.getValues.mockResolvedValue([["second@example.com", "First", "accountant1"]]);
  await savePushDevice({ data: { token: "device", enabled: true } });
  expect(mocks.upsert).toHaveBeenCalledWith(expect.objectContaining({ token: "device", user_id: "verified-user", email: "second@example.com" }));
});
it("rejects enabling for a user who is not listed as an accountant", async () => {
  mocks.getValues.mockResolvedValue([["second@example.com", "Viewer", "viewer"]]);
  await expect(savePushDevice({ data: { token: "device", enabled: true } })).rejects.toThrow("التنبيهات متاحة للمحاسبين المسجلين في الجدول فقط");
  expect(mocks.upsert).not.toHaveBeenCalled();
});
it("can remove only the caller's current registration", async () => {
  await savePushDevice({ data: { token: "device", enabled: false } });
  expect(mocks.eq).toHaveBeenCalledWith("token", "device");
  expect(mocks.eq).toHaveBeenCalledWith("user_id", "verified-user");
});
it("sends a test only to the caller's registered device without recording a transaction", async () => {
  expect(await sendTestPush({ data: { token: "device" } })).toEqual({ accepted: true });
  expect(mocks.eq).toHaveBeenCalledWith("user_id", "verified-user");
  expect(mocks.eq).toHaveBeenCalledWith("token", "device");
  expect(mocks.sendPushMessage).toHaveBeenCalledWith("device", expect.any(Object), expect.stringMatching(/^PUSH-TEST-/));
  expect(mocks.appendRows).not.toHaveBeenCalled();
  expect(mocks.appendRow).not.toHaveBeenCalled();
});
it("rejects a test for an unowned or unregistered token", async () => {
  mocks.maybeSingle.mockResolvedValue({ data: null, error: null });
  await expect(sendTestPush({ data: { token: "other-device" } })).rejects.toThrow("فعّل التنبيهات");
  expect(mocks.sendPushMessage).not.toHaveBeenCalled();
});
it("rejects test delivery for a caller who is not listed as an accountant", async () => {
  mocks.getValues.mockResolvedValue([["second@example.com", "Viewer", "viewer"]]);
  await expect(sendTestPush({ data: { token: "device" } })).rejects.toThrow("التنبيهات متاحة للمحاسبين المسجلين في الجدول فقط");
  expect(mocks.sendPushMessage).not.toHaveBeenCalled();
});
