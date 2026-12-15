# Logic Blueprint: Payment & PDF Export State Machine

## 1. Goal
To provide a secure, idempotent payment workflow across three providers (PayPal, PayFast, Lemon Squeezy) that grants access to a PDF download without requiring a user account.

## 2. The Payment Transaction Document
The source of truth for anonymous purchases.

**Key Schema:**
- `transactionId`: Unique ID (pre-generated).
- `resumeId`: Reference to the resume being purchased.
- `ownerHash`: SHA-256 hash of the session (ownership check).
- `provider`: `paypal` | `payfast` | `lemonsqueezy`.
- `status`: `CREATED` | `PENDING` | `COMPLETED` | `FAILED` | `EXPIRED`.
- `amount`: Decimal.
- `currency`: `USD` | `ZAR`.
- `downloadToken`: Unique, short-lived string (generated after payment).

## 3. The State Machine Logic

### Step 1: Initialization (`POST /api/payments/create`)
1.  **Geo-Routing:** Detect IP location to set currency (ZAR for ZA, USD fallback).
2.  **Provider Selection:** Route to PayFast (ZA) or PayPal/LemonSqueezy (Intl).
3.  **Idempotency Check:** If an active purchase exists for this `resumeId` + `ownerHash` + amount + currency, return or safely reuse it across provider selection.
4.  **Row Creation:** Create a Neon Postgres `payment_transactions` row in `created` state.

### Step 2: The Provider Handshake
1.  Redirect to provider checkout.
2.  Update status to `PENDING`.

### Step 3: Server-to-Server Verification (The "Webhook")
1.  **Incoming Webhook:** Provider sends POST with signature.
2.  **Signature Validation:** Verify using provider `WEBHOOK_SECRET`.
3.  **Atomic Transition:** Use a Neon Postgres transaction to:
    - Deduplicate the provider event and lock/check the matching transaction row.
    - Verify provider reference, transaction, amount, currency, resume, and owner binding.
    - Transition to `paid` and generate a hashed download token expiring in 15 minutes.

### Step 4: PDF Generation & Delivery
1.  Frontend calls `GET /api/resumes/:id/download?token=...`.
2.  **Server Check:** 
    - Token valid and not expired?
    - `ownerHash` matches session?
3.  **Execution:** Trigger PDF generation and stream to browser.
4.  **Cleanup:** Mark `downloadToken` as "Used".

## 4. Handling "Paid-But-Failed" Scenarios
1.  **Logic:** Do not revert payment.
2.  **Recovery:** Provide "Retry Download" button to re-trigger generation if session is active.

## 5. Security & Anti-Fraud
- **Price Integrity:** Price is set server-side; not accepted from client.
- **Session Locking:** `downloadToken` is tied to `session_secret`.
- **Webhook Idempotency:** Store a unique `(provider, event_id)` in Neon Postgres in the same transaction as the payment transition to prevent double-processing.

## 6. Engineering Principles
- **Separation of Concerns:** Use a `PaymentFactory` pattern for provider abstraction.
- **Atomic Updates:** Payment status, webhook idempotency, derived resume state, and token issuance must be atomic Neon Postgres updates.
