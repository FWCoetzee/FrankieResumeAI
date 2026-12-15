# Broken Logic and Blueprint Consistency Audit

This document records implementation inconsistencies found when comparing the current source code with the product requirements documents in this folder. The issues are ordered for remediation; the critical payment and export checks should be addressed before lower-priority UI and launch work.

## Priority Legend

| Priority | Meaning |
| --- | --- |
| P0 | Blocks the security or commercial behavior of the MVP |
| P1 | Major logic or blueprint violation that can produce incorrect state or unsafe behavior |
| P2 | Material implementation gap, but not an immediate payment or data-loss blocker |
| P3 | Consistency, UX, or launch-readiness work |

## P0: Fix First

### 1. PDF export bypasses payment verification

- **Blueprint:** The system may generate and deliver a PDF only after payment is verified server-side and a short-lived, one-time download token is issued.
- **Implementation:** `src/components/resume-preview.tsx` uses `html2canvas` and `jsPDF` in the browser and saves the PDF directly.
- **Problem:** The **Download PDF** button does not verify a payment, validate a token, or invoke a protected server download endpoint.
- **Required fix:**
  - Remove direct paid PDF export from the browser.
  - Create a server-side PDF download endpoint.
  - Require a verified payment and a valid short-lived, one-time download token.
  - Bind the token and PDF request to the resume and anonymous owner hash.
  - Mark the transaction `exported` only after successful delivery or document the recovery state if delivery fails.

### 2. PayPal provider reference mismatch

- **Blueprint:** A webhook must identify the pending transaction using the provider reference and verify the resume/session binding.
- **Implementation:** `src/lib/payments/providers/paypal.ts` creates a PayPal order and returns the order ID as `providerReference`, but also places `resumeId:ownerHash` in PayPal `custom_id`. The webhook extracts `custom_id` and does not reliably match the order ID stored by `markPaymentRedirected`.
- **Problem:** Matching in `src/lib/payments/store.ts` compares the stored provider reference with the webhook's binding string, so valid PayPal payments may not transition to `paid`.
- **Required fix:**
  - Store the actual PayPal order ID as the transaction provider reference.
  - Store or verify resume/session binding separately from the provider reference.
  - Verify provider reference, amount, currency, resume, and owner hash before marking a transaction paid.

### 3. Lemon Squeezy provider reference mismatch

- **Blueprint:** All providers must pass the same stable transaction/reference and binding data through checkout and webhook processing.
- **Implementation:** `src/lib/payments/providers/lemonsqueezy.ts` returns the checkout ID, while the webhook prefers `meta.custom_data.checkoutId` or the order data ID. The adapter currently does not supply `checkoutId`.
- **Problem:** Valid Lemon Squeezy webhooks may not match the payment transaction.
- **Required fix:**
  - Put a stable transaction/check-out reference in Lemon Squeezy custom metadata.
  - Preserve the provider reference in the payment transaction.
  - Verify the metadata's resume/session binding against the transaction.

## P1: Major Logic

### 4. Failed AI attempts are removed from usage accounting

- **Blueprint:** Accepted generation attempts, including provider failures, count toward hourly, daily, monthly, and circuit-breaker limits.
- **Implementation:** `src/lib/abuse-limit.ts` deletes the AI usage event when `finishGeneration(..., false)` is called.
- **Problem:** Failed provider calls are refunded and do not count as accepted attempts.
- **Required fix:**
  - Preserve failed events with a `failed` status or equivalent accounting record.
  - Count only accepted/completed attempts as applicable to the global monthly cap.
  - Ensure provider failures cannot be retried indefinitely to bypass limits.

### 5. Payment state machine is incomplete

- **Blueprint:** State transitions are `created -> redirected -> pending_verification -> paid -> exported`, with terminal states for cancellation, failure, expiry, and paid-export failure.
- **Implementation:** The code creates `created`, marks `redirected`, then mark-paid updates `paid` directly. No explicit pending-verification transition or export failure endpoint exists.
- **Required fix:**
  - Add `redirected -> pending_verification` as webhook verification begins or provider checkout is confirmed.
  - Add `paid -> exported` after successful server download.
  - Implement `paid_export_failed` for verified payments with PDF delivery failures.
  - Implement cancellation and expiry transitions.

### 6. Webhook event replay may block a failed payment update

- **Blueprint:** Webhook processing must be atomic and idempotent.
- **Implementation:** `src/app/api/payments/webhooks/[provider]/route.ts` inserts a provider event and commits that event before `markPaymentPaid` verifies and updates the transaction.
- **Problem:** If transaction matching or verification occurs before a later failure, retries may see the event as duplicate and never apply the payment.
- **Required fix:**
  - Perform event insertion and transaction state update in one database transaction.
  - Record a provider event only after successful payment processing, or persist explicit processing/failure state and allow retry.

