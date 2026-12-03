import { shippingCost } from './shipping';

describe('costo de envío', () => {
  const rules = { flatRate: 250, freeFrom: 2000 };

  it('cobra la tarifa fija por debajo del umbral y es gratis desde el umbral', () => {
    expect(shippingCost(1, 150, rules)).toBe(250);
    expect(shippingCost(3, 1999, rules)).toBe(250);
    expect(shippingCost(3, 2000, rules)).toBe(0);
    expect(shippingCost(3, 3160, rules)).toBe(0);
  });

  it('sin productos no hay envío', () => {
    expect(shippingCost(0, 0, rules)).toBe(0);
  });

  it('sin umbral configurado, el envío se cobra siempre', () => {
    expect(shippingCost(2, 50_000, { flatRate: 250, freeFrom: null })).toBe(
      250,
    );
  });
});
