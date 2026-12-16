# Broken Logic and Blueprint Consistency Audit

This document is the reconciliation register for the product blueprints, implementation roadmap, implementation handoff, and current source. Findings keep stable IDs so roadmap work and handoff evidence can refer to the same issue. The status matrix below is authoritative; historical notes in the handoff do not override the current status recorded here.

The audit was reconciled on 2026-12-15 against the current PRD and SDLC roadmap, the implementation handoff, and targeted source inspection. Provider credentials and live production payment flows were not available for this review, so source-level fixes are not considered production integration verification.

## Priority Legend

| Priority | Meaning |
| --- | --- |
| P0 | Blocks the security or commercial behavior of the MVP |
| P1 | Major logic or blueprint violation that can produce incorrect state or unsafe behavior |
| P2 | Material implementation gap, but not an immediate payment or data-loss blocker |
| P3 | Consistency, UX, or launch-readiness work |

## Reconciliation Status

| Status | Meaning |
| --- | --- |
| RESOLVED | The cited source-level defect is no longer present; regression and live-environment checks remain governed by the release checklist. |
| PARTIAL | Some work is implemented, but evidence, a dependent requirement, or a remaining migration is outstanding. |
| OPEN | The defect or required work remains in the current implementation. |
| SUPERSEDED | A confirmed product decision replaced the old requirement; do not implement the historical behavior. |

### Blueprint-to-Implementation Crosswalk

Use the roadmap phase/slice as the implementation owner, the handoff as the evidence log, and the finding ID as the audit disposition. “Acceptance gate” states the minimum evidence required to close an open or partial item.

