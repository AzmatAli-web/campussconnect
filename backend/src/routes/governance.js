import {Router} from 'express';
import mongoose from 'mongoose';
import {HttpError,asyncHandler} from '../lib/http-error.js';
import {campusUserMiddleware,needRole} from '../middleware/campus-user.js';
import {User} from '../models/user.js';
import {Society,SocietyManagerAssignment} from '../models/campus-content.js';
import {SocietyMembership} from '../models/society-membership.js';
import {AdminBootstrap,AuditLog,StaffInvitation} from '../models/governance.js';
import {emailMatchesDomains,normalizeEmail} from '../services/identity.js';
import {pagination,requireObjectId} from '../services/mvp-validation.js';
import {societyDirectoryQuery,societyMembershipView} from '../services/society-membership-validation.js';
import {
  parseStatusChange,parseFacultyApproval,parseManagerAssignment,
  parseStaffInvitation,parseStaffActivation,parseReason,parseSociety,parseSocietyProfile,
  assertEligibleFaculty,assertVerifiedActiveCampusUser,parseFinanceGrant
} from '../services/governance-policy.js';

const university=(deps)=>deps.config.universityId?new mongoose.Types.ObjectId(deps.config.universityId):null;
const requireAdmin=(req,_res,next)=>{
  try{needRole(req,'admin');next();}catch(err){next(err);}
};
const asUser=(user)=>({
  id:String(user._id),fullName:user.fullName,email:user.emailNormalized,
  status:user.status,requestedRole:user.requestedRole,
  activeRoles:user.activeRoles,facultyVerificationStatus:user.facultyVerificationStatus
});
const asSociety=(s)=>({id:String(s._id),name:s.name,slug:s.slug,status:s.status,description:s.description,...(s.contactEmail?{contactEmail:s.contactEmail}:{})});
const action=(uni,admin,code,type,id,details={})=>({
  universityId:uni,actorId:admin._id,action:code,targetType:type,targetId:id,details
});
async function transaction(fn) {
  const session=await mongoose.startSession();
  try {return await session.withTransaction(()=>fn(session),{
    readConcern:{level:'snapshot'},writeConcern:{w:'majority'}
  });}
  finally{await session.endSession();}
}
async function ensureFreshFirebaseUser(firebaseAuth,user) {
  if(!firebaseAuth) throw new HttpError(503,'FIREBASE_UNAVAILABLE','Firebase is not configured');
  let firebaseUser;
  try{firebaseUser=await firebaseAuth.getUser(user.firebaseUid);}
  catch{throw new HttpError(503,'FIREBASE_UNAVAILABLE','Cannot verify target account identity');}
  if(!firebaseUser.emailVerified || normalizeEmail(firebaseUser.email)!==user.emailNormalized){
    throw new HttpError(409,'TARGET_EMAIL_NOT_VERIFIED','Target email is not currently verified in Firebase');
  }
}
export function governanceRouter(deps) {
  const router=Router(),auth=campusUserMiddleware(deps),uni=university(deps);
  const admin=[...auth,requireAdmin];

  async function revokeManager(assignment,actor,reason,session){
      await User.updateOne({_id:assignment.userId,universityId:uni},{$inc:{managerRevision:1}},{session});
      assignment.status='revoked';
      await assignment.save({session});
      const remaining=await SocietyManagerAssignment.countDocuments({
        universityId:uni,userId:assignment.userId,status:'active'
      }).session(session);
      if(!remaining){
        await User.updateOne({_id:assignment.userId,universityId:uni},{$pull:{activeRoles:'societyManager'}},{session});
      }
      await AuditLog.create([action(uni,actor,'society.manager.revoked','society',assignment.societyId,{
        userId:String(assignment.userId),reason
      })],{session});
  }

  router.get('/societies/:id',auth,asyncHandler(async(req,res)=>{
    const society=await Society.findOne({_id:requireObjectId(req.params.id),universityId:uni,status:'active'}).lean();
    if(!society)throw new HttpError(404,'SOCIETY_NOT_FOUND','Active society not found');
    res.json({data:asSociety(society)});
  }));

  router.delete('/admin/societies/:id',admin,asyncHandler(async(req,res)=>{
    const id=requireObjectId(req.params.id),reason=parseReason(req.body);
    await transaction(async session=>{
      const society=await Society.findOneAndUpdate({_id:id,universityId:uni,status:'active'},
        {$set:{status:'archived'}},{session,new:true});
      if(!society)throw new HttpError(404,'SOCIETY_NOT_FOUND','Active society not found');
      const assignments=await SocietyManagerAssignment.find({universityId:uni,societyId:id,status:'active'}).session(session);
      for(const assignment of assignments)await revokeManager(assignment,req.currentUser,reason,session);
      await AuditLog.create([action(uni,req.currentUser,'society.archived','society',id,{reason,name:society.name})],{session});
    });
    res.json({data:{id,status:'archived'}});
  }));

  router.get('/admin/society-manager-assignments',admin,asyncHandler(async(req,res)=>{
    const {page,limit,skip}=pagination(req.query);
    const filter={universityId:uni,status:'active'};
    const [rows,total]=await Promise.all([SocietyManagerAssignment.find(filter).sort({_id:-1}).skip(skip).limit(limit).lean(),SocietyManagerAssignment.countDocuments(filter)]);
    const [people,groups]=await Promise.all([
      User.find({universityId:uni,_id:{$in:rows.map(r=>r.userId)}}).select('fullName emailNormalized').lean(),
      Society.find({universityId:uni,_id:{$in:rows.map(r=>r.societyId)}}).select('name').lean()
    ]);
    const names=new Map(people.map(u=>[String(u._id),u.fullName+' · '+u.emailNormalized]));
    const societies=new Map(groups.map(s=>[String(s._id),s.name]));
    res.json({data:rows.map(r=>({id:r._id,user:names.get(String(r.userId))||r.userId,society:societies.get(String(r.societyId))||r.societyId})),meta:{page,limit,total}});
  }));

  router.get('/admin/staff-invitations',admin,asyncHandler(async(req,res)=>{
    const {page,limit,skip}=pagination(req.query),filter={universityId:uni};
    const [rows,total]=await Promise.all([StaffInvitation.find(filter).sort({_id:-1}).skip(skip).limit(limit).lean(),StaffInvitation.countDocuments(filter)]);
    res.json({data:rows.map(r=>({id:r._id,email:r.universityEmailNormalized,lastSentAt:r.lastSentAt,outstanding:r.status==='pending',canSend:!!(deps.config.inviteMailKey&&deps.config.inviteMailFrom),expiresAt:r.expiresAt,status:r.status==='pending'&&r.expiresAt<=new Date()?'expired':r.status})),meta:{page,limit,total}});
  }));

  router.post('/admin/staff-invitations/:id/send',admin,asyncHandler(async(req,res)=>{
    const id=requireObjectId(req.params.id),key=req.body?.deliveryKey;
    if(typeof key!=='string'||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(key))throw new HttpError(422,'DELIVERY_KEY_REQUIRED','Valid delivery key required');
    const {inviteMailKey,inviteMailFrom,corsOrigin}=deps.config;
    if(!inviteMailKey||!inviteMailFrom)throw new HttpError(503,'MAIL_NOT_CONFIGURED','Campus invitation email delivery is not configured');
    const filter={_id:id,universityId:uni,status:'pending',expiresAt:{$gt:new Date()}};
    const invite=await StaffInvitation.findOne(filter).lean();
    if(!invite)throw new HttpError(409,'INVITATION_CLOSED','Only an unexpired pending invitation may be sent');
    if(invite.lastDeliveryKey!==key){
      let response;
      try{
        response=await fetch('https://api.resend.com/emails',{method:'POST',signal:AbortSignal.timeout(10000),
          headers:{authorization:'Bearer '+inviteMailKey,'content-type':'application/json','Idempotency-Key':'staff/'+id+'/'+key},
          body:JSON.stringify({from:inviteMailFrom,to:[invite.universityEmailNormalized],subject:'CampusConnect staff invitation',
            text:'Your campus has invited you to CampusConnect. Sign in with your verified university email at '+corsOrigin+' and contact your administrator to activate staff access.'})});
      }catch{throw new HttpError(503,'MAIL_UNAVAILABLE','Email service unavailable. Retry the send.');}
      if(!response.ok)throw new HttpError(503,'MAIL_UNAVAILABLE','Email service declined the request. Check sender configuration and retry.');
      await transaction(async session=>{
        const recorded=await StaffInvitation.updateOne({_id:id,universityId:uni,lastDeliveryKey:{$ne:key}},
          {$set:{lastDeliveryKey:key,lastSentAt:new Date()}},{session});
        if(recorded.modifiedCount)await AuditLog.create([action(uni,req.currentUser,'staff.invitation.sent','staffInvitation',id)],{session});
      });
    }
    res.json({data:{id,accepted:true}});
  }));

  router.post('/admin/staff-invitations/:id/renew',admin,asyncHandler(async(req,res)=>{
    const id=requireObjectId(req.params.id),reason=parseReason(req.body);
    await transaction(async session=>{
      const invite=await StaffInvitation.findOneAndUpdate({_id:id,universityId:uni,status:'pending'},
        {$set:{expiresAt:new Date(Date.now()+7*86400000)}},{session,new:true});
      if(!invite)throw new HttpError(409,'INVITATION_CLOSED','Only an outstanding invitation can be renewed');
      await AuditLog.create([action(uni,req.currentUser,'staff.invitation.renewed','staffInvitation',id,{reason})],{session});
    });
    res.json({data:{id,status:'pending'}});
  }));

  router.patch('/admin/users/:id/roles',admin,asyncHandler(async(req,res)=>{
    const id=requireObjectId(req.params.id);
    const {role,operation,reason}=req.body||{};
    const explanation=parseReason({reason});
    if(!(operation==='grant'&&role==='student')&&!(operation==='revoke'&&['student','faculty','staff'].includes(role))){
      throw new HttpError(422,'ROLE_WORKFLOW_REQUIRED','Use the dedicated authorization workflow for this role');
    }
    await transaction(async session=>{
      const target=await User.findOne({_id:id,universityId:uni}).session(session);
      if(!target)throw new HttpError(404,'USER_NOT_FOUND','User not found');
      if(target.activeRoles.includes('admin')||String(id)===String(req.currentUser._id))throw new HttpError(403,'ADMIN_PROTECTED','Admin accounts are protected');
      if(operation==='grant'){
        assertVerifiedActiveCampusUser(target);
        await ensureFreshFirebaseUser(deps.firebaseAuth,target);
      }
      if(target.activeRoles.includes(role)===(operation==='grant'))throw new HttpError(409,'ROLE_UNCHANGED','Role already has the requested state');
      const removed=role==='staff'?['staff','financeOfficer']:[role];
      const before=[...target.activeRoles];
      target.activeRoles=operation==='grant'?[...before,role]:before.filter(r=>!removed.includes(r));
      if(operation==='revoke'&&role==='faculty')target.facultyVerificationStatus='unverified';
      await target.save({session});
      await AuditLog.create([action(uni,req.currentUser,'user.roles.updated','user',id,{reason:explanation,before,after:[...target.activeRoles]})],{session});
    });
    res.json({data:asUser(await User.findById(id).lean())});
  }));

  router.get('/admin/users',admin,asyncHandler(async(req,res)=>{
    const {page,limit,skip}=pagination(req.query);
    const filter={universityId:uni};
    const [items,total]=await Promise.all([
      User.find(filter).sort({_id:-1}).skip(skip).limit(limit).lean(),
      User.countDocuments(filter)
    ]);
    return res.json({data:items.map(asUser),meta:{page,limit,total}});
  }));

  router.patch('/admin/users/:id/status',admin,asyncHandler(async(req,res)=>{
    const id=requireObjectId(req.params.id),input=parseStatusChange(req.body);
    await transaction(async session=>{
      const target=await User.findOne({_id:id,universityId:uni}).session(session);
      if(!target) throw new HttpError(404,'USER_NOT_FOUND','User not found');
      if(String(target._id)===String(req.currentUser._id)||target.activeRoles.includes('admin')){
        throw new HttpError(403,'ADMIN_PROTECTED','Admin accounts cannot be changed here');
      }
      if(input.status==='active'&&target.status==='pending'){
        throw new HttpError(409,'APPROVAL_REQUIRED','Pending accounts require their role-specific approval');
      }
      if(target.status===input.status) throw new HttpError(409,'STATUS_UNCHANGED','Account already has this status');
      target.status=input.status;
      await target.save({session});
      await AuditLog.create([action(uni,req.currentUser,'user.status.updated','user',target._id,{
        status:input.status,reason:input.reason
      })],{session});
    });
    const target=await User.findOne({_id:id,universityId:uni}).lean();
    return res.json({data:asUser(target)});
  }));

  // Explicit administrator attestation. This is not automatic faculty-email promotion.
  router.post('/admin/users/:id/verify-faculty',admin,asyncHandler(async(req,res)=>{
    const id=requireObjectId(req.params.id),review=parseFacultyApproval(req.body);
    await transaction(async session=>{
      const target=await User.findOne({_id:id,universityId:uni}).session(session);
      assertEligibleFaculty(target);
      if(!emailMatchesDomains(target.emailNormalized,deps.config.domains)){
        throw new HttpError(403,'UNIVERSITY_EMAIL_REQUIRED','Target email is not approved');
      }
      await ensureFreshFirebaseUser(deps.firebaseAuth,target);
      const updated=await User.updateOne({
        _id:target._id,universityId:uni,requestedRole:'faculty',status:'pending',
        facultyVerificationStatus:{$ne:'verified'}
      },{
        $set:{facultyVerificationStatus:'verified',status:'active'},
        $addToSet:{activeRoles:'faculty'}
      },{session});
      if(updated.modifiedCount!==1) throw new HttpError(409,'FACULTY_ALREADY_REVIEWED','Faculty account was already reviewed');
      await AuditLog.create([action(uni,req.currentUser,'faculty.verified','user',target._id,{
        method:review.method,evidenceReference:review.evidenceReference,reviewNote:review.reviewNote
      })],{session});
    });
    return res.json({data:asUser(await User.findOne({_id:id,universityId:uni}).lean())});
  }));

  // Initial society registration is Admin-only. A manager can create subsequent societies.
  router.post('/admin/societies',admin,asyncHandler(async(req,res)=>{
    const input=parseSociety(req.body);
    const created=await transaction(async session=>{
      const [s]=await Society.create([{
        universityId:uni,...input,createdBy:req.currentUser._id,status:'active'
      }],{session});
      await AuditLog.create([action(uni,req.currentUser,'society.initial.created','society',s._id)],{session});
      return s;
    });
    return res.status(201).json({data:asSociety(created)});
  }));

  router.post('/admin/society-manager-assignments',admin,asyncHandler(async(req,res)=>{
    const {societyId,userId}=parseManagerAssignment(req.body);
    const assignment=await transaction(async session=>{
      const society=await Society.findOneAndUpdate({_id:societyId,universityId:uni,status:'active'},{$inc:{managerRevision:1}},{session,new:true});
      const target=await User.findOne({_id:userId,universityId:uni}).session(session);
      if(!society) throw new HttpError(404,'SOCIETY_NOT_FOUND','Society not found');
      assertVerifiedActiveCampusUser(target);
      await ensureFreshFirebaseUser(deps.firebaseAuth,target);
      const existing=await SocietyManagerAssignment.findOne({universityId:uni,societyId,userId}).session(session);
      if(existing?.status==='active') throw new HttpError(409,'ALREADY_ASSIGNED','This user already manages this society');
      let result;
      if(existing){
        existing.status='active';existing.approvedBy=req.currentUser._id;existing.approvedAt=new Date();
        result=await existing.save({session});
      }else{
        [result]=await SocietyManagerAssignment.create([{
          universityId:uni,societyId,userId,status:'active',approvedAt:new Date(),approvedBy:req.currentUser._id
        }],{session});
      }
      const updated=await User.updateOne({_id:userId,universityId:uni,status:'active'},{$inc:{managerRevision:1},$addToSet:{activeRoles:'societyManager'}},{session});
      if(updated.matchedCount!==1) throw new HttpError(409,'ACCOUNT_CHANGED','Manager account changed during assignment');
      await AuditLog.create([action(uni,req.currentUser,'society.manager.assigned','society',societyId,{userId:String(userId)})],{session});
      return result;
    });
    return res.status(201).json({data:{id:String(assignment._id),societyId,userId,status:assignment.status}});
  }));

  router.post('/admin/society-manager-assignments/:id/revoke',admin,asyncHandler(async(req,res)=>{
    const id=requireObjectId(req.params.id),reason=parseReason(req.body);
    await transaction(async session=>{
      const assignment=await SocietyManagerAssignment.findOne({_id:id,universityId:uni,status:'active'}).session(session);
      if(!assignment) throw new HttpError(404,'ASSIGNMENT_NOT_FOUND','Active assignment not found');
      await revokeManager(assignment,req.currentUser,reason,session);
    });
    return res.json({data:{status:'revoked'}});
  }));

  router.post('/admin/staff-invitations',admin,asyncHandler(async(req,res)=>{
    const input=parseStaffInvitation(req.body,deps.config.domains);
    const invite=await transaction(async session=>{
      await StaffInvitation.updateMany({universityId:uni,universityEmailNormalized:input.universityEmailNormalized,status:'pending',expiresAt:{$lte:new Date()}},{$set:{status:'expired'}},{session});
      const [created]=await StaffInvitation.create([{
        universityId:uni,...input,invitedBy:req.currentUser._id,
        expiresAt:new Date(Date.now()+7*24*3600*1000),status:'pending'
      }],{session});
      await AuditLog.create([action(uni,req.currentUser,'staff.invited','staffInvitation',created._id,{
        universityEmailNormalized:input.universityEmailNormalized
      })],{session});
      return created;
    });
    return res.status(201).json({data:{id:String(invite._id),status:invite.status,expiresAt:invite.expiresAt}});
  }));

  router.post('/admin/staff-invitations/:id/activate',admin,asyncHandler(async(req,res)=>{
    const id=requireObjectId(req.params.id),{userId}=parseStaffActivation(req.body);
    const result=await transaction(async session=>{
      const invite=await StaffInvitation.findOne({
        _id:id,universityId:uni,status:'pending',expiresAt:{$gt:new Date()}
      }).session(session);
      if(!invite) throw new HttpError(404,'INVITATION_NOT_FOUND','Invitation missing, expired or revoked');
      const user=await User.findOne({_id:userId,universityId:uni}).session(session);
      assertVerifiedActiveCampusUser(user);
      if(user.activeRoles.includes('admin'))throw new HttpError(403,'ADMIN_PROTECTED','Admin accounts are protected');
      if(user.emailNormalized!==invite.universityEmailNormalized) throw new HttpError(403,'EMAIL_MISMATCH','Invitation email must match user');
      await ensureFreshFirebaseUser(deps.firebaseAuth,user);
      const result=await User.updateOne({_id:user._id,universityId:uni,status:'active'},{$addToSet:{activeRoles:'staff'}},{session});
      if(result.matchedCount!==1) throw new HttpError(409,'ACCOUNT_CHANGED','Staff account changed during activation');
      invite.status='activated';invite.activatedBy=req.currentUser._id;invite.activatedUserId=user._id;
      await invite.save({session});
      await AuditLog.create([action(uni,req.currentUser,'staff.activated','user',user._id,{
        invitationId:String(invite._id)
      })],{session});
      return {id:String(invite._id),userId:String(user._id),status:'activated'};
    });
    return res.json({data:result});
  }));

  router.post('/admin/staff-invitations/:id/revoke',admin,asyncHandler(async(req,res)=>{
    const id=requireObjectId(req.params.id),reason=parseReason(req.body);
    const invite=await transaction(async session=>{
      const revoked=await StaffInvitation.findOneAndUpdate({
        _id:id,universityId:uni,status:'pending'
      },{$set:{status:'revoked',revokedBy:req.currentUser._id}},{new:true,session});
      if(!revoked) throw new HttpError(404,'INVITATION_NOT_FOUND','Pending invitation not found');
      await AuditLog.create([action(uni,req.currentUser,'staff.invitation.revoked','staffInvitation',revoked._id,{reason})],{session});
      return revoked;
    });
    return res.json({data:{id:String(invite._id),status:invite.status}});
  }));


  // Finance privileges require an active, independently verified Staff identity.
  // Neither Firebase sign-up nor ordinary Staff status can grant finance access.
  router.post('/admin/finance-officers/:id/grant',admin,asyncHandler(async(req,res)=>{
    const id=requireObjectId(req.params.id);
    const evidence=parseFinanceGrant(req.body);
    await transaction(async session=>{
      const target=await User.findOne({_id:id,universityId:uni}).session(session);
      assertVerifiedActiveCampusUser(target);
      if(String(target._id)===String(req.currentUser._id)||
         target.activeRoles.includes('admin')){
        throw new HttpError(403,'ADMIN_PROTECTED','Administrators cannot grant finance access to themselves or other Admins');
      }
      if(!target.activeRoles.includes('staff')){
        throw new HttpError(409,'STAFF_REQUIRED','Only a verified active Staff user is eligible');
      }
      if(target.activeRoles.includes('financeOfficer')){
        throw new HttpError(409,'FINANCE_ALREADY_GRANTED','Finance Officer role already active');
      }
      await ensureFreshFirebaseUser(deps.firebaseAuth,target);
      const changed=await User.updateOne({
        _id:id,universityId:uni,status:'active',activeRoles:{$all:['staff'],$nin:['financeOfficer']}
      },{$addToSet:{activeRoles:'financeOfficer'}},{session});
      if(changed.modifiedCount!==1)throw new HttpError(409,'ACCOUNT_CHANGED','Target permissions changed; refresh');
      await AuditLog.create([action(uni,req.currentUser,'finance.officer.granted','user',target._id,{
        evidenceReference:evidence.evidenceReference,reason:evidence.reason
      })],{session});
    });
    return res.json({data:asUser(await User.findOne({_id:id,universityId:uni}).lean())});
  }));

  router.post('/admin/finance-officers/:id/revoke',admin,asyncHandler(async(req,res)=>{
    const id=requireObjectId(req.params.id),reason=parseReason(req.body);
    await transaction(async session=>{
      const target=await User.findOne({_id:id,universityId:uni}).session(session);
      if(!target)throw new HttpError(404,'USER_NOT_FOUND','User not found');
      if(String(target._id)===String(req.currentUser._id)||
         target.activeRoles.includes('admin')){
        throw new HttpError(403,'ADMIN_PROTECTED','Admin accounts cannot be changed');
      }
      if(!target.activeRoles.includes('financeOfficer')){
        throw new HttpError(409,'FINANCE_NOT_GRANTED','Target does not have the Finance Officer role');
      }
      const updated=await User.updateOne({
        _id:id,universityId:uni,activeRoles:'financeOfficer'
      },{$pull:{activeRoles:'financeOfficer'}},{session});
      if(updated.modifiedCount!==1)throw new HttpError(409,'ACCOUNT_CHANGED','Target permissions changed; refresh');
      await AuditLog.create([action(uni,req.currentUser,'finance.officer.revoked','user',target._id,{
        reason
      })],{session});
    });
    return res.json({data:asUser(await User.findOne({_id:id,universityId:uni}).lean())});
  }));

  router.get('/admin/audit-logs',admin,asyncHandler(async(req,res)=>{
    const {page,limit,skip}=pagination(req.query);
    const [items,total]=await Promise.all([
      AuditLog.find({universityId:uni}).sort({occurredAt:-1,_id:-1}).skip(skip).limit(limit).lean(),
      AuditLog.countDocuments({universityId:uni})
    ]);
    const actors=await User.find({universityId:uni,_id:{$in:items.map(row=>row.actorId)}}).select('fullName').lean();
    const names=new Map(actors.map(actor=>[String(actor._id),actor.fullName]));
    return res.json({data:items.map(row=>({...row,actorName:names.get(String(row.actorId))})),meta:{page,limit,total}});
  }));

  // Existing verified Society Managers may create additional societies.
  router.post('/societies',auth,asyncHandler(async(req,res)=>{
    needRole(req,'societyManager');
    const input=parseSociety(req.body);
    const active=await SocietyManagerAssignment.exists({
      universityId:uni,userId:req.currentUser._id,status:'active'
    });
    if(!active) throw new HttpError(403,'MANAGER_ASSIGNMENT_REQUIRED','An active society assignment is required');
    const created=await transaction(async session=>{
      const [s]=await Society.create([{
        universityId:uni,...input,createdBy:req.currentUser._id,status:'active'
      }],{session});
      await SocietyManagerAssignment.create([{
        universityId:uni,societyId:s._id,userId:req.currentUser._id,
        status:'active',approvedAt:new Date(),approvedBy:req.currentUser._id
      }],{session});
      await AuditLog.create([action(uni,req.currentUser,'society.manager.created','society',s._id)],{session});
      return s;
    });
    return res.status(201).json({data:asSociety(created)});
  }));

  router.patch('/managed-societies/:id/profile',auth,asyncHandler(async(req,res)=>{
    needRole(req,'societyManager');
    const societyId=requireObjectId(req.params.id);
    const update=parseSocietyProfile(req.body);
    const changed=await transaction(async session=>{
      // A concurrent revocation must serialize with this edit on the assignment.
      const assignment=await SocietyManagerAssignment.findOneAndUpdate({
        societyId,universityId:uni,userId:req.currentUser._id,status:'active'
      },{$currentDate:{updatedAt:true}},{session,timestamps:false});
      if(!assignment)throw new HttpError(403,'SOCIETY_MANAGER_REQUIRED','Active society assignment required');
      const society=await Society.findOneAndUpdate({_id:societyId,universityId:uni,status:'active'},
        {$set:update},{new:true,runValidators:true,session});
      if(!society)throw new HttpError(404,'SOCIETY_NOT_FOUND','Active society not found');
      await AuditLog.create([action(uni,req.currentUser,'society.profile.updated','society',societyId)],{session});
      return society;
    });
    res.json({data:asSociety(changed)});
  }));

  router.get('/me/managed-societies',auth,asyncHandler(async(req,res)=>{
    needRole(req,'societyManager');
    const societyIds=await SocietyManagerAssignment.distinct('societyId',{
      universityId:uni,userId:req.currentUser._id,status:'active'
    });
    const items=societyIds.length?await Society.find({
      universityId:uni,_id:{$in:societyIds},status:'active'
    }).sort({name:1,_id:1}).lean():[];
    res.set('Cache-Control','no-store');
    return res.json({data:items.map(asSociety)});
  }));

  router.get('/societies',auth,asyncHandler(async(req,res)=>{
    const {page,limit,skip,filter:search,includeMembership}=societyDirectoryQuery(req.query);
    if(includeMembership)needRole(req,'student');
    const filter={universityId:uni,status:'active',...search};
    const [items,total]=await Promise.all([
      Society.find(filter).sort({name:1,_id:1}).skip(skip).limit(limit).lean(),
      Society.countDocuments(filter)
    ]);
    res.set('Cache-Control','private, no-store');
    if(!includeMembership)return res.json({data:items.map(asSociety),meta:{page,limit,total}});
    const membershipRows=items.length?await SocietyMembership.find({
      universityId:uni,studentId:req.currentUser._id,societyId:{$in:items.map(s=>s._id)}
    }).lean():[];
    const ownBySociety=new Map(membershipRows.map(m=>[String(m.societyId),societyMembershipView(m)]));
    return res.json({
      data:items.map(s=>{
        const own=ownBySociety.get(String(s._id));
        return {...asSociety(s),membership:own?{id:own.id,status:own.status}:null};
      }),
      meta:{page,limit,total}
    });
  }));

  return router;
}
