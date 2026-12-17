import { ConfigService } from '@nestjs/config';
import { validateEnv } from './env.validation.js';
import { buildFeePolicy } from './fee-policy.config.js';
import { buildTypeOrmOptions } from './typeorm.config.js';

describe('configuration', () => {
  it('validateEnv fails fast when DATABASE_URL is missing', () => {
    expect(() => validateEnv({})).toThrow('DATABASE_URL');
    expect(validateEnv({ DATABASE_URL: 'postgres://x' })).toEqual({ DATABASE_URL: 'postgres://x' });
  });

  it('buildTypeOrmOptions reads SSL and sync flags from the environment', () => {
    const config = new ConfigService({
      DATABASE_URL: 'postgres://db',
      DB_SSL: 'true',
      DB_SYNC: 'true',
    });
    expect(buildTypeOrmOptions(config)).toMatchObject({
      type: 'postgres',
      url: 'postgres://db',
      ssl: { rejectUnauthorized: false },
      synchronize: true,
    });
  });

  it('buildTypeOrmOptions defaults to no SSL and no sync', () => {
    const options = buildTypeOrmOptions(new ConfigService({ DATABASE_URL: 'postgres://db' }));
    expect(options).toMatchObject({ ssl: false, synchronize: false });
  });
});

describe('buildFeePolicy', () => {
  it('uses default fees when not configured', () => {
    expect(buildFeePolicy(new ConfigService({}))).toEqual({
      baseFeeInCents: 300_000,
      deliveryFeeInCents: 1_000_000,
    });
  });

  it('reads fees from the environment', () => {
    const config = new ConfigService({ BASE_FEE_IN_CENTS: '0', DELIVERY_FEE_IN_CENTS: '' });
    expect(buildFeePolicy(config)).toEqual({ baseFeeInCents: 0, deliveryFeeInCents: 1_000_000 });
  });

  it.each(['-1', '10.5', 'abc'])('rejects invalid amount %p', (value) => {
    expect(() => buildFeePolicy(new ConfigService({ BASE_FEE_IN_CENTS: value }))).toThrow(
      'BASE_FEE_IN_CENTS must be a non-negative integer amount in cents',
    );
  });
});
