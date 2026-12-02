# M136 · Entity–relationship diagram and database constraints

CampusConnect identifies each MongoDB document by its `_id`. The diagrams use logical entity names and label links with the stored reference fields. Read `||` as exactly one, `o|` as zero or one, and `o{` as zero or more. Cardinalities describe intended relationships. MongoDB unique indexes constrain keys, while the API checks campus membership, record ownership and access to referenced records.

## Campus, societies and attendance

```mermaid
erDiagram
    UNIVERSITY ||--o{ USER : universityId
    UNIVERSITY ||--o{ SOCIETY : universityId
    USER ||--o{ MANAGER_ASSIGNMENT : userId
    SOCIETY ||--o{ MANAGER_ASSIGNMENT : societyId
    USER ||--o{ SOCIETY_MEMBERSHIP : studentId
    SOCIETY ||--o{ SOCIETY_MEMBERSHIP : societyId
    SOCIETY o|--o{ EVENT : societyId
    USER ||--o{ EVENT : organizerId
    EVENT ||--o{ EVENT_REGISTRATION : eventId
    USER ||--o{ EVENT_REGISTRATION : studentId
```

Membership and management have separate records and lifecycles. A faculty event can omit the society reference. The registration holds the ticket hash, expiry and check-in data. A single student can attend several events, with one registration per event.

## Conversations and reporting

```mermaid
erDiagram
    USER ||--o{ CONVERSATION : requester
    USER ||--o{ CONVERSATION : recipient
    CONVERSATION ||--o{ MESSAGE : conversationId
    USER ||--o{ MESSAGE : sender
    CONVERSATION ||--o{ CONVERSATION_REPORT : conversationId
    MESSAGE o|--o{ CONVERSATION_REPORT : messageId
    USER ||--o{ CONVERSATION_REPORT : reporter
    USER ||--o{ MARKETPLACE_LISTING : sellerId
    MARKETPLACE_LISTING ||--o{ MARKETPLACE_REPORT : listingId
    USER ||--o{ MARKETPLACE_REPORT : reporterId
```

A message inherits its campus through its conversation. Authorization therefore starts with the parent conversation and its participants. Conversation reports can refer to an individual message or to the conversation as a whole. Marketplace reports always identify a listing.

## Personal services and notifications

```mermaid
erDiagram
    USER ||--o{ FEE_INVOICE : studentId
    FEE_INVOICE ||--o{ FEE_PAYMENT_RECORD : invoiceId
    USER ||--o{ STUDENT_COMPLAINT : studentId
    USER ||--o{ ANNOUNCEMENT : authorId
    ANNOUNCEMENT ||--o{ ANNOUNCEMENT_READ : announcementId
    USER ||--o{ ANNOUNCEMENT_READ : recipientId
    USER ||--o{ NOTIFICATION : recipientId
    USER ||--o{ PUSH_DEVICE : userId
```

A fee payment stores both the student and invoice references. A complaint stores its student owner and an optional staff handler. Announcement read receipts record each recipient separately, so reading an announcement cannot change another student's read state.

## Declared uniqueness and retention

The following keys describe the model declarations. Checking a particular deployment requires inspecting its installed indexes.

| Model | Constraint and practical effect |
|---|---|
| User | Two independent global unique keys, `firebaseUid` and `emailNormalized`. Within a university, `registrationNo` is unique only for string values. Multiple users may omit it. |
| Society, assignment, membership | Society slug is unique per university. Manager assignment uses `(societyId, userId)`. Membership uses `(universityId, societyId, studentId)`. |
| Event registration, idempotency | Registration uses `(eventId, studentId)`. Retry keys use `(universityId, actorId, scope, key)` and expire through a TTL index on `expiresAt`. |
| Admin bootstrap, staff invitation, audit | One bootstrap record per university. The invitation index covers `(universityId, universityEmailNormalized)` for pending invitations. Audit records link an actor to a typed target and action. |
| Conversation, message, report | One participant pair per university. Message retries use `(conversationId, sender, clientId)`. Reports use `(conversationId, reporter, messageId)`, including the null message target for a conversation-wide report. |
| Marketplace report | `(universityId, listingId, reporterId)` allows different people to report the same listing once each. |
| Fee invoice, payment | Invoice number keys and payment receipt keys each have their own campus-scoped unique index. |
| Timetable slot | A partial unique multikey index covers university, term, program, semester, section, weekday and quarter-hour slot keys for published slots. Archiving a slot releases its occupied times. |
| Notification, announcement read, push device | Per campus, personal notifications deduplicate on recipient and source key, reads on recipient and announcement, and devices on installation hash. Notifications and reads have TTL indexes on `expiresAt`. |
| Academic resource | The uploader owns the resource. PDF bytes and metadata share the resource document. The `purgeAt` TTL index applies to quarantined and archived records. |
| Knowledge source | `(universityId, createdBy, clientId)` deduplicates submissions. The record also tracks approval and withdrawal. |
| Lost and found | A campus item records its reporter. Potential matches are computed from items. |
| Student complaint | Campus/student and campus/status indexes support the private history and handling queue. Both indexes allow multiple complaints. |

The Firebase UID is an external account identifier. An existing email with a different UID can therefore block profile creation. Linking by email alone would transfer access to the old profile's records. Device-local assignment reminders and study plans sit outside this database model.

### Schema sources

[user](../backend/src/models/user.js) · [governance](../backend/src/models/governance.js) · [campus-content](../backend/src/models/campus-content.js) · [society-membership](../backend/src/models/society-membership.js) · [conversation](../backend/src/models/conversation.js) · [complaint](../backend/src/models/complaint.js) · [fees](../backend/src/models/fees.js) · [timetable](../backend/src/models/timetable.js) · [lost-found](../backend/src/models/lost-found.js) · [marketplace](../backend/src/models/marketplace.js) · [academic-resource](../backend/src/models/academic-resource.js) · [notification](../backend/src/models/notification.js) · [knowledge-source](../backend/src/models/knowledge-source.js)
