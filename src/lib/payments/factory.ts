import type { PaymentProvider, PaymentProviderAdapter } from './types';
import { LemonSqueezyAdapter } from './providers/lemonsqueezy';
import { PayPalAdapter } from './providers/paypal';

const providers = new Map<PaymentProvider, PaymentProviderAdapter>([
  ['paypal', new PayPalAdapter()],
  ['lemonsqueezy', new LemonSqueezyAdapter()],
]);

export function getPaymentProvider(provider: PaymentProvider): PaymentProviderAdapter {
  const adapter = providers.get(provider);
  if (!adapter) {
    throw new Error(`Unsupported payment provider: ${provider}`);
  }
  return adapter;
}
