import { Inject, Injectable } from '@nestjs/common';
import { DomainError, notFound } from '../../../shared/domain/domain-error.js';
import { fromNullable, Result } from '../../../shared/domain/result.js';
import type { Customer, CustomerRepository } from '../domain/customer.js';
import { CUSTOMER_REPOSITORY } from '../domain/customer.js';

@Injectable()
export class GetCustomerUseCase {
  constructor(@Inject(CUSTOMER_REPOSITORY) private readonly customers: CustomerRepository) {}

  async execute(id: string): Promise<Result<Customer, DomainError>> {
    return fromNullable(await this.customers.findById(id), () => notFound(`Customer ${id} not found`));
  }
}
