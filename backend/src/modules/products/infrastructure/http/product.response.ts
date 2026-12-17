import { ApiProperty } from '@nestjs/swagger';
import { Product } from '../../domain/product.js';

export class ProductResponse {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty() description: string;
  @ApiProperty({ example: 18990000, description: 'Price in cents' }) priceInCents: number;
  @ApiProperty({ example: 'COP' }) currency: string;
  @ApiProperty({ example: 12 }) stock: number;
  @ApiProperty() imageUrl: string;

  static from(product: Product): ProductResponse {
    return Object.assign(new ProductResponse(), product);
  }
}
