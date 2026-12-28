// The planned API plans (src/lib/plans.js) and the Coming Soon /pricing/ page strings.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PLANS, PLANS_LAUNCHED } from '../src/lib/plans.js';
import { pricingStrings, pricingLangs } from '../src/i18n/pricing.js';

test('the V1 matrix prices and allowances', () => {
  assert.deepEqual([PLANS.builder.price.monthly, PLANS.builder.price.yearly, PLANS.business.price.monthly, PLANS.business.price.yearly], [29, 290, 99, 990]);
  assert.deepEqual([PLANS.free.monthly_requests, PLANS.builder.monthly_requests, PLANS.business.monthly_requests], [null, 50000, 500000]);
  assert.equal(PLANS_LAUNCHED, false, 'Plans are Coming Soon: no checkout, no keys, nothing gated (Jed, 2026-12-28)');
});

test('pricing page strings have the same keys in every language and say Coming Soon', () => {
  const shape = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? v.length : v && typeof v === 'object' ? shape(v) : typeof v]));
  const en = shape(pricingStrings('en'));
  assert.equal(pricingLangs().length, 9);
  for (const l of pricingLangs()) {
    assert.deepEqual(shape(pricingStrings(l)), en, l);
    assert.ok(pricingStrings(l).soon.length > 0, l);
  }
  // No promise that a plan drops upstream attribution.
  for (const l of pricingLangs()) assert.ok(!/no attribution/i.test(JSON.stringify(pricingStrings(l))), l);
});
