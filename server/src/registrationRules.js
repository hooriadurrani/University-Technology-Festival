export const divisionRank = Object.freeze({ B: 0, A: 1, C: 2 });

export function compareWaitingClaims(a, b) {
  return (divisionRank[a.division] - divisionRank[b.division]) ||
    (new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime()) ||
    ((Number(a.submissionSequence)||0) - (Number(b.submissionSequence)||0)) ||
    (String(a._id) < String(b._id) ? -1 : String(a._id) > String(b._id) ? 1 : 0);
}

export function compareEventPriority(a, b) {
  const closingDifference = new Date(a.closing).getTime() - new Date(b.closing).getTime();
  if (closingDifference) return closingDifference;
  return String(a.code) < String(b.code) ? -1 : String(a.code) > String(b.code) ? 1 : 0;
}

export function isMinutePrecision(value) {
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && date.getSeconds() === 0 && date.getMilliseconds() === 0;
}

export function isValidDateOnly(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function threeConsecutiveDates(firstDate) {
  if (!isValidDateOnly(firstDate)) return [];
  const date = new Date(`${firstDate}T00:00:00Z`);
  return [0, 1, 2].map(offset => {
    const day = new Date(date);
    day.setUTCDate(day.getUTCDate() + offset);
    return day.toISOString().slice(0, 10);
  });
}
