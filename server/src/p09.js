
import {Router} from 'express';
import mongoose from 'mongoose';
import {User,Event,Team,Entry,Invitation,Notice,Festival,AuditLog,TaskNotice} from './models.js';
import {createInvoiceForConfirmedEntry} from './billing.js';
import {hasParticipantScheduleConflict} from './scheduleRules.js';
import {auth,allow} from './middleware.js';
import {getFestival,eventState} from './policy.js';
import {compareWaitingClaims,compareEventPriority} from './registrationRules.js';

const r=Router();
const oid=x=>String(x?._id||x);
const fail=(res,e)=>res.status(e.status||400).json({message:e.message||'Request failed.'});

const notify=async(recipients,data,session)=>{
 const unique=[...new Set(recipients.map(oid))];
 if(unique.length) await Notice.insertMany(unique.map(recipient=>({...data,recipient,createdAt:data.createdAt||new Date()})),{session});
};

async function expireInvitations(filter,event,teamName,clock,session,reason='expired',excludeId=null){
 const query={...filter,outcome:'pending'};
 if(excludeId)query._id={$ne:excludeId};
 const list=await Invitation.find(query).session(session);
 for(const inv of list){
  inv.outcome='expired';
  inv.resolvedAt=clock;
  await inv.save({session});
  const name=teamName||(await Team.findById(inv.team).session(session))?.name||'';
  await notify([inv.recipient],{
   event:event?._id||inv.competition,
   eventCode:event?.code||inv.competitionCode,
   action:'invitation-expired',
   teamName:name,
   createdAt:clock,
   message:`Your invitation for ${event?.code||inv.competitionCode}${name?` (${name})`:''} expired (${reason}).`
  },session);
 }
}

const activeStatuses=['waiting','confirmed'];

async function confirmedCount(userId,session){
 return Entry.countDocuments({roster:userId,status:'confirmed'}).session(session);
}

async function eligible(entry,event,session){
 for(const member of entry.roster){
  if(await confirmedCount(member,session)>=5)return false;
 }
 if(await hasParticipantScheduleConflict(event,entry.roster,session))return false;
 return true;
}

async function orderedWaiting(eventId,session){
 const list=await Entry.find({event:eventId,status:'waiting'}).session(session);
 return list.sort(compareWaitingClaims);
}

export async function settleAll(session){
 const f=await Festival.findOneAndUpdate({},{$inc:{registrationRevision:1}},{new:true,session});
 if(!f)return;

 const events=await Event.find({
  published:true,
  canceledAt:null,
  opening:{$lte:f.clock},
  closing:{$gt:f.clock}
 }).session(session);

 events.sort(compareEventPriority);

 let changed=true,guard=0;
 while(changed&&guard++<500){
  changed=false;
  for(const event of events){
   const occupied=await Entry.countDocuments({event:event._id,status:'confirmed'}).session(session);
   let vacancies=event.capacity-occupied;
   if(vacancies<=0)continue;

   const queue=await orderedWaiting(event._id,session);
   for(const claim of queue){
    if(vacancies<=0)break;
    if(!(await eligible(claim,event,session)))continue;

    claim.status='confirmed';
    claim.confirmedAt=f.clock;
    await claim.save({session});
    await createInvoiceForConfirmedEntry(claim,event,f.clock,session);

    await AuditLog.create([{
     event:event._id,
     action:'system-entry-promoted',
     actor:'System',
     festivalTime:f.clock,
     before:{status:'waiting'},
     after:{status:'confirmed',entryId:claim._id},
     targetType:'Entry',
     targetId:String(claim._id)
    }],{session});

    let teamName='';
    if(claim.team){
     const team=await Team.findById(claim.team).session(session);
     teamName=team?.name||'Team entry';
     await Team.updateOne({_id:claim.team},{$set:{locked:true}},{session});
    }

    await notify(claim.roster,{
     event:event._id,
     eventCode:event.code,
     action:'promotion',
     teamName,
     entryId:claim._id,
     createdAt:f.clock,
     message:`Your ${teamName?`team ${teamName}`:'individual'} entry for ${event.code} has been promoted to confirmed.`
    },session);

    vacancies--;
    changed=true;
   }
  }
 }
}

