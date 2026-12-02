# M134 · CampusConnect UML use cases

These five views describe the same CampusConnect system. Each actor label describes a role. A person can hold several roles. The web dashboards share one React application. Flutter provides student access.

[Event registration and faculty approval diagrams (M138)](WORKFLOW_DIAGRAMS.md)

## Shared campus access

![Shared campus access use cases](use-cases/shared.svg)

## Student campus services

![Student campus services use cases](use-cases/student.svg)

## Faculty workspace

![Faculty workspace use cases](use-cases/faculty.svg)

## Society workspace

![Society workspace use cases](use-cases/society.svg)

## Campus administration

![Campus administration use cases](use-cases/admin.svg)

## Reading the diagrams

All four roles use the shared campus access view. An association joins an actor to an available goal. An «include» arrow points to a required part of that operation. Event registration and later ticket viewing are separate goals. Notification delivery is triggered by the system. The member opens their inbox to read it.

Faculty actions require the appropriate verified role. A society manager acts within an assigned society. Students see their own receipts and complaints. Publishing, attendance and moderation remain subject to the checks in the relevant API routes.

The administrator view covers module-specific reports and the counts displayed in the dashboard. Institution-wide analytics remain a separate requirement. Staff complaint handling and finance-officer workflows are extensions to the four-role proposal and are tracked in the implementation matrix.

[Editable UML source](use-cases/campusconnect.puml) · [Requirements, routes and evidence](FYP_REQUIREMENTS_TRACEABILITY.md)
