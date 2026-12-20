import {Router} from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import {User,Event,Entry,Venue} from './models.js';
import {auth,allow,safeUser} from './middleware.js';
import {eventState,getFestival,validateEvent,checkWorkshopOverlap,festivalDates} from './policy.js';
import {processFestivalAdvance} from './p09.js';
import {isMinutePrecision,isValidDateOnly,threeConsecutiveDates} from './registrationRules.js';
const r=Router();
const tokenFor=u=>jwt.sign({id:u._id},process.env.JWT_SECRET,{expiresIn:'12h'});
const fail=(res,e)=>res.status(400).json({message:e.message||'Request failed.'});
const festivalPayload=f=>({...f.toObject(),dates:f.firstDate?threeConsecutiveDates(f.firstDate):[]});

r.post('/auth/register',async(req,res)=>{
 try{
  const {name,email,password,university,division}=req.body;
  if(!name?.trim()||!email?.trim()||!password||password.length<8||!university?.trim()||!['A','B','C'].includes(division)) throw Error('Enter all fields; password must be at least 8 characters.');
  if(await User.findOne({email:email.trim().toLowerCase()})) throw Error('Email is already registered.');
  const u=await User.create({name,email:email.trim().toLowerCase(),password:await bcrypt.hash(password,12),university,division,role:'participant'});
  res.status(201).json({token:tokenFor(u),user:safeUser(u)});
 }catch(e){fail(res,e);}
});
r.post('/auth/login',async(req,res)=>{
 try{
  const u=await User.findOne({email:String(req.body.email||'').trim().toLowerCase()});
  if(!u||!await bcrypt.compare(req.body.password||'',u.password)) throw Error('Email or password is incorrect.');
  res.json({token:tokenFor(u),user:safeUser(u)});
 }catch(e){fail(res,e);}
});
r.get('/me',auth,(req,res)=>res.json({user:req.user}));
r.patch('/me',auth,allow('participant'),async(req,res)=>{
 try{const u=await User.findByIdAndUpdate(req.user._id,{name:String(req.body.name||'').trim(),university:String(req.body.university||'').trim()},{new:true,runValidators:true}).select('-password');res.json({user:u});}catch(e){fail(res,e);}
});

r.get('/festival',async(req,res)=>{const f=await getFestival();res.json(festivalPayload(f));});
r.put('/festival',auth,allow('admin'),async(req,res)=>{
 try{
  const f=await getFestival();
  const title=String(req.body.title||'').trim(),firstDate=String(req.body.firstDate||'');
  const clock=new Date(req.body.clock);
  if(!title||!isValidDateOnly(firstDate)||!isMinutePrecision(clock)) throw Error('Enter a valid festival title, first date and clock to minute precision.');
  if(f.datesLocked&&firstDate!==f.firstDate) throw Error('Festival dates are locked after the first event publication.');
  if(clock<f.clock) throw Error('Festival clock can only advance.');
  if(firstDate!==f.firstDate){
   const first=new Date(`${firstDate}T00:00:00+05:00`);
   const ev=await Event.find();
   if(ev.some(e=>!(new Date(e.opening)<new Date(e.closing)&&new Date(e.closing)<first))) throw Error('Date change would invalidate existing events.');
  }
  const previous=f.clock;
  if(clock>previous) await processFestivalAdvance(previous,clock,{title,firstDate});
  else {
   const updated=await Festival.updateOne({_id:f._id,clock:previous},{$set:{title,firstDate}});
   if(updated.matchedCount!==1) throw Error('Festival clock changed; reload and retry.');
  }
  const updated=await getFestival();res.json(festivalPayload(updated));
 }catch(e){fail(res,e);}
});
r.post('/festival/advance',auth,allow('admin'),async(req,res)=>{
 try{const f=await getFestival();const previous=f.clock;const d=new Date(req.body.clock);if(!isMinutePrecision(d)||d<=previous)throw Error('Choose a later date and time to minute precision.');await processFestivalAdvance(previous,d);res.json(festivalPayload(await getFestival()));}catch(e){fail(res,e);}
});

