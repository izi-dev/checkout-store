import { DomainError, validationError } from '../../../shared/domain/domain-error.js';
import { err, ok, Result } from '../../../shared/domain/result.js';

/**
 * AWAITING_PAYMENT → PREPARING (payment approved: product assigned) → SHIPPED → DELIVERED
 * AWAITING_PAYMENT → CANCELLED (payment declined / failed)
 */
export type DeliveryStatus = 'AWAITING_PAYMENT' | 'PREPARING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';

export interface Delivery {
  readonly id: string;
  readonly transactionId: string;
  readonly recipientName: string;
  readonly phone: string;
  readonly address: string;
  readonly city: string;
  readonly region: string;
  readonly status: DeliveryStatus;
}

export type NewDelivery = Pick<Delivery, 'recipientName' | 'phone' | 'address' | 'city' | 'region'>;

/** Transitions an operator may request through the API; payment-driven ones are internal. */
const MANUAL_TRANSITIONS: Readonly<Record<DeliveryStatus, readonly DeliveryStatus[]>> = {
  AWAITING_PAYMENT: [],
  PREPARING: ['SHIPPED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

export const changeDeliveryStatus = (
  delivery: Delivery,
  next: DeliveryStatus,
): Result<Delivery, DomainError> =>
  MANUAL_TRANSITIONS[delivery.status].includes(next)
    ? ok({ ...delivery, status: next })
    : err(validationError(`Delivery cannot move from ${delivery.status} to ${next}`));

export interface DeliveryRepository {
  findById(id: string): Promise<Delivery | null>;
  updateStatus(id: string, status: DeliveryStatus): Promise<Delivery>;
}

export const DELIVERY_REPOSITORY = Symbol('DELIVERY_REPOSITORY');
