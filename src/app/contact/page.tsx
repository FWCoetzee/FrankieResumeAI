// Creator: Franklin Coetzee
// ID number: 8510305083081
// Email: salazar3593@gmail.com
// Built with AI assistance

import type { Metadata } from 'next';
import { ContactForm } from '@/components/contact-form';
import { createPageMetadata } from '@/lib/seo';

export const metadata: Metadata = createPageMetadata({
  title: 'Contact Frankie Resume AI',
  description:
    'Get help with PDF exports, payment confirmations, or AI generation limits from Franklin Coetzee and Frankie Resume AI support.',
  path: '/contact',
});

export default function ContactPage() {
  return (
    <div className="max-w-2xl mx-auto py-16 px-6 space-y-8">
      <div className="text-center space-y-3">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">Contact &amp; Support</p>
        <h1 className="text-4xl font-bold">Need help with an export or rate limit?</h1>
        <p className="text-muted-foreground">
          Submit an issue report tied to your current session or email Franklin Coetzee directly at{' '}
          <a href="mailto:salazar3593@gmail.com" className="underline text-primary">
            salazar3593@gmail.com
          </a>.
        </p>
      </div>

      <ContactForm />
    </div>
  );
}
