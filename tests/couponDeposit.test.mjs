import test from 'node:test';
import assert from 'node:assert/strict';
import { discountedPackageQuote } from '../src/utils/couponDeposit.ts';

test('discounted package deposits use percentage or capped fixed rules', () => {
  const quote = { total: 1001, deposit: 800, balance: 201 };
  assert.deepEqual(discountedPackageQuote(quote, { type: 'percentage', amount: 25 }, 500), { total: 501, deposit: 125, balance: 376 });
  assert.deepEqual(discountedPackageQuote(quote, { type: 'fixed', amount: 800 }, 500), { total: 501, deposit: 501, balance: 0 });
  assert.equal(discountedPackageQuote(quote, { type: 'fixed' }, 0), quote);
});