| Audit ID | Roadmap owner | Handoff evidence / current position | Status | Dependency or acceptance gate |
| --- | --- | --- | --- | --- |
| 1 | Phase 4, Slices 4.2-4.3 | Verified server export/token flow is recorded; current UI starts checkout and server export checks the token. Token reuse is tracked separately in #22. | RESOLVED | Keep a regression test proving missing/invalid payment tokens cannot return a PDF. |
| 2 | Phase 4, Slices 4.1-4.2 | Handoff records the PayPal order-reference fix; current webhook reads the related order ID used by checkout. | RESOLVED | Provider sandbox test settles only the matching amount, currency, and provider transaction. |
| 3 | Phase 4, Slices 4.1-4.2 | Current adapter sends the transaction ID as checkout metadata; webhook/store support matching by that transaction ID. | RESOLVED | Lemon Squeezy sandbox event settles the intended transaction and rejects mismatched values. |
| 4 | Phase 2, Slice 2.2 | Milestone 2 says failed provider attempts are removed; current `finishGeneration` deletes failed events. | OPEN | Persist accepted failures and test that retries cannot evade the applicable hourly/daily/monthly limits. |
| 5 | Phase 4, Slice 4.2 | Handoff describes payment/export protections; current states include `pending_verification`, but no explicit transition is made before `paid`. | OPEN | Tests cover every allowed transition, cancellation/expiry, paid-export failure, and successful one-time export. |
| 6 | Phase 4, Slice 4.2 | No verified atomic webhook-processing evidence is recorded; current webhook inserts its event before settlement. | OPEN | Inject transaction/update failure and prove provider retry can complete settlement exactly once. |
| 7 | Phase 1, Slice 1.1 | Earlier handoff records UUID cookies; current owner hash uses a custom non-cryptographic hash and accepts a client-provided UUID. | OPEN | Use cryptographic derivation and tamper-resistant/server-verified session identity; test forgery and cross-session isolation. |
| 8 | Phase 1, Slice 1.1 | Earlier handoff records a 24-hour sliding cookie; current session has no enforced absolute age. | OPEN | Test sliding expiry and rejection at the documented seven-day absolute lifetime. |
| 9 | P0; Phase 5, Slice 5.1 | Dashboard and allowlist exist, but `getAuthenticatedUser` trusts a base64 `X-Firebase-User` header; the target host is Netlify, and this header is not verified by the application. | OPEN | A forged/untrusted identity header must not authorize admin access; valid Google/GitHub identity must be cryptographically verified and allowlisted. |
| 10 | Phase 4, Slices 4.2-4.3 | No refund/chargeback handling is recorded or present in current paid-event processing. | OPEN | Signed refund/dispute event revokes unused export access and creates a reviewable, idempotent record. |
| 11 | Phase 3, Slices 3.1-3.2 | Handoff still lists this as remaining; current UI passes validated intent/level/style/language, with defaults for invalid or missing values. | PARTIAL | Test user-selected values end to end from UI through persisted request and generated output; remove any unintended fallback that masks invalid input. |
| 12 | Phase 3, Slice 3.2 | Handoff confirms the notice; current preview and review screens link to `/contact`. | RESOLVED | Regression test or manual check confirms the visible notice and working link on both screens. |
| 13 | Phase 6 | Handoff records the pages and public routing; legal wording still needs approval. | PARTIAL | Verify route/navigation coverage and obtain approval for privacy, retention, and independence claims. |
| 14 | Phase 5, Slice 5.1; Phase 6 | Current pricing is one-time USD export; source search found no public account or subscription route. Remaining Firebase creator-admin code is tracked under #9 and #28. | RESOLVED | Keep public subscription/account flows out of the MVP; verify public routes and pricing in release smoke tests. |
| 15 | Phase 3, Slice 3.1; Phase 6 | Runtime schema is now in a separate schema module; prior typecheck passes, while a production build remains a launch check. | RESOLVED | Retain a passing production build in the release evidence. |
| 16 | Phase 1, Slice 1.2; Phase 5, Slice 5.2 | Same production fallback gap as #25; retained as historical audit ID to preserve references. | SUPERSEDED | Track the canonical requirement and acceptance test under #25; do not duplicate implementation work. |
| 17 | Phase 4, Slice 4.1 | Confirmed scope is USD $4.99 with PayPal primary and Lemon Squeezy alternative; server returns configured alternatives, but the client only shows a generic error. | OPEN | Remove geographic routing assumptions; test default and alternative selection, visible final price, and actionable fallback without duplicate active purchases. |
| 18 | Phase 6 | Handoff forbids sensitive identifiers in broadly replicated artifacts, but source-attribution instructions and existing comments conflict with that rule. | OPEN | Align repository instructions and source headers to non-sensitive creator/AI credit; verify no personal identity numbers/private contact data remain in source comments. |
| 19 | Phase 6; UI/UX blueprint | Handoff marks the new backgrounds as required; current global CSS/layout still applies opaque background colors and no shared image routing was verified. | OPEN | Browser-check every route against the correct asset and contrast requirements; document route coverage and accessibility results. |
| 20 | Phase 6 | Handoff records a focused landing page and dedicated testimonials route; testimonial authenticity approval remains outstanding. | PARTIAL | Confirm no duplicated detailed sections and approve all attributed testimonial content before publication. |
| 21 | Phase 5, Slice 5.2; Phase 4, Slice 4.3 | Current schema uses `ON DELETE CASCADE` from resume to payment transaction, conflicting with seven-year payment retention. | OPEN | Delete expired resume content and prove the required payment/audit record remains for its retention period. |
| 22 | Phase 4, Slices 4.2-4.3 | Handoff records token issuance; current verification does not consume tokens and status checks can reissue them after export. | OPEN | Concurrent/repeated requests permit at most one export; retry is available only through the defined paid-export recovery state. |
| 23 | Phase 4, Slice 4.2 | `markPaymentPaid` updates the payment transaction and `resumes.is_paid` separately, so those records can disagree. Webhook event retry/deduplication is tracked under #6. | OPEN | Atomically update transaction settlement and derived resume state; inject failures to prove both records commit or roll back together. |
| 24 | Phase 4, Slice 4.1 | Current purchase idempotency key and active index include provider, allowing multiple active provider transactions. | OPEN | Concurrent/provider-switch tests prove one active purchase and no duplicate charge opportunity per resume/session/price. |
| 25 | Phase 1, Slice 1.2; Phase 6 | Handoff states Neon is the target; current database helper silently falls back to memory when configuration is absent. | OPEN | Production startup/health check fails without persistent Neon; explicit local/test fallback remains testable. |
| 26 | Phase 1, Slice 1.2 | Current in-memory schema and production SQL differ; legacy `public.payments`/`PaymentService` remains beside `payment_transactions`. | OPEN | Remove the unused model or migrate it; schema-parity tests pass against the same authoritative schema. |
| 27 | Phase 3, Slices 3.1-3.2 | Current generation reads the source version before provider work, then updates the current pointer without optimistic concurrency. | OPEN | Race test proves a delayed generation cannot replace a newer user edit. |
| 28 | Phase 5, Slices 5.1-5.2; Phase 6 | Handoff explicitly records Firebase and Cloud SQL removal as pending; current auth/database code still uses those paths. | OPEN | Neon admin sign-in and database health pass; Firebase/Cloud SQL code/config/dependencies are removed and deploy checks pass. |
| 29 | All phases; Phase 6 release gate | Documentation policy has been added; this audit and handoff are now being reconciled, but ongoing per-slice records are not yet established. | PARTIAL | Every future slice/release links decision, implementation, verification, limitations, and follow-up; spot-check a release record for completeness. |

