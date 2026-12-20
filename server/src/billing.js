import { Invoice } from './models.js';
import { calculateCharge } from './task3Rules.js';

export function roundedRupees(value) { return Math.floor(Number(value) + 0.5); }

export async function createInvoiceForConfirmedEntry(entry, event, confirmedAt, session) {
  const existing = await Invoice.findOne({ entry: entry._id }).session(session);
  if (existing) return existing;
  const {discountPercent,charge} = calculateCharge(event.fee,event.opening,event.closing,confirmedAt);
  const invoice = new Invoice({
    entry: entry._id, event: event._id, payer: entry.captain || entry.entrant,
    originalFee: event.fee, discountPercent, charge, confirmedAt,
    balance: charge, verifiedAmount: 0, refundEntitlement: 0, refundsPaid: 0
  });
  if (charge === 0) invoice.settledAt = confirmedAt;
  await invoice.save({ session });
  return invoice;
}
