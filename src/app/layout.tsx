
import type {Metadata} from 'next';
import './globals.css';
import { Toaster } from '@/components/ui/toaster';
import { AppLogo } from '@/components/icons';
import { Providers } from '@/components/providers';
import Link from 'next/link';
import { getSiteUrl, SITE_NAME } from '@/lib/seo';

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'Frankie Resume AI — AI Resume Builder & PDF Export',
    template: '%s — Frankie Resume AI',
  },
  description:
    'Build and preview a tailored, ATS-friendly resume with Gemini AI without signing up. Pay once only when you export your PDF.',
  openGraph: {
    type: 'website',
    url: siteUrl,
    siteName: SITE_NAME,
    title: 'Frankie Resume AI — AI Resume Builder & PDF Export',
    description:
      'Build and preview a tailored, ATS-friendly resume with Gemini AI without signing up. Pay once only when you export your PDF.',
    locale: 'en_ZA',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Frankie Resume AI — AI Resume Builder & PDF Export',
    description:
      'Build and preview a tailored, ATS-friendly resume with Gemini AI without signing up. Pay once only when you export your PDF.',
  },
};

const organizationSchema = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      name: SITE_NAME,
      url: siteUrl,
      founder: {
        '@type': 'Person',
        name: 'Franklin Coetzee',
      },
      contactPoint: {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        url: `${siteUrl}/contact`,
      },
    },
    {
      '@type': 'WebSite',
      name: SITE_NAME,
      url: siteUrl,
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="scroll-smooth">
      <body className="font-sans antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }}
        />
        <Providers>
          <div className="relative flex min-h-screen flex-col bg-background">
            <header className="sticky top-0 z-40 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
              <div className="container mx-auto flex h-16 items-center justify-between px-4">
                <Link href="/" className="flex items-center gap-3">
                  <AppLogo className="h-8 w-8 text-primary" />
                  <span className="text-xl font-bold tracking-tight text-primary hidden sm:inline">
                    Frankie Resume AI
                  </span>
                </Link>
                
                <nav className="flex items-center gap-5 text-sm font-medium">
                  <Link href="/editor/new" className="text-foreground transition-colors hover:text-primary">Builder</Link>
                  <Link href="/features" className="hidden sm:inline text-muted-foreground transition-colors hover:text-foreground">Features</Link>
                  <Link href="/pricing" className="text-muted-foreground transition-colors hover:text-foreground">Pricing</Link>
                  <Link href="/faq" className="hidden sm:inline text-muted-foreground transition-colors hover:text-foreground">FAQ</Link>
                  <Link href="/about" className="hidden md:inline text-muted-foreground transition-colors hover:text-foreground">About</Link>
                  <Link href="/testimonials" className="hidden lg:inline text-muted-foreground transition-colors hover:text-foreground">Testimonials</Link>
                  <Link href="/contact" className="hidden md:inline text-muted-foreground transition-colors hover:text-foreground">Contact</Link>
                </nav>
              </div>
            </header>
            <main className="flex-1">
              {children}
            </main>
            <footer className="border-t bg-muted/30 py-8">
              <div className="container mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 px-4 text-sm text-muted-foreground">
                <p>Frankie Resume AI — Created by Franklin Coetzee</p>
                <nav className="flex flex-wrap items-center gap-6">
                  <Link href="/about" className="hover:text-foreground transition-colors">About</Link>
                  <Link href="/testimonials" className="hover:text-foreground transition-colors">Testimonials</Link>
                  <Link href="/contact" className="hover:text-foreground transition-colors">Contact</Link>
                  <Link href="/privacy" className="hover:text-foreground transition-colors">Privacy Policy</Link>
                  <Link href="/terms" className="hover:text-foreground transition-colors">Terms of Service</Link>
                  <Link href="/admin" className="hover:text-foreground transition-colors">Admin</Link>
                </nav>
              </div>
            </footer>
          </div>
        </Providers>
        <Toaster />
      </body>
    </html>
  );
}
