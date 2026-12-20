export const roundRupeesHalfUp = value => Math.floor(Number(value) + 0.5);
export const calculateCharge = (fee, opening, closing, confirmedAt) => {
  const midpoint = (+new Date(opening) + +new Date(closing)) / 2;
  const discounted = +new Date(confirmedAt) < midpoint;
  const discountPercent = discounted ? 10 : 0;
  return { discountPercent, charge: roundRupeesHalfUp(Number(fee) * (100 - discountPercent) / 100) };
};
export const refundEntitlement = (verifiedAmount, organizerWithdrawal = false) =>
  roundRupeesHalfUp(Number(verifiedAmount) * (organizerWithdrawal ? 1 : 0.7));
export const requiredVenueSeats = (format, advertisedCapacity) =>
  Number(advertisedCapacity) * (format === 'Competition' ? 4 : 1);
export function isAllowedSession(start, end) {
  const a = new Date(start), b = new Date(end);
  if (!Number.isFinite(+a) || !Number.isFinite(+b) || b <= a) return false;
  const parts = d => {
    const p = new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Karachi',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(d).split(':').map(Number);
    return p;
  };
  for (const d of [a,b]) {
    const [hour,minute] = parts(d);
    if (![0,30].includes(minute) || hour < 9 || hour > 18 || (hour === 18 && minute !== 0)) return false;
  }
  const day = d => new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Karachi',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
  return day(a) === day(b);
}
export function qualifiesTeam(roster, presentIds, captainId) {
  const present = new Set(presentIds.map(String));
  return present.has(String(captainId)) && present.size >= Math.ceil(roster.length * 0.75);
}
export function weightedScore(design, execution, impact) {
  return design * 0.35 + execution * 0.20 + impact * 0.45;
}
export const roundScore2 = value => Math.floor((Number(value) + Number.EPSILON) * 100 + 0.5) / 100;

export function canEditEvaluation(event) {
  return event?.format === 'Competition' &&
    Boolean(event.attendanceFinalizedAt) &&
    !event.canceledAt &&
    !event.resultsPublishedAt;
}

export function canWithdrawAfterAttendance(event) {
  return !event?.attendanceOpenedAt;
}
