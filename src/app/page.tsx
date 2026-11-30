// Creator: Franklin Coetzee
// ID number: 8510305083081
// Email: salazar3593@gmail.com
// Built with AI assistance

import type { Metadata } from 'next';
import { LandingPage } from '@/components/landing-page';
import { createPageMetadata, getSiteUrl, SITE_NAME } from '@/lib/seo';

export const metadata: Metadata = createPageMetadata({
  title: 'Frankie Resume AI — AI Resume Builder & PDF Export',
  description:
    'Create and preview a tailored, ATS-friendly resume in minutes without creating an account. Export your final PDF with a one-time payment.',
  path: '/',
});

export default function Home() {
  const siteUrl = getSiteUrl();
  const productSchema = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: SITE_NAME,
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'All',
    url: siteUrl,
    description:
      'AI-powered resume builder with free live preview and one-time paid PDF export tailored for South African and international job seekers.',
    offers: [
      {
        '@type': 'Offer',
        name: 'International One-Time PDF Export',
        price: '4.99',
        priceCurrency: 'USD',
      },
      {
        '@type': 'Offer',
        name: 'South Africa One-Time PDF Export',
        price: '99.00',
        priceCurrency: 'ZAR',
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema) }}
      />
      <LandingPage />
    </>
  );
}
