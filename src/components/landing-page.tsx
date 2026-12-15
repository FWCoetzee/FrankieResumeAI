"use client";

import { Button } from "@/components/ui/button";
import Link from 'next/link';

export function LandingPage() {
    return (
        <div className="flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center px-6 py-20 text-center">
            <section className="mx-auto w-full max-w-4xl space-y-8 rounded-3xl border border-white/30 bg-slate-950/45 px-6 py-16 text-white shadow-xl backdrop-blur-md md:px-12 md:py-24">
                <p className="text-sm font-semibold uppercase tracking-[0.2em] text-white/80">
                    Frankie Resume AI
                </p>
                <h1 className="text-4xl font-bold tracking-tight md:text-6xl">
                    Build a stronger resume with AI
                </h1>
                <p className="mx-auto max-w-2xl text-lg text-white/85 md:text-xl">
                    Create and preview your resume anonymously. Pay only when you are ready to export a PDF.
                </p>
                <div className="flex flex-wrap justify-center gap-4">
                    <Button asChild size="lg">
                        <Link href="/editor/new">Start building</Link>
                    </Button>
                    <Button asChild size="lg" variant="outline" className="border-white/70 bg-white/10 text-white hover:bg-white/20 hover:text-white">
                        <Link href="/features">Explore features</Link>
                    </Button>
                </div>
                <nav aria-label="Explore Frankie Resume AI" className="flex flex-wrap justify-center gap-x-6 gap-y-3 pt-4 text-sm font-medium text-white/85">
                    <Link className="underline-offset-4 hover:text-white hover:underline" href="/pricing">Pricing</Link>
                    <Link className="underline-offset-4 hover:text-white hover:underline" href="/faq">FAQ</Link>
                    <Link className="underline-offset-4 hover:text-white hover:underline" href="/about">About</Link>
                    <Link className="underline-offset-4 hover:text-white hover:underline" href="/testimonials">Testimonials</Link>
                </nav>
            </section>
        </div>
    );
}