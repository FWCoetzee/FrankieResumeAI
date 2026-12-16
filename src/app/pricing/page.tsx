
import { PricingPage } from "@/components/pricing-page";
import type { Metadata } from 'next';
import { createPageMetadata } from '@/lib/seo';

export const metadata: Metadata = createPageMetadata({
  title: 'Pricing — Frankie Resume AI',
  description:
    'Build and preview resumes for free without an account. Export your PDF once for USD $4.99.',
  path: '/pricing',
});

export default function Pricing() {
  return (
    <PricingPage />
  );
}
