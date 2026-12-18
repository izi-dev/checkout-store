import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GetProductUseCase } from './application/get-product.use-case.js';
import { ListCategoriesUseCase } from './application/list-categories.use-case.js';
import { ListProductsUseCase } from './application/list-products.use-case.js';
import { PRODUCT_REPOSITORY } from './domain/product.repository.js';
import { CategoriesController, ProductsController } from './infrastructure/http/products.controller.js';
import { ProductOrmEntity } from './infrastructure/persistence/product.orm-entity.js';
import { TypeOrmProductRepository } from './infrastructure/persistence/typeorm-product.repository.js';

@Module({
  imports: [TypeOrmModule.forFeature([ProductOrmEntity])],
  controllers: [ProductsController, CategoriesController],
  providers: [
    ListProductsUseCase,
    GetProductUseCase,
    ListCategoriesUseCase,
    { provide: PRODUCT_REPOSITORY, useClass: TypeOrmProductRepository },
  ],
  exports: [PRODUCT_REPOSITORY],
})
export class ProductsModule {}