export async function processFestivalAdvance(previous,next,configuration={}){
 const session=await mongoose.startSession();

 try{
  await session.withTransaction(async()=>{
   const festival=await Festival.findOne().session(session);

   if(!festival)throw Error('Festival is not configured.');
   if(+festival.clock!==+previous)throw Error('Festival clock changed; reload and retry.');

   if(configuration.title!==undefined)festival.title=configuration.title;
   if(configuration.firstDate!==undefined)festival.firstDate=configuration.firstDate;

   festival.clock=next;
   await festival.save({session});

   const closingEvents=await Event.find({
    published:true,
    closing:{$gt:previous,$lte:next}
   }).session(session);

   for(const event of closingEvents){
    const waiting=await Entry.find({
     event:event._id,
     status:'waiting'
    }).session(session);

    for(const entry of waiting){
     entry.status='expired';
     await entry.save({session});

     // FIXED: use next instead of the undefined variable f.clock
     await AuditLog.create([{
      event:event._id,
      action:'system-waiting-entry-expired',
      actor:'System',
      festivalTime:next,
      before:{status:'waiting'},
      after:{status:'expired',entryId:entry._id},
      targetType:'Entry',
      targetId:String(entry._id)
     }],{session});

     let teamName='';
     if(entry.team){
      const team=await Team.findById(entry.team).session(session);
      teamName=team?.name||'';
      await Team.updateOne({_id:entry.team},{$set:{locked:false}},{session});
     }

     await notify(entry.roster,{
      event:event._id,
      eventCode:event.code,
      action:'waiting-expired',
      teamName,
      entryId:entry._id,
      createdAt:next,
      message:`Your ${teamName?`team ${teamName}`:'individual'} waiting entry for ${event.code} expired when registration closed.`
     },session);
    }

    const pendingInvites=await Invitation.find({
     competition:event._id,
     outcome:'pending'
    }).session(session);

    for(const invite of pendingInvites){
     invite.outcome='expired';
     invite.resolvedAt=next;
     await invite.save({session});

     const inviteTeam=await Team.findById(invite.team).session(session);

     await notify([invite.recipient],{
      event:event._id,
      eventCode:event.code,
      action:'invitation-expired',
      teamName:inviteTeam?.name||'',
      createdAt:next,
      message:`Your invitation for ${event.code}${inviteTeam?.name?` (${inviteTeam.name})`:''} expired when registration closed.`
     },session);
    }
   }

   await settleAll(session);
  });
 }finally{
  await session.endSession();
 }
}

async function transaction(fn){
 const s=await mongoose.startSession();
 try{
  let out;
  await s.withTransaction(async()=>{
   out=await fn(s);
  });
  return out;
 }finally{
  await s.endSession();
 }
}

async function lockFestival(session){
 const f=await Festival.findOneAndUpdate({},{$inc:{registrationRevision:1}},{new:true,session});
 if(!f)throw Error('Festival is not configured.');
 return f;
}

