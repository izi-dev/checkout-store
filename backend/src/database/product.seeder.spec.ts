import { jest } from '@jest/globals';
import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';
import { ProductOrmEntity } from '../modules/products/infrastructure/persistence/product.orm-entity.js';
import { PRODUCT_SEED } from './product.seed-data.js';
import { ProductSeeder } from './product.seeder.js';

describe('ProductSeeder', () => {
  const repository = {
    count: jest.fn<() => Promise<number>>(),
    save: jest.fn<(entities: unknown) => Promise<unknown>>(),
    create: jest.fn((seed: unknown) => seed),
  };
  const config = { get: jest.fn<(key: string, fallback?: string) => string | undefined>() };
  const seeder = new ProductSeeder(
    repository as unknown as Repository<ProductOrmEntity>,
    config as unknown as ConfigService,
  );

  beforeEach(() => jest.clearAllMocks());

  it('seeds every product when the table is empty', async () => {
    repository.count.mockResolvedValue(0);
    await expect(seeder.seed()).resolves.toBe(PRODUCT_SEED.length);
    expect(repository.save).toHaveBeenCalledWith(PRODUCT_SEED);
  });

  it('does nothing when products already exist', async () => {
    repository.count.mockResolvedValue(3);
    await expect(seeder.seed()).resolves.toBe(0);
    expect(repository.save).not.toHaveBeenCalled();
  });

  it('runs on boot only when SEED_ON_BOOT is true', async () => {
    repository.count.mockResolvedValue(0);
    config.get.mockReturnValueOnce('false');
    await seeder.onApplicationBootstrap();
    expect(repository.count).not.toHaveBeenCalled();

    config.get.mockReturnValueOnce('true');
    await seeder.onApplicationBootstrap();
    expect(repository.save).toHaveBeenCalledTimes(1);
  });

  it('seed data uses positive integer prices and stock', () => {
    for (const product of PRODUCT_SEED) {
      expect(Number.isInteger(product.priceInCents)).toBe(true);
      expect(product.priceInCents).toBeGreaterThan(0);
      expect(product.stock).toBeGreaterThan(0);
    }
  });
});
