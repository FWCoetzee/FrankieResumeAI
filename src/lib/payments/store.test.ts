import assert from 'node:assert/strict';
import test from 'node:test';

import { getDb } from '../db';
import {
  createPaymentTransaction,
  issuePaidDownloadToken,
  markPaymentRedirected,
  markPaymentPaid,
  paymentIdempotencyKey,
  verifyDownloadToken,
} from './store';

async function createResume(ownerHash: string, title: string): Promise<number> {
  const db = await getDb();
  const result = await db.query<{ id: number }>(
    `INSERT INTO public.resumes (owner_hash, title, template_id, expires_at)
     VALUES ($1, $2, 'modern', NOW() + INTERVAL '1 day') RETURNING id`,
    [ownerHash, title]
  );
  return Number(result.rows[0].id);
}

test('creates one active transaction for the same payment inputs', async () => {
  const db = await getDb();
  const ownerHash = 'payment-owner-test';
  const resumeId = await createResume(ownerHash, 'Payment test');
  const input = { resumeId, ownerHash, provider: 'paypal' as const, amount: 4.99, currency: 'USD' as const };

  const first = await createPaymentTransaction(db, input);
  const second = await createPaymentTransaction(db, input);

  assert.equal(second.id, first.id);
  assert.equal(
    paymentIdempotencyKey(resumeId, ownerHash, 'paypal', 4.99, 'USD'),
    paymentIdempotencyKey(resumeId, ownerHash, 'paypal', 4.99, 'USD')
  );
});

test('marks a transaction redirected and records the provider reference', async () => {
  const db = await getDb();
  const ownerHash = 'payment-owner-redirected';
  const resumeId = await createResume(ownerHash, 'Redirect payment test');
  const transaction = await createPaymentTransaction(db, {
    resumeId, ownerHash, provider: 'paypal', amount: 4.99, currency: 'USD',
  });
  const redirected = await markPaymentRedirected(db, transaction.id, 'checkout_reference');

  assert.equal(redirected.status, 'redirected');
  assert.equal(redirected.provider_reference, 'checkout_reference');
});

test('marks a matching payment paid with an issued download token', async () => {
  const db = await getDb();
  const ownerHash = 'payment-owner-paid';
  const resumeId = await createResume(ownerHash, 'Paid payment test');
  const transaction = await createPaymentTransaction(db, {
    resumeId, ownerHash, provider: 'paypal', amount: 4.99, currency: 'USD',
  });
  await markPaymentRedirected(db, transaction.id, 'paypal-payment-reference');

  const paid = await markPaymentPaid(db, {
    provider: 'paypal',
    providerReference: 'paypal-payment-reference',
    amount: 4.99,
    currency: 'USD',
  });

  assert.ok(paid);
  assert.equal(paid.transaction.status, 'paid');
  assert.match(paid.downloadToken, /^[A-Za-z0-9_-]+$/);

  const verified = await verifyDownloadToken(db, paid.downloadToken);
  assert.deepEqual(verified, {
    transactionId: paid.transaction.id,
    resumeId,
    ownerHash,
  });
});

test('re-issues download token without charging again after paid_export_failed', async () => {
  const db = await getDb();
  const ownerHash = 'payment-owner-retry';
  const resumeId = await createResume(ownerHash, 'Retry export test');
  const transaction = await createPaymentTransaction(db, {
    resumeId, ownerHash, provider: 'paypal', amount: 4.99, currency: 'USD',
  });
  await markPaymentRedirected(db, transaction.id, 'paypal-retry-ref');
  await markPaymentPaid(db, {
    provider: 'paypal',
    providerReference: 'paypal-retry-ref',
    amount: 4.99,
    currency: 'USD',
  });

  await db.query(
    `UPDATE public.payment_transactions SET status = 'paid_export_failed' WHERE id = $1`,
    [transaction.id]
  );

  // Attempting to create a new transaction returns the paid_export_failed record instead of starting a new payment.
  const existing = await createPaymentTransaction(db, {
    resumeId, ownerHash, provider: 'paypal', amount: 4.99, currency: 'USD',
  });
  assert.equal(existing.id, transaction.id);
  assert.equal(existing.status, 'paid_export_failed');

  const reissued = await issuePaidDownloadToken(db, resumeId, ownerHash);
  assert.ok(reissued);
  const verified = await verifyDownloadToken(db, reissued.downloadToken);
  assert.equal(verified?.resumeId, resumeId);
  assert.equal(verified?.transactionId, transaction.id);
});

test('resets a cancelled transaction when the user retries checkout', async () => {
  const db = await getDb();
  const ownerHash = 'payment-owner-cancelled';
  const resumeId = await createResume(ownerHash, 'Cancelled retry test');
  const tx = await createPaymentTransaction(db, {
    resumeId, ownerHash, provider: 'lemonsqueezy', amount: 4.99, currency: 'USD',
  });
  await markPaymentRedirected(db, tx.id, 'lemon-old-ref');
  await db.query(`UPDATE public.payment_transactions SET status = 'cancelled' WHERE id = $1`, [tx.id]);

  const retried = await createPaymentTransaction(db, {
    resumeId, ownerHash, provider: 'lemonsqueezy', amount: 4.99, currency: 'USD',
  });
  assert.equal(retried.id, tx.id);
  assert.equal(retried.status, 'created');
  assert.equal(retried.provider_reference, null);
});

test('marks a Lemon Squeezy order paid by transactionId even when order ID differs from checkout ID', async () => {
  const db = await getDb();
  const ownerHash = 'payment-owner-lemon-txid';
  const resumeId = await createResume(ownerHash, 'Lemon txId test');
  const tx = await createPaymentTransaction(db, {
    resumeId, ownerHash, provider: 'lemonsqueezy', amount: 4.99, currency: 'USD',
  });
  await markPaymentRedirected(db, tx.id, 'lemon-checkout-uuid-123');

  const paid = await markPaymentPaid(db, {
    provider: 'lemonsqueezy',
    providerReference: '99887766', // Lemon order ID differs from checkout UUID
    transactionId: tx.id,
    amount: 4.99,
    currency: 'USD',
  });

  assert.ok(paid);
  assert.equal(paid.transaction.id, tx.id);
  assert.equal(paid.transaction.status, 'paid');
});
