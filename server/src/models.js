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
  registrationRevision:{type:Number,default:0},
  venue:{type:mongoose.Schema.Types.ObjectId,ref:'Venue',default:null},
  festivalDay:{type:Number,min:1,max:3,default:null},
  sessionStart:{type:Date,default:null},
  sessionEnd:{type:Date,default:null},
  allocationVersion:{type:Number,default:0},
  canceledAt:{type:Date,default:null},
  cancellationReason:{type:String,default:''},
  judgeIds:[{type:mongoose.Schema.Types.ObjectId,ref:'User'}],
  attendanceRevision:{type:Number,default:0},
  judgeRevision:{type:Number,default:0},
  attendanceOpenedAt:{type:Date,default:null},
  attendanceFinalizedAt:{type:Date,default:null},
  resultsPublishedAt:{type:Date,default:null},
  resultsVersion:{type:Number,default:0}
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


// Task 3 operational records. Financial values are stored as integer rupees.
const venueSchema = new mongoose.Schema({
  code:{type:String,required:true,trim:true,uppercase:true,unique:true},
  name:{type:String,required:true,trim:true},
  seats:{type:Number,required:true,min:1},allocationRevision:{type:Number,default:0}
},{timestamps:true});

const invoiceSchema = new mongoose.Schema({
  entry:{type:mongoose.Schema.Types.ObjectId,ref:'Entry',required:true,unique:true},
  event:{type:mongoose.Schema.Types.ObjectId,ref:'Event',required:true},
  payer:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true},
  originalFee:{type:Number,required:true,min:0}, discountPercent:{type:Number,enum:[0,10],default:0},
  charge:{type:Number,required:true,min:0}, confirmedAt:{type:Date,required:true},
  verifiedAmount:{type:Number,default:0,min:0}, balance:{type:Number,required:true,min:0},
  refundEntitlement:{type:Number,default:0,min:0}, refundsPaid:{type:Number,default:0,min:0},
  refundReason:{type:String,default:''}, refundDue:{type:Number,default:0,min:0}, settledAt:{type:Date,default:null}
},{timestamps:true});

const paymentSchema = new mongoose.Schema({
  invoice:{type:mongoose.Schema.Types.ObjectId,ref:'Invoice',required:true},
  entry:{type:mongoose.Schema.Types.ObjectId,ref:'Entry',required:true},
  submittedBy:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true},
  reference:{type:String,required:true}, referenceKey:{type:String,required:true,unique:true},
  amount:{type:Number,required:true,min:1}, status:{type:String,enum:['pending','verified','rejected'],default:'pending'},
  rejectionReason:{type:String,default:''}, submittedAt:{type:Date,required:true}, decidedAt:{type:Date,default:null}, decidedBy:{type:mongoose.Schema.Types.ObjectId,ref:'User',default:null}
},{timestamps:true});
paymentSchema.index({invoice:1,status:1});
paymentSchema.index({invoice:1},{unique:true,partialFilterExpression:{status:'pending'}});

const attendanceSchema = new mongoose.Schema({
  event:{type:mongoose.Schema.Types.ObjectId,ref:'Event',required:true},
  entry:{type:mongoose.Schema.Types.ObjectId,ref:'Entry',required:true},
  member:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true},
  status:{type:String,enum:['present','absent'],default:null}, decidedBy:{type:mongoose.Schema.Types.ObjectId,ref:'User'}, decidedAt:{type:Date,default:null}
},{timestamps:true});
attendanceSchema.index({event:1,member:1},{unique:true});

const evaluationSchema = new mongoose.Schema({
  event:{type:mongoose.Schema.Types.ObjectId,ref:'Event',required:true},
  team:{type:mongoose.Schema.Types.ObjectId,ref:'Team',required:true},
  judge:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true},
  draft:{design:{type:Number,min:0,max:100},execution:{type:Number,min:0,max:100},impact:{type:Number,min:0,max:100},updatedAt:Date},
  submissions:[{design:{type:Number,min:0,max:100,required:true},execution:{type:Number,min:0,max:100,required:true},impact:{type:Number,min:0,max:100,required:true},author:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true},festivalTime:{type:Date,required:true},version:{type:Number,required:true}}]
},{timestamps:true});
evaluationSchema.index({event:1,team:1,judge:1},{unique:true});

