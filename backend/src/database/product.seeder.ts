import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ProductOrmEntity } from '../modules/products/infrastructure/persistence/product.orm-entity.js';
import { PRODUCT_SEED } from './product.seed-data.js';

export interface SeedResult {
  created: number;
  updated: number;
}

/**
 * Keeps the dummy catalogue in sync on boot (idempotent, matched by name):
 * new products are created and existing ones get their catalogue data updated,
 * but their stock is never touched, so real sales are preserved.
 */
@Injectable()
export class ProductSeeder implements OnApplicationBootstrap {
  private readonly logger = new Logger(ProductSeeder.name);

  constructor(
    @InjectRepository(ProductOrmEntity)
    private readonly repository: Repository<ProductOrmEntity>,
    private readonly config: ConfigService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (this.config.get<string>('SEED_ON_BOOT', 'true') !== 'true') return;
    await this.seed();
  }

  async seed(): Promise<SeedResult> {
    const existing = new Map((await this.repository.find()).map((row) => [row.name, row]));
    const entities = PRODUCT_SEED.map((seed) => {
      const current = existing.get(seed.name);
      return current
        ? this.repository.merge(current, { ...seed, stock: current.stock })
        : this.repository.create(seed);
    });
    await this.repository.save(entities);

    const updated = PRODUCT_SEED.filter((seed) => existing.has(seed.name)).length;
    const result = { created: PRODUCT_SEED.length - updated, updated };
    this.logger.log(`Catalogue synced: ${result.created} created, ${result.updated} updated`);
    return result;
  }
}
