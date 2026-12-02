# M138 · Event registration and faculty approval

These six diagrams follow the Express routes and Mongoose models. Each workflow has a sequence diagram for calls between components, an activity view for decision points, and a class diagram for the records involved.

## Event registration

Two students can see the same last seat. The example shows A winning. MongoDB determines the winner when the conditional update succeeds inside a transaction.

```mermaid
sequenceDiagram
    actor A as Student A
    participant API as Events API
    participant DB as MongoDB
    actor B as Student B
    par Concurrent requests
        A->>API: Register with key A
    and
        B->>API: Register with key B
    end
    API->>DB: Look up each scoped request key
    Note over API,DB: Both requests are new in this example
    API->>DB: A transaction increments count if a seat is available
    API->>DB: Save registration, notification and completed receipt
    DB-->>API: Commit A
    API-->>A: 201 with registration
    API->>DB: B attempts conditional increment
    DB-->>API: Capacity reached, abort B transaction
    API-->>B: 409 registration unavailable
    A->>API: Retry original request with key A
    API->>DB: Read completed receipt
    API-->>A: Original 201 and registration ID
```

### Registration decisions

```mermaid
flowchart TD
    Start["Validate student, event ID, key and registration input"] --> Key{"Scoped receipt exists?"}
    Key -->|Yes| Replay{"Same request and completed?"}
    Replay -->|Yes| Original["Return stored response"]
    Replay -->|No| Conflict["Return 409"]
    Key -->|No| Tx["Begin transaction and save processing receipt"]
    Tx --> Seat{"Published, open, before start and below capacity?"}
    Seat -->|No| Stop["Abort and return 404 for missing event or 409 for unavailable registration"]
    Seat -->|Yes| Save["Increment seat count and write registration, notification and response"]
    Save --> Success["Commit and return 201"]
```

If a duplicate-key or transient transaction error escapes the transaction, the route checks for a receipt again. With no receipt to replay, a duplicate returns 409 and a transient conflict returns 503. A client receiving that retry response reuses its original key.

### Registration records

```mermaid
classDiagram
    class User {
        ObjectId universityId
        String emailNormalized
    }
    class Event {
        Number capacity
        Number confirmedCount
    }
    class EventRegistration {
        ObjectId eventId
        ObjectId studentId
        Date confirmedAt
    }
    class IdempotencyKey {
        ObjectId actorId
        String scope
        String key
        String requestHash
    }
    class CampusNotification {
        ObjectId recipientId
        ObjectId sourceId
        String sourceKey
    }
    User "1" --> "0..*" EventRegistration : student
    Event "1" --> "0..*" EventRegistration : registrations
    User "1" --> "0..*" IdempotencyKey : actor
    User "1" --> "0..*" CampusNotification : recipient
```

The registration index is unique on event and student. The request-key index is unique on university, actor, scope and key. A confirmation notification identifies the event in its source ID and the individual registration in its source key. [Registration route](../backend/src/routes/events.js) · [Event and receipt models](../backend/src/models/campus-content.js) · [Notification model](../backend/src/models/notification.js)

## Faculty approval

An administrator independently checks the evidence and submits an attestation. The backend also checks the target account's current verified email with Firebase before granting faculty access.

```mermaid
sequenceDiagram
    actor Admin as Administrator
    participant API as Governance API
    participant DB as MongoDB
    participant F as Firebase Admin
    Admin->>API: Submit evidence method, reference, note and attestation
    API->>API: Authorize administrator and validate review
    API->>DB: Begin transaction and read campus applicant
    API->>API: Check eligibility and email domain
    API->>F: Look up applicant by Firebase UID
    F-->>API: Current email and verification state
    API->>DB: Conditionally activate applicant and add faculty role
    alt One applicant updated
        API->>DB: Append faculty.verified audit entry and commit
        API->>DB: Read updated profile
        API-->>Admin: 200 with profile
    else Applicant changed before update
        API->>DB: Abort transaction
        API-->>Admin: 409 conflict
    end
```

### Approval decisions

```mermaid
flowchart TD
    Review["Administrator submits independent review"] --> Valid{"Evidence and attestation valid?"}
    Valid -->|No| Reject["Reject review"]
    Valid -->|Yes| Eligible{"Pending faculty applicant with verified campus email on record?"}
    Eligible -->|No| Stop["End without granting access"]
    Eligible -->|Yes| Domain{"Approved email domain?"}
    Domain -->|No| Stop
    Domain -->|Yes| Lookup["Look up current Firebase account"]
    Lookup --> Match{"Verified email matches stored email?"}
    Lookup -->|Provider unavailable| Retry["Return 503"]
    Match -->|No| Stop
    Match -->|Yes| Update{"Conditional update modifies one applicant?"}
    Update -->|No| Stop
    Update -->|Yes| Commit["Commit faculty role and audit entry together"]
```

### Approval records

```mermaid
classDiagram
    class User {
        ObjectId universityId
        String firebaseUid
        String requestedRole
        String status
        String facultyVerificationStatus
        String[] activeRoles
    }
    class AuditLog {
        ObjectId universityId
        ObjectId actorId
        ObjectId targetId
        String action
    }
    User "1" --> "0..*" AuditLog : administrator acting
    AuditLog "0..*" --> "1" User : applicant reviewed
```

Here the administrator and applicant are two records in the same user collection. The two associations describe a faculty verification entry. Other audit actions can target other record types. [Governance route](../backend/src/routes/governance.js) · [Approval policy](../backend/src/services/governance-policy.js) · [User model](../backend/src/models/user.js) · [Audit model](../backend/src/models/governance.js)

## Regression evidence

The registration integration scenario submits 20 requests for five seats, retries transient conflicts, checks the five persisted registrations and replays a winner's request. The governance policy tests cover attestation and applicant eligibility. [Role and event integration suite](../backend/integration/roles-events.test.js) · [Governance policy tests](../backend/test/governance-policy.test.js)
