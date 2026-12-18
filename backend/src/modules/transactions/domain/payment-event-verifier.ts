import type { SignedPaymentEvent } from './payment-event.js';

/** Output port: tells whether an event really comes from the gateway. */
export interface PaymentEventVerifier {
  isAuthentic(event: SignedPaymentEvent): boolean;
}

export const PAYMENT_EVENT_VERIFIER = Symbol('PAYMENT_EVENT_VERIFIER');
