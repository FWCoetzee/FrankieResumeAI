/**
 * Created by Franklin Coetzee with AI assistance.
 */

import type { Metadata } from 'next';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { createPageMetadata } from '@/lib/seo';

export const metadata: Metadata = createPageMetadata({
  title: 'Testimonials — Frankie Resume AI',
  description: 'Read feedback about using Frankie Resume AI to prepare job applications.',
  path: '/testimonials',
});

const testimonials = [
  {
    quote: 'This tool is a game-changer. I spent weeks trying to write my resume and got a polished, professional version in five minutes. I got three interview calls the first week I used it.',
    name: 'Thabo Ndlovu',
    role: 'Senior Software Engineer',
  },
  {
    quote: 'As a recent graduate, I had no idea where to start. The AI Resume Builder helped me frame my internship experience in a way that sounded so much more professional. It gave me the confidence to apply for my dream job.',
    name: 'Anika Patel',
    role: 'Junior Graphic Designer',
  },
  {
    quote: 'The ability to create tailored resumes for each application is incredible. It used to take me hours, but now it takes seconds.',
    name: 'Chris van der Merwe',
    role: 'Project Manager',
  },
];

export default function TestimonialsPage() {
  return (
    <main className="mx-auto max-w-6xl space-y-10 px-6 py-16">
      <header className="space-y-3 text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">Testimonials</p>
        <h1 className="text-4xl font-bold">Stories from resume builders</h1>
        <p className="mx-auto max-w-2xl text-muted-foreground">
          See how job seekers describe their experience preparing resumes with Frankie Resume AI.
        </p>
      </header>
      <div className="grid gap-6 lg:grid-cols-3">
        {testimonials.map((testimonial) => (
          <Card key={testimonial.name} className="border-white/30 bg-white/80 shadow-lg backdrop-blur">
            <CardContent className="pt-6">
              <p className="italic">&ldquo;{testimonial.quote}&rdquo;</p>
            </CardContent>
            <CardFooter className="flex flex-col items-start">
              <p className="font-semibold">{testimonial.name}</p>
              <p className="text-sm text-muted-foreground">{testimonial.role}</p>
            </CardFooter>
          </Card>
        ))}
      </div>
    </main>
  );
}
