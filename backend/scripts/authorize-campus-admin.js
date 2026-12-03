// Operator-only. Run with the target's verified UID and institutional approval reference.
import 'dotenv/config';
import mongoose from 'mongoose';
import {parseEnvironment} from '../src/config/environment.js';
import {connectDatabase} from '../src/config/database.js';
import {configureFirebase} from '../src/config/firebase.js';
import {User} from '../src/models/user.js';
import {AdminAuthorization,AuditLog} from '../src/models/governance.js';
import {emailMatchesDomains,normalizeEmail} from '../src/services/identity.js';

async function authorize(){
 const config=parseEnvironment();
 const [uid,reference,operator]=process.argv.slice(2);
 if(!operator||!emailMatchesDomains(normalizeEmail(operator),config.adminDomains)||operator.length>200)throw Error('Supply the authorizing campus operator email as the third argument.');
 if(!uid||!reference||reference.trim().length<8||reference.length>200)throw Error('Supply Firebase UID and approval reference (8–200 characters).');
 const account=await configureFirebase(config).getUser(uid);
 const email=normalizeEmail(account.email);
 if(account.disabled||!account.emailVerified||!emailMatchesDomains(email,config.adminDomains)||
    !account.multiFactor?.enrolledFactors?.some(f=>f.factorId==='totp'))throw Error('A verified institutional account with enrolled TOTP is required.');
 await connectDatabase(config);
 await AdminAuthorization.init();
 await mongoose.connection.transaction(async session=>{
  const user=await User.findOne({universityId:config.universityId,firebaseUid:uid,emailNormalized:email,status:'active'}).session(session);
  if(!user)throw Error('The account needs an active campus profile.');
  const key={universityId:user.universityId,userId:user._id};
  await AdminAuthorization.updateOne(key,{$set:{firebaseUid:uid,email,reference:reference.trim(),authorizedAt:new Date()}},{upsert:true,session});
  await User.updateOne({_id:user._id},{$addToSet:{activeRoles:'admin'}},{session});
  await AuditLog.create([{universityId:user.universityId,operator:normalizeEmail(operator),action:'admin.authorized',targetType:'user',targetId:user._id,
   details:{method:'operator-cli',reference:reference.trim()}}],{session});
 });
 console.log('Campus administrator authorization recorded.');
}
authorize().catch(err=>{console.error(err.message);process.exitCode=1;}).finally(()=>mongoose.disconnect());
