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
