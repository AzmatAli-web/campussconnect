// Reports only match counts and index definitions. Never prints identity values or documents.
import 'dotenv/config';
import mongoose from 'mongoose';
import {parseEnvironment} from '../src/config/environment.js';

try {
  const config=parseEnvironment();
  if(!config.pilotAccount || !config.universityId || !config.mongoUri) throw new Error('Missing pilot configuration');
  await mongoose.connect(config.mongoUri,{autoIndex:false,autoCreate:false,serverSelectionTimeoutMS:8000});
  const users=mongoose.connection.db.collection('users');
  const {email,uid}=config.pilotAccount;
  const [byUid,byEmail,exact,uniqueIndexes]=await Promise.all([
    users.countDocuments({firebaseUid:uid}),users.countDocuments({emailNormalized:email}),
    users.countDocuments({firebaseUid:uid,emailNormalized:email,universityId:new mongoose.Types.ObjectId(config.universityId)}),
    users.indexes()
  ]);
  console.log(JSON.stringify({byUid,byEmail,exact,uniqueIndexes:uniqueIndexes.filter(index=>index.unique).map(index=>({
    fields:Object.keys(index.key),sparse:Boolean(index.sparse),registrationStringOnly:index.partialFilterExpression?.registrationNo?.$type==='string'
  }))},null,2));
} catch (error) {
  console.error('Profile inspection failed:',error.codeName || error.name);
  process.exitCode=1;
} finally {
  await mongoose.disconnect();
}