### Blueprint Coverage Map

This index verifies that each authoritative blueprint has a roadmap owner, a handoff evidence location, and an audit disposition. A “none” audit reference means no material mismatch was identified in this reconciliation; it does not waive normal release validation.

| Blueprint | Requirement area | Roadmap owner | Handoff evidence / current position | Audit references |
| --- | --- | --- | --- | --- |
| `01_EXECUTIVE_SUMMARY.md` | Product scope, price, audience, launch constraints | Phase 1; Phase 4; Phase 6 | Confirmed decisions and current project state | #14, #17 |
| `SYSTEM_ARCHITECTURE.md` | Runtime architecture, ownership, state, privacy, and operations | Phases 1-6, by domain | Neon-only migration and production prerequisites | #5-10, #16, #21-28 |
| `LOGIC_BLUEPRINT_SESSIONS.md` | Anonymous identity, cookie and ownership model | Phase 1, Slices 1.1-1.2 | Milestone 1 historical validation; current session gaps remain | #7-8 |
| `LOGIC_BLUEPRINT_ANTI_ABUSE.md` | Attempt accounting, quotas, concurrency and abuse handling | Phase 2, Slices 2.1-2.2 | Milestone 2 historical validation; failed-attempt accounting differs from intent | #4 |
| `LOGIC_BLUEPRINT_PAYMENTS.md` | Provider routing, payment lifecycle, verification, and export | Phase 4, Slices 4.1-4.3 | Verified code checkpoint plus production sandbox prerequisites | #1-6, #10, #17, #21-24 |
| `LOGIC_BLUEPRINT_RETENTION.md` | Resume expiry and financial/support record retention | Phase 1, Slice 1.2; Phase 5, Slice 5.2 | Cleanup implementation recorded; payment cascade remains open | #21, #25-26 |
| `LOGIC_BLUEPRINT_ADMIN.md` | Creator-only authorization, dashboard, audit visibility | Phase 5, Slices 5.1-5.2 | Dashboard/allowlist exist; Neon Auth migration is pending | #9, #28 |
| `LOGIC_BLUEPRINT_X_AUTH.md` | Explicitly deferred X.com admin sign-in | Phase 5, Slice 5.1 | X.com remains deferred pending an approved Neon-compatible design | #9 |
| `LOGIC_BLUEPRINT_SUPPORT.md` | Support reports and recovery path | Phase 4, Slice 4.3; Phase 6 | Support endpoint and contact route recorded; legal review pending | #13, #21 |
| `LOGIC_BLUEPRINT_PSEO.md` | Programmatic SEO scope and controls | Phase 6 | SEO/SSR checkpoint recorded; verify no unapproved expansion into launch scope | None identified |
| `UI_UX_BLUEPRINT.md` | Shared backgrounds, contrast, content hierarchy, and testimonials | Phase 3, Slice 3.2; Phase 6 | Landing/testimonial work recorded; backgrounds and testimonial approval remain | #19-20 |
| `SEO_SPECIFICATION.md` | Public metadata, indexing, structured data and launch SEO | Phase 6 | SEO/SSR checkpoint recorded; final production route verification remains | #13, #19-20 |
| `SDLC_BLUEPRINT/01_PROJECT_CONTEXT_AND_GOVERNANCE.md` | Scope, decisions, risks, and governance artifacts | All phases | Governance requirement recorded; process is still being established | #29 |
| `SDLC_BLUEPRINT/02_SDLC_PHASES.md` | Lifecycle activities, outputs, and exit criteria | Phases 1-7 | This crosswalk maps phases to current evidence | #29 |
| `SDLC_BLUEPRINT/03_QUALITY_ASSURANCE_AND_RELEASE.md` | Test strategy, quality gates, release evidence | Phase 6; Phase 7 | Production build, legal approval, and sandbox tests remain | #10, #13, #15, #29 |
| `SDLC_BLUEPRINT/04_IMPLEMENTATION_ROADMAP.md` | Ordered slices and acceptance gates | Phases 1-7 | Payment and admin routing have been aligned to current decisions | #4-29 |
| `SDLC_BLUEPRINT/05_IMPLEMENTATION_GUARDS_AND_RELEASE_RULES.md` | Slice DoD, security, configuration and release guardrails | Every slice; Phase 6 | Source policy was corrected; existing comments and operational evidence remain | #18, #29 |
| `IMPLEMENTATION_HANDOFF.md` | Current status, verified evidence, blockers, next safe step | All phases | Current state now supersedes stale historical checkpoint text | #1-29 |

