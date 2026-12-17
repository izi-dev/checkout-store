import { ConfigService } from '@nestjs/config';
import type { FeePolicy } from '../modules/quotes/domain/quote.js';

const DEFAULT_BASE_FEE_IN_CENTS = 300_000; // $3.000 COP
const DEFAULT_DELIVERY_FEE_IN_CENTS = 1_000_000; // $10.000 COP

const readCents = (config: ConfigService, key: string, fallback: number): number => {
  const raw = config.get<string>(key);
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`${key} must be a non-negative integer amount in cents`);
  }
  return value;
};

export const buildFeePolicy = (config: ConfigService): FeePolicy => ({
  baseFeeInCents: readCents(config, 'BASE_FEE_IN_CENTS', DEFAULT_BASE_FEE_IN_CENTS),
  deliveryFeeInCents: readCents(config, 'DELIVERY_FEE_IN_CENTS', DEFAULT_DELIVERY_FEE_IN_CENTS),
});
