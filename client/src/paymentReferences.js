export function normalizePaymentReference(reference) {
  return String(reference ?? '').trim().toLowerCase();
}

export function paymentReferenceAlreadyUsed(reference, payments = []) {
  const key = normalizePaymentReference(reference);
  return Boolean(key) && payments.some(payment => normalizePaymentReference(payment.reference) === key);
}