### Current Confirmed Payment Scope

- One export price: USD $4.99 for every visitor.
- PayPal is the default gateway; Lemon Squeezy is the supported alternative.
- No South Africa-specific currency or payment-provider route is part of the current scope.
- Older regional-price or additional-provider text in historical records is superseded and must not be used as implementation guidance.

## P0: Critical Payment/Export Findings

The original P0 classification is retained for traceability. Findings 1-3 are resolved at source level; do not treat them as open fixes unless regression or provider sandbox testing finds otherwise.

### 1. PDF export bypasses payment verification — RESOLVED

- **Blueprint:** The system may generate and deliver a PDF only after payment is verified server-side and a short-lived, one-time download token is issued.
- **Current implementation:** `src/components/resume-preview.tsx` routes unpaid exports through `/api/payments/create`; `/api/resumes/export` requires a server-verified download token and retrieves the resume using its bound owner hash.
- **Evidence:** Current code inspection and the verified payment/export handoff checkpoint.
- **Residual gap:** Token reuse and reissue are still possible and are tracked separately in finding 22.

### 2. PayPal provider reference mismatch — RESOLVED

- **Blueprint:** A webhook must identify the pending transaction using the provider reference and verify the resume/session binding.
- **Current implementation:** Checkout stores the PayPal order ID as the provider reference; the webhook prefers the related order ID from the capture event.
- **Evidence:** Current adapter/webhook code and the verified handoff note for PayPal order-reference lookup.
- **Residual gate:** Verify settlement and mismatch rejection with configured provider sandbox credentials before release.

### 3. Lemon Squeezy provider reference mismatch — RESOLVED

- **Blueprint:** All providers must pass the same stable transaction/reference and binding data through checkout and webhook processing.
- **Current implementation:** Checkout metadata carries the internal transaction ID, and the webhook passes that ID to the store for transaction matching even when the order ID differs from the checkout ID.
- **Evidence:** Provider adapter, webhook handler, and `store.test.ts` transaction-ID matching test.
- **Residual gate:** Verify a signed Lemon Squeezy sandbox event end to end before release.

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

## Product and Operations Findings

### 9. Creator-admin identity trusts an unverified hosting header — P0

- **Blueprint:** Only Franklin Coetzee may access `/admin` through Neon Managed Auth Google/GitHub identity, with server-side allowlisting and default deny. X.com is deferred.
- **Implementation:** The `/admin` dashboard and server-side `ADMIN_IDENTITIES` allowlist exist. `src/lib/auth.ts` accepts and base64-decodes `X-Firebase-User` as an authenticated identity without verifying a signature. The approved deployment host is Netlify, not Firebase App Hosting, so the code does not establish that the header is injected or protected by trusted infrastructure. The bearer-token path does verify through Firebase Admin but is not the configured production path.
- **Problem:** If an untrusted request can supply the header, an attacker may claim an allowlisted identity and access creator-admin functionality. The separate Neon Managed Auth migration is also still outstanding.
- **Required fix:**
  - Do not treat a client-supplied identity header as proof of authentication; verify the signed identity/session server-side.
  - Migrate to Neon Managed Auth and verify Google/GitHub sign-in end to end.
  - Preserve server-side UID/email allowlisting and default-deny behavior.
  - Add tests proving unsigned/forged headers and unverified tokens cannot access admin routes; remove Firebase auth only after the replacement path is verified.

### 10. Refund and chargeback recovery is not implemented

