import { beforeEach, describe, expect, it, vi } from "vitest";

const gateway = vi.hoisted(() => ({ batchGetValues: vi.fn(), updateValues: vi.fn() }));
const auth = vi.hoisted(() => ({ email: "first@example.com" }));

vi.mock("@/lib/google-gateway", () => gateway);
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    let validate = (input: unknown) => input;
    const builder = {
      middleware: () => builder,
      inputValidator: (validator: typeof validate) => { validate = validator; return builder; },
      handler: (handler: (input: unknown) => unknown) => (input: { data: unknown }) => handler({
        data: validate(input.data), context: { claims: { email: auth.email } },
      }),
    };
    return builder;
  },
}));

import { markTransactionMistake } from "@/lib/collections.functions";

describe("saving has a mistake review status", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.email = "first@example.com";
    gateway.batchGetValues.mockResolvedValue([
      [["first@example.com", "First", "accountant1"], ["second@example.com", "Second", "accountant2"]],
      [["TX-TEST", "", "", "", "", "", "", "100", "", "", "", "second@example.com", "cash", "pending", "customer collection", ""]],
    ]);
    gateway.updateValues.mockResolvedValue(undefined);
  });

  it("saves the exact has a mistake status to column N and preserves transaction type", async () => {
    await markTransactionMistake({ data: { transactionId: "TX-TEST", notes: "Wrong amount" } });
    expect(gateway.updateValues).toHaveBeenCalledWith("Transactions!N2:P2", [["has a mistake", "customer collection", "Wrong amount"]]);
  });

  it("rejects Accountant 2 without writing", async () => {
    auth.email = "second@example.com";
    await expect(markTransactionMistake({ data: { transactionId: "TX-TEST" } })).rejects.toThrow();
    expect(gateway.updateValues).not.toHaveBeenCalled();
  });
});