r.get('/registration/events',auth,allow('participant'),async(req,res)=>{
 const f=await getFestival();
 const events=await Event.find({published:true,canceledAt:null}).sort({closing:1,code:1});
 const result=[];

 for(const e of events){
  const confirmed=await Entry.countDocuments({event:e._id,status:'confirmed'});
  const queue=await Entry.countDocuments({event:e._id,status:'waiting'});
  const mine=await Entry.findOne({
   event:e._id,
   roster:req.user._id,
   status:{$in:activeStatuses}
  }).select('status _id');

  result.push({
   code:e.code,
   title:e.title,
   format:e.format,
   state:eventState(e,f.clock),
   capacity:e.capacity,
   occupancy:confirmed,
   vacancies:Math.max(0,e.capacity-confirmed),
   queueSize:queue,
   myStatus:mine?.status||'none',
   eventId:e._id,
   remainingPlaces:Math.max(0,e.capacity-confirmed),
   unscheduled:!e.venue||!e.sessionStart,
   venue:e.venue,
   festivalDay:e.festivalDay,
   sessionStart:e.sessionStart,
   sessionEnd:e.sessionEnd
  });
 }

 res.json(result);
});

r.get('/registration/mine',auth,allow('participant'),async(req,res)=>{
 const teamIds=await Team.find({members:req.user._id}).distinct('_id');

 const [entries,teams,received,sent,teamInvitations,notices,confirmed,unread,taskNotices,taskUnread]=await Promise.all([
  Entry.find({roster:req.user._id})
   .populate({path:'event',select:'code title closing sessionStart sessionEnd festivalDay venue canceledAt',populate:{path:'venue',select:'code name seats'}})
   .populate('team','name')
   .populate('roster','name email division')
   .populate('originalRoster','name email division')
   .populate('originalCaptain','name email')
   .populate('captain','name email')
   .sort({submittedAt:-1,submissionSequence:-1}),

  Team.find({members:req.user._id})
   .populate('competition','code title')
   .populate('captain','name email')
   .populate('members','name email'),

  Invitation.find({recipient:req.user._id})
   .populate('competition','code title')
   .populate('team','name')
   .populate('sender','name email')
   .sort({sentAt:-1}),

  Invitation.find({sender:req.user._id})
   .populate('competition','code title')
   .populate('team','name')
   .populate('recipient','name email')
   .sort({sentAt:-1}),

  Invitation.find({team:{$in:teamIds},outcome:'pending'})
   .populate('competition','code title')
   .populate('team','name')
   .populate('sender','name email')
   .populate('recipient','name email')
   .sort({sentAt:-1}),

  Notice.find({recipient:req.user._id}).sort({createdAt:-1}).limit(100),
  Entry.countDocuments({roster:req.user._id,status:'confirmed'}),
  Notice.countDocuments({recipient:req.user._id,readAt:null}),
  TaskNotice.find({recipient:req.user._id}).sort({createdAt:-1}).limit(100),
  TaskNotice.countDocuments({recipient:req.user._id,readAt:null})
 ]);

 const confirmedSessions=entries
  .filter(x=>x.status==='confirmed'&&x.event?.sessionStart)
  .sort((a,b)=>+new Date(a.event.sessionStart)-+new Date(b.event.sessionStart));

 const waitingEntries=entries.filter(x=>x.status==='waiting');
 const unscheduledCommitments=entries.filter(x=>x.status==='confirmed'&&!x.event?.sessionStart);

 res.json({
  entries,
  confirmedSessions,
  waitingEntries,
  unscheduledCommitments,
  teams,
  receivedInvitations:received,
  sentInvitations:sent,
  teamInvitations,
  notices,
  taskNotices,
  unreadCount:unread,
  taskUnreadCount:taskUnread,
  confirmedCount:confirmed,
  remainingAllowance:Math.max(0,5-confirmed)
 });
});

r.post('/teams',auth,allow('participant'),async(req,res)=>{
 try{
  const result=await transaction(async s=>{
   const f=await lockFestival(s);
   const event=await Event.findOne({
    code:String(req.body.competitionCode||'').toUpperCase(),
    format:'Competition',
    published:true
   }).session(s);

   if(!event)throw Error('Published competition not found.');
   if(eventState(event,f.clock)!=='Open')throw Error('Team formation is allowed only while registration is open.');

   const name=String(req.body.name||'').trim();
   if(!name)throw Error('Enter a team name.');

   const exists=await Team.findOne({competition:event._id,members:req.user._id}).session(s);
   if(exists)throw Error('You already belong to a team in this competition.');

   await User.updateOne({_id:req.user._id},{$inc:{registrationRevision:1}},{session:s});

   const team=await Team.create([{
    competition:event._id,
    name,
    captain:req.user._id,
    members:[req.user._id]
   }],{session:s});

   await expireInvitations({competition:event._id,recipient:req.user._id},event,'',f.clock,s,'you formed a team');
   return team[0];
  });

  res.status(201).json(result);
 }catch(e){
  fail(res,e);
 }
});

