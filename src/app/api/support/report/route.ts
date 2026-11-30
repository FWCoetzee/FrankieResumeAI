// Creator: Franklin Coetzee
// ID number: 8510305083081
// Email: salazar3593@gmail.com
// Built with AI assistance

import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAnonymousOwnerHashFromRequest } from '@/lib/anonymous-session';
import { getDb } from '@/lib/db';
import { createTraceId, logStepCheck } from '@/lib/stage-verification';

const reportSchema = z.object({
  resumeId: z.coerce.number().int().positive().optional(),
  transactionId: z.string().max(120).optional(),
  errorCode: z.string().max(100).optional(),
  email: z.string().email().max(320).optional().or(z.literal('')),
  description: z.string().min(10, 'Please provide at least 10 characters describing the issue.').max(2000),
});

export async function POST(request: Request) {
  const traceId = createTraceId();
  const ownerHash = getAnonymousOwnerHashFromRequest(request);
  if (!ownerHash) {
    logStepCheck('support-report', 'session', 'failed', { traceId, status: 401 });
    return NextResponse.json({ error: 'Anonymous session required to submit a support report.' }, { status: 401, headers: { 'X-Trace-Id': traceId } });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    logStepCheck('support-report', 'input-validation', 'failed', { traceId, status: 400, reason: 'invalid-json' });
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400, headers: { 'X-Trace-Id': traceId } });
  }

  const parsed = reportSchema.safeParse(body);
  if (!parsed.success) {
    logStepCheck('support-report', 'input-validation', 'failed', { traceId, status: 400 });
    return NextResponse.json(
      { error: parsed.error.errors[0]?.message || 'Invalid support report.' },
      { status: 400, headers: { 'X-Trace-Id': traceId } }
    );
  }
  logStepCheck('support-report', 'input-validation', 'passed', { traceId, resumeId: parsed.data.resumeId });

  const db = await getDb();

  const queryRecentTicket = () =>
    db.query(
      `SELECT id FROM public.support_tickets
       WHERE owner_hash = $1
         AND created_at > NOW() - INTERVAL '10 minutes'
       LIMIT 1`,
      [ownerHash]
    );

  let recentCheck;
  try {
    recentCheck = await queryRecentTicket();
  } catch (err: unknown) {
    const code = typeof err === 'object' && err !== null && 'code' in err ? (err as { code?: string }).code : undefined;
    if (code !== '42P01') {
      throw err;
    }
    await db.query(`
      CREATE TABLE IF NOT EXISTS public.support_tickets (
        id TEXT PRIMARY KEY,
        owner_hash TEXT NOT NULL,
        resume_id BIGINT,
        transaction_id TEXT,
        error_code TEXT,
        email TEXT,
        description TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'open',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    recentCheck = await queryRecentTicket();
  }

  if (recentCheck.rows.length > 0) {
    logStepCheck('support-report', 'rate-limit', 'failed', { traceId, status: 429 });
    return NextResponse.json(
      { error: 'Please wait a few minutes before submitting another report.' },
      { status: 429, headers: { 'X-Trace-Id': traceId } }
    );
  }
  logStepCheck('support-report', 'rate-limit', 'passed', { traceId });

  const ticketId = randomUUID();
  await db.query(
    `INSERT INTO public.support_tickets
      (id, owner_hash, resume_id, transaction_id, error_code, email, description)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      ticketId,
      ownerHash,
      parsed.data.resumeId ?? null,
      parsed.data.transactionId ?? null,
      parsed.data.errorCode ?? null,
      parsed.data.email || null,
      parsed.data.description,
    ]
  );
  logStepCheck('support-report', 'completed', 'passed', { traceId, resumeId: parsed.data.resumeId, status: 201 });

  return NextResponse.json({ ticketId, status: 'open' }, { status: 201, headers: { 'X-Trace-Id': traceId } });
}
