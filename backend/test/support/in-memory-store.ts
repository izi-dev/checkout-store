import { applyProductQuery } from '../../src/modules/products/domain/product-query.js';
import { countCategories } from './product.fixture.js';
import { randomUUID } from 'node:crypto';
import { conflict, DomainError } from '../../src/shared/domain/domain-error.js';
import { err, ok, Result } from '../../src/shared/domain/result.js';
import type {
  Customer,
  CustomerRepository,
  NewCustomer,
} from '../../src/modules/customers/domain/customer.js';
import type {
  Delivery,
  DeliveryRepository,
  DeliveryStatus,
} from '../../src/modules/deliveries/domain/delivery.js';
import type { Product } from '../../src/modules/products/domain/product.js';
import type { ProductRepository } from '../../src/modules/products/domain/product.repository.js';
import type {
  NewPendingTransaction,
  PaymentOutcome,
  Transaction,
  TransactionRepository,
} from '../../src/modules/transactions/domain/transaction.js';

type StoredTransaction = Omit<Transaction, 'delivery'> & {
  idempotencyKey: string | null;
  deliveryId: string;
};

/** In-memory adapters sharing state, following the same rules as the SQL adapters. */
export class InMemoryStore {
  readonly products = new Map<string, Product>();
  readonly customers = new Map<string, Customer>();
  readonly transactions = new Map<string, StoredTransaction>();
  readonly deliveries = new Map<string, Delivery>();

  constructor(products: Product[] = []) {
    products.forEach((product) => this.products.set(product.id, product));
  }

  async upsertByEmail(data: NewCustomer): Promise<Customer> {
    const existing = [...this.customers.values()].find((c) => c.email === data.email);
    const customer = { id: existing?.id ?? randomUUID(), ...data };
    this.customers.set(customer.id, customer);
    return customer;
  }

  async findByIdempotencyKey(key: string): Promise<Transaction | null> {
    const stored = [...this.transactions.values()].find((t) => t.idempotencyKey === key);
    return stored ? this.toTransaction(stored) : null;
  }

  async createPending(data: NewPendingTransaction): Promise<Result<Transaction, DomainError>> {
    // All or nothing, like the SQL adapter.
    const short = data.items.find((item) => (this.products.get(item.productId)?.stock ?? 0) < item.quantity);
    if (short) return err(conflict(`Not enough stock for ${short.productName}`));
    for (const item of data.items) {
      const product = this.products.get(item.productId)!;
      this.products.set(product.id, { ...product, stock: product.stock - item.quantity });
    }

    const id = randomUUID();
    const delivery: Delivery = {
      id: randomUUID(),
      transactionId: id,
      status: 'AWAITING_PAYMENT',
      ...data.delivery,
    };
    this.deliveries.set(delivery.id, delivery);
    const { delivery: _ignored, ...rest } = data;
    this.transactions.set(id, {
      ...rest,
      id,
      status: 'PENDING',
      statusMessage: null,
      gatewayTransactionId: null,
      deliveryId: delivery.id,
      createdAt: new Date(),
    });
    return ok(this.toTransaction(this.transactions.get(id)!));
  }

  async attachGatewayTransaction(id: string, gatewayTransactionId: string): Promise<Transaction> {
    const stored = { ...this.transactions.get(id)!, gatewayTransactionId };
    this.transactions.set(id, stored);
    return this.toTransaction(stored);
  }

  async finalize(id: string, outcome: PaymentOutcome): Promise<Transaction> {
    const stored = this.transactions.get(id)!;
    if (stored.status !== 'PENDING') return this.toTransaction(stored);

    const updated = { ...stored, status: outcome.status, statusMessage: outcome.message };
    this.transactions.set(id, updated);
    if (outcome.status === 'APPROVED') {
      this.setDeliveryStatus(stored.deliveryId, 'PREPARING');
    } else {
      for (const item of stored.items) {
        const product = this.products.get(item.productId)!;
        this.products.set(product.id, { ...product, stock: product.stock + item.quantity });
      }
      this.setDeliveryStatus(stored.deliveryId, 'CANCELLED');
    }
    return this.toTransaction(updated);
  }

  async updateStatus(id: string, status: DeliveryStatus): Promise<Delivery> {
    return this.setDeliveryStatus(id, status);
  }

  private setDeliveryStatus(id: string, status: DeliveryStatus): Delivery {
    const delivery = { ...this.deliveries.get(id)!, status };
    this.deliveries.set(id, delivery);
    return delivery;
  }

  private toTransaction({ idempotencyKey: _key, deliveryId, ...stored }: StoredTransaction): Transaction {
    const delivery = this.deliveries.get(deliveryId)!;
    return { ...stored, delivery: { id: delivery.id, status: delivery.status } };
  }

  /** One typed view per port (the ports share method names such as findById). */
  get productRepository(): ProductRepository {
    return {
      search: async (query) => applyProductQuery([...this.products.values()], query),
      findById: async (id) => this.products.get(id) ?? null,
      findByIds: async (ids) => ids.flatMap((id) => this.products.get(id) ?? []),
      countByCategory: async () => countCategories(this.products.values()),
    };
  }

  get customerRepository(): CustomerRepository {
    return {
      upsertByEmail: (data) => this.upsertByEmail(data),
      findById: async (id) => this.customers.get(id) ?? null,
    };
  }

  get transactionRepository(): TransactionRepository {
    return {
      findById: async (id) => {
        const stored = this.transactions.get(id);
        return stored ? this.toTransaction(stored) : null;
      },
      findByIdempotencyKey: (key) => this.findByIdempotencyKey(key),
      findByReference: async (reference) => {
        const stored = [...this.transactions.values()].find((t) => t.reference === reference);
        return stored ? this.toTransaction(stored) : null;
      },
      createPending: (data) => this.createPending(data),
      attachGatewayTransaction: (id, gatewayId) => this.attachGatewayTransaction(id, gatewayId),
      finalize: (id, outcome) => this.finalize(id, outcome),
    };
  }

  get deliveryRepository(): DeliveryRepository {
    return {
      findById: async (id) => this.deliveries.get(id) ?? null,
      updateStatus: (id, status) => this.updateStatus(id, status),
    };
  }
}
