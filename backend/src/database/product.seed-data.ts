export interface ProductSeed {
  name: string;
  description: string;
  priceInCents: number;
  currency: string;
  stock: number;
  imageUrl: string;
}

/** Dummy catalogue. Images are served by the frontend as small SVGs so they render fast. */
export const PRODUCT_SEED: readonly ProductSeed[] = [
  {
    name: 'Audífonos inalámbricos Pulse',
    description:
      'Audífonos over-ear con cancelación de ruido, 30 horas de batería y carga rápida USB-C.',
    priceInCents: 18_990_000,
    currency: 'COP',
    stock: 12,
    imageUrl: '/images/products/headphones.svg',
  },
  {
    name: 'Reloj inteligente Orbit',
    description: 'Pantalla AMOLED, GPS integrado, monitor de ritmo cardíaco y resistencia al agua 5ATM.',
    priceInCents: 32_450_000,
    currency: 'COP',
    stock: 7,
    imageUrl: '/images/products/smartwatch.svg',
  },
  {
    name: 'Parlante portátil Wave',
    description: 'Sonido 360°, resistente a salpicaduras IPX7 y 20 horas de reproducción continua.',
    priceInCents: 12_900_000,
    currency: 'COP',
    stock: 20,
    imageUrl: '/images/products/speaker.svg',
  },
];