### 7. Anonymous owner hash is not cryptographically SHA-256

- **Blueprint:** `owner_hash = SHA-256(session_secret + SERVER_SALT)`, and the cookie must be signed or otherwise tamper-resistant.
- **Implementation:** `src/lib/anonymous-session.ts` uses a custom FNV-style hash and a plaintext UUID cookie.
- **Problem:** The implementation does not use the documented SHA-256 owner hash or cookie signature mechanism. It accepts any correctly shaped UUID.
- **Required fix:**
  - Issue a random 32-byte session secret.
  - Sign or server-verify the cookie, or enforce a server-side session record.
  - Derive owner hashes using SHA-256 with a server secret/salt.

### 8. Anonymous-session hard lifetime is not enforced

- **Blueprint:** Sessions have a 24-hour sliding inactivity window and a maximum 7-day lifetime.
- **Implementation:** `src/lib/anonymous-session.ts` renews the cookie up to 24 hours on every matched middleware request, but no issued-at or absolute expiry value is stored.
- **Problem:** Sessions can continue renewing indefinitely rather than expiring after 7 days.
- **Required fix:**
  - Store session issued-at/absolute-expiry metadata.
  - Stop renewal at the hard 7-day maximum.
  - Reject sessions whose absolute lifetime is exceeded.

## P2: Required Blueprint Features

### 9. Admin allowlist and dashboard are absent

- **Blueprint:** Only Franklin Coetzee may access `/admin` through Neon Managed Auth Google/GitHub identity, with server-side allowlisting and default deny. X.com is deferred.
- **Implementation:** `src/lib/auth.ts` verifies Firebase identity tokens but does not compare against an `ADMIN_IDENTITIES` allowlist. No creator dashboard route or allowlist guard is implemented.
- **Required fix:**
  - Implement the creator identity allowlist against the verified Neon Managed Auth identity.
  - Compare provider identity and email/UID server-side.
  - Return 404 or redirect unauthorized users.
  - Build the operational dashboard and audit logging.

### 10. Refund and chargeback recovery is not implemented

- **Blueprint:** Refund or chargeback events revoke unused download tokens and create an admin-review record.
- **Implementation:** Provider webhooks only handle payment capture/order events. No refund/chargeback branch, token revocation, or review record exists.
- **Required fix:**
  - Add provider-specific refund/chargeback event parsing.
  - Revoke the download-token hash.
  - Mark or record the transaction for admin review.

### 11. AI generation preferences are hardcoded

- **Blueprint:** Resume intent, experience level, style, language, and target job details should reflect user input.
- **Implementation:** `src/app/api/resumes/[resumeId]/generate/route.ts` hardcodes technology intent, mid-level experience, modern style, and English.
- **Required fix:**
  - Collect the values in the resume UI/request.
  - Validate them through the existing Zod schemas.
  - Pass the submitted values to the generation flow.

### 12. Preview notice is not linked to a working report destination

- **Blueprint:** The preview must show the exact anti-abuse notice and include a working report link.
- **Implementation:** `src/components/resume-preview.tsx` contains the notice text but uses plain text where a report link is required.
- **Required fix:**
  - Add a real support/report link, preferably `/contact`.
  - Make the link accessible and visible on every preview/review screen.

### 13. Trust and compliance pages are absent

- **Blueprint:** About, Contact, Privacy, and Terms pages must exist and describe anonymous handling, AI/Gemini processing, payment processing, retention, support, and independence.
- **Implementation:** No corresponding routes or page implementations exist.
- **Required fix:**
  - Create About, Contact, Privacy, and Terms pages.
  - Link them globally in navigation and footer.
  - Obtain legal approval for the final retention and independent-brand wording.

### 14. Legacy subscription and public-account UI remains

- **Blueprint:** The MVP has no public subscription, team account, organization account, or end-user login.
- **Implementation:**
  - `src/components/pricing-page.tsx` advertises `$19/month`, `$49/month`, unlimited generations, and team plans.
  - `src/app/page.tsx` redirects Firebase-authenticated users to `/app/dashboard`.
  - Legacy Firebase login and user-profile components remain in the source tree.
- **Required fix:**
  - Remove or hide subscription pricing and legacy account routes.
  - Remove Firebase user-login assumptions from public pages.
  - Remove Firebase authentication entirely after Neon Managed Auth replaces creator-admin sign-in and authorization.

