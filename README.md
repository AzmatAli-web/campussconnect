# CampusConnect

A **college campus services platform** with a Flutter Android student app, React web portal, Node.js/Express API, Firebase email authentication and MongoDB.

## Current status

The integrated development prototype is documented in the [Milestone 120 FYP handover](docs/FYP_HANDOVER.md), including setup, demo steps and the release decision. Students can use the Flutter app and React portal for campus services, calendars and personal study planning. Assignment reminders, weekly goals and study blocks are account-specific on the current device. The API uses campus authentication and server-enforced roles for shared data.

The repository includes automated QA and an isolated Admin Lab. The development environment has a recorded student sign-in and dashboard check. Live acceptance of privileged roles, physical Android validation and a production release remain pending. See the [pilot acceptance record](docs/PILOT_ACCEPTANCE_RECORD.md) and [release QA guide](docs/RELEASE_QA.md).

## Private planner backup

See [Planner backup](docs/PLANNER_BACKUP.md) for manual cross-device transfer, supported data, and privacy/validation limits.

## Personal assignment tracker

Active students can add, edit, complete, reopen and remove personal deadline reminders under **Assignment Tracker**. Due-date labels follow Pakistan Standard Time. Reminders stay in the current browser under the campus account's profile key. They are not automatically synced, shared with faculty, or used as official submission records. Clearing browser data removes local planner entries. Signed-in students can explicitly save and restore private cloud backups of assignments and weekly goals using Planner backup (My profile on web, Overview on Android). Study time blocks remain device-local.

## Milestone 40 recovery and mobile web QA

GitHub Actions runs a backup and restore rehearsal with fictional MongoDB records and an isolated Docker container. The signed-in web fixture checks reflow and keyboard navigation on mobile, tablet, and desktop widths. See the [QA guide](qa/README.md). This does not schedule or verify production backups.

## Milestone 39 society discovery

Search active campus societies by name or description. The web directory and private membership history have separate pagination, so searching doesn't hide your past requests. Manager approval and roster permissions are unchanged. See the [society membership guide](docs/SOCIETY_MEMBERSHIP_MVP.md).

## Milestone 38 timetable Today view

The web timetable has a Today view in Pakistan Standard Time (PKT). It shows the selected group's classes for the campus day and identifies the class in progress and the next class starting today. The full weekly timetable remains available. It reflects the published recurring schedule, not ad hoc holiday or cancellation notices.

## Milestone 37 announcement discovery

Search campus notices by title or message and filter by university, department, or society. Results are paginated newest first and only include published notices the current account is authorized to see.

## Milestone 36 private registration history

My registrations on the web shows a student's own receipts with event details, current event status, and pagination. A past or cancelled event is distinguished from a missing record. Public event browsing and roster permissions are unchanged.

## Milestone 35 event discovery

Explore events on the web supports title or venue search, upcoming/in-progress and past filters, and page controls. Only published events for the current campus are included. Existing registration and attendee permissions are unchanged.

## Milestone 34 saved notes

Students can bookmark published PDFs in Academic Resources and revisit them from Saved notes. Bookmarks are per campus account in the current browser. They do not store PDF files or override campus download permissions.

## Milestone 33 isolated Admin Lab

Use the [Admin Lab guide](docs/ADMIN_TEST_LAB.md) to test the real Admin dashboard and API locally with fictional accounts. It runs separately from the connected app and does not use Firebase or Atlas.

## Milestone 32 remembered timetable selection

The connected web timetable remembers the last group a student explicitly chose in the same browser and account. This is a viewing preference only and does not set enrollment or affect access. See the [timetable guide](docs/ACADEMIC_TIMETABLE_MVP.md).

## Milestone 31 MVP release candidate

Use `feature/milestone31-mvp-release-candidate` for one checkout of the milestone stack for review. The [setup and demo guide](docs/MILESTONE31_MVP_RELEASE_CANDIDATE.md) covers the credential-free web demo and the separate connected portal. Live web and Android acceptance remains deferred.

