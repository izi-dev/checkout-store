import { InitialSchema1797532800000 } from './1797532800000-initial-schema.js';
import { ProductCatalogue1797600000000 } from './1797600000000-product-catalogue.js';
import { TransactionItems1797700000000 } from './1797700000000-transaction-items.js';

/** Explicit list (no globs): works the same from ts-jest, ts sources and the compiled ESM build. */
export const MIGRATIONS = [
  InitialSchema1797532800000,
  ProductCatalogue1797600000000,
  TransactionItems1797700000000,
];
