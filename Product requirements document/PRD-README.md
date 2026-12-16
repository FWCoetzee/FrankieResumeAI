# Frankie Resume AI: Product Requirements Document

Welcome to the FrankieResumeAI PRD! This document is organized into focused sections for easy reference and management.

## 📋 Document Structure

- **[EXECUTIVE_SUMMARY.md](EXECUTIVE_SUMMARY.md)** - Project overview, context, and strategic position
- **[SYSTEM_ARCHITECTURE.md](SYSTEM_ARCHITECTURE.md)** - System design, security, data flow, and implementation boundaries
- **[UI_UX_BLUEPRINT.md](UI_UX_BLUEPRINT.md)** - Shared page backgrounds, landing-page content structure, text contrast, and UX acceptance checks
- **[SEO_SPECIFICATION.md](SEO_SPECIFICATION.md)** - Search, metadata, and public-page requirements
- **[IMPLEMENTATION_HANDOFF.md](IMPLEMENTATION_HANDOFF.md)** - Current implementation status, verified checks, blockers, and safe takeover instructions
- **[BROKEN_LOGIC_AUDIT.md](BROKEN_LOGIC_AUDIT.md)** - Prioritized implementation gaps and blueprint inconsistencies to fix
- **[SDLC_BLUEPRINT/](SDLC_BLUEPRINT/)** - Lifecycle phases, quality gates, implementation roadmap, release governance, and required development evidence

## 🚀 Quick Facts

- **Product:** AI-powered resume builder with payment-gated PDF export
- **Public name:** Frankie Resume AI
- **Timeline:** 6-month MVP
- **Developer:** Solo (FWCoetzee) with AI assistance
- **Creator:** Franklin Coetzee, with AI assistance
- **Source attribution:** Credit Franklin Coetzee and AI assistance without personal identity numbers, private contact information, or other sensitive identifiers.
- **Architecture:** Next.js 15 + Neon Postgres + Neon Managed Auth (creator admin only) + Genkit with Google Gemini
- **Hosting:** Netlify only
- **Access model:** Visitors build with Gemini and preview the resume/CV anonymously without user accounts or subscription sign-up; PDF download requires verified payment.
- **Payment providers:** PayPal and Lemon Squeezy
- **Recommended launch price:** USD $4.99, charged once per PDF export.
- **Payment routing:** PayPal is primary and Lemon Squeezy is the alternative.
- **Preview notice:** The preview page displays a visible AI rate-limit notice explaining that limits protect the service from malicious users and automated bots, with a link to report an incorrect limit.
- **Admin dashboard:** A creator-only dashboard for Franklin Coetzee, targeted for Google and GitHub through Neon Managed Auth and protected by server-side authorization. X.com is deferred pending a Neon-compatible design.
- **Accounts:** No public user accounts or end-user login; only Franklin Coetzee has an authenticated admin account.
- **Target:** Primarily global B2B, with B2C available as a secondary channel; South African niche focus
- **MVP scope:** One anonymous resume session per visitor for both B2B and B2C; organization accounts, team workspaces, bulk generation, and enterprise billing are out of scope until a later phase.
- **Public pages:** About and Contact pages describing the site, its creator, supported workflow, and issue-reporting options
- **Compliance pages:** Privacy and Terms pages are required before launch.
- **Lifecycle documentation:** Development must be recorded across initiation, requirements, architecture, implementation, verification, release, and operations. Every significant feature or fix must retain a traceable requirement or decision, implementation evidence, validation result, and release or follow-up note.

## 📌 Getting Started

Start with the **EXECUTIVE_SUMMARY** to understand the project context and strategic position, then review **SYSTEM_ARCHITECTURE** for implementation requirements and **SEO_SPECIFICATION** for public-page and search requirements.

## Decisions Required Before Implementation

- Confirm the recommended launch price of USD $4.99.
- Confirm production Neon project, pooled `DATABASE_URL`, direct migration URL, Neon Managed Auth availability, and Google/GitHub OAuth configuration.
- Resolve whether X.com admin login is deferred or will use a separately reviewed Neon-compatible session flow; Firebase must not be reintroduced as a fallback.
- Approve the Privacy and Terms content, retention periods, and independent-brand statement with appropriate legal guidance.
- Keep the source repository private permanently. Never commit API keys, OAuth secrets, payment credentials, or other secrets; store them only in secure Netlify and Neon environment configuration.
