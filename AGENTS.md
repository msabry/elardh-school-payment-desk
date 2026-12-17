<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->
- AI SMS and receipt parsing lives server-only in src/lib/sms-ai.server.ts using @lovable.dev/ai-gateway streamed Responses and strict structured output; pure matching/mismatch logic in src/lib/filters.ts stays unit-tested.
- Validate mistake-status eligibility with the shared pure rule in filters.ts and check the caller's Accountants-sheet role server-side before writing; hiding the action alone does not enforce permissions.
- Split collections use pure cent-based allocation rules in split-payments.ts, server-verified Accountant 2 role and customer-child membership, and one multi-row Sheets append; Q:S store split flag, shared payment ID and original total so allocations remain distinguishable without double-counting revenue.
- Android shares use manifest-only installability and a bounded, no-store POST bridge with transient same-origin window.name handoff (cleared on consumption); no service worker, device persistence or unauthenticated Drive/Sheets writes, so sharing does not create transactions or stale app caches.
- Keep the current receipt draft in a root React provider, never device storage, so collection/payment navigation preserves the attachment without saving a transaction.
