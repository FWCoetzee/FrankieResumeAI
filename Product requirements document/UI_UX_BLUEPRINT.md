# Frankie Resume AI — UI and UX Blueprint

## Purpose

Define the shared visual and interaction requirements for every Frankie Resume AI page. This document is the source of truth for page backgrounds, readable text, and consistent page treatment.

## Background Assets

The source image files are in the repository-root `Background/` directory:

- `Background/Preview.jpeg` — default site background.
- `Background/Downloadpdf.jpeg` — payment, PDF download, and admin background.

The assets must be served by the deployed Next.js application. Use the existing files through the supported static-asset pipeline; if the framework requires a public asset location, expose these images there without changing their filenames.

## Page-to-Background Mapping

### Default: `Preview.jpeg`

Use `Background/Preview.jpeg` on every page unless it is explicitly listed in the override group below. This includes:

- Landing and marketing pages
- Resume builder, review, and resume preview pages
- About, Contact, Privacy, and Terms pages
- Pricing, FAQ, and other informational pages
- Any future public page that is not a payment, PDF download, or admin page

### Override: `Downloadpdf.jpeg`

Use `Background/Downloadpdf.jpeg` only on:

- Payment selection, checkout handoff, payment return, and payment status pages
- PDF download and export status/recovery pages
- The creator-only admin dashboard and its admin-only pages

Do not use `Downloadpdf.jpeg` as the landing-page background or as a general default.

## Visual Design Requirements

- The selected image must remain visibly recognizable across the full page background. Use responsive cover sizing and sensible positioning without distorting the image.
- Remove the plain white/light-gray page canvas as the dominant background. Global page wrappers, headers, footers, and content sections must not use opaque white fills that hide the selected background.
- Content cards, forms, navigation, and dialogs may use translucent or softly tinted surfaces where needed for readability, but these surfaces must preserve the background's visibility.
- Choose foreground, muted, link, and action colors that complement the active image. Do not assume the same text color works on both assets.
- Keep all text and controls accessible against the image and any translucent surfaces. Verify contrast at the rendered locations; use a restrained overlay or local surface treatment when needed rather than obscuring the entire background.
- Keep the resume document itself visually distinct from the site background so users can clearly inspect the printable resume preview.
- Apply the same rules at mobile, tablet, and desktop breakpoints and avoid fixed-background behavior that causes mobile scrolling or performance issues.

## UX and Implementation Requirements

- Apply the background selection consistently through shared layout or route-group styling, not duplicated one-off styles on individual pages.
- Make the payment/PDF/admin override explicit and auditable so newly added routes receive the correct background.
- Preserve clear hierarchy and readable calls to action; background artwork must not compete with form entry, payment confirmation, error recovery, or admin controls.
- Respect reduced-motion and data-saving preferences; background images must not be animated.
- Optimize image delivery for page performance and provide a non-breaking fallback color while the image loads or if it fails.

## Landing Page Content Structure

- Keep the landing page focused on a concise product introduction and primary resume-builder call to action.
- Do not repeat detailed content that has a dedicated page linked from the landing page. This includes feature descriptions, pricing details, FAQ answers, and About content.
- Link users to the dedicated Features, Pricing, FAQ, and About pages rather than duplicating their sections on the landing page.
- Keep testimonials off the landing page. Present the existing testimonial content on a dedicated `/testimonials` page and link to that page from the landing page and site navigation.
- Treat testimonials as user-attributed claims: verify permission and authenticity before publishing them publicly.
- Preserve the shared background mapping: the landing page and testimonials page use `Preview.jpeg`.

## Acceptance Checks

- [ ] Every public, builder, resume, and informational page uses `Preview.jpeg`.
- [ ] Only payment, PDF download/export, and creator-admin pages use `Downloadpdf.jpeg`.
- [ ] Neither image is stretched or hidden behind opaque white page-level surfaces.
- [ ] Text, links, controls, cards, and navigation remain readable and accessible over both backgrounds.
- [ ] Resume preview content remains clearly distinguishable from the site background.
- [ ] Background selection is consistent at mobile, tablet, and desktop sizes.
- [ ] Both images are delivered successfully by the production build/deployment.
- [ ] Landing page contains a concise product summary and clear builder CTA without duplicating dedicated Features, Pricing, FAQ, or About content.
- [ ] Existing testimonials appear on `/testimonials`, linked from the landing page and site navigation.
- [ ] Testimonials are verified and approved for publication.
