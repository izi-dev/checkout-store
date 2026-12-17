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

export const jsonResponse = (body: unknown, init: ResponseInit = {}): Response =>
  ({
    ok: (init.status ?? 200) < 400,
    status: init.status ?? 200,
    statusText: init.statusText ?? 'OK',
    json: async () => body,
  }) as Response;
