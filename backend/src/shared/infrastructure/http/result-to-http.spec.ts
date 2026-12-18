import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  conflict,
  gatewayError,
  notFound,
  unauthorized,
  validationError,
} from '../../domain/domain-error.js';
import { err, ok } from '../../domain/result.js';
import { unwrapOrThrow } from './result-to-http.js';

describe('unwrapOrThrow', () => {
  it('returns the value on success', () => {
    expect(unwrapOrThrow(ok('value'))).toBe('value');
  });

  it.each([
    [notFound('nf'), NotFoundException],
    [validationError('bad'), BadRequestException],
    [conflict('dup'), ConflictException],
    [gatewayError('down'), BadGatewayException],
    [unauthorized('no'), UnauthorizedException],
  ])('maps %o to the right HTTP exception', (error, exception) => {
    expect(() => unwrapOrThrow(err(error))).toThrow(exception);
  });
});
