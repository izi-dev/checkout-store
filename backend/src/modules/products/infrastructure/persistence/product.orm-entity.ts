import {
  BeforeInsert,
  BeforeUpdate,
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import type { CategorySlug } from '../../domain/category.js';
import { searchableText } from '../../domain/product-query.js';

const decimalToNumber = { to: (value: number) => value, from: (value: string | null) => Number(value ?? 0) };

@Entity({ name: 'products' })
@Check('CHK_products_stock_non_negative', '"stock" >= 0')
@Check('CHK_products_rating_range', '"rating" >= 0 AND "rating" <= 5')
@Unique('UQ_4c9fb58de893725258746385e16', ['name'])
export class ProductOrmEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 120 })
  name: string;

  @Column({ type: 'text' })
  description: string;

  @Index('IDX_products_category')
  @Column({ type: 'varchar', length: 40, default: 'audio' })
  category: CategorySlug;

  @Column({ length: 60, default: '' })
  brand: string;

  @Column({ name: 'price_in_cents', type: 'integer' })
  priceInCents: number;

  @Column({ name: 'compare_at_price_in_cents', type: 'integer', nullable: true })
  compareAtPriceInCents: number | null;

  @Column({ length: 3, default: 'COP' })
  currency: string;

  @Column({ type: 'integer', default: 0 })
  stock: number;

  @Column({ name: 'image_url', length: 255 })
  imageUrl: string;

  @Column({ type: 'numeric', precision: 2, scale: 1, default: 0, transformer: decimalToNumber })
  rating: number;

  @Column({ name: 'review_count', type: 'integer', default: 0 })
  reviewCount: number;

  /** Normalized text (no accents, lowercase) used by the catalogue search. */
  @Column({ name: 'search_text', type: 'text', default: '', select: false })
  searchText: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @BeforeInsert()
  @BeforeUpdate()
  refreshSearchText(): void {
    this.searchText = searchableText(this);
  }
}
