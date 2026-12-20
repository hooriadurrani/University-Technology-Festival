import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizePaymentReference, paymentReferenceAlreadyUsed } from './paymentReferences.js';

test('payment references are normalized by trimming and case folding', () => {
  assert.equal(normalizePaymentReference('  QA-PAY-2027-A1  '), 'qa-pay-2027-a1');
});

test('a participant is warned before reusing a reference already in their payment history', () => {
  const payments = [{ reference: 'QA-Followup-Pay1' }];
  assert.equal(paymentReferenceAlreadyUsed(' qa-followup-pay1 ', payments), true);
  assert.equal(paymentReferenceAlreadyUsed('QA-Followup-Pay2', payments), false);
  assert.equal(paymentReferenceAlreadyUsed(' ', payments), false);
});
