export interface Customer {
  readonly id: string;
  readonly fullName: string;
  readonly email: string;
  readonly phone: string;
}

export type NewCustomer = Omit<Customer, 'id'>;

/** Output port. A customer is identified by email: a returning buyer updates their data. */
export interface CustomerRepository {
  upsertByEmail(customer: NewCustomer): Promise<Customer>;
  findById(id: string): Promise<Customer | null>;
}

export const CUSTOMER_REPOSITORY = Symbol('CUSTOMER_REPOSITORY');

/** PII is never returned in full by the API. */
export const maskEmail = (email: string): string => {
  const [user, domain] = email.split('@');
  return `${user.slice(0, 1)}***@${domain}`;
};

export const maskPhone = (phone: string): string =>
  `${'*'.repeat(Math.max(phone.length - 4, 0))}${phone.slice(-4)}`;
