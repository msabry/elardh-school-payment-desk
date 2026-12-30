import { beforeEach, expect, it, vi } from "vitest";
import { transactionIdentity } from "@/lib/filters";

const kids = [{ id: "K1", customerId: "C1", name: "Child" }, { id: "K2", customerId: "C2", name: "Child" }];
const programs = [{ id: "P1", name: "Course" }];
const enrollments = [{ id: "K1_P1", kidId: "K1", programId: "P1" }];
it("resolves legacy names within the customer, not another parent's identically named child", () => {
  expect(transactionIdentity({ customerId: "C1", kidName: "Child", programName: "Course" }, kids, programs, enrollments)).toEqual({ kidId: "K1", enrollmentId: "K1_P1" });
});
it("does not guess ambiguous child names", () => {
  expect(transactionIdentity({ customerId: "C1", kidName: "Child" }, [...kids, { id: "K3", customerId: "C1", name: "Child" }], programs, enrollments)).toEqual({ kidId: "", enrollmentId: "" });
});
it("stores a child without inventing an enrollment when no course is selected", () => {
  expect(transactionIdentity({ customerId: "C1", kidId: "K1" }, kids, programs, enrollments)).toEqual({ kidId: "K1", enrollmentId: "" });
});
it("rejects a foreign child and an unenrolled course", () => {
  expect(() => transactionIdentity({ customerId: "C1", kidId: "K2" }, kids, programs, enrollments)).toThrow();
  expect(() => transactionIdentity({ customerId: "C1", kidId: "K1", programId: "P1" }, kids, programs, [])).toThrow();
});
it("does not book a malformed enrollment primary key", () => {
  expect(transactionIdentity({ customerId: "C1", kidName: "Child", programName: "Course" }, kids, programs, [{ id: "K2_P1", kidId: "K1", programId: "P1" }])).toEqual({ kidId: "K1", enrollmentId: "" });
});

const gateway = vi.hoisted(() => ({ batchGetValues: vi.fn(), getValues: vi.fn(), updateValues: vi.fn(), appendRows: vi.fn() }));
vi.mock("@/lib/google-gateway", () => gateway);
vi.mock("@/lib/notifications.server", () => ({ notifyNewEntry: vi.fn().mockResolvedValue("not-needed") }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  let validate = (data: unknown) => data;
  const builder = { middleware: () => builder, inputValidator: (v: typeof validate) => { validate = v; return builder; }, handler: (h: (input: unknown) => unknown) => (input: { data: unknown }) => h({ data: validate(input.data), context: { claims: { email: "first@example.com" }, userId: "first" } }) };
  return builder;
} }));
import { submitCollection, confirmTransaction, getAllTransactions, getTransactionsForReview } from "@/lib/collections.functions";
beforeEach(() => {
  vi.clearAllMocks();
  gateway.batchGetValues.mockResolvedValue([[ ["K1", "C1", "Child"], ["K2", "C1", "Other child"] ], [["P1", "Course"]], [["K1_P1", "K1", "P1"], ["K2_P1", "K2", "P1"]]]);
});
it("books the selected IDs alongside names on a new collection", async () => {
  await submitCollection({ data: { customerId: "C1", customerName: "Parent", kidId: "K1", programId: "P1", kidName: "Child", programName: "Course", amount: 50, transactionDate: "", wallet: "cash" } });
  const row = gateway.appendRows.mock.calls[0]?.[1]?.[0];
  expect(row?.slice(19, 21)).toEqual(["K1", "K1_P1"]);
});
it("updates both IDs when the reviewer changes the child/course", async () => {
  gateway.getValues.mockResolvedValue([["TX1", "", "", "C1", "Parent", "Child", "Course", "50", "", "", "", "second@example.com", "cash", "pending", "customer collection", "", "", "", "", "K1", "K1_P1"]]);
  await confirmTransaction({ data: { transactionId: "TX1", kidId: "K2", programId: "P1", kidName: "Other child", programName: "Course" } });
  expect(gateway.updateValues).toHaveBeenCalledWith("Transactions!T2:U2", [["K2", "K2_P1"]]);
  expect(gateway.updateValues).toHaveBeenCalledWith("Transactions!F2:G2", [["Other child", "Course"]]);
});
it("clears stale IDs when the reviewer clears child and course", async () => {
  gateway.getValues.mockResolvedValue([["TX1", "", "", "C1", "Parent", "Child", "Course", "50", "", "", "", "second@example.com", "cash", "pending", "customer collection", "", "", "", "", "K1", "K1_P1"]]);
  await confirmTransaction({ data: { transactionId: "TX1", kidId: "", programId: "", kidName: "", programName: "" } });
  expect(gateway.updateValues).toHaveBeenCalledWith("Transactions!T2:U2", [["", ""]]);
});
it("reads IDs on both transaction lists", async () => {
  gateway.getValues.mockResolvedValue([["TX1", "", "", "C1", "Parent", "Child", "Course", "50", "", "", "", "second@example.com", "cash", "pending", "customer collection", "", "", "", "", "K1", "K1_P1"]]);
  expect((await getAllTransactions())[0]).toMatchObject({ kidId: "K1", enrollmentId: "K1_P1" });
  expect((await getTransactionsForReview())[0]).toMatchObject({ kidId: "K1", enrollmentId: "K1_P1" });
});