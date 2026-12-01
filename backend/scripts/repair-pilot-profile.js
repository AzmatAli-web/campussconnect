import 'dotenv/config';
import mongoose from 'mongoose';
import {parseEnvironment} from '../src/config/environment.js';
import {configureFirebase} from '../src/config/firebase.js';
import {releasePilotEmail} from './lib/release-pilot-email.js';

try {
  const config = parseEnvironment();
  if (!config.pilotAccount || !config.universityId || !config.mongoUri || !config.firebaseProjectId) {
    console.log('Set both pilot account variables, campus, MongoDB and Firebase configuration first.');
    process.exitCode = 1;
  } else {
    await mongoose.connect(config.mongoUri, {autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 8000});
    const message = await releasePilotEmail({users: mongoose.connection.db.collection('users'),
      auth: configureFirebase(config), pilot: config.pilotAccount,
      campus: new mongoose.Types.ObjectId(config.universityId), apply: process.argv[2] === '--apply'});
    console.log(message);
  }
} catch (error) {
  console.error('Repair stopped:', error.code || error.name);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
