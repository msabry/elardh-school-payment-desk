# Roadmap

- [ ] Transaction child/enrollment IDs: append T/U headers, safely backfill existing collections, save IDs for new/split collections and review edits, verify tests and sheet readback

- [x] Firebase: Accountant 2 phone registration, Accountant 1 new collection/payment alerts, verified credentials, browser permission/iframe checks, and 93 passing regression tests
- [x] Delivery verification: fixed first-registration activation timing, foreground system alerts, and added an own-phone test notification; 106 regression tests pass
- [x] Publish notification delivery changes: published commit 8476e8c on December 29; private named-person audience retained
- [x] Notifications for both accountants: each is alerted when the other records a collection or supplier payment; both can enable alerts and send an own-phone test; 109 regression tests pass
- [ ] Real Android alert receipt and tap-to-review: awaits Accountant 2’s phone permission and answer to the phone-test question; the sandbox browser refuses push subscriptions

- [x] Receipt type choice: collection/payment options preserve attachment across forms; browser navigation/removal/phone checks passed, automatic scanning regression tests passed

- [x] Automatic receipt scanning on both collection forms and supplier payments: editable extracted fields, receipt-only Accountant 2 entry, matching by aliases, deduplication/stale-result/failure tests; real AI sample scan verified without saving a transaction

- [x] Android picture sharing: manifest/icons, bounded no-store incoming share, both collection forms receive attachments; browser POST/preview/removal/sign-in checks passed
- [ ] Android system Share menu: awaits publishing, reinstalling from Chrome on the user's phone, and a real bank-app picture share

- [x] Build fee collections app (done earlier)
- [x] Show Accountant 1 view (verified)
- [x] Transactions tab status column added; existing rows backfilled pending
- [x] Review page (/review): other accountant's pending submissions, confirm -> "confirmed" (verified end-to-end)
- [x] Full Arabic RTL translation of the UI (verified)
- [x] Payments page (/payments) + home link
- [x] Flip sheet role back to accountant2 (done 2026-10-31)
- [x] Transactions column D = customer_supplier_id (customer id or supplier id) handled in app
- [x] Home page: buttons grouped in their own card, dashed separator, titled grey field panel (verified in phone screenshots)
- [x] Enrollments: enrollment_id (kid_id_program_id) treated as primary key — required, deduped, parsed for kid/course (verified in preview as Accountant 1)
- [x] Story 1+2: SMS reading fills amount/wallet/reference/sender + suggests customer (both forms)
- [ ] Story 3: reviewer screenshot reading (server ready, UI pending)
- [x] Story 4: child's current course = enrolled course whose Programs Status says Active; pre-selected on home + review (verified in preview as Accountant 1)
- [x] Review: mark unconfirmed transactions "missing"; show/filter the new status (verified end-to-end)
- [x] Supplier payments: SMS reading fills amount/wallet/reference, suggests supplier, and saves SMS/wallet (verified end-to-end)
- [x] Transactions: optional editable transaction_date (blank defaults to today), automatic record_date timestamp, sheet headers completed and 58 existing rows backfilled (verified end-to-end)
- [x] Optional Accountant 2 child selector; customer search by customer, father and both InstaPay user names (verified end-to-end)
- [x] Accountant 2 multi-child split: two equal shares by default, add/remove children, validate total, linked and flagged sheet rows, review labels; 54 tests pass and live three-child save/readback verified as Accountant 2 and Accountant 1
