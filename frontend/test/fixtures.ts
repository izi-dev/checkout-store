import type { PaymentConfig } from '../src/features/checkout/payment/paymentConfig';
import type { TransactionView } from '../src/features/checkout/transaction/transaction';
import type { CardSummary } from '../src/features/checkout/checkoutSlice';
import type { Quote } from '../src/features/checkout/quote';
import type { DeliveryInfo } from '../src/features/checkout/deliveryValidation';
import type { Product } from '../src/features/products/product';

export const aProduct = (overrides: Partial<Product> = {}): Product => ({
  id: 'p-1',
  name: 'Audífonos Pulse',
  description: 'Cancelación de ruido',
  priceInCents: 18_990_000,
  currency: 'COP',
  stock: 12,
  imageUrl: '/images/products/headphones.svg',
  ...overrides,
});

export const aDelivery = (overrides: Partial<DeliveryInfo> = {}): DeliveryInfo => ({
  fullName: 'Ana Pérez',
  email: 'ana@example.com',
  phone: '3001234567',
  address: 'Calle 10 # 20-30',
  city: 'Medellín',
  region: 'Antioquia',
  ...overrides,
});

export const aCardSummary = (overrides: Partial<CardSummary> = {}): CardSummary => ({
  token: 'tok_test_4242',
  brand: 'VISA',
  last4: '4242',
  holderName: 'Ana Pérez',
  ...overrides,
});

export const jsonResponse = (body: unknown, init: ResponseInit = {}): Response =>
  ({
    ok: (init.status ?? 200) < 400,
    status: init.status ?? 200,
    statusText: init.statusText ?? 'OK',
    json: async () => body,
  }) as Response;

export const aQuote = (overrides: Partial<Quote> = {}): Quote => ({
  productId: 'p-1',
  quantity: 1,
  currency: 'COP',
  unitPriceInCents: 18_990_000,
  productAmountInCents: 18_990_000,
  baseFeeInCents: 300_000,
  deliveryFeeInCents: 1_000_000,
  totalInCents: 20_290_000,
  ...overrides,
});

export const aPaymentConfig = (overrides: Partial<PaymentConfig> = {}): PaymentConfig => ({
  publicKey: 'pub_test_key',
  tokenizationUrl: 'https://gateway.test/v1/tokens/cards',
  acceptanceToken: 'acceptance-token',
  termsUrl: 'https://gateway.test/terms.pdf',
  personalDataToken: 'personal-data-token',
  personalDataUrl: 'https://gateway.test/personal-data.pdf',
  ...overrides,
});

export const aTransaction = (overrides: Partial<TransactionView> = {}): TransactionView => ({
  id: 'b7c3e9a2-1d4f-4e8a-9b6c-0f1e2d3c4b5a',
  reference: 'CS-M4XQ2Z-1A2B3C4D',
  status: 'PENDING',
  statusMessage: null,
  productId: 'p-1',
  quantity: 1,
  currency: 'COP',
  productAmountInCents: 18_990_000,
  baseFeeInCents: 300_000,
  deliveryFeeInCents: 1_000_000,
  totalInCents: 20_290_000,
  delivery: { id: 'd-1', status: 'AWAITING_PAYMENT' },
  createdAt: '2026-12-17T15:00:00.000Z',
  ...overrides,
});
