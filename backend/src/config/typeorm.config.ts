import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';

export const buildTypeOrmOptions = (config: ConfigService): TypeOrmModuleOptions => ({
  type: 'postgres',
  url: config.getOrThrow<string>('DATABASE_URL'),
  ssl: config.get<string>('DB_SSL') === 'true' ? { rejectUnauthorized: false } : false,
  autoLoadEntities: true,
  // TODO: replace with migrations before the transactions module lands.
  synchronize: config.get<string>('DB_SYNC', 'false') === 'true',
});
