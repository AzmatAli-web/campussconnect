import {checkAdminSession} from '../services/admin-access.js';
import {Router} from 'express';
import mongoose from 'mongoose';
import {User} from '../models/user.js';
import {HttpError,asyncHandler} from '../lib/http-error.js';
import {requireFirebaseAuth} from '../middleware/firebase-auth.js';
import {assertVerifiedCampusIdentity,validateBootstrap,validateProfilePatch,newUserFromVerifiedIdentity,effectiveRoles} from '../services/identity.js';
const data=doc=>({data:doc.toObject?doc.toObject():doc});
export function identityRouter({config,firebaseAuth}) {
 const router=Router();
 // Do not install authentication on the entire /api/v1 mount.
 // Other routers authenticate their own endpoints, including their role checks.
 const identityAuth=[
  requireFirebaseAuth(firebaseAuth),
  (_req,_res,next)=>{
   if (!config.universityId || mongoose.connection.readyState!==1) return next(new HttpError(503,'SERVICE_NOT_READY','Campus or database not configured'));
   next();
  }
 ];
 router.post('/auth/bootstrap-profile',identityAuth,asyncHandler(async(req,res)=>{
  const email=assertVerifiedCampusIdentity(req.firebaseClaims,config.domains,config.pilotAccount);
  const input=validateBootstrap(req.body);
  const existing=await User.findOne({firebaseUid:req.firebaseClaims.uid});
  if (existing) {
   if (existing.emailNormalized!==email || String(existing.universityId)!==config.universityId) throw new HttpError(409,'PROFILE_CONFLICT','Profile requires administrator review');
   return res.status(200).json(data(existing));
  }
  if (input.departmentId) throw new HttpError(422,'DEPARTMENT_NOT_SUPPORTED','Department selection not yet enabled');
  const draft=newUserFromVerifiedIdentity({claims:req.firebaseClaims,email,input,universityId:config.universityId});
  let created;
  try {
    created=await User.findOneAndUpdate({firebaseUid:draft.firebaseUid},{$setOnInsert:draft},{upsert:true,new:true,runValidators:true,setDefaultsOnInsert:true});
  } catch (err) {
    if(err?.code!==11000) throw err;
    console.warn('[profile conflict] unique index fields:',Object.keys(err.keyPattern??{}).join(',') || 'unknown');
    // A concurrent request for this verified identity may have completed first.
    const ownProfile=await User.findOne({firebaseUid:draft.firebaseUid,universityId:draft.universityId,emailNormalized:email});
    if(ownProfile) return res.status(200).json(data(ownProfile));
    if(err.keyPattern?.registrationNo && draft.registrationNo) {
      throw new HttpError(409,'REGISTRATION_IN_USE','This registration number is already in use. Enter your own full number or leave it blank.');
    }
    throw new HttpError(409,'PROFILE_CONFLICT','Your profile could not be created because a unique campus record already exists. Contact the campus administrator for review.');
  }
  if (created.emailNormalized!==email || String(created.universityId)!==config.universityId) throw new HttpError(409,'PROFILE_CONFLICT','Profile requires administrator review');
  return res.status(201).json(data(created));
 }));
 const own=asyncHandler(async(req,_res,next)=>{
  const email=assertVerifiedCampusIdentity(req.firebaseClaims,config.domains,config.pilotAccount);
  const user=await User.findOne({firebaseUid:req.firebaseClaims.uid,universityId:config.universityId});
  if (!user) throw new HttpError(404,'PROFILE_NOT_FOUND','Profile not provisioned');
  if (user.emailNormalized!==email) throw new HttpError(403,'EMAIL_CHANGED','Email change requires administrator review');
  await checkAdminSession(config,user,req.firebaseClaims);
  req.currentUser=user;next();
 });
 router.get('/me',identityAuth,own,(req,res)=>res.json(data(req.currentUser)));
 router.get('/me/roles',identityAuth,own,(req,res)=>res.json({data:{activeRoles:effectiveRoles(req.currentUser),status:req.currentUser.status,requestedRole:req.currentUser.requestedRole}}));
 router.patch('/me',identityAuth,own,asyncHandler(async(req,res)=>{
  const update=validateProfilePatch(req.body);
  if (Object.hasOwn(update,'departmentId')) throw new HttpError(422,'DEPARTMENT_NOT_SUPPORTED','Department selection not enabled');
  const changed=await User.findOneAndUpdate({_id:req.currentUser._id,universityId:config.universityId},{$set:update},{new:true,runValidators:true});
  if (!changed) throw new HttpError(404,'PROFILE_NOT_FOUND','Profile not found');
  return res.json(data(changed));
 }));
 return router;
}
