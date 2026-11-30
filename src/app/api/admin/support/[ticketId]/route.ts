// Creator: Franklin Coetzee
// ID number: 8510305083081
// Email: salazar3593@gmail.com
// Built with AI assistance

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { isAuthorizedAdminRequest } from '@/lib/admin-auth';
import { getDb } from '@/lib/db';
import { createTraceId, logStepCheck } from '@/lib/stage-verification';

const updateSchema = z.object({
  status: z.enum(['open', 'resolved']),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ ticketId: string }> }
) {
  const traceId = createTraceId();
  if (!(await isAuthorizedAdminRequest(request))) {
    logStepCheck('admin-support', 'auth', 'failed', { traceId, status: 404 });
    return NextResponse.json({ error: 'Not Found' }, { status: 404, headers: { 'X-Trace-Id': traceId } });
  }

  const { ticketId } = await context.params;
  if (!ticketId || ticketId.length > 128) {
    logStepCheck('admin-support', 'input-validation', 'failed', { traceId, status: 400 });
    return NextResponse.json({ error: 'Invalid ticket ID.' }, { status: 400, headers: { 'X-Trace-Id': traceId } });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    logStepCheck('admin-support', 'input-validation', 'failed', { traceId, status: 400, reason: 'invalid-json' });
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400, headers: { 'X-Trace-Id': traceId } });
  }

  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    logStepCheck('admin-support', 'input-validation', 'failed', { traceId, status: 400 });
    return NextResponse.json({ error: 'Invalid ticket status.' }, { status: 400, headers: { 'X-Trace-Id': traceId } });
  }
  logStepCheck('admin-support', 'input-validation', 'passed', { traceId, status: parsed.data.status });

  const db = await getDb();
  const updated = await db.query<{ id: string; status: string }>(
    `UPDATE public.support_tickets
     SET status = $2
     WHERE id = $1
     RETURNING id, status`,
    [ticketId, parsed.data.status]
  );

  if (!updated.rows[0]) {
    logStepCheck('admin-support', 'database-update', 'failed', { traceId, status: 404 });
    return NextResponse.json({ error: 'Ticket not found.' }, { status: 404, headers: { 'X-Trace-Id': traceId } });
  }
  logStepCheck('admin-support', 'completed', 'passed', { traceId, status: updated.rows[0].status });

  return NextResponse.json(updated.rows[0], { headers: { 'X-Trace-Id': traceId } });
}
