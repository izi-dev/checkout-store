import { emptyDelivery, hasErrors, validateDelivery } from './deliveryValidation';

describe('validateDelivery', () => {
  const valid = {
    fullName: 'Ana Pérez',
    email: 'ana@example.com',
    phone: '300 123 4567',
    address: 'Calle 10 # 20-30',
    city: 'Medellín',
    region: 'Antioquia',
  };

  it('accepts a complete address', () => {
    expect(validateDelivery(valid)).toEqual({});
  });

  it('reports every missing or invalid field', () => {
    expect(Object.keys(validateDelivery(emptyDelivery)).sort()).toEqual(
      ['address', 'city', 'email', 'fullName', 'phone', 'region'].sort(),
    );
    expect(validateDelivery({ ...valid, email: 'ana@' }).email).toBeDefined();
    expect(validateDelivery({ ...valid, phone: '6041234567' }).phone).toBeDefined();
  });

  it('hasErrors tells whether an error map is empty', () => {
    expect(hasErrors({})).toBe(false);
    expect(hasErrors({ email: 'x' })).toBe(true);
  });
});
