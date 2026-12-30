# Web Studio refresh

Scope: browser frontend only; preserve the existing API, role permissions, authentication,
demo isolation, calendar export and Gemini request path.

- Shared workspace: quieter neutral canvas, dark evergreen navigation, a high-contrast AI action,
  consistent surface boundaries, controls and mobile spacing.
- Student dashboard: compact campus illustration, priority summary, quick-link rail and denser
  class/deadline rows.
- Timetable: shorter hourly grid, more legible time and course hierarchy, compact grouped agenda,
  explicit mobile List selection, and unchanged class details/export.
- Sign-in and Ask AI: shared evergreen identity and more readable surfaces.
- Motion: subtle transitions and no required animation; existing reduced-motion support retained.
- No new runtime packages, backend, or mobile changes.

Verification: use `cd web && npm install && npm test && npm run build`, then install Chromium
with `npx playwright install chromium` and run `npm run test:browser`.
The new browser test checks desktop density, mobile List persistence, viewport overflow,
class details, navigation and the AI dialog using the existing isolated demo. Existing web CI
also runs the broader feature and privacy suite. Live Gemini availability depends on deployment
configuration and is not validated by this design-only change.
