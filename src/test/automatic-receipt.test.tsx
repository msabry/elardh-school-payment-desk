import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StrictMode } from "react";
const scan = vi.hoisted(() => vi.fn());
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => scan }));
vi.mock("@/lib/collections.functions", () => ({ analyzeScreenshot: {} }));
vi.mock("@/lib/shared-receipt", async (original) => ({ ...await original<object>(), receiptPayload: async (file: File) => ({ name: file.name, mimeType: file.type, dataBase64: "AQID" }) }));
import { AutomaticReceipt } from "@/components/automatic-receipt";
const result = { amount: 90, wallet: "instapay", transferReference: "REF123", senderName: "Parent", senderPhone: null, receiverName: null, receiverPhone: null };
const image = (name = "bank.png") => new File(["image"], name, { type: "image/png" });
beforeEach(() => { vi.clearAllMocks(); vi.stubGlobal("URL", { createObjectURL: () => "blob:test", revokeObjectURL: vi.fn() }); });
afterEach(cleanup);
describe("automatic receipt scanning", () => {
  it("scans a shared image once, including StrictMode, and fills readable details", async () => {
    scan.mockResolvedValue(result);
    const onExtract = vi.fn(), onBusy = vi.fn(), file = image();
    const props = { file, onExtract, onBusy, onChange: vi.fn() };
    const view = render(<StrictMode><AutomaticReceipt {...props} /></StrictMode>);
    await waitFor(() => expect(onExtract).toHaveBeenCalledWith(result));
    view.rerender(<StrictMode><AutomaticReceipt {...props} /></StrictMode>);
    expect(scan).toHaveBeenCalledTimes(1);
    expect(onBusy).toHaveBeenLastCalledWith(false);
  });
  it("does not fill fields after the image was removed", async () => {
    let finish!: (value: typeof result) => void;
    scan.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    const props = { onExtract: vi.fn(), onBusy: vi.fn(), onChange: vi.fn() };
    const view = render(<AutomaticReceipt {...props} file={image()} />);
    await waitFor(() => expect(scan).toHaveBeenCalledTimes(1));
    view.rerender(<AutomaticReceipt {...props} file={null} />);
    await act(async () => finish(result));
    expect(props.onExtract).not.toHaveBeenCalled();
    expect(props.onBusy).toHaveBeenLastCalledWith(false);
  });
  it("keeps attachment and allows manual entry after a failure without automatic retries", async () => {
    scan.mockRejectedValue(new Error("تعذر قراءة الإيصال"));
    const props = { file: image(), onExtract: vi.fn(), onBusy: vi.fn(), onChange: vi.fn() };
    render(<AutomaticReceipt {...props} />);
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("تعذر قراءة الإيصال"));
    expect(scan).toHaveBeenCalledTimes(1);
    expect(props.onExtract).not.toHaveBeenCalled();
    expect(screen.getByText("bank.png")).toBeInTheDocument();
  });
  it("does not send PDFs or oversized images to AI", () => {
    const props = { onExtract: vi.fn(), onBusy: vi.fn(), onChange: vi.fn() };
    const view = render(<AutomaticReceipt {...props} file={new File(["pdf"], "bank.pdf", { type: "application/pdf" })} />);
    expect(scan).not.toHaveBeenCalled();
    view.rerender(<AutomaticReceipt {...props} file={new File([new Uint8Array(6 * 1024 * 1024)], "large.png", { type: "image/png" })} />);
    expect(scan).not.toHaveBeenCalled();
  });
});