## P3: Build and Release Safety

### 15. Next.js server-module export is invalid

- **Blueprint:** The implementation must build and deploy safely.
- **Implementation:** `src/ai/flows/generate-resume-from-data.ts` begins with `'use server'` but also exports Zod runtime schemas and types.
- **Problem:** Next.js rejects the module during page-data collection because it sees a non-async exported value.
- **Required fix:**
  - Move runtime schemas/types to a separate non-server module.
  - Export only async server actions from a `'use server'` module.
  - Re-run the production build.

### 16. Development database fallback can hide missing production configuration

- **Blueprint:** Anonymous resume data and payments must use persistent production storage.
- **Implementation:** `src/lib/db.ts` silently returns an in-memory PostgreSQL pool when no production database configuration is detected.
- **Problem:** Production-like deployments can appear functional while losing every resume, usage event, and payment transaction on restart.
- **Required fix:**
  - Require persistent PostgreSQL configuration in production.
  - Fail startup or health checks with a clear configuration error.
  - Restrict the in-memory fallback to explicit local-development/test mode.

### 17. Payment provider and return configuration is incomplete

- **Blueprint:** All four providers must be configured safely, expose routing alternatives, verify webhooks/APIs, and show the final price before redirect.
- **Implementation:** Provider adapters exist, but provider availability and credential checks are environment-dependent. The UI does not display routed provider/alternatives or the full server-calculated amount/currency before redirect.
- **Required fix:**
  - Before checkout, show the resolved market price, currency, primary provider, and alternative provider.
  - Reuse the existing server-side idempotency and routing logic.
  - Do not create a duplicate transaction if a provider becomes unavailable.

### 18. Source-attribution rule requires verification

- **Blueprint:** Every newly written source file must begin with the creator name, ID number, email, and AI assistance credit.
- **Implementation:** Some newer files, including many payment and anti-abuse files, do not contain that header.
- **Required fix:**
  - Add the required creator and AI-assistance header to newly created source files.
  - Verify this consistently rather than retroactively modifying unrelated existing files.

### 19. Shared page backgrounds and complementary text styling are not implemented

- **Blueprint:** `UI_UX_BLUEPRINT.md` requires `Background/Preview.jpeg` across all pages by default, with `Background/Downloadpdf.jpeg` reserved only for payment, PDF download/export, and creator-admin pages. Foreground colors and content surfaces must complement the active image and remain accessible.
- **Implementation:** `src/app/globals.css` defines a light-gray page background and white cards, while `src/app/layout.tsx` applies opaque background colors to the shared page wrapper and navigation. The architecture previously assigned older background filenames to only selected pages.
- **Problem:** The specified images are not applied consistently, and the current page-level/background surfaces can hide them. Text and controls have not been specified or validated against the new images.
- **Required fix:**
  - Apply the shared default background and explicit payment/PDF/admin override according to `UI_UX_BLUEPRINT.md`.
  - Remove opaque white/light-gray page-level backgrounds that cover the selected image; use translucent or softly tinted component surfaces only where readability requires them.
  - Adjust and test text, link, navigation, and control colors for accessible contrast over both images.
  - Ensure both root `Background/` assets are served through the production Next.js asset pipeline.

### 20. Landing page duplicated dedicated-page content and testimonials

- **Blueprint:** `UI_UX_BLUEPRINT.md` requires a focused landing page that links to dedicated Features, Pricing, FAQ, About, and Testimonials pages instead of repeating their detailed content.
- **Previous implementation:** `src/components/landing-page.tsx` included feature descriptions, workflow/benefit sections, a pricing CTA section, and testimonial cards. Testimonials had no dedicated route.
- **Status:** Implemented. Detailed duplicate sections and testimonial cards were removed from the landing page; the testimonial content now has a dedicated `/testimonials` route. The landing page, navigation, footer, and sitemap link to it.
- **Follow-up:** Verify the attributed testimonial content is authentic and approved for publication before launch.

### 21. Resume cleanup cascades into financial transaction deletion — P1

- **Blueprint:** `LOGIC_BLUEPRINT_RETENTION.md` retains payment logs for seven years. Payment recovery also requires keeping verified payment references when an export fails.
- **Implementation:** `database/schema.sql` defines `payment_transactions.resume_id` with `ON DELETE CASCADE`. `src/lib/resume-owner.ts` physically deletes expired and soft-deleted resumes, which cascades to and deletes their payment transactions.
- **Problem:** Normal 24-hour resume cleanup can erase payment records long before the payment-retention period ends, including records needed for refunds, audits, or paid-export recovery.
- **Required fix:**
  - Decouple payment/audit retention from resume-content deletion.
  - Preserve the required payment fields and references for seven years without retaining resume content beyond its retention limit.
  - Verify webhook event and support-retention policies alongside the schema change.

