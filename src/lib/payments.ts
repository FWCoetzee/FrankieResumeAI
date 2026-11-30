
import { withTransaction } from '@/lib/db';

export type PaymentProvider = 'payfast' | 'paypal' | 'lemonsqueezy';
export type PaymentStatus = 'pending' | 'completed' | 'failed' | 'refunded';

export interface PaymentSession {
  sessionId: string;
  checkoutUrl: string;
  amount: number;
  currency: string;
}

/**
 * PaymentService handles the routing and helper defaults for regional payments
 * based on requirements defined in the PRD.
 */
export class PaymentService {
  private static readonly REGIONAL_CONFIG = {
    'ZA': {
      primary: 'payfast',
      secondary: 'payfast',
      currency: 'ZAR',
      amount: 99.00,
    },
    'INT': {
      primary: 'paypal',
      secondary: 'lemonsqueezy',
      currency: 'USD',
      amount: 4.99,
    },
  } as const;

  public static async getProviderForRegion(region: 'ZA' | 'INT' = 'INT'): Promise<{
    provider: PaymentProvider;
    currency: string;
    amount: number;
  }> {
    const config = this.REGIONAL_CONFIG[region];
    return {
      provider: config.primary,
      currency: config.currency,
      amount: config.amount,
    };
  }

  /**
   * Records a payment in the database after webhook verification.
   */
  public static async recordPayment(
    resumeId: number,
    transactionId: string,
    provider: any,
    amount: number,
    currency: string,
    status: PaymentStatus = 'completed'
  ): Promise<void> {
    await withTransaction(async (client) => {
      // 1. Log the transaction
      await client.query(
        'INSERT INTO public.payments (resume_id, provider, transaction_id, amount, currency, status) VALUES ($1, $2, $3, $4, $5, $6)',
        [resumeId, provider, transactionId, amount, currency, status]
      );

      // 2. Mark the resume as paid if status is completed
      if (status === 'completed') {
        await client.query(
          'UPDATE public.resumes SET is_paid = true, updated_at = NOW() WHERE id = $1',
          [resumeId]
        );
      }
    });
  }
}
