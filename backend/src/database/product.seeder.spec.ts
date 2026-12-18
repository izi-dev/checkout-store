import { jest } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';
import { CATEGORY_SLUGS } from '../modules/products/domain/category.js';
import { ProductOrmEntity } from '../modules/products/infrastructure/persistence/product.orm-entity.js';
import { PRODUCT_SEED } from './product.seed-data.js';
import { ProductSeeder } from './product.seeder.js';

describe('ProductSeeder', () => {
  const repository = {
    find: jest.fn<() => Promise<ProductOrmEntity[]>>().mockResolvedValue([]),
    save: jest.fn<(entities: unknown) => Promise<unknown>>(),
    create: jest.fn((seed: unknown) => seed),
    merge: jest.fn((target: object, source: object) => Object.assign(target, source)),
  };
  const config = { get: jest.fn<(key: string, fallback?: string) => string | undefined>() };
  const seeder = new ProductSeeder(
    repository as unknown as Repository<ProductOrmEntity>,
    config as unknown as ConfigService,
  );

  beforeEach(() => jest.clearAllMocks());

  it('runs on boot only when SEED_ON_BOOT is true', async () => {
    config.get.mockReturnValueOnce('false');
    await seeder.onApplicationBootstrap();
    expect(repository.find).not.toHaveBeenCalled();

    config.get.mockReturnValueOnce('true');
    await seeder.onApplicationBootstrap();
    expect(repository.save).toHaveBeenCalledTimes(1);
  });

  it('seed data is valid: unique names, known categories, integer prices, sane ratings', () => {
    expect(new Set(PRODUCT_SEED.map((p) => p.name)).size).toBe(PRODUCT_SEED.length);
    for (const product of PRODUCT_SEED) {
      expect(CATEGORY_SLUGS).toContain(product.category);
      expect(Number.isInteger(product.priceInCents)).toBe(true);
      expect(product.priceInCents).toBeGreaterThan(0);
      if (product.compareAtPriceInCents !== null) {
        expect(product.compareAtPriceInCents).toBeGreaterThan(product.priceInCents);
      }
      expect(product.stock).toBeGreaterThanOrEqual(0);
      expect(product.rating).toBeGreaterThanOrEqual(0);
      expect(product.rating).toBeLessThanOrEqual(5);
    }
    // Every category has products, and the catalogue shows a sold out case.
    expect(new Set(PRODUCT_SEED.map((p) => p.category)).size).toBe(CATEGORY_SLUGS.length);
    expect(PRODUCT_SEED.some((p) => p.stock === 0)).toBe(true);
  });
});
