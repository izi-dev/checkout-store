import { ConfigService } from '@nestjs/config';
import { startPostgres } from '../../../../../test/support/postgres.js';
import { ProductSeeder } from '../../../../database/product.seeder.js';
import { PRODUCT_SEED } from '../../../../database/product.seed-data.js';
import type { ProductQuery } from '../../domain/product-query.js';
import { DEFAULT_PRODUCT_QUERY } from '../../domain/product-query.js';
import { ProductOrmEntity } from './product.orm-entity.js';
import { TypeOrmProductRepository } from './typeorm-product.repository.js';

describe('TypeOrmProductRepository and ProductSeeder (PostgreSQL)', () => {
  let db: Awaited<ReturnType<typeof startPostgres>>;
  let repository: TypeOrmProductRepository;
  let seeder: ProductSeeder;

  const search = (overrides: Partial<ProductQuery> = {}) =>
    repository.search({ ...DEFAULT_PRODUCT_QUERY, pageSize: 48, ...overrides });
  const names = async (overrides: Partial<ProductQuery> = {}) =>
    (await search(overrides)).items.map((product) => product.name);

  beforeAll(async () => {
    db = await startPostgres();
    const orm = db.dataSource.getRepository(ProductOrmEntity);
    repository = new TypeOrmProductRepository(orm);
    seeder = new ProductSeeder(orm, new ConfigService({}));
    await expect(seeder.seed()).resolves.toEqual({ created: PRODUCT_SEED.length, updated: 0 });
  }, 60_000);

  afterAll(() => db.stop());

  it('maps rows to domain products, decimals included', async () => {
    const { items, total } = await search({ search: 'inalambricos pulse' });
    expect(total).toBe(1);
    expect(items[0]).toEqual({ id: expect.any(String), ...PRODUCT_SEED[0] });
    expect(typeof items[0].rating).toBe('number');
  });

  it('searches every word, ignoring accents and case', async () => {
    await expect(names({ search: 'audifonos' })).resolves.toEqual(
      expect.arrayContaining([
        'Audífonos inalámbricos Pulse',
        'Audífonos deportivos Fit',
        'Audífonos gamer Strike',
      ]),
    );
    await expect(names({ search: 'keyon mouse' })).resolves.toEqual(['Mouse ergonómico Glide']);
    await expect(names({ search: 'hogar inteligente camara' })).resolves.toEqual([
      'Cámara de seguridad Sentinel',
    ]);
    // LIKE wildcards are literal text, not "match anything".
    await expect(names({ search: '%' })).resolves.toEqual([]);
    await expect(names({ search: '_' })).resolves.toEqual([]);
  });

  it('filters by category, price and stock like the domain reference', async () => {
    const audio = await search({ category: 'audio' });
    expect(audio.total).toBe(4);
    expect(audio.items.every((product) => product.category === 'audio')).toBe(true);

    const range = await search({ minPriceInCents: 10_000_000, maxPriceInCents: 20_000_000 });
    expect(range.items.every((p) => p.priceInCents >= 10_000_000 && p.priceInCents <= 20_000_000)).toBe(true);

    await expect(names({ inStockOnly: true })).resolves.not.toContain('Anillo inteligente Halo');
  });

  it('sorts and paginates in SQL', async () => {
    const featured = await names();
    expect(featured.at(-1)).toBe('Anillo inteligente Halo'); // sold out goes last
    expect(featured[0]).toBe('Teclado mecánico Forge'); // best rated

    const prices = (await search({ sort: 'price_asc' })).items.map((p) => p.priceInCents);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
    const desc = (await search({ sort: 'price_desc' })).items.map((p) => p.priceInCents);
    expect(desc).toEqual([...desc].sort((a, b) => b - a));
    await expect(names({ sort: 'rating', pageSize: 1 })).resolves.toEqual(['Teclado mecánico Forge']);
    await expect(names({ sort: 'name', pageSize: 2 })).resolves.toEqual([
      'Anillo inteligente Halo',
      'Audífonos deportivos Fit',
    ]);

    const page2 = await search({ sort: 'name', page: 2, pageSize: 12 });
    expect(page2).toMatchObject({ total: PRODUCT_SEED.length, page: 2, pageSize: 12 });
    expect(page2.items).toHaveLength(PRODUCT_SEED.length - 12);
  });

  it('counts products per category and finds by id', async () => {
    const counts = await repository.countByCategory();
    expect(counts.get('audio')).toBe(4);
    expect([...counts.values()].reduce((a, b) => a + b)).toBe(PRODUCT_SEED.length);

    const [first] = (await search()).items;
    await expect(repository.findById(first.id)).resolves.toEqual(first);
    await expect(repository.findById('6f1c1a2e-1a2b-4c3d-8e4f-5a6b7c8d9e0f')).resolves.toBeNull();
  });

  it('re-seeding updates the catalogue but keeps the stock already sold', async () => {
    const orm = db.dataSource.getRepository(ProductOrmEntity);
    await orm.update({ name: PRODUCT_SEED[0].name }, { stock: 1, description: 'old' });

    await expect(seeder.seed()).resolves.toEqual({ created: 0, updated: PRODUCT_SEED.length });
    const [pulse] = (await search({ search: 'inalambricos pulse' })).items;
    expect(pulse).toMatchObject({ stock: 1, description: PRODUCT_SEED[0].description });
  });
});