r.post('/teams/:id/invitations',auth,allow('participant'),async(req,res)=>{
 try{
  const inv=await transaction(async s=>{
   const f=await lockFestival(s);

   const team=await Team.findOneAndUpdate(
    {_id:req.params.id,captain:req.user._id,locked:false},
    {$inc:{registrationRevision:1}},
    {new:true,session:s}
   );

   if(!team||oid(team.captain)!==oid(req.user._id))throw Error('Only the captain may invite members.');
   if(team.locked)throw Error('The team roster is locked.');

   const event=await Event.findById(team.competition).session(s);
   if(!event||eventState(event,f.clock)!=='Open')throw Error('Registration is not open.');
   if(team.members.length>=4)throw Error('A team can contain at most four members, including its captain.');

   const recipient=await User.findOne({
    email:String(req.body.email||'').trim().toLowerCase(),
    role:'participant'
   }).session(s);

   if(!recipient)throw Error('No registered participant has that email.');
   if(team.members.some(x=>oid(x)===oid(recipient._id)))throw Error('That participant is already a member.');

   const pending=await Invitation.findOne({
    competition:event._id,
    team:team._id,
    recipient:recipient._id,
    outcome:'pending'
   }).session(s);

   if(pending)throw Error('An outstanding invitation already exists for this person.');

   const busy=await Team.findOne({competition:event._id,members:recipient._id}).session(s);
   if(busy)throw Error('That participant already belongs to a team in this competition.');

   const doc=await Invitation.create([{
    competition:event._id,
    competitionCode:event.code,
    team:team._id,
    sender:req.user._id,
    recipient:recipient._id,
    sentAt:f.clock
   }],{session:s});

   await notify([recipient._id],{
    event:event._id,
    eventCode:event.code,
    action:'invitation',
    teamName:team.name,
    createdAt:f.clock,
    message:`You were invited to ${team.name} for ${event.code}.`
   },s);

   return doc[0];
  });

  res.status(201).json(inv);
 }catch(e){
  fail(res,e);
 }
});

r.post('/invitations/:id/:decision',auth,allow('participant'),async(req,res)=>{
 try{
  const result=await transaction(async s=>{
   const inv=await Invitation.findById(req.params.id).session(s);

   if(!inv||oid(inv.recipient)!==oid(req.user._id))throw Error('Only the invitation recipient may respond.');
   if(inv.outcome!=='pending')throw Error('Invitation is no longer outstanding.');
   if(!['accept','decline'].includes(req.params.decision))throw Error('Invalid invitation decision.');

   const f=await lockFestival(s);
   const event=await Event.findById(inv.competition).session(s);
   const team=await Team.findById(inv.team).session(s);

   if(!team||!event||eventState(event,f.clock)!=='Open'||team.locked){
    inv.outcome='expired';
    inv.resolvedAt=f.clock;
    await inv.save({session:s});

    await notify([inv.recipient],{
     event:inv.competition,
     eventCode:inv.competitionCode,
     action:'invitation-expired',
     teamName:team?.name||'',
     createdAt:f.clock,
     message:`Your invitation for ${inv.competitionCode} expired because registration closed or the team was locked.`
    },s);

    return {expired:true};
   }

   if(req.params.decision==='accept'){
    await User.updateOne({_id:req.user._id},{$inc:{registrationRevision:1}},{session:s});
    if(team.members.length>=4)throw Error('Team is already full.');

    const membership=await Team.findOne({competition:event._id,members:req.user._id}).session(s);
    if(membership)throw Error('You already belong to a team in this competition.');

    team.members.push(req.user._id);
    await team.save({session:s});

    await expireInvitations({competition:event._id,recipient:req.user._id},event,team.name,f.clock,s,'you joined a team',inv._id);
   }

   inv.outcome=req.params.decision==='accept'?'accepted':'declined';
   inv.resolvedAt=f.clock;
   await inv.save({session:s});

   await notify([inv.sender],{
    event:event._id,
    eventCode:event.code,
    action:inv.outcome,
    teamName:team.name,
    createdAt:f.clock,
    message:`${req.user.name} ${inv.outcome} your invitation for ${event.code}.`
   },s);

   return inv;
  });

  if(result?.expired)return res.status(410).json({message:'Invitation has expired.'});
  res.json(result);
 }catch(e){
  fail(res,e);
 }
});

