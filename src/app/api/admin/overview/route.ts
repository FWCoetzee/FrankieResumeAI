// Creator: Franklin Coetzee
// ID number: 8510305083081
// Email: salazar3593@gmail.com
// Built with AI assistance

import { NextResponse } from 'next/server';
import { isAuthorizedAdminRequest } from '@/lib/admin-auth';
import { getDb } from '@/lib/db';
import { createTraceId, logStepCheck } from '@/lib/stage-verification';

interface SupportTicketRow {
  id: string;
  resume_id: string | null;
  transaction_id: string | null;
  error_code: string | null;
  email: string | null;
  description: string;
  status: string;
  created_at: string;
}

interface PaymentSummaryRow {
  status: string;
  currency: string;
  count: number;
  total_amount: string;
}

interface RecentPaymentRow {
  id: string;
  resume_id: string;
  provider: string;
  status: string;
  amount: string;
  currency: string;
  updated_at: string;
}

export async function GET(request: Request) {
  const traceId = createTraceId();
  if (!(await isAuthorizedAdminRequest(request))) {
    logStepCheck('admin-overview', 'auth', 'failed', { traceId, status: 404 });
    return NextResponse.json({ error: 'Not Found' }, { status: 404, headers: { 'X-Trace-Id': traceId } });
  }
  logStepCheck('admin-overview', 'auth', 'passed', { traceId });

  const db = await getDb();
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const configuredCap = Number.parseInt(process.env.GEMINI_MONTHLY_REQUEST_CAP ?? '30', 10);
  const monthlyCap = Number.isFinite(configuredCap) && configuredCap > 0 ? configuredCap : 30;

  const [usageRes, locksRes, activeResumesRes, paymentSummaryRes, recentPaymentsRes] = await Promise.all([
    db.query<{ total: number; completed: number }>(
      `SELECT
         COALESCE(SUM(CASE WHEN status IN ('accepted', 'completed') THEN 1 ELSE 0 END), 0)::int AS total,
         COALESCE(SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END), 0)::int AS completed
       FROM public.ai_usage_events
       WHERE created_at >= $1`,
      [monthStart]
    ),
    db.query<{ count: number }>(
      `SELECT COUNT(*)::int AS count
       FROM public.ai_usage_records
       WHERE generating_since IS NOT NULL
         AND generating_since > NOW() - INTERVAL '5 minutes'`
    ),
    db.query<{ count: number }>(
      `SELECT COUNT(*)::int AS count
       FROM public.resumes
       WHERE is_deleted = FALSE
         AND expires_at > NOW()`
    ),
    db.query<PaymentSummaryRow>(
      `SELECT status, currency, COUNT(*)::int AS count, COALESCE(SUM(amount), 0)::text AS total_amount
       FROM public.payment_transactions
       GROUP BY status, currency`
    ),
    db.query<RecentPaymentRow>(
      `SELECT id, resume_id, provider, status, amount::text AS amount, currency, updated_at
       FROM public.payment_transactions
       ORDER BY updated_at DESC
       LIMIT 15`
    ),
  ]);
  logStepCheck('admin-overview', 'database-metrics', 'passed', { traceId });

  let tickets: SupportTicketRow[] = [];
  try {
    const ticketsRes = await db.query<SupportTicketRow>(
      `SELECT id, resume_id, transaction_id, error_code, email, description, status, created_at
       FROM public.support_tickets
       ORDER BY (CASE WHEN status = 'open' THEN 0 ELSE 1 END), created_at DESC
       LIMIT 25`
    );
    tickets = ticketsRes.rows;
  } catch (error: unknown) {
    const code = typeof error === 'object' && error !== null && 'code' in error
      ? (error as { code?: string }).code
      : undefined;
    if (code !== '42P01') {
      throw error;
    }
  }

  const paidStatuses = new Set(['paid', 'exported', 'paid_export_failed']);
  const revenueByCurrency = { USD: 0, ZAR: 0 };
  const countsByStatus: Record<string, number> = {};

  for (const row of paymentSummaryRes.rows) {
    countsByStatus[row.status] = (countsByStatus[row.status] ?? 0) + Number(row.count);
    if (paidStatuses.has(row.status) && (row.currency === 'USD' || row.currency === 'ZAR')) {
      revenueByCurrency[row.currency] += Number(row.total_amount);
    }
  }

  logStepCheck('admin-overview', 'completed', 'passed', { traceId, count: tickets.length });

  return NextResponse.json({
    ai: {
      monthlyUsed: Number(usageRes.rows[0]?.total ?? 0),
      monthlyCompleted: Number(usageRes.rows[0]?.completed ?? 0),
      monthlyCap,
      activeLocks: Number(locksRes.rows[0]?.count ?? 0),
      activeResumes: Number(activeResumesRes.rows[0]?.count ?? 0),
    },
    payments: {
      countsByStatus,
      revenueByCurrency,
      recent: recentPaymentsRes.rows.map((row) => ({
        id: row.id,
        resumeId: Number(row.resume_id),
        provider: row.provider,
        status: row.status,
        amount: Number(row.amount),
        currency: row.currency,
        updatedAt: row.updated_at,
      })),
    },
    supportTickets: tickets.map((ticket) => ({
      id: ticket.id,
      resumeId: ticket.resume_id ? Number(ticket.resume_id) : null,
      transactionId: ticket.transaction_id,
      errorCode: ticket.error_code,
      email: ticket.email,
      description: ticket.description,
      status: ticket.status,
      createdAt: ticket.created_at,
    })),
  }, { headers: { 'X-Trace-Id': traceId } });
}
