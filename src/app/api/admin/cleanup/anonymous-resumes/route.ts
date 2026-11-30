// Creator: Franklin Coetzee
// ID number: 8510305083081
// Email: salazar3593@gmail.com
// Built with AI assistance

import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { deleteExpiredResumes } from '@/lib/resume-owner';
import { deleteExpiredUsageRecords } from '@/lib/abuse-limit';
import { deleteExpiredSupportTickets } from '@/lib/db-cleanup';
import { isAuthorizedAdminRequest } from '@/lib/admin-auth';
import { createTraceId, logStepCheck } from '@/lib/stage-verification';

export async function POST(request: Request) {
  const traceId = createTraceId();
  const expectedSecret = process.env.CLEANUP_SECRET;
  const providedSecret = request.headers.get('x-cleanup-secret');
  const hasValidSecret = Boolean(expectedSecret && providedSecret === expectedSecret);
  const isAdmin = hasValidSecret ? true : await isAuthorizedAdminRequest(request);

  if (!isAdmin) {
    logStepCheck('admin-cleanup', 'auth', 'failed', { traceId, status: 404 });
    return NextResponse.json({ error: 'Not Found' }, { status: 404, headers: { 'X-Trace-Id': traceId } });
  }
  logStepCheck('admin-cleanup', 'auth', 'passed', { traceId });

  const db = await getDb();
  const deletedResumeCount = await deleteExpiredResumes(db);
  const deletedUsageRecordCount = await deleteExpiredUsageRecords(db);
  const deletedSupportTicketCount = await deleteExpiredSupportTickets(db);

  logStepCheck('admin-cleanup', 'completed', 'passed', {
    traceId,
    count: deletedResumeCount + deletedUsageRecordCount + deletedSupportTicketCount,
  });

  return NextResponse.json({
    deletedResumeCount,
    deletedUsageRecordCount,
    deletedSupportTicketCount,
  }, { headers: { 'X-Trace-Id': traceId } });
}