r.delete('/invitations/:id',auth,allow('participant'),async(req,res)=>{
 try{
  const inv=await transaction(async s=>{
   const x=await Invitation.findById(req.params.id).session(s);
   if(!x)throw Error('Invitation not found.');
   if(x.outcome!=='pending')throw Error('Invitation is no longer outstanding.');

   const f=await lockFestival(s);
   const event=await Event.findById(x.competition).session(s);
   const team=await Team.findById(x.team).session(s);

   if(!team||!event||oid(team.captain)!==oid(req.user._id)||team.locked||eventState(event,f.clock)!=='Open'){
    throw Error('Only the current captain may revoke while registration is open.');
   }

   x.outcome='revoked';
   x.resolvedAt=f.clock;
   await x.save({session:s});

   await notify([x.recipient],{
    event:event._id,
    eventCode:event.code,
    action:'revocation',
    teamName:team.name,
    createdAt:f.clock,
    message:`Your invitation to ${team.name} for ${event.code} was revoked.`
   },s);

   return x;
  });

  res.json(inv);
 }catch(e){
  fail(res,e);
 }
});

r.post('/entries',auth,allow('participant'),async(req,res)=>{
 try{
  const entry=await transaction(async s=>{
   const event=await Event.findOneAndUpdate(
    {code:String(req.body.eventCode||'').toUpperCase(),published:true},
    {$inc:{registrationRevision:1}},
    {new:true,session:s}
   );

   if(!event)throw Error('Published event not found.');

   const f=await Festival.findOne().session(s);
   await settleAll(s);

   if(eventState(event,f.clock)!=='Open')throw Error('Registration is not open.');

   let roster,captain,team=null,division;

   if(event.format==='Workshop'){
    roster=[req.user._id];
    captain=req.user._id;
    division=req.user.division;
   }else{
    team=await Team.findById(req.body.teamId).session(s);

    if(!team||oid(team.captain)!==oid(req.user._id)||oid(team.competition)!==oid(event._id)){
     throw Error('Only the captain may submit their team to this competition.');
    }
    if(team.locked)throw Error('Team roster is locked.');
    if(team.members.length<2||team.members.length>4)throw Error('A competition team must submit 2 to 4 accepted members.');

    roster=team.members;
    captain=team.captain;
    const cap=await User.findById(captain).session(s);
    division=cap.division;
   }

   await User.updateMany({_id:{$in:roster}},{$inc:{registrationRevision:1}},{session:s});

   const duplicate=await Entry.findOne({
    event:event._id,
    roster:{$in:roster},
    status:{$in:activeStatuses}
   }).session(s);

   if(duplicate)throw Error('A member already has an active entry in this event.');

   const occupied=await Entry.countDocuments({event:event._id,status:'confirmed'}).session(s);
   const waiting=await Entry.countDocuments({event:event._id,status:'waiting'}).session(s);

   if(occupied<event.capacity&&waiting===0){
    for(const member of roster){
     if(await confirmedCount(member,s)>=5)throw Error('A member has reached the maximum of five confirmed entries.');
    }
    if(await hasParticipantScheduleConflict(event,roster,s)){
     throw Error('A confirmed member has an overlapping scheduled session.');
    }
   }

   const status=occupied<event.capacity&&waiting===0?'confirmed':'waiting';

   const sequence=await Festival.findOneAndUpdate(
    {},
    {$inc:{submissionSequence:1}},
    {new:true,session:s}
   );

   if(!sequence)throw Error('Festival is not configured.');

   const docs=await Entry.create([{
    event:event._id,
    eventCode:event.code,
    format:event.format,
    entrant:event.format==='Workshop'?req.user._id:null,
    team:team?team._id:null,
    captain,
    roster,
    originalRoster:roster,
    originalCaptain:captain,
    division,
    status,
    submittedAt:sequence.clock,
    submissionSequence:sequence.submissionSequence,
    confirmedAt:status==='confirmed'?f.clock:null
   }],{session:s});

   if(status==='confirmed')await createInvoiceForConfirmedEntry(docs[0],event,f.clock,s);

   if(team){
    team.locked=true;
    await team.save({session:s});
    await expireInvitations({team:team._id},event,team.name,f.clock,s,'team entry submitted');
   }

   await notify(roster,{
    event:event._id,
    eventCode:event.code,
    action:status,
    teamName:team?.name||'',
    entryId:docs[0]._id,
    createdAt:f.clock,
    message:`Your ${team?`team ${team.name}`:'individual'} entry for ${event.code} is ${status}.`
   },s);

   await settleAll(s);
   return await Entry.findById(docs[0]._id).session(s);
  });

  res.status(201).json(entry);
 }catch(e){
  fail(res,e);
 }
});

