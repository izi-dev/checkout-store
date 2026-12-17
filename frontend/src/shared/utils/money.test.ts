import { formatMoney } from './money';

describe('formatMoney', () => {
  it('formats cents as Colombian pesos without decimals', () => {
    expect(formatMoney(18_990_000)).toMatch(/\$\s?189\.900/);
  });

  it('supports other currencies', () => {
    expect(formatMoney(1000, 'USD')).toContain('10');
  });
});
