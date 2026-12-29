import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ appendRows: vi.fn(), appendRow: vi.fn(), notifyNewEntry: vi.fn() }));
vi.mock("@/lib/google-gateway", () => mocks);
vi.mock("@/lib/notifications.server", () => mocks);
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  let validate = (data: unknown) => data;
  const builder = { middleware: () => builder, inputValidator: (v: typeof validate) => { validate = v; return builder; }, handler: (handler: (input: unknown) => unknown) => (input: { data: unknown }) => handler({ data: validate(input.data), context: { claims: { email: "first@example.com" }, userId: "first" } }) };
  return builder;
} }));
import { submitCollection, submitPayment } from "@/lib/collections.functions";
const collection = { customerId: "C1", customerName: "Customer", amount: 50, transactionDate: "", wallet: "cash" };
const payment = { supplierId: "S1", supplierName: "Supplier", expenseItem: "Books", amount: 50, transactionDate: "", wallet: "cash" };
beforeEach(() => { vi.clearAllMocks(); mocks.appendRows.mockResolvedValue(undefined); mocks.appendRow.mockResolvedValue(undefined); mocks.notifyNewEntry.mockResolvedValue("sent"); });
it("notifies after a collection save using the verified sender and saved ID", async () => {
  const result = await submitCollection({ data: collection });
  expect(mocks.notifyNewEntry).toHaveBeenCalledWith("first@example.com", result.transactionId, "collection");
  expect(mocks.appendRows.mock.invocationCallOrder[0]).toBeLessThan(mocks.notifyNewEntry.mock.invocationCallOrder[0]!);
});
it("notifies after a supplier payment save", async () => {
  const result = await submitPayment({ data: payment });
  expect(mocks.notifyNewEntry).toHaveBeenCalledWith("first@example.com", result.paymentId, "payment");
  expect(mocks.appendRow.mock.invocationCallOrder[0]).toBeLessThan(mocks.notifyNewEntry.mock.invocationCallOrder[0]!);
});
it("never notifies about an entry that failed to save", async () => {
  mocks.appendRows.mockRejectedValue(new Error("Sheet unavailable"));
  await expect(submitCollection({ data: collection })).rejects.toThrow("Sheet unavailable");
  expect(mocks.notifyNewEntry).not.toHaveBeenCalled();
});
it("keeps the saved entry successful if delivery fails", async () => {
  mocks.notifyNewEntry.mockResolvedValue("failed");
  const result = await submitPayment({ data: payment });
  expect(result.paymentId).toMatch(/^PY-/);
  expect(result.notificationStatus).toBe("failed");
  expect(mocks.appendRow).toHaveBeenCalledTimes(1);
});