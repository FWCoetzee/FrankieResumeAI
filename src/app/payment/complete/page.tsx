// Creator: Franklin Coetzee
// ID number: 8510305083081
// Email: salazar3593@gmail.com
// Built with AI assistance

'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, Clock, Download, RefreshCw } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { authFetch } from '@/lib/auth-fetch';

interface PaymentStatusResponse {
  paid?: boolean;
  status?: string;
  provider?: string | null;
  amount?: number;
  currency?: string;
  downloadUrl?: string;
}

function PaymentCompleteContent() {
  const searchParams = useSearchParams();
  const rawResumeId = searchParams.get('resumeId') ?? '';
  const safeResumeId = /^\d+$/.test(rawResumeId) && Number(rawResumeId) > 0 ? rawResumeId : null;
  const builderHref = safeResumeId ? `/editor/${safeResumeId}` : '/editor/new';

  const [checking, setChecking] = useState(Boolean(safeResumeId));
  const [statusData, setStatusData] = useState<PaymentStatusResponse | null>(null);

  const checkStatus = useCallback(async () => {
    if (!safeResumeId) return false;
    setChecking(true);
    try {
      const response = await authFetch(`/api/payments/status?resumeId=${encodeURIComponent(safeResumeId)}`);
      if (!response.ok) {
        setStatusData(null);
        return false;
      }
      const data = (await response.json()) as PaymentStatusResponse;
      setStatusData(data);
      return Boolean(data.paid);
    } catch {
      return false;
    } finally {
      setChecking(false);
    }
  }, [safeResumeId]);

  useEffect(() => {
    if (!safeResumeId) return;
    let cancelled = false;
    let attempts = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const poll = async () => {
      const isPaid = await checkStatus();
      if (cancelled || isPaid || attempts >= 4) return;
      attempts += 1;
      timer = setTimeout(poll, 3000);
    };

    poll();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [safeResumeId, checkStatus]);

  const safeDownloadUrl =
    statusData?.paid &&
    typeof statusData.downloadUrl === 'string' &&
    statusData.downloadUrl.startsWith('/api/resumes/export?token=')
      ? statusData.downloadUrl
      : null;

  return (
    <div className="max-w-lg mx-auto py-16 px-6">
      <Card>
        <CardHeader className="text-center">
          {safeDownloadUrl ? (
            <CheckCircle2 className="h-12 w-12 text-green-600 mx-auto mb-2" />
          ) : (
            <Clock className="h-12 w-12 text-primary mx-auto mb-2" />
          )}
          <CardTitle>
            {safeDownloadUrl ? 'Payment Verified' : 'Payment Submitted'}
          </CardTitle>
          <CardDescription>
            {safeDownloadUrl
              ? 'Your payment is confirmed. You can download your PDF now or return to your resume.'
              : 'Once the payment provider confirms the transaction, you can download your PDF directly without paying again.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {safeDownloadUrl && (
            <Button asChild className="w-full">
              <a href={safeDownloadUrl}>
                <Download className="mr-2 h-4 w-4" />
                Download Verified PDF
              </a>
            </Button>
          )}
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            {safeResumeId && !safeDownloadUrl && (
              <Button variant="secondary" onClick={checkStatus} disabled={checking}>
                <RefreshCw className={`mr-2 h-4 w-4 ${checking ? 'animate-spin' : ''}`} />
                {checking ? 'Checking...' : 'Check Payment Status'}
              </Button>
            )}
            <Button asChild variant={safeDownloadUrl ? 'outline' : 'default'}>
              <Link href={builderHref}>Return to Builder</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/contact">Report Export Issue</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function PaymentCompletePage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-lg mx-auto py-16 px-6 text-center text-sm text-muted-foreground">
          Loading payment confirmation...
        </div>
      }
    >
      <PaymentCompleteContent />
    </Suspense>
  );
}
