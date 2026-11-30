// Creator: Franklin Coetzee
// ID number: 8510305083081
// Email: salazar3593@gmail.com
// Built with AI assistance

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAnonymousOwnerHashFromRequest } from '@/lib/anonymous-session';
import { getDb } from '@/lib/db';
import { issuePaidDownloadToken } from '@/lib/payments/store';
import { verifyOwnedActiveResume } from '@/lib/resume-owner';
import { createTraceId, logStepCheck } from '@/lib/stage-verification';

const querySchema = z.object({
  resumeId: z.coerce.number().int().positive(),
});

export async function GET(request: Request) {
  const traceId = createTraceId();
  const ownerHash = getAnonymousOwnerHashFromRequest(request);
  if (!ownerHash) {
    logStepCheck('payment-status', 'session', 'failed', { traceId, status: 401 });
    return NextResponse.json({ error: 'Anonymous session required.' }, { status: 401, headers: { 'X-Trace-Id': traceId } });
  }

  const { searchParams } = new URL(request.url);
  const parsed = querySchema.safeParse({ resumeId: searchParams.get('resumeId') });
  if (!parsed.success) {
    logStepCheck('payment-status', 'input-validation', 'failed', { traceId, status: 400 });
    return NextResponse.json({ error: 'Valid resumeId is required.' }, { status: 400, headers: { 'X-Trace-Id': traceId } });
  }
  const resumeId = parsed.data.resumeId;

  const db = await getDb();
  if (!(await verifyOwnedActiveResume(db, resumeId, ownerHash))) {
    logStepCheck('payment-status', 'ownership', 'failed', { traceId, resumeId, status: 403 });
    return NextResponse.json({ error: 'You do not own this resume.' }, { status: 403, headers: { 'X-Trace-Id': traceId } });
  }
  logStepCheck('payment-status', 'ownership', 'passed', { traceId, resumeId });

  const paid = await issuePaidDownloadToken(db, resumeId, ownerHash);
  if (paid) {
    logStepCheck('payment-status', 'completed', 'passed', {
      traceId,
      resumeId,
      transactionId: paid.transaction.id,
      status: paid.transaction.status,
    });
    return NextResponse.json({
      paid: true,
      status: paid.transaction.status,
      provider: paid.transaction.provider,
      amount: Number(paid.transaction.amount),
      currency: paid.transaction.currency,
      downloadUrl: `/api/resumes/export?token=${encodeURIComponent(paid.downloadToken)}`,
    }, { headers: { 'X-Trace-Id': traceId } });
  }

  const latest = await db.query<{ status: string; provider: string }>(
    `SELECT status, provider
     FROM public.payment_transactions
     WHERE resume_id = $1 AND owner_hash = $2
     ORDER BY updated_at DESC
     LIMIT 1`,
    [resumeId, ownerHash]
  );

  const currentStatus = latest.rows[0]?.status ?? 'none';
  logStepCheck('payment-status', 'completed', 'passed', {
    traceId,
    resumeId,
    status: currentStatus,
  });

  return NextResponse.json({
    paid: false,
    status: currentStatus,
    provider: latest.rows[0]?.provider ?? null,
  }, { headers: { 'X-Trace-Id': traceId } });
}
