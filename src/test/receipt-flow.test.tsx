import { fireEvent, render, screen, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { useState } from "react";
import { ReceiptDraftProvider, useReceiptDraft } from "@/components/receipt-flow";

afterEach(cleanup);

function Form({ type }: { type: string }) {
  const { receipt, setReceipt } = useReceiptDraft();
  return <div>
    <p>{type}: {receipt?.name ?? "empty"}</p>
    <button onClick={() => setReceipt(new File(["image"], "bank.png", { type: "image/png" }))}>Attach</button>
    <button onClick={() => setReceipt(null)}>Remove</button>
  </div>;
}
function Pages() {
  const [payment, setPayment] = useState(false);
  return <><button onClick={() => setPayment(!payment)}>Switch type</button>
    <Form key={String(payment)} type={payment ? "payment" : "collection"} /></>;
}

describe("receipt type draft", () => {
  it("keeps the attachment when collection and payment forms unmount, and clears it after removal", () => {
    render(<ReceiptDraftProvider><Pages /></ReceiptDraftProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Attach" }));
    fireEvent.click(screen.getByRole("button", { name: "Switch type" }));
    expect(screen.getByText("payment: bank.png")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Switch type" }));
    expect(screen.getByText("collection: bank.png")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    fireEvent.click(screen.getByRole("button", { name: "Switch type" }));
    expect(screen.getByText("payment: empty")).toBeInTheDocument();
  });
});