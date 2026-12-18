import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, MaxLength, Min, Max } from 'class-validator';
import type { CategorySlug } from '../../domain/category.js';
import { CATEGORY_SLUGS } from '../../domain/category.js';
import type { ProductQuery, ProductSort } from '../../domain/product-query.js';
import { DEFAULT_PRODUCT_QUERY, MAX_PAGE_SIZE, PRODUCT_SORTS } from '../../domain/product-query.js';

const toBoolean = ({ value }: { value: unknown }) =>
  value === 'true' || value === true ? true : value === 'false' || value === false ? false : value;

export class ListProductsQuery {
  @ApiPropertyOptional({
    description: 'Words to find in name, brand, category or description (accent insensitive)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  search?: string;

  @ApiPropertyOptional({ enum: CATEGORY_SLUGS })
  @IsOptional()
  @IsIn(CATEGORY_SLUGS)
  category?: CategorySlug;

  @ApiPropertyOptional({ description: 'Minimum price in cents' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  minPrice?: number;

  @ApiPropertyOptional({ description: 'Maximum price in cents' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  maxPrice?: number;

  @ApiPropertyOptional({ description: 'Only products with stock' })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  inStock?: boolean;

  @ApiPropertyOptional({ enum: PRODUCT_SORTS, default: 'featured' })
  @IsOptional()
  @IsIn(PRODUCT_SORTS)
  sort?: ProductSort;

  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: MAX_PAGE_SIZE, default: DEFAULT_PRODUCT_QUERY.pageSize })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE_SIZE)
  pageSize?: number;

  toDomain(): ProductQuery {
    return {
      search: this.search,
      category: this.category,
      minPriceInCents: this.minPrice,
      maxPriceInCents: this.maxPrice,
      inStockOnly: this.inStock,
      sort: this.sort ?? DEFAULT_PRODUCT_QUERY.sort,
      page: this.page ?? DEFAULT_PRODUCT_QUERY.page,
      pageSize: this.pageSize ?? DEFAULT_PRODUCT_QUERY.pageSize,
    };
  }
}
