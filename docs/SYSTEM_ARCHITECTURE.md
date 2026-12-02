# M135 · CampusConnect system architecture

CampusConnect has two clients and one shared backend. Students use Flutter on Android or the React portal. Faculty, society managers and administrators use role-specific views in the same portal. Vercel serves the web build, Railway hosts the Node.js service, and MongoDB Atlas stores shared campus records.

## Sign-in, requests and storage

```mermaid
flowchart TB
  subgraph clients["User devices"]
    web["React portal in browser"]
    mobile["Flutter Android app"]
  end
  vercel["Vercel · static web build"] -->|serves assets| web
  web -->|sign in| auth["Firebase Authentication"]
  mobile -->|sign in| auth
  web -->|HTTPS with ID token| api["Railway · Express REST API"]
  mobile -->|HTTPS with ID token| api
  api -->|verify token with Admin SDK| auth
  api -->|read profile and roles, query campus data| db[("MongoDB Atlas")]
```

Firebase authenticates the account. For protected campus routes, Express verifies the token and loads the campus profile. Route handlers apply role, ownership, audience or membership checks before returning records. This distinction matters during onboarding. A verified sign-in can succeed while profile creation or access to an admin action still requires a separate step. [Identity routes](../backend/src/routes/identity.js) · [Campus user middleware](../backend/src/middleware/campus-user.js)

The database also holds private academic PDF bytes. An upload enters quarantine and becomes available for authenticated download after scanning succeeds. The download handler can migrate eligible older files from local storage. Personal assignment reminders, study goals and study reservations stay on the current device under the signed-in account. [Resource routes](../backend/src/routes/resources.js) · [Storage migration](../backend/src/services/resource-storage.js) · [Planner scope](../README.md#personal-assignment-tracker)

## Messaging and notification delivery

```mermaid
flowchart LR
  client["Web or Flutter client"] -->|send or fetch messages via REST| api["Express"]
  api -->|persist messages| db[("MongoDB")]
  api -->|conversation changed| socket["Socket.IO on same HTTP server"]
  socket -->|inbox update on authenticated socket| client
  worker["Push dispatch command"] -->|read pending work and device records| db
  worker -->|dispatch batch| fcm["Firebase Cloud Messaging"]
  fcm -->|device notification| android["Registered Android device"]
```

Socket.IO signals that a participant's inbox changed. The client fetches message content through REST, where the backend checks access again. Push delivery uses a separate batch command that an operator or scheduler must invoke. A stored inbox item alone does not establish that a phone received a push. [Socket server](../backend/src/services/live-messaging.js) · [Dispatch command](../backend/scripts/dispatch-notifications.js)

## Campus assistant

The question goes through the Express knowledge-source route. The backend selects approved sources visible to the caller. An exact reviewed FAQ can answer directly. When a model is configured, the backend can ask Ollama on loopback to select a passage. The response contains the stored passage and its citation. Insufficient evidence produces an unsupported result, and a failed model request produces a service error. [Knowledge-source routes](../backend/src/routes/knowledge-sources.js) · [Answer selection](../backend/src/services/campus-answer.js)

## Remaining work

The next design milestone is **M136 — Entity–Relationship Diagram and Database Constraints**, covering ownership, tenant scope, uniqueness and references across collections. The requirements matrix and pilot record separately track live privileged-role checks, physical Android push and QR acceptance, and recovery evidence. [Requirements matrix](FYP_REQUIREMENTS_TRACEABILITY.md) · [Pilot acceptance record](PILOT_ACCEPTANCE_RECORD.md)
