# Frankie Resume AI: Implementation Handoff

## Purpose

This document is the starting point for any AI agent or developer taking over implementation. Read this file first, then consult the documents listed under **Authoritative Documents** before editing source code.

## Authoritative Documents

1. `01_EXECUTIVE_SUMMARY.md` - Product decisions, pricing, access model, anti-abuse rules, and launch constraints.
2. `SYSTEM_ARCHITECTURE.md` - Routes, anonymous sessions, payment state machine, authentication, security, retention, and optimization requirements.
3. `SDLC_BLUEPRINT/04_IMPLEMENTATION_ROADMAP.md` - Current delivery phases, slices, and acceptance gates.
4. `SDLC_BLUEPRINT/` - Lifecycle governance, QA/release, and implementation guards.
5. `UI_UX_BLUEPRINT.md` and `SEO_SPECIFICATION.md` - Public-page and experience requirements.
6. `LOGIC_BLUEPRINT_*.md` - Domain-specific requirements for payments, sessions, retention, support, abuse, and administration.
7. `BROKEN_LOGIC_AUDIT.md` - Canonical crosswalk of blueprint, roadmap, handoff, source status, and acceptance evidence.
8. `PRD-README.md` - Project summary, implementation decisions, and unresolved approvals.
9. Root `copilot-instructions.md` - Non-sensitive source-attribution requirements.

When documents conflict, treat the most recently confirmed user decision as controlling. `01_EXECUTIVE_SUMMARY.md` is authoritative for product scope and business decisions; `SYSTEM_ARCHITECTURE.md` is authoritative for technical decisions; `SEO_SPECIFICATION.md` is authoritative only for SEO and public-page requirements. Update all affected documents before implementing a decision. The handoff records status and next steps; it does not silently override product or architecture decisions.

## PRD Completion Requirements

The documents in this folder are the final product and implementation blueprints. Before treating them as complete, ensure they recommend only features justified by user needs, engineering best practices, security, or launch requirements. Keep speculative growth ideas and nonessential enhancements in a clearly labeled post-MVP section; do not present them as launch requirements.

- `01_EXECUTIVE_SUMMARY.md` must state the agreed product, audience, MVP workflow, launch constraints, measurable success criteria, and explicit out-of-scope items. Remove obsolete or unverified product, pricing, provider, and usage claims.
- `SYSTEM_ARCHITECTURE.md` must define one coherent, deployable architecture: data store, ownership and session model, API boundaries, AI request/quota accounting, payment lifecycle, PDF delivery, retention/cleanup, authentication, and failure handling. Use terminology and mechanisms that actually apply to the selected services. Record unresolved choices as blockers rather than describing conflicting alternatives as settled.
- `SEO_SPECIFICATION.md` must contain launch-critical technical SEO and public-page requirements separately from optional content marketing and growth work. Use current web standards and include only claims the product can support.
- `PRD-README.md` must summarize confirmed decisions and unresolved approvals accurately, link to the authoritative documents, and avoid duplicating details that can drift.
- `IMPLEMENTATION_HANDOFF.md` must distinguish verified implementation facts from planned requirements, list current mismatches and blockers, and give the next safe implementation step. Update it after each validated implementation slice.
- Every validated implementation slice must add a concise lifecycle record covering the requirement or decision addressed, source or configuration changes, verification evidence, remaining blockers, and any release impact.
- `BROKEN_LOGIC_AUDIT.md` is the canonical reconciliation register. Its status matrix is updated against the roadmap, handoff, and current implementation; resolved items are not re-opened without new evidence.

Across all documents, specify acceptance criteria that can be tested; use consistent product names, routes, data ownership, states, retention periods, and scope. Do not require sensitive personal identifiers in source-code comments or other broadly replicated artifacts. Mark legacy documents outside this folder, including `docs/blueprint.md`, `docs/backend.json`, and `docs/schema.sql`, as non-authoritative or archive them so they cannot be mistaken for the final blueprint. Do not claim the documentation is finalized until its requirements agree with each other and material differences from the current code are explicitly recorded.

## Confirmed Product Decisions

