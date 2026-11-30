import {applicationDefault,cert,getApps,initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
export function configureFirebase(config) {
  if (!config.firebaseProjectId) return null;
  if (!getApps().length) {
    let credential;
    if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
      try {
        const account=JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
        if(account.project_id!==config.firebaseProjectId) throw new Error();
        credential=cert(account);
      } catch {
        throw new Error('Invalid FIREBASE_SERVICE_ACCOUNT_JSON for the configured Firebase project');
      }
    } else {
      credential=applicationDefault();
    }
    initializeApp({credential,projectId:config.firebaseProjectId});
  }
  return getAuth();
}
