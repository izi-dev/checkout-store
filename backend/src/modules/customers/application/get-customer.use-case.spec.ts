import { InMemoryStore } from '../../../../test/support/in-memory-store.js';
import { maskEmail, maskPhone } from '../domain/customer.js';
import { GetCustomerUseCase } from './get-customer.use-case.js';

describe('customers', () => {
  it('upserts by email and finds by id', async () => {
    const store = new InMemoryStore();
    const first = await store.customerRepository.upsertByEmail({
      fullName: 'Ana',
      email: 'a@x.co',
      phone: '3001234567',
    });
    const second = await store.customerRepository.upsertByEmail({
      fullName: 'Ana P',
      email: 'a@x.co',
      phone: '3009999999',
    });
    expect(second.id).toBe(first.id);

    const useCase = new GetCustomerUseCase(store.customerRepository);
    await expect(useCase.execute(first.id)).resolves.toMatchObject({
      ok: true,
      value: { fullName: 'Ana P' },
    });
    await expect(useCase.execute('x')).resolves.toMatchObject({ ok: false, error: { kind: 'NOT_FOUND' } });
  });

  it('masks PII', () => {
    expect(maskEmail('ana.perez@example.com')).toBe('a***@example.com');
    expect(maskPhone('3001234567')).toBe('******4567');
    expect(maskPhone('12')).toBe('12');
  });
});
