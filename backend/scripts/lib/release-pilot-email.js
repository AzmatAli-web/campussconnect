// Operator-only repair. Keep the old student's ID and records separate from the new login.
export async function releasePilotEmail({users, auth, pilot, campus, apply}) {
  const {uid, email} = pilot;
  const current = await auth.getUserByEmail(email);
  if (current.uid !== uid || !current.emailVerified || current.disabled) {
    return 'Stopped: the Gmail account in Firebase must be verified, enabled and match PILOT_ACCOUNT_UID.';
  }
  const own = await users.findOne({firebaseUid: uid});
  if (own) {
    return own.emailNormalized === email && campus.equals(own.universityId)
      ? 'The configured account already has a campus profile. Sign in again.'
      : 'Stopped: the configured UID already belongs to a different campus or email.';
  }
  const previous = await users.findOne({emailNormalized: email});
  if (!previous) return 'Email is available. Sign in and create your student profile.';
  if (!campus.equals(previous.universityId) || previous.status !== 'active' ||
      previous.requestedRole !== 'student' || previous.activeRoles?.length !== 1 ||
      previous.activeRoles[0] !== 'student' || !previous.firebaseUid || previous.firebaseUid === uid) {
    return 'Stopped: the existing profile needs manual ownership review.';
  }
  try {
    await auth.getUser(previous.firebaseUid);
    return 'Stopped: the previous Firebase account still exists. Review both accounts before changing ownership.';
  } catch (error) {
    if (error.code !== 'auth/user-not-found') throw error;
  }
  if (!apply) return 'Eligible: the old Firebase account was deleted. Run with --apply to release its email.';
  const result = await users.updateOne({
    _id: previous._id, universityId: campus, firebaseUid: previous.firebaseUid,
    emailNormalized: email, status: 'active', activeRoles: ['student'], requestedRole: 'student'
  }, {
    $set: {emailNormalized: 'retired-' + previous._id + '@accounts.invalid',
      status: 'suspended', emailVerifiedAt: null,
      pilotEmailRelease: {previousEmail: email, at: new Date()}, updatedAt: new Date()}
  });
  return result.modifiedCount === 1
    ? 'Email released. Sign in and create a fresh student profile. The previous record is preserved.'
    : 'The record changed during the check. Run the command again.';
}
