import { beforeEach, describe, expect, it, vi } from "vitest";
const gateway = vi.hoisted(() => ({ streamResponse: vi.fn() }));
vi.mock("@lovable.dev/ai-gateway", () => ({ streamResponse: gateway.streamResponse, GatewayError: class extends Error {} }));
import { extractImage, extractSms } from "@/lib/sms-ai.server";
import { suggestCustomers } from "@/lib/filters";
const result = { amount: 90, wallet: "instapay", transferReference: "REF123", senderName: "Parent", senderPhone: null, receiverName: null, receiverPhone: null };
beforeEach(() => vi.clearAllMocks());
async function* events(output: unknown) {
  yield { type: "response.output_text.delta", delta: JSON.stringify(output) };
  yield { type: "response.completed" };
}
describe("receipt AI extraction", () => {
  it("uses image input and strict structured output, returning verified fields", async () => {
    gateway.streamResponse.mockResolvedValue(events(result));
    expect(await extractImage("AQID", "image/png")).toEqual(result);
    expect(gateway.streamResponse).toHaveBeenCalledWith(expect.objectContaining({ model: "openai/gpt-6-astra", input: [{ role: "user", content: [{ type: "input_text", text: expect.any(String) }, { type: "input_image", image_url: "data:image/png;base64,AQID", detail: "auto" }] }], text: { format: expect.objectContaining({ type: "json_schema", strict: true }) } }), { maxRetries: 0 });
  });
  it("rejects invalid extraction instead of filling invented fields", async () => {
    gateway.streamResponse.mockResolvedValue(events({ ...result, wallet: "unknown" }));
    await expect(extractImage("AQID", "image/png")).rejects.toThrow();
    expect(gateway.streamResponse).toHaveBeenCalledTimes(1);
  });
  it("preserves SMS reading through the same structured stream", async () => {
    gateway.streamResponse.mockResolvedValue(events(result));
    expect(await extractSms("Paid EGP 90")).toEqual(result);
  });
  it.each(["fatherName", "instapayUser1", "instapayUser2"])("matches receipt sender against %s", (key) => {
    const customer = { id: "C1", name: "Different Customer", phone: "", [key]: "Sample Parent" };
    expect(suggestCustomers([customer], { names: ["Sample Parent"], phones: [] })).toEqual([customer]);
    expect(suggestCustomers([customer], { names: ["Unrelated Person"], phones: [] })).toEqual([]);
  });
});
