import { ConfigService } from '@nestjs/config';
import { validateEnv } from './env.validation.js';
import { buildFeePolicy } from './fee-policy.config.js';
import { buildPaymentGatewayConfig } from './payment-gateway.config.js';
import { buildTypeOrmOptions } from './typeorm.config.js';

describe('configuration', () => {
  it('validateEnv fails fast when DATABASE_URL is missing', () => {
    expect(() => validateEnv({})).toThrow('DATABASE_URL');
    const complete = {
      DATABASE_URL: 'postgres://x',
      PAYMENT_GATEWAY_URL: 'https://g',
      PAYMENT_PUBLIC_KEY: 'pub',
      PAYMENT_PRIVATE_KEY: 'prv',
      PAYMENT_INTEGRITY_SECRET: 'int',
    };
    expect(validateEnv(complete)).toEqual(complete);
    expect(() => validateEnv({ ...complete, PAYMENT_PRIVATE_KEY: '' })).toThrow('PAYMENT_PRIVATE_KEY');
  });

  it('buildTypeOrmOptions reads SSL and migration flags from the environment', () => {
    const config = new ConfigService({
      DATABASE_URL: 'postgres://db',
      DB_SSL: 'true',
      DB_MIGRATIONS_RUN: 'false',
    });
    expect(buildTypeOrmOptions(config)).toMatchObject({
      type: 'postgres',
      url: 'postgres://db',
      ssl: { rejectUnauthorized: false },
      migrationsRun: false,
    });
  });

  it('buildTypeOrmOptions never synchronizes and runs migrations by default', () => {
    const options = buildTypeOrmOptions(new ConfigService({ DATABASE_URL: 'postgres://db' }));
    expect(options).toMatchObject({ ssl: false, synchronize: false, migrationsRun: true });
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

describe('buildPaymentGatewayConfig', () => {
  const env = {
    PAYMENT_GATEWAY_URL: 'https://gateway.test/v1/',
    PAYMENT_PUBLIC_KEY: 'pub',
    PAYMENT_PRIVATE_KEY: 'prv',
    PAYMENT_INTEGRITY_SECRET: 'int',
  };

  it('reads the gateway settings and trims the trailing slash', () => {
    expect(buildPaymentGatewayConfig(new ConfigService(env))).toEqual({
      baseUrl: 'https://gateway.test/v1',
      publicKey: 'pub',
      privateKey: 'prv',
      integritySecret: 'int',
      timeoutMs: 10_000,
    });
    expect(
      buildPaymentGatewayConfig(new ConfigService({ ...env, PAYMENT_TIMEOUT_MS: '500' })).timeoutMs,
    ).toBe(500);
  });

  it('requires every key', () => {
    expect(() => buildPaymentGatewayConfig(new ConfigService({}))).toThrow();
  });
});
