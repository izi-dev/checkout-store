import { ConfigService } from '@nestjs/config';
import { validateEnv } from './env.validation.js';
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
