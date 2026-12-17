import { NotFoundException } from '@nestjs/common';
import { aProduct, InMemoryProductRepository } from '../../../../../test/support/product.fixture.js';
import { GetProductUseCase } from '../../application/get-product.use-case.js';
import { ListProductsUseCase } from '../../application/list-products.use-case.js';
import { ProductResponse } from './product.response.js';
import { ProductsController } from './products.controller.js';

describe('ProductsController', () => {
  const product = aProduct();
  const repository = new InMemoryProductRepository([product]);
  const controller = new ProductsController(
    new ListProductsUseCase(repository),
    new GetProductUseCase(repository),
  );

  it('GET /products returns the catalogue', async () => {
    const response = await controller.findAll();
    expect(response).toEqual([ProductResponse.from(product)]);
    expect(response[0]).toBeInstanceOf(ProductResponse);
  });

  it('GET /products/:id returns the product', async () => {
    await expect(controller.findOne(product.id)).resolves.toEqual(ProductResponse.from(product));
  });

  it('GET /products/:id responds 404 when missing', async () => {
    await expect(controller.findOne('missing')).rejects.toBeInstanceOf(NotFoundException);
  });
});