### 22. Download-token use and reissue are not one-time or atomic — P1

- **Blueprint:** `LOGIC_BLUEPRINT_PAYMENTS.md` requires a short-lived, one-time token that is marked used after download.
- **Implementation:** `verifyDownloadToken` in `src/lib/payments/store.ts` reads and validates the token but does not consume it. It allows tokens for `paid`, `paid_export_failed`, and `exported` transactions. `issuePaidDownloadToken` can replace the token for all three states, and `/api/payments/status` issues a new token when queried.
- **Problem:** The same token can authorize multiple concurrent or repeated exports, and repeated status checks can mint new tokens after an export.
- **Required fix:**
  - Atomically claim/consume a token in the database so only one export attempt uses it.
  - Permit token reissue only through the defined recovery flow, with state checks and audit trail.
  - Preserve a safe retry path when PDF rendering fails after payment.

### 23. Webhook event and payment-state writes are not atomic — P1

- **Blueprint:** Webhook idempotency and payment state transitions must be atomic.
- **Implementation:** `src/app/api/payments/webhooks/[provider]/route.ts` inserts a webhook event before calling `markPaymentPaid`. These operations are not enclosed in one `withTransaction`. `markPaymentPaid` in `src/lib/payments/store.ts` also updates the payment transaction and `resumes.is_paid` in separate queries.
- **Problem:** If a later update fails, the webhook event may already be stored and retries may be discarded as duplicates; the transaction status and resume payment flag can also disagree.
- **Required fix:**
  - Atomically insert/deduplicate the webhook event, validate and update the transaction, and update any derived resume state.
  - Ensure failed processing remains retryable and duplicate event handling reports the committed outcome.

### 24. Provider selection creates separate transactions for one export — P1

- **Blueprint:** The payment idempotency key is bound to the resume, session, amount, and currency. Choosing another provider must not create a second transaction or allow duplicate charges.
- **Implementation:** `paymentIdempotencyKey` in `src/lib/payments/store.ts` includes the provider. The active-transaction unique index is also scoped by provider.
- **Problem:** Selecting an alternative provider for the same resume/session/price can create a second active transaction while the first provider checkout remains usable.
- **Required fix:**
  - Use a provider-independent purchase idempotency key for the resume/session/amount/currency.
  - Model provider retry/selection on the same purchase transaction, or explicitly expire/cancel the prior checkout before enabling another.
  - Handle concurrent create requests with conflict-safe database operations.

### 25. Missing production database configuration silently uses in-memory storage — P1

- **Blueprint:** Resume, usage, payment, and support data must persist in the production database.
- **Implementation:** `getDb` in `src/lib/db.ts` falls back to `createMemoryPool()` when it cannot resolve PostgreSQL or Cloud SQL configuration. The fallback is not restricted to development/test environments.
- **Problem:** A misconfigured deployment can appear to work while losing resumes, usage records, payment transactions, and support data on process restart or across server instances.
- **Required fix:**
  - Allow in-memory storage only in explicit local/test mode.
  - Fail production startup or health checks with a clear missing-database configuration error.
  - Add a deployment validation that confirms the production database connection and required schema.

### 26. In-memory and production schemas have drifted — P2

- **Blueprint:** Local/test validation should reflect the production database contract.
- **Implementation:** `src/lib/db.ts` creates a legacy `public.payments` table in its in-memory schema, but `database/schema.sql` does not define it. The legacy `PaymentService.recordPayment` in `src/lib/payments.ts` writes to `public.payments`; current checkout routes use `payment_transactions` instead.
- **Problem:** A call to the legacy service may pass locally and fail against the production schema, while the duplicate payment models make it unclear which table is authoritative.
- **Required fix:**
  - Remove the unused legacy payment service/table or migrate it to the authoritative `payment_transactions` model.
  - Keep the in-memory schema generated from or tested against the same schema/migrations used in production.
  - Add a schema parity test for every supported database mode.

### 27. Concurrent resume generation can overwrite a newer saved version — P2

