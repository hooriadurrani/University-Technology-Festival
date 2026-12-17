import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import {User} from './models.js';
if(!process.env.SEED_ADMIN_EMAIL||!process.env.SEED_ADMIN_PASSWORD)throw Error('Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD in .env');
await mongoose.connect(process.env.MONGO_URI);
const email=process.env.SEED_ADMIN_EMAIL.trim().toLowerCase();
const existing=await User.findOne({email});
if(existing)console.log('An account with this email already exists; no changes made.');
else {await User.create({name:'Festival Administrator',email,password:await bcrypt.hash(process.env.SEED_ADMIN_PASSWORD,12),role:'admin'});console.log('Admin account created.');}
await mongoose.disconnect();