- Public product name: Frankie Resume AI.
- Repository remains private permanently.
- Visitors do not create accounts or sign in.
- Visitors build and preview one resume through a temporary anonymous session.
- PDF export requires one-time verified payment.
- Launch price: USD $4.99 for every market.
- Payment routing: PayPal primary, Lemon Squeezy alternative; no regional price or provider routing.
- Gemini is the only AI provider.
- Netlify is the only hosting and deployment platform.
- Only Franklin Coetzee has an admin account.
- Neon Postgres is the sole target application database; Firebase services and Cloud SQL are not supported target options.
- Neon Managed Auth with Google and GitHub is the target creator-admin authentication. X.com is deferred pending a reviewed Neon-compatible design.
- The source still contains Firebase integrations and Cloud SQL/in-memory database fallback code. The Neon-only migration is not complete; do not describe the runtime as Firebase-free until the code, configuration, dependencies, and deployment are migrated and verified.
- B2B is the primary commercial audience, but MVP functionality is the same anonymous single-resume flow for B2B and B2C.
- Organization accounts, teams, bulk generation, and enterprise billing are future scope.

## Current Project State — 2026-12-15

This section supersedes the older “Current Checkpoint” text and all historical checkpoints below.

- The confirmed payment scope is USD $4.99 for all visitors, with PayPal primary and Lemon Squeezy as the alternative. PayFast and ZAR pricing have been removed from the current source and authoritative payment blueprints.
- The PayFast removal slice passed `npm run typecheck` and the payment tests (9 passed); repository scans found no remaining PayFast/ZAR references in source, schema, or PRD blueprints.
- The current source still has admin-authentication, payment, anonymous-session, privacy/source-attribution, and Neon-only migration gaps listed in the audit crosswalk. Treat admin identity verification as a P0 blocker; do not treat historical “verified” sections below as proof these issues are currently resolved.
- Lifecycle evidence requirements are now recorded in the PRD; this handoff and audit crosswalk are the current record. Ongoing per-slice tracking still needs to be followed.
- No production provider sandbox or Neon environment was available for this reconciliation.

### Next Safe Implementation Sequence

