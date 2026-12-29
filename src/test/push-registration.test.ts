import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ getValues: vi.fn(), upsert: vi.fn(), eq: vi.fn(), delete: vi.fn(), from: vi.fn() }));
vi.mock("@/lib/google-gateway", () => mocks);
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mocks.from } }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  let validate = (data: unknown) => data;
  const builder = { middleware: () => builder, inputValidator: (v: typeof validate) => { validate = v; return builder; }, handler: (handler: (input: unknown) => unknown) => (input: { data: unknown }) => handler({ data: validate(input.data), context: { claims: { email: "second@example.com" }, userId: "verified-user" } }) };
  return builder;
} }));
import { savePushDevice } from "@/lib/notifications.functions";
beforeEach(() => {
  vi.clearAllMocks();
  mocks.getValues.mockResolvedValue([["second@example.com", "Second", "accountant2"]]);
  mocks.upsert.mockResolvedValue({ error: null });
  mocks.eq.mockReturnValue({ eq: mocks.eq, error: null });
  mocks.delete.mockReturnValue({ eq: mocks.eq });
  mocks.from.mockReturnValue({ upsert: mocks.upsert, delete: mocks.delete });
});
it("stores the verified Accountant 2 identity, not an identity from input", async () => {
  await savePushDevice({ data: { token: "device", enabled: true, email: "fake@example.com" } } as never);
  expect(mocks.upsert).toHaveBeenCalledWith(expect.objectContaining({ token: "device", user_id: "verified-user", email: "second@example.com" }));
});
it("rejects enabling for Accountant 1", async () => {
  mocks.getValues.mockResolvedValue([["second@example.com", "First", "accountant1"]]);
  await expect(savePushDevice({ data: { token: "device", enabled: true } })).rejects.toThrow("التنبيهات متاحة للمحاسب الثاني فقط");
  expect(mocks.upsert).not.toHaveBeenCalled();
});
it("can remove only the caller's current registration", async () => {
  await savePushDevice({ data: { token: "device", enabled: false } });
  expect(mocks.eq).toHaveBeenCalledWith("token", "device");
  expect(mocks.eq).toHaveBeenCalledWith("user_id", "verified-user");
});