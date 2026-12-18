import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository, SelectQueryBuilder } from 'typeorm';
import type { CategorySlug } from '../../domain/category.js';
import { Product } from '../../domain/product.js';
import type { ProductPage, ProductQuery, ProductSort } from '../../domain/product-query.js';
import { ProductRepository } from '../../domain/product.repository.js';
import { ProductOrmEntity } from './product.orm-entity.js';

type Ordering = [column: string, direction: 'ASC' | 'DESC'][];

/** Same ordering as applyProductQuery in the domain. */
const ORDER_BY: Record<ProductSort, Ordering> = {
  featured: [
    ['in_stock', 'DESC'],
    ['p.rating', 'DESC'],
    ['p.name', 'ASC'],
  ],
  price_asc: [
    ['p.priceInCents', 'ASC'],
    ['p.name', 'ASC'],
  ],
  price_desc: [
    ['p.priceInCents', 'DESC'],
    ['p.name', 'ASC'],
  ],
  rating: [
    ['p.rating', 'DESC'],
    ['p.reviewCount', 'DESC'],
    ['p.name', 'ASC'],
  ],
  name: [['p.name', 'ASC']],
};

/** Escapes LIKE wildcards so "50%" searches for the literal text. */
const escapeLike = (term: string) => term.replace(/[\\%_]/g, (char) => `\\${char}`);

/** Driven adapter: implements the ProductRepository port with TypeORM/PostgreSQL. */
@Injectable()
export class TypeOrmProductRepository implements ProductRepository {
  constructor(
    @InjectRepository(ProductOrmEntity)
    private readonly repository: Repository<ProductOrmEntity>,
  ) {}

  async search(query: ProductQuery): Promise<ProductPage> {
    const qb = this.repository
      .createQueryBuilder('p')
      .addSelect('CASE WHEN p.stock > 0 THEN 1 ELSE 0 END', 'in_stock');
    this.applyFilters(qb, query);
    for (const [column, direction] of ORDER_BY[query.sort]) qb.addOrderBy(column, direction);

    const [rows, total] = await qb
      .offset((query.page - 1) * query.pageSize)
      .limit(query.pageSize)
      .getManyAndCount();
    return { items: rows.map(toDomain), total, page: query.page, pageSize: query.pageSize };
  }

  async findById(id: string): Promise<Product | null> {
    const row = await this.repository.findOne({ where: { id } });
    return row ? toDomain(row) : null;
  }

  async findByIds(ids: readonly string[]): Promise<Product[]> {
    if (ids.length === 0) return [];
    return (await this.repository.findBy({ id: In([...ids]) })).map(toDomain);
  }

  async countByCategory(): Promise<Map<CategorySlug, number>> {
    const rows = await this.repository
      .createQueryBuilder('p')
      .select('p.category', 'category')
      .addSelect('COUNT(*)::int', 'count')
      .groupBy('p.category')
      .getRawMany<{ category: CategorySlug; count: number }>();
    return new Map(rows.map((row) => [row.category, Number(row.count)]));
  }

  private applyFilters(qb: SelectQueryBuilder<ProductOrmEntity>, query: ProductQuery): void {
    // Every word must appear (AND), accent and case insensitive thanks to search_text.
    (query.search?.split(' ') ?? []).forEach((term, index) => {
      qb.andWhere(`p.search_text LIKE :term${index}`, { [`term${index}`]: `%${escapeLike(term)}%` });
    });
    if (query.category) qb.andWhere('p.category = :category', { category: query.category });
    if (query.minPriceInCents !== undefined) {
      qb.andWhere('p.price_in_cents >= :min', { min: query.minPriceInCents });
    }
    if (query.maxPriceInCents !== undefined) {
      qb.andWhere('p.price_in_cents <= :max', { max: query.maxPriceInCents });
    }
    if (query.inStockOnly) qb.andWhere('p.stock > 0');
  }
}

export const toDomain = (row: ProductOrmEntity): Product => ({
  id: row.id,
  name: row.name,
  description: row.description,
  category: row.category,
  brand: row.brand,
  priceInCents: row.priceInCents,
  compareAtPriceInCents: row.compareAtPriceInCents,
  currency: row.currency,
  stock: row.stock,
  imageUrl: row.imageUrl,
  rating: row.rating,
  reviewCount: row.reviewCount,
});
