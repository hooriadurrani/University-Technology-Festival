import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name:{type:String,required:true,trim:true},
  email:{type:String,required:true,lowercase:true,trim:true,unique:true},
  password:{type:String,required:true},
  university:{type:String,default:''},
  division:{type:String,enum:['A','B','C'],default:'A'},
  role:{type:String,enum:['participant','organizer','admin','judge'],default:'participant'},
  registrationRevision:{type:Number,default:0}
},{timestamps:true});

const eventSchema = new mongoose.Schema({
  code:{type:String,required:true,uppercase:true,trim:true,unique:true,immutable:true},
  title:{type:String,required:true,trim:true},
  description:{type:String,required:true,trim:true},
  format:{type:String,enum:['Workshop','Competition'],required:true},
  capacity:{type:Number,required:true,min:1,max:24},
  fee:{type:Number,required:true,min:0,max:4500},
  opening:{type:Date,required:true},
  closing:{type:Date,required:true},
  published:{type:Boolean,default:false},
  owner:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true},
  registrationRevision:{type:Number,default:0}
},{timestamps:true});

const festivalSchema = new mongoose.Schema({
  title:{type:String,default:'University Technology Festival'},
  firstDate:{type:String,default:''},
  clock:{type:Date,default:()=>new Date(Math.floor(Date.now()/60000)*60000)},
  datesLocked:{type:Boolean,default:false},
  registrationRevision:{type:Number,default:0},
  submissionSequence:{type:Number,default:0}
},{timestamps:true});

export const User = mongoose.model('User',userSchema);
export const Event = mongoose.model('Event',eventSchema);
export const Festival = mongoose.model('Festival',festivalSchema);

const teamSchema = new mongoose.Schema({
  competition:{type:mongoose.Schema.Types.ObjectId,ref:'Event',required:true,index:true},
  name:{type:String,required:true,trim:true},
  captain:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true},
  members:[{type:mongoose.Schema.Types.ObjectId,ref:'User'}],
  locked:{type:Boolean,default:false},
  registrationRevision:{type:Number,default:0}
},{timestamps:true});
teamSchema.index({competition:1,members:1},{unique:true});

const entrySchema = new mongoose.Schema({
  event:{type:mongoose.Schema.Types.ObjectId,ref:'Event',required:true,index:true},
  eventCode:{type:String,required:true},
  format:{type:String,enum:['Workshop','Competition'],required:true},
  entrant:{type:mongoose.Schema.Types.ObjectId,ref:'User'},
  team:{type:mongoose.Schema.Types.ObjectId,ref:'Team'},
  captain:{type:mongoose.Schema.Types.ObjectId,ref:'User'},
  roster:[{type:mongoose.Schema.Types.ObjectId,ref:'User'}],
  originalRoster:[{type:mongoose.Schema.Types.ObjectId,ref:'User'}],
  originalCaptain:{type:mongoose.Schema.Types.ObjectId,ref:'User'},
  division:{type:String,enum:['A','B','C'],required:true},
  status:{type:String,enum:['waiting','confirmed','withdrawn','expired'],required:true},
  submittedAt:{type:Date,required:true},
  submissionSequence:{type:Number,default:0},
  confirmedAt:{type:Date,default:null},
  withdrawnAt:{type:Date,default:null},
  withdrawalReason:{type:String,default:''}
},{timestamps:true});
entrySchema.index({event:1,roster:1,status:1});
entrySchema.index({event:1,status:1,division:1,submittedAt:1,submissionSequence:1});
// Database-level guard: a participant cannot occupy two active entries in one event.
entrySchema.index({event:1,roster:1},{unique:true,partialFilterExpression:{status:{$in:['waiting','confirmed']}}});

const invitationSchema = new mongoose.Schema({
  competition:{type:mongoose.Schema.Types.ObjectId,ref:'Event',required:true},
  competitionCode:{type:String,required:true}, team:{type:mongoose.Schema.Types.ObjectId,ref:'Team',required:true},
  sender:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true},
  recipient:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true},
  sentAt:{type:Date,default:Date.now},
  outcome:{type:String,enum:['pending','accepted','declined','revoked','expired'],default:'pending'},
  resolvedAt:{type:Date,default:null}
},{timestamps:true});
invitationSchema.index({competition:1,team:1,recipient:1,outcome:1});
// A team can have at most one outstanding invitation for a recipient. Historical outcomes remain unrestricted.
invitationSchema.index({competition:1,team:1,recipient:1},{unique:true,partialFilterExpression:{outcome:'pending'}});

const noticeSchema = new mongoose.Schema({
  recipient:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true,index:true},
  event:{type:mongoose.Schema.Types.ObjectId,ref:'Event'}, eventCode:{type:String,default:''},
  action:{type:String,required:true}, teamName:{type:String,default:''}, entryId:{type:mongoose.Schema.Types.ObjectId},
  message:{type:String,required:true}, readAt:{type:Date,default:null}
},{timestamps:true});
noticeSchema.index({recipient:1,createdAt:-1});

export const Team = mongoose.models.Team || mongoose.model('Team',teamSchema);
export const Entry = mongoose.models.Entry || mongoose.model('Entry',entrySchema);
export const Invitation = mongoose.models.Invitation || mongoose.model('Invitation',invitationSchema);
export const Notice = mongoose.models.Notice || mongoose.model('Notice',noticeSchema);