- **Blueprint:** Resume versions must preserve edit history and the current version pointer must reflect the latest valid user change.
- **Implementation:** `src/app/api/resumes/[resumeId]/generate/route.ts` reads `current_version_id` before calling the external AI provider, then later inserts a generated version and updates `current_version_id` without checking that the current pointer is unchanged.
- **Problem:** If a user saves an edit while generation is running, the delayed generation can replace the newer edit as the current version and attach to a stale source version.
- **Required fix:**
  - Use optimistic concurrency by updating only when the current version still matches the source version, or serialize generation and edits per resume.
  - On conflict, retain both versions and return a clear conflict/retry result rather than silently replacing the newer version.

### 28. Firebase services and non-Neon database paths remain in the runtime — P1

- **Blueprint:** Neon Postgres is the sole application database. Firebase/Firestore, Firebase Authentication, Firebase Storage, and Google Cloud SQL are not supported. Creator-only Google/GitHub authentication is targeted for Neon Managed Auth; X.com is deferred.
- **Implementation:** Resume/payment persistence uses PostgreSQL, but `src/lib/db.ts` still supports a Google Cloud SQL connector and silently creates an in-memory database when persistent configuration is missing. Firebase is still initialized by the application; Firebase Admin verification is used by admin authorization, Firebase Auth is used by admin sign-in, and Firebase Storage remains in helper code. Firebase dependencies/configuration and `firestore.rules` also remain in the repository.
- **Problem:** Deployments still depend on Firebase configuration and can use non-Neon persistence paths. Removing Firebase immediately without replacing admin identity would break dashboard access; retaining multiple database modes contradicts the single-Neon decision and can hide persistence failures.
- **Required fix:**
  - Migrate creator admin sign-in and server-side authorization to Neon Managed Auth with a strict server-side identity allowlist; verify Google/GitHub sign-in end to end.
  - Keep X.com login disabled until a separately reviewed Neon-compatible design is selected.
  - Remove Firebase app initialization, Firebase Auth/Admin/Storage code, Firebase configuration, dependencies, and Firestore rules after the replacement path is verified. Remove unused avatar-upload behavior rather than introducing unnecessary storage.
  - Remove Google Cloud SQL connector support and make production fail clearly if Neon `DATABASE_URL` or required schema is unavailable; permit in-memory Postgres only in explicit local/test mode.
  - Add tests and deployment checks for admin authorization, Neon connection/schema health, and absence of Firebase/Cloud SQL production configuration.
- **Status:** Documentation now specifies the Neon-only target. Runtime migration is not complete.

## Validation Checklist

- [ ] Direct PDF download without payment is impossible.
- [ ] All providers match provider references, amounts, currencies, resume IDs, and owner hashes.
- [ ] Webhook processing is atomic and idempotent.
- [ ] Failed provider attempts count toward the intended limits.
- [ ] Anonymous sessions use a secure cookie/session model and stop at the 7-day hard lifetime.
- [ ] `created -> redirected -> pending_verification -> paid -> exported` is implemented.
- [ ] Refund/chargeback events revoke download access.
- [ ] Only Franklin Coetzee can access the admin dashboard.
- [ ] AI generation preferences come from validated user input.
- [ ] About, Contact, Privacy, and Terms pages are live and linked.
- [ ] No public subscriptions or team/organization plans remain.
- [ ] `Preview.jpeg` is the default background on all pages; `Downloadpdf.jpeg` is limited to payment, PDF export/download, and admin pages.
- [ ] Page text and controls remain accessible over both backgrounds without opaque page-level white fills hiding the images.
- [x] Landing page avoids duplicating content from dedicated Features, Pricing, FAQ, and About pages.
- [x] Existing testimonial content is on a dedicated `/testimonials` page linked from the landing page and site navigation.
- [ ] Testimonials are verified and approved for publication.
- [ ] Resume expiry cleanup does not delete payment records before their seven-year retention period.
- [ ] Download tokens are consumed atomically and cannot be reused or silently reissued after export.
- [ ] Webhook event recording and payment/resume state transitions are atomic and retry-safe.
- [ ] Switching payment providers reuses the same purchase idempotency record and cannot leave multiple usable checkouts.
- [ ] Missing persistent database configuration fails clearly in production rather than using in-memory storage.
- [ ] Local/test database schema matches the production schema and has no unused competing payment model.
- [ ] Concurrent edits and AI generation cannot silently overwrite a newer resume version.
- [ ] Production uses Neon Postgres only; Firebase services, Cloud SQL paths, and production in-memory fallback are removed.
- [ ] Creator admin authentication uses Neon Managed Auth with a verified server-side allowlist; X.com remains deferred unless separately approved.
- [ ] Deployment has no Firebase configuration requirement and passes Neon connection/schema health checks.
- [ ] The production build completes.
- [ ] Production requires persistent database configuration.
- [ ] The final export flow is verified in production-like conditions.
