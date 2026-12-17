import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { MIGRATIONS } from '../database/migrations/index.js';

export const buildTypeOrmOptions = (config: ConfigService): TypeOrmModuleOptions => ({
  type: 'postgres',
  url: config.getOrThrow<string>('DATABASE_URL'),
  ssl: config.get<string>('DB_SSL') === 'true' ? { rejectUnauthorized: false } : false,
  autoLoadEntities: true,
  uuidExtension: 'pgcrypto',
  // The schema is owned by migrations, applied on boot; never auto-synchronized.
  synchronize: false,
  migrations: MIGRATIONS,
  migrationsRun: config.get<string>('DB_MIGRATIONS_RUN', 'true') === 'true',
});
