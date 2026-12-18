export type DomainErrorKind = 'NOT_FOUND' | 'VALIDATION' | 'CONFLICT' | 'GATEWAY' | 'UNAUTHORIZED';

export interface DomainError {
  readonly kind: DomainErrorKind;
  readonly message: string;
}

export const notFound = (message: string): DomainError => ({ kind: 'NOT_FOUND', message });
export const validationError = (message: string): DomainError => ({ kind: 'VALIDATION', message });
export const conflict = (message: string): DomainError => ({ kind: 'CONFLICT', message });
export const gatewayError = (message: string): DomainError => ({ kind: 'GATEWAY', message });
export const unauthorized = (message: string): DomainError => ({ kind: 'UNAUTHORIZED', message });
