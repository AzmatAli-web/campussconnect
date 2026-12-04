import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import {createAdminLab} from '../test/fixtures/admin-lab.js';
import {User} from '../src/models/user.js';
import {AdminAuthorization} from '../src/models/governance.js';
import {checkAdminSession} from '../src/services/admin-access.js';

test('campus administrator lifecycle and authorization',async t=>{
 const lab=await createAdminLab();t.after(lab.close);
 const api=(method,path,actor='admin')=>request(lab.app)[method]('/api/v1'+path).set('Authorization','Bearer lab-'+actor);
 const reason='Disposable lifecycle review';
 const seeded=await User.findOne({firebaseUid:'lab-student'});
 await User.insertMany(Array.from({length:101},(_,index)=>({universityId:seeded.universityId,
  firebaseUid:'page-'+index,emailNormalized:'page-'+index+'@campus.example.test',fullName:'Pagination Fixture',requestedRole:'student',status:'active',activeRoles:['student']})));
 const users=(await api('get','/admin/users').expect(200)).body;
 const second=(await api('get','/admin/users?page=2&limit=100').expect(200)).body;
 assert.ok(second.meta.total>100);
 const student=second.data.find(user=>user.email.startsWith('student@'));
 assert.ok(users.meta.total>1);
 const page=(await api('get','/admin/users?page=2&limit=1').expect(200)).body;
 assert.equal(page.meta.total,users.meta.total);
 assert.notEqual(page.data[0].id,users.data[0].id);
 const assigned=[];
 for(const slug of ['test-first','test-second']){
  const group=(await api('post','/admin/societies').send({name:slug,slug,description:'Disposable campus society.'}).expect(201)).body.data;
  await api('get','/societies/'+group.id,'student').expect(200);
  const assignment=(await api('post','/admin/society-manager-assignments').send({societyId:group.id,userId:student.id}).expect(201)).body.data;
  assigned.push({group,assignment});
 }
 const groups=(await api('get','/admin/society-manager-assignments').expect(200)).body;
 assert.equal(groups.meta.total,2);
 await api('delete','/admin/societies/'+assigned[0].group.id,'student').send({reason}).expect(403);
 await api('delete','/admin/societies/'+assigned[0].group.id).send({reason}).expect(200);
 await api('get','/societies/'+assigned[0].group.id,'student').expect(404);
 assert.ok((await User.findById(student.id)).activeRoles.includes('societyManager'));
 await api('post','/admin/society-manager-assignments/'+assigned[1].assignment.id+'/revoke').send({reason}).expect(200);
 assert.ok(!(await User.findById(student.id)).activeRoles.includes('societyManager'));
 const invite=(await api('post','/admin/staff-invitations').send({universityEmail:student.email}).expect(201)).body.data;
 const path='/admin/staff-invitations/'+invite.id;
 await api('post',path+'/send').send({deliveryKey:'ec0726ec-0fb2-46f2-b16c-1cb1783dbfac'}).expect(503);
 await api('post',path+'/renew').send({reason}).expect(200);
 await api('post',path+'/revoke').send({reason}).expect(200);
 assert.equal((await api('get','/admin/staff-invitations').expect(200)).body.data[0].status,'revoked');
 await api('post',path+'/activate').send({userId:student.id}).expect(404);
 for(const role of ['admin','financeOfficer','faculty','staff','societyManager']){
  await api('patch','/admin/users/'+student.id+'/roles').send({role,operation:'grant',reason}).expect(422);
 }
 for(const operation of ['revoke','grant'])await api('patch','/admin/users/'+student.id+'/roles').send({role:'student',operation,reason}).expect(200);
 const audit=(await api('get','/admin/audit-logs').expect(200)).body.data;
 assert.ok(audit.some(a=>a.action==='society.archived'&&a.actorName&&a.details.reason===reason));
 const config={nodeEnv:'production',adminDomains:['campus.example.test']};
 const admin=await User.findOne({firebaseUid:'lab-admin'});
 const claims={uid:admin.firebaseUid,email:admin.emailNormalized,email_verified:true,firebase:{sign_in_second_factor:'totp'}};
 await assert.rejects(checkAdminSession(config,admin,claims),{code:'ADMIN_AUTHORIZATION_REQUIRED'});
 await AdminAuthorization.create({userId:admin._id,universityId:admin.universityId,firebaseUid:claims.uid,email:claims.email,reference:reason});
 await checkAdminSession(config,admin,claims);
 for(const altered of [{firebase:{}},{email:'personal@gmail.com'},{email_verified:false}]){
  await assert.rejects(checkAdminSession(config,admin,{...claims,...altered}),{code:'ADMIN_IDENTITY_REQUIRED'});
 }
});