r.post('/entries/:id/withdraw',auth,allow('participant','organizer'),async(req,res)=>{
 try{
  const out=await transaction(async s=>{
   const entry=await Entry.findById(req.params.id).session(s);

   if(!entry||!activeStatuses.includes(entry.status))throw Error('Active entry not found.');

   const event=await Event.findById(entry.event).session(s);
   const f=await Festival.findOne().session(s);

   if(!event||eventState(event,f.clock)!=='Open')throw Error('Entries cannot be withdrawn after registration closes.');

   const owner=oid(event.owner)===oid(req.user._id);
   const entrant=oid(entry.entrant)===oid(req.user._id);
   const captain=oid(entry.captain)===oid(req.user._id);

   if(!(owner||entrant||captain))throw Error('You are not authorized to withdraw this entry.');

   const reason=String(req.body.reason||'').trim();
   if(owner&&!reason)throw Error('Event owner must provide a withdrawal reason.');

   entry.status='withdrawn';
   entry.withdrawnAt=f.clock;
   entry.withdrawalReason=owner?reason:'';
   await entry.save({session:s});

   if(entry.team)await Team.updateOne({_id:entry.team},{$set:{locked:false}},{session:s});

   const withdrawnTeam=entry.team?await Team.findById(entry.team).session(s):null;

   await notify(entry.roster,{
    event:event._id,
    eventCode:event.code,
    action:'withdrawal',
    teamName:withdrawnTeam?.name||'',
    entryId:entry._id,
    createdAt:f.clock,
    message:`${withdrawnTeam?`Team ${withdrawnTeam.name}`:'Entry'} for ${event.code} was withdrawn.${owner?` Reason: ${reason}`:''}`
   },s);

   await settleAll(s);
   return entry;
  });

  res.json(out);
 }catch(e){
  fail(res,e);
 }
});

