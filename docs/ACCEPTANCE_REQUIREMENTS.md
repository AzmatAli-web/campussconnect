# M137 · CampusConnect acceptance requirements

Use two students in the same university (A and B), a student in another university, a pending faculty applicant, an assigned society manager and an administrator. Add a staff member and an authorized finance officer for their respective workflows. Use synthetic records. Each row describes an observable outcome the team can check against a release candidate.

## Campus access and governance

| Workflow | Action | Passing result |
|---|---|---|
| Sign-in and profile | Sign in with a verified, eligible student identity, create its profile, sign out and sign in again. | The same profile loads. The name and optional registration number persist. Sign-in alone grants no privileged role. |
| Faculty approval | As a pending applicant, attempt to publish. Have an administrator review the evidence, record a reference and approve. Retry as the applicant. | The first attempt is denied. The approved applicant can use verified-faculty operations. The approval appears in the audit trail. |
| Society membership | A requests membership. An assigned manager reviews it. A manager assigned only to a different society attempts the same review. | The assigned manager can decide the request. The other manager cannot change it. A sees the resulting membership state. |
| Administrative tasks | In the web administration workspace, choose Assistant knowledge sources, switch to Event rosters, then return. Repeat as a student. | The administrator sees the selected task. An unfinished source draft survives the switch. The student has no administration entry point and a direct roster request from an unrelated student is denied. The task selector is introduced in PR #92. |

## Campus services

| Workflow | Action | Passing result |
|---|---|---|
| Announcements | Publish to a restricted audience. Read the feed as an eligible member and as a member outside that audience. | The eligible member sees the announcement. The other feed omits it. |
| Event registration | Two eligible students try to take the final seat at the same time. Each opens their registration history. | At most one seat is confirmed. Each history contains only its owner's receipts. An authorized organizer can review the roster. |
| Attendance | Use a confirmed ticket at its event, then scan it again. | The organizer can record attendance once. Repeating the scan cannot increase the attendance count. A physical scanner run is a separate pilot check. |
| Timetable and planner | Select a timetable group, add a personal deadline, and open the calendar. Switch accounts in the same browser. | The selected group's classes and the first student's deadline appear for that student. The second account cannot see the first student's personal reminder. |
| Web assignment dates | At campus midnight (Asia/Karachi), submit yesterday, today and tomorrow as dates on new assignments. Reopen a saved assignment after its deadline has passed. | Only tomorrow is accepted among those three inputs. Posting an edit also requires a future deadline. The older item remains visible and can be marked complete. The date rule is introduced in PR #92. |
| Academic resources | A verified faculty member publishes a PDF. An authorized student opens it, then retries after archival. | The published resource is available through the authenticated download. Archival prevents subsequent student downloads. |
| Marketplace and lost property | A creates a listing or lost-item report. B tries to change its owner-managed details. A reviews suggested matches for a lost item. | B cannot edit A's record. Candidate matches can be inspected without automatically transferring ownership or closing the item. |
| Complaints | A submits a complaint. B attempts to read it. Authorized staff process it and enter a resolution response. | A sees the complaint status and resolution. B cannot read A's complaint. Staff cannot resolve it without the required response. |
| Finance | A checks their dues. An ordinary student attempts to record an offline payment. An authorized finance officer records the receipt. | Student access is limited to the student's ledger. The unauthorized write fails and the authorized receipt is reflected in the relevant ledger. |

## Communication and campus answers

| Workflow | Action | Passing result |
|---|---|---|
| Private messages | A requests a conversation with B. After acceptance, send a message and retry that send with the same message identifier. A third account requests the history. | The accepted participants see one copy. The third account cannot retrieve their messages. |
| Notifications | Generate an eligible notification for A and have A mark it read. Open B's inbox. | A's read state persists. B cannot see A's personal notification. Confirm permission, delivery and opening independently on a physical device for push acceptance. |
| Campus assistant | Approve a source for an audience, ask a supported question as an eligible member, then withdraw the source and reopen its citation. | The answer links to the approved evidence. Withdrawal prevents subsequent access to the citation. An out-of-audience user cannot retrieve the restricted source. |

## Recording results

Record the commit, client, role, scenario, expected and observed result for each run. A passing unit test covers its own assertions. Record browser, staged cross-account, physical device and recovery results separately. Release reviewers can start with the [implementation and test matrix](FYP_REQUIREMENTS_TRACEABILITY.md), [Admin Lab](ADMIN_TEST_LAB.md), [assistant evaluation](CAMPUS_ASSISTANT.md) and [staging acceptance record](PILOT_ACCEPTANCE_RECORD.md).

The next design milestone is sequence, activity and class diagrams. Start with the final-seat registration race and faculty approval, where the order of authorization, writes and responses affects the result.
