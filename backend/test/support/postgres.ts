import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import type { AddressInfo } from 'node:net';
import { DataSource } from 'typeorm';
import { MIGRATIONS } from '../../src/database/migrations/index.js';
import { CustomerOrmEntity } from '../../src/modules/customers/infrastructure/persistence/customer.orm-entity.js';
import { DeliveryOrmEntity } from '../../src/modules/deliveries/infrastructure/persistence/delivery.orm-entity.js';
import { ProductOrmEntity } from '../../src/modules/products/infrastructure/persistence/product.orm-entity.js';
import { TransactionOrmEntity } from '../../src/modules/transactions/infrastructure/persistence/transaction.orm-entity.js';
import { TransactionItemOrmEntity } from '../../src/modules/transactions/infrastructure/persistence/transaction-item.orm-entity.js';

/**
 * Real PostgreSQL (PGlite, WASM) behind the normal `pg` driver: integration tests
 * run the production migrations and SQL without Docker.
 */
export const startPostgres = async () => {
  const db = await PGlite.create();
  const server = new PGLiteSocketServer({ db, host: '127.0.0.1', port: 0 });
  await server.start();
  const { port } = (server as unknown as { server: { address(): AddressInfo } }).server.address();

  const dataSource = new DataSource({
    type: 'postgres',
    host: '127.0.0.1',
    port,
    username: 'postgres',
    database: 'postgres',
    entities: [
      ProductOrmEntity,
      CustomerOrmEntity,
      TransactionOrmEntity,
      TransactionItemOrmEntity,
      DeliveryOrmEntity,
    ],
    migrations: MIGRATIONS,
    migrationsRun: true,
    uuidExtension: 'pgcrypto',
    // PGlite serves one connection at a time.
    extra: { max: 1 },
  });
  await dataSource.initialize();

  return {
    dataSource,
    stop: async () => {
      await dataSource.destroy();
      await server.stop();
      await db.close();
    },
  };
};