r.get('/organizer/events/:code/claims',auth,allow('organizer','admin'),async(req,res)=>{
 const event=await Event.findOne({code:req.params.code.toUpperCase()});

 if(!event||(req.user.role!=='admin'&&oid(event.owner)!==oid(req.user._id))){
  return res.status(403).json({message:'You may inspect only your own events.'});
 }

 const [entries,confirmed,waiting]=await Promise.all([
  Entry.find({event:event._id,status:{$in:activeStatuses}})
   .populate('roster','name email division')
   .populate('captain','name email')
   .populate('team','name'),
  Entry.countDocuments({event:event._id,status:'confirmed'}),
  Entry.countDocuments({event:event._id,status:'waiting'})
 ]);

 const queue=entries.filter(x=>x.status==='waiting').sort(compareWaitingClaims);
 const enriched=[];

 for(const claim of queue){
  const blockers=[];
  for(const m of claim.roster){
   if(await Entry.countDocuments({roster:m._id,status:'confirmed'})>=5){
    blockers.push({member:m,reason:'Five-confirmation allowance reached'});
   }
  }
  enriched.push({entry:claim,blockingMembers:blockers});
 }

 res.json({
  event,
  capacity:event.capacity,
  occupancy:confirmed,
  vacancies:Math.max(0,event.capacity-confirmed),
  queueSize:waiting,
  confirmedEntries:entries.filter(x=>x.status==='confirmed'),
  orderedClaims:enriched
 });
});

r.get('/notices',auth,allow('participant'),async(req,res)=>{
 const items=await Notice.find({recipient:req.user._id}).sort({createdAt:-1}).limit(100);
 res.json({
  items,
  unreadCount:await Notice.countDocuments({recipient:req.user._id,readAt:null})
 });
});

r.patch('/notices/:id/read',auth,allow('participant'),async(req,res)=>{
 const f=await getFestival();
 const n=await Notice.findOneAndUpdate(
  {_id:req.params.id,recipient:req.user._id,readAt:null},
  {$set:{readAt:f.clock}},
  {new:true}
 );

 if(!n)return res.status(404).json({message:'Unread notice not found.'});
 res.json(n);
});

r.post('/teams/:id/leave',auth,allow('participant'),async(req,res)=>{
 try{
  const team=await transaction(async s=>{
   const t=await Team.findById(req.params.id).session(s);

   if(!t||!t.members.some(m=>oid(m)===oid(req.user._id)))throw Error('You are not a member of this team.');
   if(t.locked)throw Error('Roster is locked while the team has an active entry.');

   const f=await lockFestival(s);
   const e=await Event.findById(t.competition).session(s);

   if(!e||eventState(e,f.clock)!=='Open')throw Error('Membership changes are allowed only during open registration.');
   if(oid(t.captain)===oid(req.user._id))throw Error('Captain must transfer leadership before leaving.');

   t.members=t.members.filter(m=>oid(m)!==oid(req.user._id));
   await t.save({session:s});
   return t;
  });

  res.json(team);
 }catch(e){
  fail(res,e);
 }
});

r.post('/teams/:id/transfer',auth,allow('participant'),async(req,res)=>{
 try{
  const team=await transaction(async s=>{
   const t=await Team.findById(req.params.id).session(s);

   if(!t||oid(t.captain)!==oid(req.user._id))throw Error('Only captain can transfer leadership.');
   if(t.locked)throw Error('Roster is locked.');

   const f=await lockFestival(s);
   const e=await Event.findById(t.competition).session(s);

   if(!e||eventState(e,f.clock)!=='Open')throw Error('Membership changes require open registration.');
   if(oid(t.captain)===String(req.body.memberId))throw Error('Choose another accepted member to transfer leadership.');
   if(!t.members.some(m=>oid(m)===String(req.body.memberId)))throw Error('New captain must be an accepted member.');

   t.captain=req.body.memberId;
   await t.save({session:s});
   return t;
  });

  res.json(team);
 }catch(e){
  fail(res,e);
 }
});

export default r;
