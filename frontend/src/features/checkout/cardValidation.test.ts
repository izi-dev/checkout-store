import {
  detectBrand,
  formatCardNumber,
  formatExpiry,
  isExpiryValid,
  isLuhnValid,
  parseExpiry,
  validateCard,
} from './cardValidation';

const NOW = new Date(2026, 11, 17); // 17 Dec 2026

describe('detectBrand', () => {
  it.each([
    ['4242 4242 4242 4242', 'VISA'],
    ['5105105105105100', 'MASTERCARD'],
    ['5555', 'MASTERCARD'],
    ['2221000000000009', 'MASTERCARD'],
    ['2720990000000007', 'MASTERCARD'],
  ])('%s → %s', (number, brand) => {
    expect(detectBrand(number)).toBe(brand);
  });

  it.each(['', '3782 8224 6310 005', '6011', '222', '2721000000000000'])(
    'returns null for %p',
    (number) => {
      expect(detectBrand(number)).toBeNull();
    },
  );
});

describe('isLuhnValid', () => {
  it('accepts valid numbers and rejects typos', () => {
    expect(isLuhnValid('4242424242424242')).toBe(true);
    expect(isLuhnValid('4111 1111 1111 1111')).toBe(true);
    expect(isLuhnValid('4242424242424241')).toBe(false);
    expect(isLuhnValid('')).toBe(false);
  });
});

describe('formatters', () => {
  it('groups card digits by four and caps at 16', () => {
    expect(formatCardNumber('4242a42424242424242999')).toBe('4242 4242 4242 4242');
    expect(formatCardNumber('42424')).toBe('4242 4');
  });

  it('formats expiry as MM/YY', () => {
    expect(formatExpiry('1')).toBe('1');
    expect(formatExpiry('12')).toBe('12');
    expect(formatExpiry('1228')).toBe('12/28');
    expect(formatExpiry('12/289')).toBe('12/28');
  });
});

describe('expiry', () => {
  it('parses MM/YY', () => {
    expect(parseExpiry('08/29')).toEqual({ month: 8, year: 2029 });
    expect(parseExpiry('13/29')).toBeNull();
    expect(parseExpiry('00/29')).toBeNull();
    expect(parseExpiry('829')).toBeNull();
  });

  it('is valid through the end of the expiry month', () => {
    expect(isExpiryValid('12/26', NOW)).toBe(true);
    expect(isExpiryValid('01/27', NOW)).toBe(true);
    expect(isExpiryValid('11/26', NOW)).toBe(false);
    expect(isExpiryValid('12/25', NOW)).toBe(false);
    expect(isExpiryValid('01/60', NOW)).toBe(false);
    expect(isExpiryValid('bad', NOW)).toBe(false);
  });
});

describe('validateCard', () => {
  const valid = { number: '4242 4242 4242 4242', holderName: 'Ana Pérez', expiry: '12/28', cvc: '123' };

  it('returns no errors for a valid card', () => {
    expect(validateCard(valid, NOW)).toEqual({});
  });

  it('uses the current date by default', () => {
    expect(validateCard({ ...valid, expiry: '12/99' })).toHaveProperty('expiry');
  });

  it('reports each invalid field', () => {
    expect(validateCard({ number: '4242', holderName: 'A1', expiry: '1', cvc: '12' }, NOW)).toEqual({
      number: 'El número debe tener 16 dígitos',
      holderName: 'Escribe el nombre como aparece en la tarjeta',
      expiry: 'Usa el formato MM/AA',
      cvc: 'El CVC tiene 3 dígitos',
    });
  });

  it('rejects unsupported brands, bad checksums and expired cards', () => {
    expect(validateCard({ ...valid, number: '6011111111111117' }, NOW).number).toBe(
      'Solo aceptamos tarjetas VISA y MasterCard',
    );
    expect(validateCard({ ...valid, number: '4242424242424241' }, NOW).number).toBe(
      'El número de tarjeta no es válido',
    );
    expect(validateCard({ ...valid, expiry: '01/20' }, NOW).expiry).toBe('La tarjeta está vencida');
  });
});
