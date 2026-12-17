import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { aProduct, InMemoryProductRepository } from '../../../../../test/support/product.fixture.js';
import { PRODUCT_REPOSITORY } from '../../../products/domain/product.repository.js';
import { GetQuoteUseCase } from '../../application/get-quote.use-case.js';
import { FEE_POLICY } from '../../domain/quote.js';
import { QuotesController } from './quotes.controller.js';

describe('GET /api/quotes', () => {
  const product = aProduct({ priceInCents: 1_000_000, stock: 3 });
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [QuotesController],
      providers: [
        GetQuoteUseCase,
        { provide: PRODUCT_REPOSITORY, useValue: new InMemoryProductRepository([product]) },
        { provide: FEE_POLICY, useValue: { baseFeeInCents: 300_000, deliveryFeeInCents: 1_000_000 } },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    await app.init();
  });

  afterAll(() => app.close());

  const quote = (query: Record<string, string>) =>
    request(app.getHttpServer()).get('/api/quotes').query(query);

  it('200 with the full breakdown', async () => {
    const response = await quote({ productId: product.id, quantity: '2' }).expect(200);
    expect(response.body).toEqual({
      productId: product.id,
      quantity: 2,
      currency: 'COP',
      unitPriceInCents: 1_000_000,
      productAmountInCents: 2_000_000,
      baseFeeInCents: 300_000,
      deliveryFeeInCents: 1_000_000,
      totalInCents: 3_300_000,
    });
  });

  it.each([
    [{ productId: 'not-a-uuid', quantity: '1' }],
    [{ productId: product.id, quantity: '0' }],
    [{ productId: product.id, quantity: '1.5' }],
    [{ productId: product.id }],
    [{ productId: product.id, quantity: '1', amount: '1' }],
  ])('400 for invalid query %o', async (query) => {
    await quote(query).expect(400);
  });

  it('404 when the product does not exist', async () => {
    await quote({ productId: '0b6f3c4e-1a2b-4c3d-8e4f-5a6b7c8d9e0f', quantity: '1' }).expect(404);
  });

  it('409 when there is not enough stock', async () => {
    const response = await quote({ productId: product.id, quantity: '4' }).expect(409);
    expect(response.body.message).toBe('Only 3 unit(s) of Test product available');
  });
});
