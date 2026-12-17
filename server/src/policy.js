
import { Event, Festival } from './models.js';

// Determine event state using the stored festival clock.
export const eventState = (event, clock) => {
  if (!event.published) return 'Draft';
  if (clock < new Date(event.opening)) return 'Upcoming';
  if (clock < new Date(event.closing)) return 'Open';
  return 'Closed';
};

// Generate exactly three consecutive festival dates.
export const festivalDates = first => {
  const d = new Date(`${first}T00:00:00+05:00`);

  return [0, 1, 2].map(n => {
    const x = new Date(d);
    x.setUTCDate(x.getUTCDate() + n);
    return x.toISOString().slice(0, 10);
  });
};

// Get configured festival.
export async function getFestival() {
  const f = await Festival.findOne();

  if (!f) {
    throw Error(
      'Festival is not configured. Administrator must configure it first.'
    );
  }

  return f;
}

// Validate event information.
export async function validateEvent(input, old = null) {
  const title = String(input.title ?? old?.title ?? '').trim();
  const description = String(input.description ?? old?.description ?? '').trim();
  const format = input.format ?? old?.format;
  const capacity = Number(input.capacity ?? old?.capacity);
  const fee = Number(input.fee ?? old?.fee);
  const opening = new Date(input.opening ?? old?.opening);
  const closing = new Date(input.closing ?? old?.closing);
  const code = String(input.code ?? old?.code ?? '').trim().toUpperCase();

  // Event code validation.
  if (!/^[A-Z0-9]+$/.test(code)) {
    throw Error(
      'Event code must contain uppercase English letters and digits only.'
    );
  }

  // Required text validation.
  if (!title || !description) {
    throw Error('Title and description are required.');
  }

  // Event format validation.
  if (!['Workshop', 'Competition'].includes(format)) {
    throw Error('Choose Workshop or Competition.');
  }

  // Capacity validation.
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 24) {
    throw Error('Capacity must be a whole number from 1 to 24.');
  }

  // Fee validation.
  if (!Number.isInteger(fee) || fee < 0 || fee > 4500) {
    throw Error('Fee must be a whole number from PKR 0 to 4,500.');
  }

  // Opening and closing validation.
  if (
    isNaN(opening) ||
    isNaN(closing) ||
    opening >= closing
  ) {
    throw Error('Opening must be earlier than closing.');
  }

  // Event times must use one-minute precision.
  if (
    opening.getUTCSeconds() !== 0 ||
    opening.getUTCMilliseconds() !== 0 ||
    closing.getUTCSeconds() !== 0 ||
    closing.getUTCMilliseconds() !== 0
  ) {
    throw Error(
      'Event opening and closing must use one-minute precision.'
    );
  }

  // Festival must already be configured.
  const f = await getFestival();

  if (!f.firstDate) {
    throw Error('Administrator must configure the festival first.');
  }

  // Event must close before midnight on the first festival date.
  const first = new Date(`${f.firstDate}T00:00:00+05:00`);

  if (!(closing < first)) {
    throw Error(
      'Event closing must be strictly before midnight on the first festival date.'
    );
  }

  return {
    code,
    title,
    description,
    format,
    capacity,
    fee,
    opening,
    closing
  };
}

// Check maximum two overlapping published Workshops
// with the same fee.
export async function checkWorkshopOverlap(candidate, excludeId = null) {
  if (candidate.format !== 'Workshop') return;

  const docs = await Event.find({
    published: true,
    format: 'Workshop',
    fee: candidate.fee,
    ...(excludeId ? { _id: { $ne: excludeId } } : {})
  });

  const windows = [
    ...docs.map(e => ({
      start: +new Date(e.opening),
      end: +new Date(e.closing)
    })),
    {
      start: +new Date(candidate.opening),
      end: +new Date(candidate.closing)
    }
  ];

  const points = [
    ...new Set(windows.flatMap(w => [w.start, w.end - 1]))
  ].sort((a, b) => a - b);

  for (const p of points) {
    const active = windows.filter(
      w => w.start <= p && p < w.end
    ).length;

    if (active > 2) {
      throw Error(
        'Publication rejected: no more than two published Workshops with the same fee may overlap.'
      );
    }
  }
}