1. Harden creator-admin identity verification (#9); reject any unsigned or untrusted identity header before privileged access.
2. Address one-time download-token consumption/reissue (#22), including a retry-safe failure path.
3. Make webhook event, payment, and resume-state updates atomic (#6 and #23).
4. Fix provider-independent purchase idempotency (#24) and add race tests.
5. Resolve failed AI-attempt accounting (#4), then address the remaining open/partial findings by priority.
6. Keep Neon/Firebase migration and production sandbox/build verification as explicit release blockers.

After each slice, update the audit status, this handoff, and the relevant blueprint/roadmap entry with tests and evidence. Never copy secrets or sensitive personal identifiers into lifecycle records.

## Historical Implementation Progress — Earlier Checkpoint

### Completed at That Checkpoint

- Product requirements were reconciled across the PRD, architecture, and SEO documents.
- Anonymous-session, payment, admin, B2B-scope, privacy, retention, and optimization requirements are documented.
- PDF pricing is documented as a single USD $4.99 charge.
- Payment routing is documented as PayPal and Lemon Squeezy only.
- `src/components/landing-page.tsx` was aligned with anonymous build/preview and one-time PDF export messaging.
- Obsolete landing-page lifetime, subscription, `R199`, and unlimited-generation claims were removed.

### Validation Completed at That Checkpoint

- `npm run typecheck` passes after the landing-page changes.
- The landing-page diff was reviewed and contains no payment integration code yet.
- No GitHub push or commit was made from this checkpoint.

### Historical Checkpoint — Superseded

The following instructions record an earlier point in the project and are retained for history only. They are superseded by **Current Project State** above and must not be used to select the next task.

## Historical Milestone 1 Completion Checkpoint

### Verified Complete — Phase 1: Foundation

- Anonymous session middleware issues a `__gr_session` UUID cookie with HttpOnly, SameSite=Lax, Secure-in-production, and 24-hour lifetime protections.
- Existing anonymous-session cookies are renewed on matched application requests.
- Anonymous cookie IDs are restricted to issued UUIDv4-shaped values.
- Owner-bound resume create/read/update/delete flows query by `owner_hash`.
- Active resume queries require `expires_at > NOW()` and exclude soft-deleted records.
- Resume reads and edits renew the 24-hour inactivity expiry.
- Expired and soft-deleted resumes can be removed through the secret-protected cleanup endpoint.
- Unit tests, TypeScript validation, and the mocked integration smoke test pass.

### Milestone 1 Exit Gate

The anonymous user can create and edit a resume without a public account, and resume access is constrained by the anonymous owner hash. The implementation is ready to move to Phase 2 after deployment configuration supplies `ANONYMOUS_SESSION_SECRET` and `CLEANUP_SECRET`.

**Neon-only migration note:** The Firebase/Firestore changes referenced in the historical checkpoint above describe existing source changes only. They are not target deployment steps. Firebase services, rules, dependencies, and configuration remain to be removed after Neon Managed Auth and Neon-only database behavior are implemented and verified.

### Validation Recorded

- `npm run typecheck`: passed.
- Anonymous-session unit suite: 7 tests passed.
- Integration smoke test: passed.

At that historical point, Milestone 2 was the next slice. This sequencing note is superseded by **Current Project State** above.

## Historical Milestone 2 Completion Checkpoint

### Verified Complete — Phase 2: Protection

- Anonymous identity keys combine the anonymous owner hash, anonymized IP subnet, and normalized user agent.
- Usage records and events enforce burst, hourly, daily, and monthly limits.
- Concurrent generation requests are locked and stale locks are released.
- Accepted, completed, and failed usage accounting is implemented.
- The historical implementation removed failed attempts; this conflicts with the current intended accounting rule and remains open as audit finding 4.
- Generation API responses include `429`, `409`, or `503` states as applicable with `Retry-After`.
- The preview and review screens display the required neutral anti-abuse notice.
- The production database usage tables are present.
- The configured monthly Gemini request circuit breaker is set to 30.

### Validation Recorded

- `npm run typecheck`: passed.
- Anti-abuse unit suite: 5 tests passed.
- Gemini provider check for `gemini-3-flash-preview`: passed with HTTP 200.

## Historical Phase 3 Provider Configuration Checkpoint

### Verified

- Gemini is the only configured AI provider for production resume generation.
- `gemini-3-flash-preview` resolves successfully through the Genkit Google provider.
- Structured resume generation completed successfully and returned data matching `generatedResumeSchema`.
- Pro fallback resolution occurs only after Flash retries fail, preventing an unavailable Pro model from blocking Flash generation.
- Runtime generation-stage verification now covers ownership, rate limits, input validation, provider completion, output validation, database persistence, and completion.
- Provider failures are categorized as authentication, quota, model, timeout, or provider/network errors.
- Generation verification logs include only stage, result, resume ID, and request ID; provider responses, credentials, prompts, and resume data are not logged.
- Invalid provider output is rejected before database persistence and returned as a safe retryable client error.
- Database transactions are rolled back when generation persistence fails, while abuse-limit accounting is finalized as failed or completed appropriately.

### Phase 3 Verification Tests

- `npm run typecheck`: passed.
- Generation verification unit suite: 2 tests passed.
- Generation-flow and limit verification suite: 10 tests passed.
- Owner, rate-limit, provider, schema, transaction, and provider-error classification paths are covered.

### Remaining Phase 3 Work

These are items that were open at the time of this historical checkpoint; use the current audit crosswalk and **Next Safe Implementation Sequence** above as the authoritative next steps.

- End-to-end verification that selected resume intent, experience level, style, and language reach generated output remains outstanding (audit finding 11).
- Complete end-to-end preview verification against the current UI and database configuration.
- Re-run the production build with enough time for Next.js compilation.
- Complete final verification of real provider, database persistence, and preview rendering with production-like configuration.

## Historical Bug-Fix, SEO & Reconciliation Checkpoint

This checkpoint predates the Neon-only decision. Any Firebase/Firestore details in its historical implementation notes describe existing code changes, not approved architecture or deployment steps; the Neon migration note and remaining prerequisites below control.

### Completed & Verified Fixes

- **TypeScript & Build Configuration**: Set `tsconfig.json` `moduleResolution` to `"bundler"` (`@neon/config/v1` resolution fixed) and added `serverExternalPackages: ['@react-pdf/renderer']` in `next.config.ts` so server PDF exports execute via native Node ESM/CJS without bundler reconciler/package-exports errors.
- **Client/Server Boundaries & AI Generation**: Fixed `"use client"` -> `"use server"` in `src/app/actions.ts`, routed `AiEditor` through `authFetch('/api/resumes/refine-text')` with null-safe checks for optional `resume`/`coverLetter`/`linkedin` outputs, wired Review screen settings (`language`, `intent`, `experienceLevel`, `style`) into `useResumeStore` + `/api/resumes/[resumeId]/generate`, and replaced diagnostic `beginGeneration` lock leakage in `src/lib/system-verify.ts`.
- **Draft Persistence & Resume Loading**: Updated `/api/resumes/[resumeId]/save-edit` to support both form drafts (`ResumeFormData`) and generated outputs (`GeneratedResumeData`), normalized `GET /api/resumes/[resumeId]` responses, stabilized `useAutosave` + `ResumeForm` reset/clear behavior, and fixed `/editor/[resumeId]` + `ResumeHistory` resume hydration.
- **Payments Routing, Idempotency & PDF Export Guard**: Standardized routing on `paypal`/`lemonsqueezy` at USD $4.99, closed legacy unauthenticated mock webhook (`/api/payments/webhook` -> `410 Gone`) and mock checkout URLs, fixed provider-reference matching, implemented payment-first token issuance and `paid_export_failed` recovery, and implemented structured `ResumePdfTemplate` in `/api/resumes/export`. One-time token consumption and retry-safe atomic webhook settlement remain open (audit findings 6, 22, and 23).
- **PRD Branding, Public Pages, Support & Security Hardening**: Rebranded UI metadata/nav/footer to Frankie Resume AI, replaced subscription cards in pricing with a `$4.99 USD` one-time export price, added `/about`, `/contact`, `/api/support/report` (session-validated, rate-limited, lazy DDL), `/payment/complete`, `/payment/cancelled`, added `/contact` to middleware matcher, fixed HTML hydration bugs on `/privacy` and `/terms`, removed duplicate testimonials on landing page, fixed `firestore.rules` syntax + ownership read rule, and locked `/api/cleanup` + `/api/admin/*` fail-closed behind `CLEANUP_SECRET` and Firebase Bearer auth checked against `ADMIN_IDENTITIES`.
- **Launch SEO & SSR Deliverables**: Added `src/lib/seo.ts`, `src/app/sitemap.ts` (`/sitemap.xml`), `src/app/robots.ts` (`/robots.txt`), page-level `Metadata`/OpenGraph/Twitter cards across all public routes (`/`, `/about`, `/contact`, `/features`, `/pricing`, `/faq`, `/privacy`, `/terms`), converted `/` and `/contact` to Server Components (removing the broken `/app/dashboard` redirect), and embedded `Organization`, `WebSite`, `SoftwareApplication`, and `FAQPage` JSON-LD structured data.

### Validation Recorded

- `npm run typecheck`: **Passed** (`0` errors).
- `npm run lint` (`next lint`): **Passed** (`0` warnings or errors).
- `npx tsx --test src/lib/*.test.ts src/lib/payments/*.test.ts src/ai/flows/*.test.ts`: **26 passed, 0 failed, 1 skipped** (live Neon check skipped when `RUN_NEON_TESTS !== 'true'`).
- Node CJS/ESM `@react-pdf/renderer` smoke check: emitted valid `%PDF-` stream (`1545` bytes).
- Live HTTP dev-server checks (`:3000`): all 12 page routes (`200`), `/sitemap.xml` (`200`), `/robots.txt` (`200`), OpenGraph/Twitter/JSON-LD checks, `__gr_session` cookie provisioning, anonymous resume CRUD (`POST` -> `save-edit` draft & generated -> `GET` -> `DELETE`), support ticket submission (`201`) + 10-min rate limit (`429`), unauthenticated guard checks (`401`/`404`/`410`/`402`), and `/api/verify` (`200` healthy) all passed.

## Remaining Production Prerequisites

Before deploying to production on Netlify:

1. Provision a Neon project, configure pooled `DATABASE_URL` for runtime and a direct Neon URL for schema migrations, then apply the reviewed schema/migrations.
2. Configure production secrets in environment variables: `GEMINI_API_KEY`, `ANONYMOUS_SESSION_SECRET`, `CLEANUP_SECRET`, and `ADMIN_IDENTITIES`.
   Keep the creator identity allowlist available to the server at runtime and bind it to a verified Neon Managed Auth identity.
3. Configure payment merchant credentials and webhook secrets for `PAYPAL_*` and `LEMONSQUEEZY_*`.
4. Migrate admin sign-in and authorization to Neon Managed Auth, then remove Firebase app initialization, Firebase Auth/Storage code and dependencies, Firestore rules, and Firebase-specific configuration. X.com remains postponed.
5. Run final production verification checks against deployed environment variables:
   - Paid export & webhook settlement against PayPal/Lemon Squeezy sandbox keys.
   - Live Gemini resume generation with `GEMINI_API_KEY`.
   - `npm run build` in CI/Netlify build environment.

## Open Approvals

- Legal approval of Privacy and Terms content, retention periods, and the independent-brand statement.
- Production provider credentials and webhook configuration.
- Final creator provider identity allowlist values.
- Exact production environment variables and Netlify configuration.

## Handoff Rule

The next agent should begin with **Current Project State**, then read `BROKEN_LOGIC_AUDIT.md` and the relevant authoritative blueprint/roadmap section. Verify Git status before editing. Historical checkpoints are evidence only and must not override the current state or audit disposition. After each validated source slice, update the audit status and this handoff with the exact evidence and next safe step.
