# Production administrator handover

Deploy the tested frontend first. Enable Firebase Authentication with Identity Platform and the TOTP provider in the same Firebase project as the backend. The replacement administrator signs in with their verified university email, creates a campus profile and enrolls an authenticator under **My profile**. Keep the setup key on their own device.

Before the backend rollout, set `ADMIN_EMAIL_DOMAINS` on Railway to the university-managed domain. It must also appear in `UNIVERSITY_EMAIL_DOMAINS`. From a trusted operator session with the new backend code and the production configuration, run the following from `backend/`. Supply the verified Firebase UID and the campus approval reference.

```sh
node scripts/authorize-campus-admin.js "<verified-campus-uid>" "<institutional-approval-reference>" "<authorizing-operator-campus-email>"
```

The command records the UID, email, campus and approval reference, and grants admin to the existing active profile. Deploy the backend, then have the replacement sign out and sign back in with the authenticator. Verify Administration opens and the authorization audit entry appears. Production admin API access requires all three conditions: the admin role, its matching authorization record and a verified institutional sign-in with TOTP. A role left behind by the one-time bootstrap is insufficient. Coordinate the handover before deploying to avoid an interval without administrator access.

For the reported QA society, inspect its slug and managers in Administration, then choose **Archive society** and record the cleanup reason. Archival also revokes its active manager assignments. Withdrawn assistant sources remain in history.

## Staff invitation email

Configure `RESEND_API_KEY` and `STAFF_INVITATION_FROM` on the backend with a verified sender to enable **Send invitation** and **Resend invitation**. The screen records when the provider accepts delivery. Without mail configuration administrators can compose the invitation in their own email app. Renewal updates the seven-day expiry. Activation still verifies the target account independently.
