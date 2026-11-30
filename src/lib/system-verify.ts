
import { getDb } from '@/lib/db';
import { getAnonymousOwnerHashFromRequest } from '@/lib/anonymous-session';
import { getPaymentProvider } from '@/lib/payments/factory';
import { hasConfiguredAdminAllowlist } from '@/lib/admin-auth';

/**
 * SystemVerify provides diagnostic checks to verify the health and
 * readiness of all implementation phases (Phases 1-5) without exposing secrets.
 */
export async function runSystemVerification(request: Request) {
  const results: Record<string, { status: 'PASS' | 'FAIL' | 'WARN' | 'SKIP'; details: string }> = {
    phase1_anonymous_core: { status: 'SKIP', details: 'pending' },
    phase2_anti_abuse: { status: 'SKIP', details: 'pending' },
    phase3_ai_engine: { status: 'SKIP', details: 'pending' },
    phase4_payments_and_pdf: { status: 'SKIP', details: 'pending' },
    phase5_admin_and_support: { status: 'SKIP', details: 'pending' },
  };

  try {
    const ownerHash = getAnonymousOwnerHashFromRequest(request);
    const db = await getDb();

    // --- Phase 1: Anonymous Core ---
    if (!ownerHash) {
      results.phase1_anonymous_core = { status: 'WARN', details: 'No anonymous session cookie or header on admin request.' };
    } else {
      const res = await db.query('SELECT count(*) FROM resumes WHERE owner_hash = $1', [ownerHash]);
      results.phase1_anonymous_core = {
        status: 'PASS',
        details: `Session active. Found ${res.rows[0].count} resumes for this session.`,
      };
    }

    // --- Phase 2: Anti-Abuse ---
    const { createEnforcementKey, beginGeneration, finishGeneration } = await import('@/lib/abuse-limit');
    if (ownerHash) {
      const key = createEnforcementKey(ownerHash, '127.0.0.1', 'verify-probe');
      const limit = await beginGeneration(db, key);
      if (limit.allowed) {
        await finishGeneration(db, key, limit.requestId, false);
      }
      results.phase2_anti_abuse = {
        status: 'PASS',
        details: `Rate limit check functional. Allowed: ${limit.allowed}.`,
      };
    } else {
      const usageCount = await db.query('SELECT count(*) FROM public.ai_usage_events');
      results.phase2_anti_abuse = {
        status: 'PASS',
        details: `Usage tables reachable. Total events: ${usageCount.rows[0].count}.`,
      };
    }

    // --- Phase 3: AI Engine ---
    const { ai } = await import('@/ai/genkit');
    const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_GENAI_API_KEY);
    if (ai && hasGeminiKey) {
      results.phase3_ai_engine = { status: 'PASS', details: 'Genkit AI instance initialized and API key configured.' };
    } else if (ai) {
      results.phase3_ai_engine = { status: 'WARN', details: 'Genkit initialized, but Gemini API key env var is missing.' };
    } else {
      results.phase3_ai_engine = { status: 'FAIL', details: 'AI instance not found.' };
    }

    // --- Phase 4: Payments & PDF ---
    const paymentCheck = await db.query('SELECT count(*) FROM public.payment_transactions');
    const configuredProviders = (['payfast', 'paypal', 'lemonsqueezy'] as const).filter((p) =>
      getPaymentProvider(p).isConfigured()
    );
    const pdfModule = await import('@react-pdf/renderer');
    results.phase4_payments_and_pdf = {
      status: pdfModule?.Document ? (configuredProviders.length > 0 ? 'PASS' : 'WARN') : 'FAIL',
      details: `Transactions: ${paymentCheck.rows[0].count}; configured gateways: ${configuredProviders.length > 0 ? configuredProviders.join(', ') : 'none'}.`,
    };

    // --- Phase 5: Admin & Support ---
    const hasAllowlist = hasConfiguredAdminAllowlist();
    const hasCleanupSecret = Boolean(process.env.CLEANUP_SECRET?.trim());
    let ticketCount = 0;
    try {
      const ticketRes = await db.query('SELECT count(*) FROM public.support_tickets');
      ticketCount = Number(ticketRes.rows[0].count);
    } catch {
      ticketCount = 0;
    }
    results.phase5_admin_and_support = {
      status: hasAllowlist && hasCleanupSecret ? 'PASS' : 'WARN',
      details: `Allowlist=${hasAllowlist ? 'set' : 'missing'}, CleanupSecret=${hasCleanupSecret ? 'set' : 'missing'}, SupportTickets=${ticketCount}.`,
    };
  } catch (error: unknown) {
    console.error('[SystemVerify] Verification error:', error);
    return {
      error: error instanceof Error ? error.message : 'Verification failed',
      results,
    };
  }

  return { success: true, results };
}
