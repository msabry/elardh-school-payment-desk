import { beforeEach, expect, it, vi } from "vitest";
const gw = vi.hoisted(() => ({ batchGetValues: vi.fn(), appendRows: vi.fn(), uploadReceipt: vi.fn() }));
vi.mock("@/lib/google-gateway", () => gw);
vi.mock("@/lib/notifications.server", () => ({ notifyNewEntry: vi.fn().mockResolvedValue("not-needed") }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  let validate = (data: unknown) => data;
  const builder = { middleware: () => builder, inputValidator: (v: typeof validate) => { validate = v; return builder; }, handler: (h: (input: unknown) => unknown) => (input: { data: unknown }) => h({data: validate(input.data), context: { claims: {email: "second@example.com"}, userId: "test" }}) };
  return builder;
}}));
import { submitCollection } from "@/lib/collections.functions";
const data = { customerId:"C1", customerName:"Parent", amount:90, transactionDate:"2026-12-08", wallet:"cash", smsText:"Paid 90", allocations: [{kidId:"K1",amount:30},{kidId:"K2",amount:30},{kidId:"K3",amount:30}] };
beforeEach(() => {
  vi.clearAllMocks();
  gw.batchGetValues.mockResolvedValue([[["second@example.com","Second","accountant2"]],[["K1","C1","One"],["K2","C1","Two"],["K3","C1","Three"]]]);
});
it("saves all three allocations once with splitted flag and shared original total", async () => {
  const result = await submitCollection({data});
  const rows = gw.appendRows.mock.calls[0]?.[1] as (string|number)[][];
  expect(gw.appendRows).toHaveBeenCalledTimes(1);
  expect(rows.map(r => r[7])).toEqual([30,30,30]);
  expect(rows.map(r => r[5])).toEqual(["One","Two","Three"]);
  expect(rows.map(r => r[16])).toEqual(["splitted","splitted","splitted"]);
  expect(rows.map(r => r[17])).toEqual([result.transactionId,result.transactionId,result.transactionId]);
  expect(rows.map(r => r[18])).toEqual([90,90,90]);
  expect(rows.map(r => r[19])).toEqual(["K1", "K2", "K3"]);
  expect(rows.map(r => r[20])).toEqual(["", "", ""]);
  expect(gw.appendRows.mock.calls[0]?.[0]).toBe("Transactions!A1:U1");
  expect(new Set(rows.map(r => r[0])).size).toBe(3);
});
it("rejects children belonging to a different customer without writing", async () => {
  await expect(submitCollection({data:{...data,customerId:"C2"}})).rejects.toThrow();
  expect(gw.appendRows).not.toHaveBeenCalled();
});
it("rejects split submissions from Accountant 1", async () => {
  gw.batchGetValues.mockResolvedValue([[["second@example.com","First","accountant1"]],[]]);
  await expect(submitCollection({data})).rejects.toThrow();
  expect(gw.appendRows).not.toHaveBeenCalled();
});
it("uploads a split collection attachment once and links it to every child share", async () => {
  gw.uploadReceipt.mockResolvedValue("receipt-file-id");
  await submitCollection({ data: { ...data, receipt: { name: "bank.png", mimeType: "image/png", dataBase64: "AQID" } } });
  expect(gw.uploadReceipt).toHaveBeenCalledTimes(1);
  expect(gw.uploadReceipt).toHaveBeenCalledWith(expect.stringContaining("bank.png"), "image/png", "AQID");
  const rows = gw.appendRows.mock.calls[0]?.[1] as (string | number)[][];
  expect(rows.map((row) => row[10])).toEqual(["receipt-file-id", "receipt-file-id", "receipt-file-id"]);
});
it("saves a receipt-only collection without requiring pasted SMS", async () => {
  gw.uploadReceipt.mockResolvedValue("receipt-only-id");
  await submitCollection({ data: { ...data, smsText: "", transferReference: "TESTREF123", receipt: { name: "bank.png", mimeType: "image/png", dataBase64: "AQID" } } });
  const rows = gw.appendRows.mock.calls[0]?.[1] as (string | number)[][];
  expect(rows).toHaveLength(3);
  expect(rows.map((row) => [row[8], row[9], row[10]])).toEqual(Array(3).fill(["TESTREF123", "", "receipt-only-id"]));
});
