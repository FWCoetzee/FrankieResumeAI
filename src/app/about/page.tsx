// Creator: Franklin Coetzee
// ID number: 8510305083081
// Email: salazar3593@gmail.com
// Built with AI assistance

import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { createPageMetadata } from '@/lib/seo';

export const metadata: Metadata = createPageMetadata({
  title: 'About Frankie Resume AI',
  description:
    'Learn about Frankie Resume AI, an independent privacy-first AI resume builder created by Franklin Coetzee with one-time PDF export.',
  path: '/about',
});

export default function AboutPage() {
  return (
    <div className="max-w-4xl mx-auto py-16 px-6 space-y-8 text-slate-800 leading-relaxed">
      <div className="text-center space-y-3">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">About</p>
        <h1 className="text-4xl font-bold">Built for fast, focused job applications</h1>
        <p className="text-muted-foreground max-w-2xl mx-auto">
          Frankie Resume AI is an independent AI resume builder designed by Franklin Coetzee to help job seekers craft clear, ATS-ready resumes without creating accounts or paying recurring subscriptions.
        </p>
      </div>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold">Privacy-First Architecture</h2>
        <p className="text-muted-foreground">
          You can draft, refine with AI, and preview your resume inside a temporary anonymous browser session. Drafts expire automatically after 24 hours of inactivity so your personal career history does not linger online unnecessarily.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold">Simple One-Time Export</h2>
        <p className="text-muted-foreground">
          Previewing your resume is free. Only verified PDF export carries a small one-time fee (USD $4.99 internationally via PayPal or Lemon Squeezy, or ZAR R99 in South Africa via PayFast).
        </p>
      </section>

      <div className="flex flex-wrap gap-4 pt-4">
        <Button asChild>
          <Link href="/editor/new">Open Resume Builder</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/contact">Contact Support</Link>
        </Button>
      </div>
    </div>
  );
}
