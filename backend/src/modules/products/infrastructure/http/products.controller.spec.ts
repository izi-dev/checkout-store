import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createHttpApp } from '../../../../../test/support/http-app.js';
import { aProduct, InMemoryProductRepository } from '../../../../../test/support/product.fixture.js';
import { GetProductUseCase } from '../../application/get-product.use-case.js';
import { ListCategoriesUseCase } from '../../application/list-categories.use-case.js';
import { ListProductsUseCase } from '../../application/list-products.use-case.js';
import { PRODUCT_REPOSITORY } from '../../domain/product.repository.js';
import { CategoriesController, ProductsController } from './products.controller.js';

describe('Products API', () => {
  const pulse = aProduct({
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Audífonos Pulse',
    priceInCents: 300,
  });
  const wave = aProduct({
    id: '22222222-2222-4222-8222-222222222222',
    name: 'Parlante Wave',
    priceInCents: 100,
  });
  const orbit = aProduct({
    id: '33333333-3333-4333-8333-333333333333',
    name: 'Reloj Orbit',
    category: 'wearables',
    stock: 0,
  });
  let app: INestApplication;

  beforeAll(async () => {
    app = await createHttpApp(
      [ProductsController, CategoriesController],
      [
        ListProductsUseCase,
        GetProductUseCase,
        ListCategoriesUseCase,
        { provide: PRODUCT_REPOSITORY, useValue: new InMemoryProductRepository([pulse, wave, orbit]) },
      ],
    );
  });
  afterAll(() => app.close());

  const http = () => request(app.getHttpServer());

  it('GET /products returns the first page with defaults', async () => {
    const { body } = await http().get('/api/products').expect(200);
    expect(body).toMatchObject({ total: 3, page: 1, pageSize: 12, totalPages: 1 });
    expect(body.items.map((item: { name: string }) => item.name)).toEqual([
      'Audífonos Pulse',
      'Parlante Wave',
      'Reloj Orbit',
    ]);
    expect(body.items[0]).toMatchObject({
      category: 'audio',
      brand: 'Testco',
      rating: 4.5,
      compareAtPriceInCents: null,
    });
  });

  it('parses search, filters, sort and pagination from the query string', async () => {
    const { body } = await http()
      .get('/api/products')
      .query({
        search: 'AUDIFONOS',
        category: 'audio',
        inStock: 'true',
        sort: 'price_asc',
        page: 1,
        pageSize: 1,
      })
      .expect(200);
    expect(body).toMatchObject({ total: 1, totalPages: 1, items: [{ id: pulse.id }] });

    const sorted = await http()
      .get('/api/products?sort=price_asc&minPrice=50&maxPrice=1000000&inStock=false')
      .expect(200);
    expect(sorted.body.items[0].id).toBe(wave.id);
  });

  it.each([
    ['unknown category', 'category=toys'],
    ['unknown sort', 'sort=random'],
    ['page size too big', 'pageSize=100'],
    ['negative price', 'minPrice=-1'],
    ['inverted price range', 'minPrice=10&maxPrice=1'],
    ['search too long', `search=${'x'.repeat(81)}`],
    ['unknown parameter', 'admin=true'],
  ])('responds 400 for %s', async (_case, qs) => {
    await http().get(`/api/products?${qs}`).expect(400);
  });

  it('GET /products/:id returns the product, 404 when missing and 400 for a bad id', async () => {
    await http()
      .get(`/api/products/${pulse.id}`)
      .expect(200, { ...pulse });
    await http().get('/api/products/44444444-4444-4444-8444-444444444444').expect(404);
    await http().get('/api/products/abc').expect(400);
  });

  it('GET /categories lists every category with counts', async () => {
    const { body } = await http().get('/api/categories').expect(200);
    expect(body).toHaveLength(6);
    expect(body.slice(0, 2)).toEqual([
      { slug: 'audio', name: 'Audio', productCount: 2 },
      { slug: 'wearables', name: 'Wearables', productCount: 1 },
    ]);
  });
});
