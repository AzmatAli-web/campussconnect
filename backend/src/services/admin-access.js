import {AdminAuthorization} from '../models/governance.js';
import {HttpError} from '../lib/http-error.js';
import {emailMatchesDomains} from './identity.js';

export async function checkAdminSession(config,user,claims){
 if(config.nodeEnv!=='production'||!user.activeRoles.includes('admin'))return;
 if(!claims.email_verified||!emailMatchesDomains(claims.email,config.adminDomains||[])||
    claims.firebase?.sign_in_second_factor!=='totp'){
  throw new HttpError(403,'ADMIN_IDENTITY_REQUIRED','Use an authorized campus account with multi-factor sign-in.');
 }
 const authorization=await AdminAuthorization.exists({universityId:user.universityId,userId:user._id,
  firebaseUid:claims.uid,email:user.emailNormalized});
 if(!authorization)throw new HttpError(403,'ADMIN_AUTHORIZATION_REQUIRED','Campus administrator authorization is required.');
}
