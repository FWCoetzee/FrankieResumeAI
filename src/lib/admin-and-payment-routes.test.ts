// Creator: Franklin Coetzee
// ID number: 8510305083081
// Email: salazar3593@gmail.com
// Built with AI assistance

import assert from 'node:assert/strict';
import test from 'node:test';

import { computeOwnerHash, createAnonymousSessionId } from './anonymous-session';
import { getDb } from './db';
import { createPaymentTransaction, markPaymentPaid, markPaymentRedirected } from './payments/store';
import { GET as getAdminOverview } from '../app/api/admin/overview/route';
import { PATCH as patchSupportTicket } from '../app/api/admin/support/[ticketId]/route';
import { GET as getPaymentStatus } from '../app/api/payments/status/route';
import { GET as getVerify } from '../app/api/verify/route';

test('admin and verify endpoints fail closed with 404 when unauthenticated', async () => {
  const verifyRes = await getVerify(new Request('http://localhost:3000/api/verify'));
  assert.equal(verifyRes.status, 404);

  const overviewRes = await getAdminOverview(new Request('http://localhost:3000/api/admin/overview'));
  assert.equal(overviewRes.status, 404);

  const ticketRes = await patchSupportTicket(
    new Request('http://localhost:3000/api/admin/support/test-id', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'resolved' }),
    }),
    { params: Promise.resolve({ ticketId: 'test-id' }) }
  );
  assert.equal(ticketRes.status, 404);
});

test('payment status endpoint enforces session ownership and returns verified download URL when paid', async () => {
  const db = await getDb();
  const sessionId = createAnonymousSessionId();
  const ownerHash = computeOwnerHash(sessionId);

  const resumeRes = await db.query<{ id: number }>(
    `INSERT INTO public.resumes (owner_hash, title, template_id, expires_at)
     VALUES ($1, 'Status Check Resume', 'modern', NOW() + INTERVAL '1 day')
     RETURNING id`,
    [ownerHash]
  );
  const resumeId = Number(resumeRes.rows[0].id);

  // Unauthenticated request returns 401
  const unauthRes = await getPaymentStatus(
    new Request(`http://localhost:3000/api/payments/status?resumeId=${resumeId}`)
  );
  assert.equal(unauthRes.status, 401);

  // Different session returns 403
  const otherSession = createAnonymousSessionId();
  const forbiddenRes = await getPaymentStatus(
    new Request(`http://localhost:3000/api/payments/status?resumeId=${resumeId}`, {
      headers: { cookie: `__gr_session=${otherSession}` },
    })
  );
  assert.equal(forbiddenRes.status, 403);

  // Owner before payment gets paid: false
  const unpaidRes = await getPaymentStatus(
    new Request(`http://localhost:3000/api/payments/status?resumeId=${resumeId}`, {
      headers: { cookie: `__gr_session=${sessionId}` },
    })
  );
  assert.equal(unpaidRes.status, 200);
  const unpaidJson = await unpaidRes.json() as { paid: boolean; status: string };
  assert.equal(unpaidJson.paid, false);

  // Owner after verified payment gets paid: true + downloadUrl
  const tx = await createPaymentTransaction(db, {
    resumeId,
    ownerHash,
    provider: 'paypal',
    amount: 4.99,
    currency: 'USD',
  });
  await markPaymentRedirected(db, tx.id, 'paypal-status-ref');
  await markPaymentPaid(db, {
    provider: 'paypal',
    providerReference: 'paypal-status-ref',
    amount: 4.99,
    currency: 'USD',
  });

  const paidRes = await getPaymentStatus(
    new Request(`http://localhost:3000/api/payments/status?resumeId=${resumeId}`, {
      headers: { cookie: `__gr_session=${sessionId}` },
    })
  );
  assert.equal(paidRes.status, 200);
  const paidJson = await paidRes.json() as { paid: boolean; downloadUrl?: string };
  assert.equal(paidJson.paid, true);
  assert.match(paidJson.downloadUrl ?? '', /^\/api\/resumes\/export\?token=/);
});

test('webhook endpoint rejects invalid signatures and settles verified Lemon Squeezy order_created events', async () => {
  const { createHash, createHmac } = await import('node:crypto');
  const { POST: postWebhook } = await import('../app/api/payments/webhooks/[provider]/route');

  const db = await getDb();
  const sessionId = createAnonymousSessionId();
  const ownerHash = computeOwnerHash(sessionId);

  const resumeRes = await db.query<{ id: number }>(
    `INSERT INTO public.resumes (owner_hash, title, template_id, expires_at)
     VALUES ($1, 'Webhook Test Resume', 'modern', NOW() + INTERVAL '1 day')
     RETURNING id`,
    [ownerHash]
  );
  const resumeId = Number(resumeRes.rows[0].id);

  const tx = await createPaymentTransaction(db, {
    resumeId,
    ownerHash,
    provider: 'lemonsqueezy',
    amount: 4.99,
    currency: 'USD',
  });
  await markPaymentRedirected(db, tx.id, 'lemon-checkout-uuid-abc');

  const prevSecret = process.env.LEMONSQUEEZY_WEBHOOK_SECRET;
  process.env.LEMONSQUEEZY_WEBHOOK_SECRET = 'test-lemon-webhook-secret';
  try {
    const payload = JSON.stringify({
      meta: {
        event_name: 'order_created',
        custom_data: {
          transactionId: tx.id,
          amount: '499',
        },
      },
      data: {
        id: 'order-777888',
        attributes: {
          status: 'paid',
          total: 499,
          currency: 'USD',
        },
      },
    });

    const badSigRes = await postWebhook(
      new Request('http://localhost:3000/api/payments/webhooks/lemonsqueezy', {
        method: 'POST',
        headers: { 'x-signature': 'deadbeef' },
        body: payload,
      }),
      { params: Promise.resolve({ provider: 'lemonsqueezy' }) }
    );
    assert.equal(badSigRes.status, 401);

    const sig = createHmac('sha256', process.env.LEMONSQUEEZY_WEBHOOK_SECRET).update(payload).digest('hex');
    const okRes = await postWebhook(
      new Request('http://localhost:3000/api/payments/webhooks/lemonsqueezy', {
        method: 'POST',
        headers: { 'x-signature': sig },
        body: payload,
      }),
      { params: Promise.resolve({ provider: 'lemonsqueezy' }) }
    );
    assert.equal(okRes.status, 200);
    const okJson = await okRes.json() as { received: boolean; transactionId: string };
    assert.equal(okJson.received, true);
    assert.equal(okJson.transactionId, tx.id);

    // Duplicate webhook event returns duplicate: true without failing
    const dupRes = await postWebhook(
      new Request('http://localhost:3000/api/payments/webhooks/lemonsqueezy', {
        method: 'POST',
        headers: { 'x-signature': sig },
        body: payload,
      }),
      { params: Promise.resolve({ provider: 'lemonsqueezy' }) }
    );
    assert.equal(dupRes.status, 200);
    const dupJson = await dupRes.json() as { duplicate?: boolean };
    assert.equal(dupJson.duplicate, true);
  } finally {
    if (prevSecret === undefined) delete process.env.LEMONSQUEEZY_WEBHOOK_SECRET;
    else process.env.LEMONSQUEEZY_WEBHOOK_SECRET = prevSecret;
  }

  // Silence unused import warning if any
  assert.ok(createHash('sha256').update('ok').digest('hex'));
});
