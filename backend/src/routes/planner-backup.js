import express,{Router} from 'express';
import {PlannerBackup} from '../models/planner-backup.js';
import {campusUserMiddleware,needRole} from '../middleware/campus-user.js';
import {asyncHandler,HttpError} from '../lib/http-error.js';
import {requireBody} from '../services/mvp-validation.js';
import {plannerBackupInput,plannerRevision} from '../services/planner-backup.js';
const missing={revision:0,hasBackup:false,assignments:[],goals:[],updatedAt:null};
const view=row=>row?{revision:row.revision,hasBackup:row.hasBackup,assignments:row.assignments,goals:row.goals,updatedAt:row.updatedAt}:missing;
const conflict=()=>new HttpError(409,'PLANNER_CONFLICT','Cloud backup changed. Refresh it before choosing what to keep.');
const key=req=>({_id:req.currentUser._id,universityId:req.currentUser.universityId});
async function replace(req,revision,fields){
 const owner=key(req);
 if(revision===0){
  try{return await PlannerBackup.create({...owner,revision:1,...fields});}
  catch(err){if(err?.code===11000)throw conflict();throw err;}
 }
 const saved=await PlannerBackup.findOneAndUpdate({...owner,revision},{$set:fields,$inc:{revision:1}},{new:true,runValidators:true});
 if(!saved)throw conflict();
 return saved;
}
export function plannerBackupRouter(deps){
 const router=Router();
 router.use((_req,res,next)=>{res.set('Cache-Control','private, no-store');next();});
 router.use(campusUserMiddleware(deps));
 router.use((req,_res,next)=>{needRole(req,'student');next();});
 router.get('/',asyncHandler(async(req,res)=>{
  res.json({data:view(await PlannerBackup.findOne(key(req)).lean())});
 }));
 // Only the student-owned backup endpoint gets the larger, bounded JSON parser.
 const parse=express.json({limit:'128kb',strict:true});
 router.post('/',parse,asyncHandler(async(req,res)=>{
  const {revision,assignments,goals}=plannerBackupInput(req.body);
  const saved=await replace(req,revision,{hasBackup:true,assignments,goals});
  res.json({data:view(saved)});
 }));
 router.post('/clear',parse,asyncHandler(async(req,res)=>{
  const {revision}=requireBody(req.body,['revision']);
  // Keep the incremented revision after clearing data to prevent stale overwrites.
  const saved=await replace(req,plannerRevision(revision),{hasBackup:false,assignments:[],goals:[]});
  res.json({data:view(saved)});
 }));
 return router;
}
