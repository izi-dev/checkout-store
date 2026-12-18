import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiBadRequestResponse, ApiNotFoundResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { map } from '../../../../shared/domain/result.js';
import { unwrapOrThrow } from '../../../../shared/infrastructure/http/result-to-http.js';
import { GetProductUseCase } from '../../application/get-product.use-case.js';
import { ListCategoriesUseCase } from '../../application/list-categories.use-case.js';
import { ListProductsUseCase } from '../../application/list-products.use-case.js';
import { ListProductsQuery } from './list-products.query.js';
import { CategoryResponse, ProductPageResponse, ProductResponse } from './product.response.js';

/** Driving adapter: translates HTTP into use case calls. No business logic here. */
@ApiTags('products')
@Controller('products')
export class ProductsController {
  constructor(
    private readonly listProducts: ListProductsUseCase,
    private readonly getProduct: GetProductUseCase,
  ) {}

  @Get()
  @ApiOkResponse({
    type: ProductPageResponse,
    description: 'Search, filter, sort and paginate the catalogue',
  })
  @ApiBadRequestResponse({ description: 'Invalid filters (e.g. minPrice > maxPrice)' })
  async findAll(@Query() query: ListProductsQuery): Promise<ProductPageResponse> {
    return unwrapOrThrow(map(await this.listProducts.execute(query.toDomain()), ProductPageResponse.from));
  }

  @Get(':id')
  @ApiOkResponse({ type: ProductResponse })
  @ApiNotFoundResponse()
  async findOne(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string): Promise<ProductResponse> {
    const result = await this.getProduct.execute(id);
    return unwrapOrThrow(map(result, ProductResponse.from));
  }
}

@ApiTags('products')
@Controller('categories')
export class CategoriesController {
  constructor(private readonly listCategories: ListCategoriesUseCase) {}

  @Get()
  @ApiOkResponse({ type: [CategoryResponse] })
  async findAll(): Promise<CategoryResponse[]> {
    return (await this.listCategories.execute()).map(CategoryResponse.from);
  }
}
