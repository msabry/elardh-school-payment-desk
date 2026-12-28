import { beforeEach, describe, expect, it, vi } from "vitest";
const gateway = vi.hoisted(() => ({ streamResponse: vi.fn() }));
vi.mock("@lovable.dev/ai-gateway", () => ({ streamResponse: gateway.streamResponse, GatewayError: class extends Error {} }));
import { extractImage, extractSms } from "@/lib/sms-ai.server";
import { suggestCustomers } from "@/lib/filters";
import { customerSuggestions } from "@/components/smart-read";
const result = { amount: 90, wallet: "instapay" as const, transferReference: "REF123", senderName: "Parent", senderPhone: null, receiverName: null, receiverPhone: null, senderInstapayUser: null, receiverInstapayUser: null };
beforeEach(() => vi.clearAllMocks());
async function* events(output: unknown) {
  yield { type: "response.output_text.delta", delta: JSON.stringify(output) };
  yield { type: "response.completed" };
}
describe("receipt AI extraction", () => {
  it.each(["senderInstapayUser", "receiverInstapayUser"] as const)("reads %s separately and uses it to match either customer alias", async (field) => {
    const extracted = { ...result, [field]: "parent.one@instapay" };
    gateway.streamResponse.mockResolvedValue(events(extracted));
    const parsed = await extractImage("AQID", "image/png");
    expect(parsed[field]).toBe("parent.one@instapay");
    for (const alias of ["instapayUser1", "instapayUser2"]) {
      const customer = { id: "C1", name: "Different Customer", phone: "", [alias]: "parent.one@instapay" };
      expect(customerSuggestions([customer], parsed)).toEqual([customer]);
      expect(customerSuggestions([customer], result)).toEqual([]);
    }
    expect(gateway.streamResponse).toHaveBeenCalledWith(expect.objectContaining({
      instructions: expect.stringContaining("senderInstapayUser/receiverInstapayUser"),
      text: { format: expect.objectContaining({ schema: expect.objectContaining({ required: expect.arrayContaining(["senderInstapayUser", "receiverInstapayUser"]) }) }) },
    }), { maxRetries: 0 });
  });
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
