// Creator: Franklin Coetzee
// ID number: 8510305083081
// Email: salazar3593@gmail.com
// Built with AI assistance

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Check } from 'lucide-react';

const options = [
  {
    name: 'Build & Preview',
    price: 'Free',
    subtitle: 'No account required',
    description: 'Draft your career details, generate AI improvements, and preview your layout before paying.',
    features: [
      'Anonymous temporary session',
      'ATS-friendly AI resume rewrite',
      'Live preview & section refinement',
    ],
    cta: 'Start Building Free',
  },
  {
    name: 'International PDF Export',
    price: '$4.99 USD',
    subtitle: 'One-time per PDF export',
    description: 'Unlock your clean, printable PDF resume using PayPal or Lemon Squeezy.',
    features: [
      'No recurring subscription',
      'Instant verified download token',
      'Safe retry if export is interrupted',
    ],
    cta: 'Build & Export ($4.99)',
  },
  {
    name: 'South Africa PDF Export',
    price: 'R99 ZAR',
    subtitle: 'One-time per PDF export',
    description: 'Local South African pricing processed securely through PayFast.',
    features: [
      'No recurring subscription',
      'All 11 South African languages supported',
      'Instant verified download token',
    ],
    cta: 'Build & Export (R99)',
  },
];

export function PricingPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-12">
      <div className="text-center space-y-3">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">Pricing</p>
        <h1 className="text-4xl font-bold">Pay only when you export your PDF</h1>
        <p className="text-muted-foreground max-w-2xl mx-auto">
          No accounts and no monthly subscriptions. Build and preview your resume free, then unlock your final PDF with a single payment.
        </p>
      </div>
      <div className="grid gap-6 md:grid-cols-3">
        {options.map((option) => (
          <Card key={option.name} className="flex h-full flex-col">
            <CardHeader>
              <CardTitle>{option.name}</CardTitle>
              <CardDescription>{option.description}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div>
                  <div className="text-3xl font-bold">{option.price}</div>
                  <p className="text-xs text-muted-foreground mt-1">{option.subtitle}</p>
                </div>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  {option.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2">
                      <Check className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Button asChild className="w-full">
                <Link href="/editor/new">{option.cta}</Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
