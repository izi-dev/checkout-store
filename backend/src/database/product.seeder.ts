import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ProductOrmEntity } from '../modules/products/infrastructure/persistence/product.orm-entity.js';
import { PRODUCT_SEED } from './product.seed-data.js';

/** Seeds dummy products on boot when the table is empty (idempotent). */
@Injectable()
export class ProductSeeder implements OnApplicationBootstrap {
  private readonly logger = new Logger(ProductSeeder.name);

  constructor(
    @InjectRepository(ProductOrmEntity) private readonly repository: Repository<ProductOrmEntity>,
    private readonly config: ConfigService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (this.config.get<string>('SEED_ON_BOOT', 'true') !== 'true') return;
    await this.seed();
  }

  async seed(): Promise<number> {
    if ((await this.repository.count()) > 0) {
      this.logger.log('Products already seeded, skipping');
      return 0;
    }
    await this.repository.save(PRODUCT_SEED.map((seed) => this.repository.create(seed)));
    this.logger.log(`Seeded ${PRODUCT_SEED.length} products`);
    return PRODUCT_SEED.length;
  }
}
