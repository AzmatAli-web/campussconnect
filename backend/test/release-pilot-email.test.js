import test from 'node:test';
import assert from 'node:assert/strict';
import {releasePilotEmail} from '../scripts/lib/release-pilot-email.js';

for (const scenario of ['eligible','dry run','old exists','wrong pilot','admin','other campus','own exists','lookup error','concurrent change']) {
  test('pilot email repair: ' + scenario, async () => {
    const pilot = {uid: 'new', email: 'demo@example.org'};
    const campus = {equals: value => value === 'campus'};
    let writes = 0;
    const previous = {_id: 'old-id', emailNormalized: pilot.email, universityId: scenario === 'other campus' ? 'elsewhere' : 'campus',
      firebaseUid: 'old', activeRoles: scenario === 'admin' ? ['student','admin'] : ['student'], requestedRole: 'student', status: 'active'};
    const users = {
      findOne: async q => q.firebaseUid ? (scenario === 'own exists' ? {...previous, firebaseUid: 'new'} : null) : previous,
      updateOne: async (filter, update) => {
        assert.equal(filter.firebaseUid, 'old');
        assert.deepEqual(filter.activeRoles, ['student']);
        assert.equal(update.$set.status, 'suspended');
        assert.equal(update.$set.pilotEmailRelease.previousEmail, pilot.email);
        writes++;
        return {modifiedCount: scenario === 'concurrent change' ? 0 : 1};
      }
    };
    const auth = {
      getUserByEmail: async () => ({uid: scenario === 'wrong pilot' ? 'another' : 'new', emailVerified: true}),
      getUser: async () => {
        if (scenario === 'old exists') return {};
        throw Object.assign(new Error(), {code: scenario === 'lookup error' ? 'unavailable' : 'auth/user-not-found'});
      }
    };
    const run = releasePilotEmail({users, auth, pilot, campus, apply: scenario !== 'dry run'});
    if (scenario === 'lookup error') await assert.rejects(run);
    else {
      const message = await run;
      assert.equal(message.startsWith('Email released.'), scenario === 'eligible');
    }
    assert.equal(writes, Number(['eligible','concurrent change'].includes(scenario)));
  });
}