r.get('/events',async(req,res)=>{
 const f=await getFestival();const q=String(req.query.q||'').trim();const filter={published:true};
 if(req.query.format)filter.format=req.query.format;
 const all=await Event.find(filter).populate('owner','name');
 let items=await Promise.all(all.filter(e=>!q||e.title.toLowerCase().includes(q.toLowerCase())).map(async e=>({...e.toObject(),state:eventState(e,f.clock),organizer:e.owner?.name||'Organizer',remainingPlaces:e.canceledAt?0:Math.max(0,e.capacity-await Entry.countDocuments({event:e._id,status:'confirmed'}))})));
 if(req.query.state)items=items.filter(e=>e.state===req.query.state);
 const sort=req.query.sort||'default';
 if(sort==='fee-asc'||sort==='fee-desc')items.sort((a,b)=>(sort==='fee-asc'?a.fee-b.fee:b.fee-a.fee)||a.code.localeCompare(b.code));
 else if(sort==='closing-asc'||sort==='closing-desc')items.sort((a,b)=>(sort==='closing-asc'?+new Date(a.closing)-new Date(b.closing):+new Date(b.closing)-new Date(a.closing))||a.code.localeCompare(b.code));
 else items.sort((a,b)=>({Upcoming:0,Open:1,Closed:2,Canceled:3}[a.state]-({Upcoming:0,Open:1,Closed:2,Canceled:3}[b.state]))||(+new Date(a.closing)-+new Date(b.closing))||a.code.localeCompare(b.code));
 const page=Math.max(1,Number(req.query.page)||1),total=items.length;
 res.json({items:items.slice((page-1)*6,page*6),total,page,pages:Math.max(1,Math.ceil(total/6))});
});
r.get('/events/:code',async(req,res)=>{
 const f=await getFestival();const e=await Event.findOne({code:req.params.code.toUpperCase(),published:true}).populate('owner','name').populate('venue','code name seats');
 if(!e)return res.status(404).json({message:'Event not found.'});
 const occupied=await Entry.countDocuments({event:e._id,status:'confirmed'});res.json({...e.toObject(),state:eventState(e,f.clock),organizer:e.owner?.name||'Organizer',remainingPlaces:e.canceledAt?0:Math.max(0,e.capacity-occupied)});
});
r.get('/my/events',auth,allow('organizer','admin'),async(req,res)=>{
 const f=await getFestival();const filter=req.user.role==='admin'?{}:{owner:req.user._id};
 const docs=await Event.find(filter).populate('owner','name');
 res.json(docs.map(e=>({...e.toObject(),state:eventState(e,f.clock)})));
});
r.post('/events',auth,allow('organizer'),async(req,res)=>{
 try{const data=await validateEvent(req.body);if(await Event.findOne({code:data.code}))throw Error('Event code already exists.');const e=await Event.create({...data,owner:req.user._id,published:false});res.status(201).json(e);}catch(e){fail(res,e);}
});
r.patch('/events/:id',auth,allow('organizer'),async(req,res)=>{
 try{
  const e=await Event.findById(req.params.id);if(!e)throw Error('Event not found.');if(String(e.owner)!==String(req.user._id))throw Error('Only the event owner may edit it.');
  const f=await getFestival(),state=eventState(e,f.clock);
  let data;
  if(e.canceledAt)throw Error('Canceled events cannot be edited.');if(e.resultsPublishedAt)throw Error('Published results lock ordinary event edits.');if(e.published&&state!=='Upcoming'){if(Object.keys(req.body).some(k=>!['title','description'].includes(k)))throw Error('After opening, only title and description can be edited.');data={title:String(req.body.title||'').trim(),description:String(req.body.description||'').trim()};if(!data.title||!data.description)throw Error('Title and description are required.');}
  else {data=await validateEvent({...req.body,code:e.code},e);}
  if(e.published)await checkWorkshopOverlap({...e.toObject(),...data},e._id);
  if(data.capacity!==undefined){const confirmed=await Entry.countDocuments({event:e._id,status:'confirmed'});if(Number(data.capacity)<confirmed)throw Error('Capacity cannot be reduced below the number of confirmed entries.');if(e.venue){const venue=await Venue.findById(e.venue);const requiredSeats=data.format==='Competition'?Number(data.capacity)*4:Number(data.capacity);if(!venue||venue.seats<requiredSeats)throw Error(`The allocated venue must provide at least ${requiredSeats} seats for this event capacity.`);}}
  Object.assign(e,data);await e.save();res.json(e);
 }catch(e){fail(res,e);}
});
r.post('/events/:id/publish',auth,allow('organizer'),async(req,res)=>{
 try{const e=await Event.findById(req.params.id);if(!e||String(e.owner)!==String(req.user._id))throw Error('Only the event owner may publish this event.');if(e.canceledAt)throw Error('Canceled events cannot be reopened.');const f=await getFestival();if(f.clock>=e.opening)throw Error('Publication is allowed only before opening.');await checkWorkshopOverlap(e.toObject(),e._id);e.published=true;await e.save();f.datesLocked=true;await f.save();res.json(e);}catch(e){fail(res,e);}
});
r.post('/events/:id/unpublish',auth,allow('organizer'),async(req,res)=>{
 try{const e=await Event.findById(req.params.id);if(!e||String(e.owner)!==String(req.user._id))throw Error('Only the event owner may unpublish this event.');if(e.resultsPublishedAt)throw Error('Published results lock the event and cannot be unpublished.');if(e.canceledAt)throw Error('Canceled events cannot be reopened.');const f=await getFestival();if(f.clock>=e.opening)throw Error('Unpublication is allowed only before opening.');e.published=false;await e.save();res.json(e);}catch(e){fail(res,e);}
});
r.get('/home',async(req,res)=>{
 const f=await getFestival();const published=await Event.find({published:true}).populate('owner','name');
 const deadlines=published.filter(e=>e.closing>f.clock).sort((a,b)=>+a.closing-+b.closing||a.code.localeCompare(b.code)).slice(0,3);
 res.json({festival:festivalPayload(f),publishedCount:published.length,deadlines:deadlines.map(e=>({code:e.code,title:e.title,closing:e.closing}))});
});
r.get('/dashboard/participant',auth,allow('participant'),async(req,res)=>{
 const f=await getFestival();const open=await Event.find({published:true});res.json({user:req.user,festival:{title:f.title,firstDate:f.firstDate,dates:f.firstDate?threeConsecutiveDates(f.firstDate):[],clock:f.clock},openEvents:open.filter(e=>eventState(e,f.clock)==='Open').map(e=>({...e.toObject(),state:'Open'}))});
});
r.get('/dashboard/organizer',auth,allow('organizer'),async(req,res)=>{
 const f=await getFestival();const es=await Event.find({owner:req.user._id});const counts={Draft:0,Upcoming:0,Open:0,Closed:0};es.forEach(e=>counts[eventState(e,f.clock)]++);res.json({counts,festival:{title:f.title,firstDate:f.firstDate,dates:f.firstDate?threeConsecutiveDates(f.firstDate):[],clock:f.clock},events:es.map(e=>({...e.toObject(),state:eventState(e,f.clock)}))});
});
r.get('/dashboard/judge',auth,allow('judge'),async(req,res)=>{const f=await getFestival();res.json({user:req.user,festival:festivalPayload(f)});});
r.get('/dashboard/admin',auth,allow('admin'),async(req,res)=>{
 const f=await getFestival(),users=await User.find(),events=await Event.find();const roles={participant:0,organizer:0,admin:0,judge:0};users.forEach(u=>roles[u.role]++);const states={Draft:0,Upcoming:0,Open:0,Closed:0};events.forEach(e=>states[eventState(e,f.clock)]++);res.json({roles,states,festival:{...f.toObject(),dates:f.firstDate?threeConsecutiveDates(f.firstDate):[]}});
});
r.get('/users',auth,allow('admin'),async(req,res)=>{
 const q=String(req.query.q||'').trim().toLowerCase(),role=req.query.role||'';
 const us=await User.find().select('-password').sort({name:1});
 res.json(us.filter(u=>(!q||u.name.toLowerCase().includes(q)||u.email.includes(q))&&(!role||u.role===role)));
});
r.post('/users',auth,allow('admin'),async(req,res)=>{
 try{const {name,email,password,role}=req.body;if(!name?.trim()||!email?.trim()||!password||password.length<8||!['organizer','judge'].includes(role))throw Error('Enter name, email, password (8+ characters), and Organizer or Judge role.');const normalized=email.trim().toLowerCase();if(await User.findOne({email:normalized}))throw Error('Email is already used by another role.');const u=await User.create({name,email:normalized,password:await bcrypt.hash(password,12),role});res.status(201).json(safeUser(u));}catch(e){fail(res,e);}
});
export default r;
