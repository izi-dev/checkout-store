import { ApiProperty } from '@nestjs/swagger';
import type { CategorySummary } from '../../domain/category.js';
import { CATEGORY_SLUGS } from '../../domain/category.js';
import { Product } from '../../domain/product.js';
import type { ProductPage } from '../../domain/product-query.js';

export class ProductResponse {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty() description: string;
  @ApiProperty({ enum: CATEGORY_SLUGS }) category: string;
  @ApiProperty({ example: 'Sonik' }) brand: string;
  @ApiProperty({ example: 18990000, description: 'Price in cents' })
  priceInCents: number;
  @ApiProperty({
    example: 22990000,
    nullable: true,
    type: Number,
    description: 'Previous price in cents (on sale)',
  })
  compareAtPriceInCents: number | null;
  @ApiProperty({ example: 'COP' }) currency: string;
  @ApiProperty({ example: 12 }) stock: number;
  @ApiProperty() imageUrl: string;
  @ApiProperty({ example: 4.6, minimum: 0, maximum: 5 }) rating: number;
  @ApiProperty({ example: 312 }) reviewCount: number;

  static from(product: Product): ProductResponse {
    return Object.assign(new ProductResponse(), product);
  }
}

export class ProductPageResponse {
  @ApiProperty({ type: [ProductResponse] }) items: ProductResponse[];
  @ApiProperty({ example: 18 }) total: number;
  @ApiProperty({ example: 1 }) page: number;
  @ApiProperty({ example: 12 }) pageSize: number;
  @ApiProperty({ example: 2 }) totalPages: number;

  static from(page: ProductPage): ProductPageResponse {
    return Object.assign(new ProductPageResponse(), {
      items: page.items.map(ProductResponse.from),
      total: page.total,
      page: page.page,
      pageSize: page.pageSize,
      totalPages: Math.ceil(page.total / page.pageSize),
    });
  }
}

export class CategoryResponse {
  @ApiProperty({ enum: CATEGORY_SLUGS }) slug: string;
  @ApiProperty({ example: 'Audio' }) name: string;
  @ApiProperty({ example: 4 }) productCount: number;

  static from(category: CategorySummary): CategoryResponse {
    return Object.assign(new CategoryResponse(), category);
  }
}
