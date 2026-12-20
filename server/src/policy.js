import { Event, Festival } from './models.js';
import {isValidDateOnly} from './registrationRules.js';

export const eventState = (event, clock) => {
  if (!event.published) return 'Draft';
  if (event.canceledAt) return 'Canceled';
  if (clock < new Date(event.opening)) return 'Upcoming';
  if (clock < new Date(event.closing)) return 'Open';
  return 'Closed';
};
export const festivalDates = first => {
  if(!isValidDateOnly(first)) return [];
  const d = new Date(`${first}T00:00:00Z`);
  return [0,1,2].map(n => {
    const x = new Date(d); x.setUTCDate(x.getUTCDate()+n);
    return x.toISOString().slice(0,10);
  });
};
export async function getFestival() {
  let f = await Festival.findOne();
  if (!f) f = await Festival.create({});
  return f;
}

export async function validateEvent(input, old=null) {
  const title=String(input.title??old?.title??'').trim();
  const description=String(input.description??old?.description??'').trim();
  const format=input.format??old?.format;
  const capacity=Number(input.capacity??old?.capacity);
  const fee=Number(input.fee??old?.fee);
  const opening=new Date(input.opening??old?.opening);
  const closing=new Date(input.closing??old?.closing);
  const code=String(input.code??old?.code??'').trim().toUpperCase();
  if (!/^[A-Z0-9]+$/.test(code)) throw Error('Event code must contain uppercase English letters and digits only.');
  if (!title || !description) throw Error('Title and description are required.');
  if (!['Workshop','Competition'].includes(format)) throw Error('Choose Workshop or Competition.');
  if (!Number.isInteger(capacity)||capacity<1||capacity>24) throw Error('Capacity must be a whole number from 1 to 24.');
  if (!Number.isInteger(fee)||fee<0||fee>4500) throw Error('Fee must be a whole number from PKR 0 to 4,500.');
  if (isNaN(opening)||isNaN(closing)||opening>=closing) throw Error('Opening must be earlier than closing.');
  if(opening.getSeconds()!==0||opening.getMilliseconds()!==0||closing.getSeconds()!==0||closing.getMilliseconds()!==0) throw Error('Event opening and closing must use one-minute precision.');
  const f=await getFestival();
  if (!f.firstDate) throw Error('Administrator must configure the festival first.');
  if(!isValidDateOnly(f.firstDate)) throw Error('Festival first date is invalid.');
  const first=new Date(`${f.firstDate}T00:00:00+05:00`);
  if (!(closing < first)) throw Error('Event closing must be strictly before midnight on the first festival date.');
  return {code,title,description,format,capacity,fee,opening,closing};
}
export async function checkWorkshopOverlap(candidate, excludeId=null) {
  if (candidate.format!=='Workshop') return;
  const docs=await Event.find({published:true,format:'Workshop',fee:candidate.fee,...(excludeId?{_id:{$ne:excludeId}}:{})});
  const windows=[...docs.map(e=>({start:+new Date(e.opening),end:+new Date(e.closing)})),
    {start:+new Date(candidate.opening),end:+new Date(candidate.closing)}].sort((a,b)=>a.start-b.start);
  const points=[...new Set(windows.flatMap(w=>[w.start,w.end-1]))].sort((a,b)=>a-b);
  for (const p of points) {
    const active=windows.filter(w=>w.start<=p&&p<w.end).length;
    if(active>2) throw Error('Publication rejected: no more than two published Workshops with the same fee may overlap.');
  }
}