- **Blueprint:** Refund or chargeback events revoke unused download tokens and create an admin-review record.
- **Implementation:** Provider webhooks only handle payment capture/order events. No refund/chargeback branch, token revocation, or review record exists.
- **Required fix:**
  - Add provider-specific refund/chargeback event parsing.
  - Revoke the download-token hash.
  - Mark or record the transaction for admin review.

### 11. AI generation preference flow still needs end-to-end verification

- **Blueprint:** Resume intent, experience level, style, language, and target job details should reflect user input.
- **Implementation:** The preview UI collects and passes language, intent, experience level, and style; the generation route validates and uses these values, with defaults if values are missing or invalid.
- **Required fix:**
  - Complete and record an end-to-end check that user-selected settings reach the AI prompt and affect generated output.
  - Decide whether invalid/missing preference values should be rejected rather than silently defaulted.

### 12. Preview notice report link — RESOLVED

- **Blueprint:** The preview must show the exact anti-abuse notice and include a working report link.
- **Implementation:** The preview and review screens contain the notice with an accessible link to `/contact`.
- **Status:** Resolved in the current UI. Keep the link working as part of public-route regression checks.

### 13. Trust-page implementation exists; legal approval remains open — P3

- **Blueprint:** About, Contact, Privacy, and Terms pages must exist and describe anonymous handling, AI/Gemini processing, payment processing, retention, support, and independence.
- **Implementation:** The routes and public navigation are recorded as implemented in the handoff; legal approval of privacy, retention, and independence language remains open.
- **Required follow-up:** Verify live route/link coverage and obtain legal approval before launch.

### 14. Legacy public-account and subscription UI — RESOLVED

- **Blueprint:** The MVP has no public subscription, team account, organization account, or end-user login.
- **Implementation:** The current pricing page advertises the single one-time USD export price; source search found no public account, subscription, or Firebase dashboard redirect route.
- **Status:** Resolved for the public UI. Remaining creator-admin Firebase authentication is tracked separately under findings 9 and 28.

## Build, Privacy, and Release Findings

### 15. Next.js server-module schema export — RESOLVED, P3

- **Blueprint:** The implementation must build and deploy safely.
- **Implementation:** Runtime schema definitions are in `generate-resume-from-data.schema.ts`; the `'use server'` module exports the async action and TypeScript types.
- **Status:** Resolved at source level. Preserve the production build as a release gate.

### 16. Development database fallback can hide missing production configuration — P1, SUPERSEDED BY #25

- **Blueprint:** Anonymous resume data and payments must use persistent production storage.
- **Implementation:** `src/lib/db.ts` silently returns an in-memory PostgreSQL pool when no production database configuration is detected.
- **Problem:** Production-like deployments can appear functional while losing every resume, usage event, and payment transaction on restart.
- **Disposition:** Duplicate of finding 25; keep this original ID for historical references, but track implementation and closure only under #25.

### 17. Payment provider and return configuration is incomplete — P2

- **Blueprint:** PayPal is primary and Lemon Squeezy is the alternative at a single USD $4.99 price for every market.
- **Implementation:** Server-side provider availability and pricing are configured; checkout creation returns alternative provider IDs when a selected gateway is unavailable, but the client surfaces only a generic error. The roadmap previously retained outdated South Africa routing language; that requirement is now superseded.
- **Required fix:**
  - Make the supported alternative actionable in the UI when the selected gateway is unavailable.
  - Show the fixed USD $4.99 amount and selected gateway before checkout.
  - Ensure provider switching cannot create a second active purchase; see finding 24.

### 18. Source-attribution rule conflicts with privacy requirements — P1

- **Blueprint:** The handoff says not to require sensitive personal identifiers in broadly replicated artifacts, while the root source-attribution instructions and existing source comments require/include sensitive personal information.
- **Implementation:** The root instruction has now been changed to require non-sensitive creator/AI credit only; existing source comments have not yet been cleaned up.
- **Problem:** Personal identifiers in source comments are copied into every repository clone and may be exposed through logs, builds, or public artifacts.
- **Required fix:**
  - Remove personal identity numbers and private contact data from existing source comments and generated/public artifacts.
  - Keep creator and AI-assistance credit without sensitive identifiers.
  - Verify repository scans and generated bundles contain no such identifiers.

### 19. Shared page backgrounds and complementary text styling are not implemented — P3

