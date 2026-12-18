import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createHttpApp } from '../../../../../test/support/http-app.js';
import { aProduct, InMemoryProductRepository } from '../../../../../test/support/product.fixture.js';
import { PRODUCT_REPOSITORY } from '../../../products/domain/product.repository.js';
import { GetQuoteUseCase } from '../../application/get-quote.use-case.js';
import { FEE_POLICY } from '../../domain/quote.js';
import { QuotesController } from './quotes.controller.js';

describe('POST /api/quotes', () => {
  const product = aProduct({ priceInCents: 1_000_000, stock: 3 });
  let app: INestApplication;

  beforeAll(async () => {
    app = await createHttpApp(
      [QuotesController],
      [
        GetQuoteUseCase,
        { provide: PRODUCT_REPOSITORY, useValue: new InMemoryProductRepository([product]) },
        { provide: FEE_POLICY, useValue: { baseFeeInCents: 300_000, deliveryFeeInCents: 1_000_000 } },
      ],
    );
  });

  afterAll(() => app.close());

  const quote = (body: unknown) =>
    request(app.getHttpServer())
      .post('/api/quotes')
      .send(body as object);

  it('200 with the full breakdown of the cart', async () => {
    const response = await quote({ items: [{ productId: product.id, quantity: 2 }] }).expect(200);
    expect(response.body).toEqual({
      lines: [
        {
          productId: product.id,
          productName: 'Test product',
          quantity: 2,
          unitPriceInCents: 1_000_000,
          amountInCents: 2_000_000,
        },
      ],
      itemCount: 2,
      currency: 'COP',
      productAmountInCents: 2_000_000,
      baseFeeInCents: 300_000,
      deliveryFeeInCents: 1_000_000,
      totalInCents: 3_300_000,
    });
  });

  it.each([
    [{}],
    [{ items: [] }],
    [{ items: 'x' }],
    [{ items: [{ productId: 'not-a-uuid', quantity: 1 }] }],
    [{ items: [{ productId: product.id, quantity: 0 }] }],
    [{ items: [{ productId: product.id, quantity: 1.5 }] }],
    [{ items: [{ productId: product.id }] }],
    [{ items: [{ productId: product.id, quantity: 1, priceInCents: 1 }] }],
    [{ items: [{ productId: product.id, quantity: 1 }], amount: 1 }],
  ])('400 for invalid body %o', async (body) => {
    await quote(body).expect(400);
  });

  it('404 when a product does not exist', async () => {
    await quote({ items: [{ productId: '0b6f3c4e-1a2b-4c3d-8e4f-5a6b7c8d9e0f', quantity: 1 }] }).expect(404);
  });

  it('409 when there is not enough stock', async () => {
    const response = await quote({ items: [{ productId: product.id, quantity: 4 }] }).expect(409);
    expect(response.body.message).toBe('Only 3 unit(s) of Test product available');
  });
});
