# Private cross-device planner backup (manual sync)

This milestone adds an optional, explicit cloud backup of personal assignment reminders and weekly study goals. It is not automatic sync, an assignment submission system, or a faculty-visible academic record.

- Web: Assignment Tracker / Study Planner → Planner backup → My profile.
- Android: Overview → Planner backup. Preview and public demo do not expose cloud controls.
- Check the current cloud copy, save the device's local planner, restore the checked copy to the device, or clear the cloud copy. Writes require confirmation and the checked revision.
- A version mismatch returns PLANNER_CONFLICT (409); re-check the cloud before choosing which copy to keep. No last-write-wins automation or merging.
- The server derives account and campus from the verified active student session. The backup collection is keyed by the user's ObjectId; no lookup by someone else's ID or administrative content endpoint exists.
- Clear removes assignments and goals and increments the revision to prevent stale writes. Infrastructure backups and retention policies are outside this feature.
- Dates are YYYY-MM-DD (PKT calendar labels), UUIDs remain stable, and goal links survive transfer. Limits: 60 assignments, 120 goals, 12 per week, 52 represented weeks; assignment title 100 and course 40 characters. Existing out-of-limit mobile entries are rejected, not silently discarded.
- A local recovery key stores the previous device copy before a restore. Local writes are not a database transaction; interrupted storage or concurrent tab edits require review. Use **Restore previous device copy** to undo a local restore; the action swaps the current and previous local copies without changing the cloud. Recovery keys are device-local, and clearing browser/app data removes them.
- Study blocks, saved notes and focus timer state are intentionally excluded. The existing local planner continues working without a network.

Deployment: backend must be updated before enabling the clients. The new collection uses MongoDB's built-in unique _id index; run the documented index setup. No data is uploaded unless the signed-in student explicitly chooses Save to cloud. Tests include backend validation, account isolation/revision race, and web/Android conversion and restore. Run the full CI suite before pilot use; live two-device acceptance is still required.
