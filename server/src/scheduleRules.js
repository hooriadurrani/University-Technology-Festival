import { Event, Entry } from './models.js';

export async function hasParticipantScheduleConflict(event, roster, session) {
  if (!event.sessionStart || !event.sessionEnd || !roster?.length) return false;
  const overlaps = await Event.find({
    _id: { $ne: event._id }, canceledAt: null,
    sessionStart: { $lt: event.sessionEnd }, sessionEnd: { $gt: event.sessionStart }
  }).session(session);
  if (!overlaps.length) return false;
  const ids = overlaps.map(x => x._id);
  return !!(await Entry.exists({ event: { $in: ids }, status: 'confirmed', roster: { $in: roster } }).session(session));
}
