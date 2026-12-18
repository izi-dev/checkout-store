import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { Customer, CustomerRepository, NewCustomer } from '../../domain/customer.js';
import { CustomerOrmEntity } from './customer.orm-entity.js';

const toDomain = ({ id, fullName, email, phone }: CustomerOrmEntity): Customer => ({
  id,
  fullName,
  email,
  phone,
});

@Injectable()
export class TypeOrmCustomerRepository implements CustomerRepository {
  constructor(
    @InjectRepository(CustomerOrmEntity)
    private readonly repository: Repository<CustomerOrmEntity>,
  ) {}

  async upsertByEmail(customer: NewCustomer): Promise<Customer> {
    // Single statement: safe when the same email pays twice at the same time.
    await this.repository.upsert(customer, { conflictPaths: ['email'] });
    return toDomain(await this.repository.findOneByOrFail({ email: customer.email }));
  }

  async findById(id: string): Promise<Customer | null> {
    const row = await this.repository.findOneBy({ id });
    return row ? toDomain(row) : null;
  }
}