const appealSchema = new mongoose.Schema({
  event:{type:mongoose.Schema.Types.ObjectId,ref:'Event',required:true},team:{type:mongoose.Schema.Types.ObjectId,ref:'Team',required:true},
  captain:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true},criterion:{type:String,enum:['Design','Execution','Impact'],required:true},grounds:{type:String,required:true},
  publicationVersion:{type:Number,required:true},status:{type:String,enum:['pending','accepted','rejected'],default:'pending'},
  rulingReason:{type:String,default:''},certifiedScore:{type:Number,min:0,max:100,default:null},ruledBy:{type:mongoose.Schema.Types.ObjectId,ref:'User',default:null},ruledAt:{type:Date,default:null}
},{timestamps:true});
appealSchema.index({event:1,team:1},{unique:true});

const refundInstallmentSchema = new mongoose.Schema({
  invoice:{type:mongoose.Schema.Types.ObjectId,ref:'Invoice',required:true},entry:{type:mongoose.Schema.Types.ObjectId,ref:'Entry',required:true},
  transactionId:{type:String,required:true,trim:true,unique:true},amount:{type:Number,required:true,min:1},paidAt:{type:Date,required:true},actor:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true}
},{timestamps:true});

const auditLogSchema = new mongoose.Schema({
  event:{type:mongoose.Schema.Types.ObjectId,ref:'Event',default:null},action:{type:String,required:true},actor:{type:String,required:true},
  festivalTime:{type:Date,required:true},before:{type:mongoose.Schema.Types.Mixed,default:null},after:{type:mongoose.Schema.Types.Mixed,default:null},
  targetType:{type:String,default:''},targetId:{type:String,default:''}
},{timestamps:true});
auditLogSchema.index({event:1,action:1,festivalTime:-1});

const taskNoticeSchema = new mongoose.Schema({recipient:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true,index:true},event:{type:mongoose.Schema.Types.ObjectId,ref:'Event'},kind:{type:String,required:true},message:{type:String,required:true},readAt:{type:Date,default:null}},{timestamps:true});

const operationSchema = new mongoose.Schema({key:{type:String,required:true,unique:true},requestHash:{type:String,required:true},response:{type:mongoose.Schema.Types.Mixed,required:true}},{timestamps:true});
const financialReferenceSchema = new mongoose.Schema({key:{type:String,required:true,unique:true},kind:{type:String,enum:['payment','refund'],required:true},recordId:{type:mongoose.Schema.Types.ObjectId,required:true}},{timestamps:true});

export const Venue = mongoose.models.Venue || mongoose.model('Venue',venueSchema);
export const Invoice = mongoose.models.Invoice || mongoose.model('Invoice',invoiceSchema);
export const Payment = mongoose.models.Payment || mongoose.model('Payment',paymentSchema);
export const Attendance = mongoose.models.Attendance || mongoose.model('Attendance',attendanceSchema);
export const Evaluation = mongoose.models.Evaluation || mongoose.model('Evaluation',evaluationSchema);
export const Appeal = mongoose.models.Appeal || mongoose.model('Appeal',appealSchema);
export const RefundInstallment = mongoose.models.RefundInstallment || mongoose.model('RefundInstallment',refundInstallmentSchema);
export const AuditLog = mongoose.models.AuditLog || mongoose.model('AuditLog',auditLogSchema);
export const TaskNotice = mongoose.models.TaskNotice || mongoose.model('TaskNotice',taskNoticeSchema);
export const Operation = mongoose.models.Operation || mongoose.model('Operation',operationSchema);
export const FinancialReference = mongoose.models.FinancialReference || mongoose.model('FinancialReference',financialReferenceSchema);


const resultPublicationSchema = new mongoose.Schema({
  event:{type:mongoose.Schema.Types.ObjectId,ref:'Event',required:true},version:{type:Number,required:true},
  publishedBy:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true},publishedAt:{type:Date,required:true},
  ranking:[{team:{type:mongoose.Schema.Types.ObjectId,ref:'Team'},teamName:String,rank:Number,design:Number,execution:Number,impact:Number,total:Number,designRaw:Number,executionRaw:Number,impactRaw:Number,totalRaw:Number,qualified:Boolean,reason:String}]
},{timestamps:true});
resultPublicationSchema.index({event:1,version:1},{unique:true});
export const ResultPublication = mongoose.models.ResultPublication || mongoose.model('ResultPublication',resultPublicationSchema);
