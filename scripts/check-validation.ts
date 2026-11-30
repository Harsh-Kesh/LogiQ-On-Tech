// Self-check for src/lib/validation.ts + checkout-validation.ts. Run: npx ts-node --compiler-options '{"module":"CommonJS"}' scripts/check-validation.ts
import assert from 'node:assert/strict';
import { auPhoneError, auPostcodeError, emailError, personNameError, moneyError, priceError, intError, auAddressErrors } from '../src/lib/validation';
import { checkoutErrors, cleanCheckoutForm, cleanCartLines, checkoutAddress } from '../src/lib/checkout-validation';

for (const ok of ['0412 345 678', '+61 412 345 678', '(02) 9123 4567', '1300 123 456', '131 450']) assert.equal(auPhoneError(ok), null, ok);
for (const bad of ['12345', '0112 345 678', '+1 555 123 4567', 'call me', '04123456789']) assert.ok(auPhoneError(bad), bad);
assert.equal(auPhoneError(''), null, 'optional by default');
assert.ok(auPhoneError('', { required: true }));

assert.equal(auPostcodeError('2000', 'NSW'), null);
assert.equal(auPostcodeError('0800', 'NT'), null);
assert.equal(auPostcodeError('2600', 'ACT'), null);
assert.ok(auPostcodeError('3000', 'NSW'), 'VIC postcode under NSW');
assert.ok(auPostcodeError('200', 'NSW'));
assert.ok(auPostcodeError('20a0'));

assert.equal(emailError('jane.smith+x@company.com.au'), null);
for (const bad of ['jane', 'jane@', 'jane@x', 'a b@x.com']) assert.ok(emailError(bad), bad);

assert.equal(personNameError("Mary-Jane O'Neil"), null);
assert.equal(personNameError('José Núñez'), null);
assert.ok(personNameError('J'));
assert.ok(personNameError('<script>'));

assert.equal(moneyError('25', 'Amount'), null);
assert.equal(moneyError('25.50', 'Amount'), null);
assert.ok(moneyError('25.505', 'Amount'));
assert.equal(priceError('0.0125', 'Unit price'), null, '4dp prices ok');
assert.ok(priceError('0.01255', 'Unit price'));
assert.ok(moneyError('-1', 'Amount'));
assert.equal(intError('3', 'Qty', 1, 999), null);
assert.ok(intError('1.5', 'Qty', 1, 999));
assert.ok(intError('0', 'Qty', 1, 999));

assert.ok(auAddressErrors({ line1: 'Smith St', suburb: 'Sydney', state: 'NSW', postcode: '2000' }).line1, 'street number required');
assert.deepEqual(auAddressErrors({ line1: 'PO Box 12', suburb: 'Sydney', state: 'NSW', postcode: '2000' }), {});

const good = cleanCheckoutForm({ customerName: ' Jane  Smith ', customerEmail: 'Jane@Company.com', customerPhone: '0412 345 678', line1: '12 Smith St', line2: '', suburb: 'Sydney', state: 'nsw', postcode: '2000' });
assert.deepEqual(checkoutErrors(good), {});
assert.equal(good.customerEmail, 'jane@company.com');
assert.equal(checkoutAddress(good), '12 Smith St, Sydney NSW 2000');
assert.ok(checkoutErrors({ ...good, customerName: 'Jane' }).customerName, 'needs first + last name');
assert.ok(checkoutErrors({ ...good, postcode: '3000' }).postcode);

assert.deepEqual(cleanCartLines([{ sku: 'A', quantity: 1 }, { sku: 'A', quantity: 2 }]), { lines: [{ sku: 'A', quantity: 3 }] }, 'dupes merged');
assert.ok('error' in cleanCartLines([]));
assert.ok('error' in cleanCartLines([{ sku: 'A', quantity: 0 }]));
assert.ok('error' in cleanCartLines([{ sku: 'A', quantity: 2.5 }]));
assert.ok('error' in cleanCartLines([{ sku: '', quantity: 1 }]));

console.log('validation checks passed');