- **Blueprint:** `UI_UX_BLUEPRINT.md` requires `Background/Preview.jpeg` across all pages by default, with `Background/Downloadpdf.jpeg` reserved only for payment, PDF download/export, and creator-admin pages. Foreground colors and content surfaces must complement the active image and remain accessible.
- **Implementation:** `src/app/globals.css` defines a light-gray page background and white cards, while `src/app/layout.tsx` applies opaque background colors to the shared page wrapper and navigation. The architecture previously assigned older background filenames to only selected pages.
- **Problem:** The specified images are not applied consistently, and the current page-level/background surfaces can hide them. Text and controls have not been specified or validated against the new images.
- **Required fix:**
  - Apply the shared default background and explicit payment/PDF/admin override according to `UI_UX_BLUEPRINT.md`.
  - Remove opaque white/light-gray page-level backgrounds that cover the selected image; use translucent or softly tinted component surfaces only where readability requires them.
  - Adjust and test text, link, navigation, and control colors for accessible contrast over both images.
  - Ensure both root `Background/` assets are served through the production Next.js asset pipeline.

### 20. Landing page duplicated dedicated-page content and testimonials — P3

- **Blueprint:** `UI_UX_BLUEPRINT.md` requires a focused landing page that links to dedicated Features, Pricing, FAQ, About, and Testimonials pages instead of repeating their detailed content.
- **Previous implementation:** `src/components/landing-page.tsx` included feature descriptions, workflow/benefit sections, a pricing CTA section, and testimonial cards. Testimonials had no dedicated route.
- **Status:** Handoff records the content separation as implemented. Confirm current routes and links during UI regression testing; testimonial authenticity remains a separate release approval.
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

### 23. Payment transaction and resume state can diverge — P1

- **Blueprint:** A payment transaction and any derived resume payment state must change atomically.
- **Implementation:** `markPaymentPaid` in `src/lib/payments/store.ts` updates the payment transaction and `resumes.is_paid` in separate queries, without one enclosing transaction.
- **Problem:** If one query succeeds and the other fails, the transaction status and resume payment flag can disagree. Webhook event recording/retry behavior is tracked separately in finding 6.
- **Required fix:**
  - Atomically validate and update the transaction and any derived resume state.
  - Inject update failures and prove both changes commit or roll back together.
  - Keep webhook deduplication and retry behavior consistent with finding 6.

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

### 29. Lifecycle documentation process is specified but not yet consistently evidenced — P3

- **Blueprint:** The PRD and SDLC blueprint require the project to be documented across initiation, requirements, architecture, implementation, verification, release, and operations.
- **Implementation:** Product documents exist, but the repository does not yet have a consistently maintained lifecycle record that links every significant decision and implementation slice to evidence, tests, release notes, and post-launch follow-up.
- **Problem:** Future contributors can lose the reason for a decision, confuse historical notes with active requirements, or ship a change without preserving its verification and release record.
- **Required fix:**
  - Maintain a project journal or development record for each lifecycle phase.
  - Record scope decisions, risks, approved requirements, architecture changes, implementation summaries, validation evidence, release scope, known limitations, and operational lessons.
  - Link source changes and tests to the requirement or decision they satisfy.
  - Update `IMPLEMENTATION_HANDOFF.md` after each validated implementation slice.
  - Update requirements and architecture documents whenever a confirmed product or technical decision changes.
  - Keep every lifecycle artifact free of credentials, private session identifiers, payment secrets, and unnecessary personal data.
- **Acceptance criteria:**
  - A feature, fix, or architecture change can be traced from a requirement or decision through implementation and verification.
  - Each release record identifies scope shipped, known limitations, deployment state, rollback or support notes, and follow-up work.
  - Historical audit and handoff documents are distinguishable from current authoritative requirements.
  - Completion of an implementation slice is not recorded until verification evidence is available.

## Validation Checklist

- [ ] Every approved scope and architecture decision has a dated or traceable lifecycle record.
- [ ] Every implementation slice links to requirement or audit evidence and verification output.
- [ ] Release records include scope, known limitations, deployment state, support and rollback information.
- [ ] Post-launch incidents and operational lessons update the relevant requirements, architecture, or audit documents.
- [ ] Lifecycle documentation excludes credentials, secrets, full resume content, payment identifiers, and unnecessary personal data.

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
