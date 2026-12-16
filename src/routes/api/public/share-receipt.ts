import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/share-receipt")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { receiveReceiptShare } = await import("@/lib/share-receipt.server");
        return receiveReceiptShare(request);
      },
      GET: ({ request }) => Response.redirect(new URL("/", request.url), 303),
    },
  },
});