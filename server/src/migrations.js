import { Entry, Event, Invoice } from './models.js';
import { createInvoiceForConfirmedEntry } from './billing.js';

// One-time safe backfill for confirmed Task 2 entries that predate Task 3 invoices.
export async function ensureHistoricalInvoices() {
  const entries = await Entry.find({ confirmedAt: { $ne: null } });
  let created = 0;
  for (const entry of entries) {
    if (await Invoice.exists({ entry: entry._id })) continue;
    const event = await Event.findById(entry.event);
    if (!event) continue;
    try {
      const invoice = await createInvoiceForConfirmedEntry(entry, event, entry.confirmedAt || entry.createdAt || new Date(), null);
      if (entry.status === 'withdrawn') { invoice.balance = 0; invoice.refundDue = invoice.refundEntitlement; await invoice.save(); }
      created++;
    } catch (error) {
      if (error.code !== 11000) throw error;
    }
  }
  return created;
}
