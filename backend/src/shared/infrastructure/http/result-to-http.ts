import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  HttpException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { DomainError } from '../../domain/domain-error.js';
import { Result } from '../../domain/result.js';

const toHttpException = (error: DomainError): HttpException => {
  switch (error.kind) {
    case 'NOT_FOUND':
      return new NotFoundException(error.message);
    case 'VALIDATION':
      return new BadRequestException(error.message);
    case 'CONFLICT':
      return new ConflictException(error.message);
    case 'GATEWAY':
      return new BadGatewayException(error.message);
    case 'UNAUTHORIZED':
      return new UnauthorizedException(error.message);
  }
};

/** Leaves the railway at the HTTP edge: success value or the mapped HTTP error. */
export const unwrapOrThrow = <T>(result: Result<T, DomainError>): T => {
  if (result.ok) return result.value;
  throw toHttpException(result.error);
};
