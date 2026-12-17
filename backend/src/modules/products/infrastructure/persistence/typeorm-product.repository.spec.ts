import { jest } from '@jest/globals';
import { Repository } from 'typeorm';
import { ProductOrmEntity } from './product.orm-entity.js';
import { TypeOrmProductRepository } from './typeorm-product.repository.js';

const row = (overrides: Partial<ProductOrmEntity> = {}): ProductOrmEntity =>
  Object.assign(new ProductOrmEntity(), {
    id: 'id-1',
    name: 'Row',
    description: 'desc',
    priceInCents: 100,
    currency: 'COP',
    stock: 3,
    imageUrl: '/img.svg',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  });

describe('TypeOrmProductRepository', () => {
  const ormRepository = {
    find: jest.fn<() => Promise<ProductOrmEntity[]>>(),
    findOne: jest.fn<() => Promise<ProductOrmEntity | null>>(),
  };
  const repository = new TypeOrmProductRepository(
    ormRepository as unknown as Repository<ProductOrmEntity>,
  );

  beforeEach(() => jest.resetAllMocks());

  it('maps rows to domain products without persistence fields', async () => {
    ormRepository.find.mockResolvedValue([row()]);
    const products = await repository.findAll();
    expect(ormRepository.find).toHaveBeenCalledWith({ order: { name: 'ASC' } });
    expect(products).toEqual([
      {
        id: 'id-1',
        name: 'Row',
        description: 'desc',
        priceInCents: 100,
        currency: 'COP',
        stock: 3,
        imageUrl: '/img.svg',
      },
    ]);
  });

  it('findById returns the product or null', async () => {
    ormRepository.findOne.mockResolvedValueOnce(row({ id: 'id-2' }));
    await expect(repository.findById('id-2')).resolves.toMatchObject({ id: 'id-2' });

    ormRepository.findOne.mockResolvedValueOnce(null);
    await expect(repository.findById('nope')).resolves.toBeNull();
  });
});
