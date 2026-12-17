import jwt from 'jsonwebtoken';
import { User } from './models.js';
export async function auth(req,res,next){
 try{
  const token=(req.headers.authorization||'').replace(/^Bearer\s+/,'');
  if(!token) return res.status(401).json({message:'Please sign in.'});
  const data=jwt.verify(token,process.env.JWT_SECRET);
  req.user=await User.findById(data.id).select('-password');
  if(!req.user) return res.status(401).json({message:'Account no longer exists.'});
  next();
 }catch{return res.status(401).json({message:'Invalid or expired session.'});}
}
export const allow=(...roles)=>(req,res,next)=>roles.includes(req.user.role)?next():res.status(403).json({message:'You are not allowed to perform this action.'});
export const safeUser=u=>({_id:u._id,name:u.name,email:u.email,role:u.role,university:u.university,division:u.division});
