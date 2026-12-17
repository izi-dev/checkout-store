import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiNotFoundResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { map } from '../../../../shared/domain/result.js';
import { unwrapOrThrow } from '../../../../shared/infrastructure/http/result-to-http.js';
import { GetProductUseCase } from '../../application/get-product.use-case.js';
import { ListProductsUseCase } from '../../application/list-products.use-case.js';
import { ProductResponse } from './product.response.js';

/** Driving adapter: translates HTTP into use case calls. No business logic here. */
@ApiTags('products')
@Controller('products')
export class ProductsController {
  constructor(
    private readonly listProducts: ListProductsUseCase,
    private readonly getProduct: GetProductUseCase,
  ) {}

  @Get()
  @ApiOkResponse({ type: [ProductResponse] })
  async findAll(): Promise<ProductResponse[]> {
    const result = await this.listProducts.execute();
    return unwrapOrThrow(map(result, (products) => products.map(ProductResponse.from)));
  }

  @Get(':id')
  @ApiOkResponse({ type: ProductResponse })
  @ApiNotFoundResponse()
  async findOne(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string): Promise<ProductResponse> {
    const result = await this.getProduct.execute(id);
    return unwrapOrThrow(map(result, ProductResponse.from));
  }
}