## Milestone 30 event calendar export

Upcoming published events in the React portal can be downloaded as an iCalendar file. It includes event details only and does not register the student or expose any attendee data. Live staging acceptance remains deferred.

## Milestone 29 browser privacy rehearsal

The React workspace now has a repeatable Chromium test for two fictional student sessions and an organizer, including a mobile-width browser. See the [browser rehearsal guide](docs/MILESTONE29_BROWSER_PRIVACY_REHEARSAL.md). This test does not connect to staging services.

## Milestone 28 event privacy acceptance

Students can browse published events and see aggregate seat counts and their own registration. The attendee list is restricted to the authorized organizer or an administrator. Milestone 28 adds a two-student regression and a required staging evidence gate. See the [event privacy acceptance guide](docs/MILESTONE28_EVENT_PRIVACY_ACCEPTANCE.md).

## Milestone 27 staging acceptance evidence

`feature/milestone27-staging-acceptance-evidence` builds on Milestone 26. Its offline checker tracks each acceptance gate against an immutable candidate and reports whether the record is ready for human review. It does not run live tests or approve the pilot. See the [Milestone 27 acceptance guide](docs/MILESTONE27_STAGING_ACCEPTANCE.md).

## Verify the integrated checkout

From the repository root, run `scripts/verify-all.ps1` on Windows or
`bash scripts/verify-all.sh` on Linux/macOS. These use isolated fixtures, not production services.
For a faster web/backend pass on Linux, use `bash scripts/verify-all.sh --skip-flutter --skip-integration`.
Add `--browser` to include the fixture-only Chromium suite. See [reliability and verification](docs/PROJECT_RELIABILITY_PASS.md).
The milestone sections above describe the features at their original review dates.

## Local run

```powershell
# Terminal 1
cd backend
npm.cmd install
npm.cmd run db:ensure-indexes
npm.cmd run dev

# Terminal 2
cd web
npm.cmd install
npm.cmd run dev
```

Default development web address: `http://localhost:5173`. Backend readiness: `http://127.0.0.1:4000/api/v1/health/ready`.

For the physical Flutter app, see [USB Android live test](docs/USB_ANDROID_LIVE_TEST.md). A connected phone needs an active `adb reverse tcp:4000 tcp:4000` rule for the debug API address. Empty student-side modules are expected until authorized staff publish real campus content.

## Important docs

- [Milestone 26 Controlled Staging Pilot Runbook](docs/STAGING_PILOT_RUNBOOK.md)
- [Pilot Acceptance Record (NO-GO by default)](docs/PILOT_ACCEPTANCE_RECORD.md)
- [Milestone 25 Security & Performance QA](docs/MILESTONE25_SECURITY_PERFORMANCE.md)
- [Milestone 24 Notifications and performance optimization](docs/NOTIFICATIONS_OPTIMIZATION.md)
- [Milestone 23 Society Membership scope, APIs and authorization](docs/SOCIETY_MEMBERSHIP_MVP.md)
- [Milestone 22 Lost & Found scope, APIs and privacy](docs/LOST_FOUND_MVP.md)
- [Milestone 21 Marketplace scope, APIs and release gates](docs/MARKETPLACE_MVP.md)
- [Full-stack QA and release gates](docs/RELEASE_QA.md)
- [Backend security and roles](docs/ADMIN_BOOTSTRAP_AND_ROLES.md)
- [Finance Officer permissions](docs/FINANCE_OFFICER_AUDIT.md)
- [Query/index optimization](docs/QUERY_INDEX_OPTIMIZATION.md)
- [Academic Resources limitations](docs/ACADEMIC_RESOURCES_MVP.md)

No server credentials or sensitive student records belong in this repository. Production deployment requires formal security, privacy, data-retention and infrastructure review.
