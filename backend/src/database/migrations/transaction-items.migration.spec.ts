import { startPostgres } from '../../../test/support/postgres.js';

/** Production already has orders: the migration must move them to lines, and back, without losing data. */
describe('TransactionItems migration (PostgreSQL)', () => {
  let db: Awaited<ReturnType<typeof startPostgres>>;
  const sql = <T = Record<string, unknown>>(query: string, params: unknown[] = []) =>
    db.dataSource.query(query, params) as Promise<T[]>;

  beforeAll(async () => {
    db = await startPostgres();
  }, 60_000);
  afterAll(() => db.stop());

  it('turns every existing order into one line, and the down migration restores it', async () => {
    const [product] = await sql<{ id: string }>(
      `INSERT INTO products (name, description, price_in_cents, stock, image_url) VALUES ('Parlante', 'd', 1000, 5, '/x') RETURNING id`,
    );
    const [customer] = await sql<{ id: string }>(
      `INSERT INTO customers (full_name, email, phone) VALUES ('Ana', 'ana@example.com', '3001234567') RETURNING id`,
    );

    // Back to the old schema and create an order the old way (one product per order).
    await db.dataSource.undoLastMigration();
    const [order] = await sql<{ id: string }>(
      `INSERT INTO transactions (reference, status, product_id, customer_id, quantity, currency, product_amount_in_cents, base_fee_in_cents, delivery_fee_in_cents, total_in_cents)
       VALUES ('CS-OLD-1', 'APPROVED', $1, $2, 3, 'COP', 3000, 10, 20, 3030) RETURNING id`,
      [product.id, customer.id],
    );

    await db.dataSource.runMigrations();
    await expect(
      sql(
        `SELECT product_id, product_name, quantity, unit_price_in_cents, amount_in_cents FROM transaction_items WHERE transaction_id = $1`,
        [order.id],
      ),
    ).resolves.toEqual([
      {
        product_id: product.id,
        product_name: 'Parlante',
        quantity: 3,
        unit_price_in_cents: '1000',
        amount_in_cents: '3000',
      },
    ]);
    const columns = await sql<{ column_name: string }>(
      `SELECT column_name FROM information_schema.columns WHERE table_name = 'transactions'`,
    );
    expect(columns.map((column) => column.column_name)).not.toContain('product_id');

    await db.dataSource.undoLastMigration();
    await expect(
      sql(`SELECT product_id, quantity FROM transactions WHERE id = $1`, [order.id]),
    ).resolves.toEqual([{ product_id: product.id, quantity: 3 }]);
    await db.dataSource.runMigrations();
  });
});
