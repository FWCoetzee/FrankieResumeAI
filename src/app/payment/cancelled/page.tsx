// Creator: Franklin Coetzee
// ID number: 8510305083081
// Email: salazar3593@gmail.com
// Built with AI assistance

import Link from 'next/link';
import { XCircle } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export default async function PaymentCancelledPage({
  searchParams,
}: {
  searchParams: Promise<{ resumeId?: string }>;
}) {
  const { resumeId } = await searchParams;
  const safeResumeId = resumeId && /^\d+$/.test(resumeId) && Number(resumeId) > 0 ? resumeId : null;
  const builderHref = safeResumeId ? `/editor/${safeResumeId}` : '/editor/new';

  return (
    <div className="max-w-lg mx-auto py-16 px-6">
      <Card>
        <CardHeader className="text-center">
          <XCircle className="h-12 w-12 text-amber-600 mx-auto mb-2" />
          <CardTitle>Payment Cancelled</CardTitle>
          <CardDescription>
            No charge was completed. Your resume draft remains available in your current session so you can keep editing or try checkout again.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col sm:flex-row gap-3 justify-center">
          <Button asChild>
            <Link href={builderHref}>Back to Builder</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/contact">Need Help?</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
