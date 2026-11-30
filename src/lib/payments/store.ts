import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { Pool } from 'pg';

import type { PaymentCurrency, PaymentProvider } from './types';

export type PaymentTransactionStatus =
  | 'created' | 'redirected' | 'pending_verification' | 'paid' | 'exported'
  | 'cancelled' | 'failed' | 'expired' | 'paid_export_failed';

export interface PaymentTransaction {
  id: string;
  resume_id: string;
  owner_hash: string;
  provider: PaymentProvider;
  status: PaymentTransactionStatus;
  amount: string;
  currency: PaymentCurrency;
  provider_reference: string | null;
  created_at: Date;
  updated_at: Date;
  expires_at: Date;
}

export function paymentIdempotencyKey(
  resumeId: number,
  ownerHash: string,
  provider: PaymentProvider,
  amount: number,
  currency: PaymentCurrency
): string {
  return createHash('sha256')
    .update(`${resumeId}:${ownerHash}:${provider}:${amount.toFixed(2)}:${currency}`)
    .digest('hex');
}

export async function createPaymentTransaction(
  db: Pick<Pool, 'query'>,
  input: {
    resumeId: number;
    ownerHash: string;
    provider: PaymentProvider;
    amount: number;
    currency: PaymentCurrency;
  }
): Promise<PaymentTransaction> {
  const existingPaid = await db.query<PaymentTransaction>(
    `SELECT * FROM public.payment_transactions
     WHERE resume_id = $1 AND owner_hash = $2
       AND status IN ('paid', 'paid_export_failed', 'exported')
     ORDER BY updated_at DESC
     LIMIT 1`,
    [input.resumeId, input.ownerHash]
  );
  if (existingPaid.rows[0]) {
    return existingPaid.rows[0];
  }

  const idempotencyKey = paymentIdempotencyKey(
    input.resumeId, input.ownerHash, input.provider, input.amount, input.currency
  );
  const existing = await db.query<PaymentTransaction>(
    `SELECT * FROM public.payment_transactions
     WHERE idempotency_key = $1
     LIMIT 1`,
    [idempotencyKey]
  );

  if (existing.rows[0]) {
    const tx = existing.rows[0];
    const isActiveState = tx.status === 'created' || tx.status === 'redirected' || tx.status === 'pending_verification';
    const isNotExpired = new Date(tx.expires_at).getTime() > Date.now();
    if (isActiveState && isNotExpired) {
      return tx;
    }

    const resetResult = await db.query<PaymentTransaction>(
      `UPDATE public.payment_transactions
       SET status = 'created',
           provider_reference = NULL,
           expires_at = NOW() + INTERVAL '30 minutes',
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [tx.id]
    );
    return resetResult.rows[0];
  }

  const result = await db.query<PaymentTransaction>(
    `INSERT INTO public.payment_transactions
      (id, idempotency_key, resume_id, owner_hash, provider, status, amount, currency, expires_at)
     VALUES ($1, $2, $3, $4, $5, 'created', $6, $7, NOW() + INTERVAL '30 minutes')
     RETURNING *`,
    [randomUUID(), idempotencyKey, input.resumeId, input.ownerHash, input.provider,
      input.amount.toFixed(2), input.currency]
  );
  return result.rows[0];
}

export async function markPaymentRedirected(
  db: Pick<Pool, 'query'>,
  transactionId: string,
  providerReference?: string
): Promise<PaymentTransaction> {
  const result = await db.query<PaymentTransaction>(
    `UPDATE public.payment_transactions
     SET status = 'redirected',
         provider_reference = COALESCE($2, provider_reference),
         updated_at = NOW()
     WHERE id = $1
       AND status IN ('created', 'redirected', 'pending_verification')
     RETURNING *`,
    [transactionId, providerReference ?? null]
  );
  if (!result.rows[0]) {
    const existing = await db.query<PaymentTransaction>(
      'SELECT * FROM public.payment_transactions WHERE id = $1 LIMIT 1',
      [transactionId]
    );
    if (!existing.rows[0]) throw new Error('Payment transaction not found.');
    return existing.rows[0];
  }
  return result.rows[0];
}

export async function markPaymentPaid(
  db: Pick<Pool, 'query'>,
  input: {
    provider: PaymentProvider;
    providerReference: string;
    transactionId?: string;
    amount: number;
    currency: PaymentCurrency;
  }
): Promise<{ transaction: PaymentTransaction; downloadToken: string } | null> {
  const downloadToken = randomBytes(32).toString('base64url');
  const tokenHash = createHash('sha256').update(downloadToken).digest('hex');
  const result = await db.query<PaymentTransaction>(
    `UPDATE public.payment_transactions
     SET status = 'paid',
         download_token_hash = $2,
         download_token_expires_at = NOW() + INTERVAL '15 minutes',
         updated_at = NOW()
     WHERE provider = $1
       AND (($6::text IS NOT NULL AND id::text = $6) OR provider_reference = $3)
       AND amount = $4
       AND currency = $5
       AND status IN ('created', 'redirected', 'pending_verification', 'paid', 'paid_export_failed')
     RETURNING *`,
    [
      input.provider,
      tokenHash,
      input.providerReference,
      input.amount.toFixed(2),
      input.currency,
      input.transactionId ?? null,
    ]
  );
  if (!result.rows[0]) return null;

  await db.query(
    'UPDATE public.resumes SET is_paid = true, updated_at = NOW() WHERE id = $1 AND owner_hash = $2',
    [result.rows[0].resume_id, result.rows[0].owner_hash]
  );

  return { transaction: result.rows[0], downloadToken };
}

export async function issuePaidDownloadToken(
  db: Pick<Pool, 'query'>,
  resumeId: number,
  ownerHash: string
): Promise<{ transaction: PaymentTransaction; downloadToken: string } | null> {
  const downloadToken = randomBytes(32).toString('base64url');
  const tokenHash = createHash('sha256').update(downloadToken).digest('hex');
  const existing = await db.query<PaymentTransaction>(
    `SELECT * FROM public.payment_transactions
     WHERE resume_id = $1 AND owner_hash = $2
       AND status IN ('paid', 'paid_export_failed', 'exported')
     ORDER BY updated_at DESC
     LIMIT 1`,
    [resumeId, ownerHash]
  );
  if (!existing.rows[0]) return null;

  const updated = await db.query<PaymentTransaction>(
    `UPDATE public.payment_transactions
     SET download_token_hash = $2,
         download_token_expires_at = NOW() + INTERVAL '15 minutes',
         updated_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [existing.rows[0].id, tokenHash]
  );
  return { transaction: updated.rows[0], downloadToken };
}

export async function verifyDownloadToken(
  db: Pick<Pool, 'query'>,
  token: string
): Promise<{ transactionId: string; resumeId: number; ownerHash: string } | null> {
  const tokenHash = createHash('sha256').update(token).digest('hex');
  const result = await db.query(
    `SELECT id, resume_id, owner_hash FROM public.payment_transactions
     WHERE download_token_hash = $1
       AND download_token_expires_at > NOW()
       AND status IN ('paid', 'paid_export_failed', 'exported')
     LIMIT 1`,
    [tokenHash]
  );
  if (!result.rows[0]) return null;
  return {
    transactionId: String(result.rows[0].id),
    resumeId: Number(result.rows[0].resume_id),
    ownerHash: String(result.rows[0].owner_hash),
  };
}
