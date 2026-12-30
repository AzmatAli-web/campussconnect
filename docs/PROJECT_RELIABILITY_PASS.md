# Project reliability pass

The web redesign is extended with changes to the API, web client, Android client and
developer verification. No schema, role grants, production credentials or mobile visual
design were changed.

## Behavior changes

- Identity authentication is attached to its own four route handlers. Existing campus
  middleware still verifies Firebase tokens with revocation checks and enforces
  active profiles and roles. An integration test counts the verification calls.
- All API responses default to no-store, including readiness, malformed-body errors
  and rate limiting. Existing more restrictive private headers remain. The rate
  limiter rejects before JSON parsing and returns a structured RATE_LIMITED error.
- Web operations have a 20-second default deadline (60 seconds for files), including
  token acquisition and body transfer. A late token cannot start a write, and no
  mutation is automatically replayed. Existing registration retry keys are retained.
- Web PDF and photo transfers enforce their existing byte limits while reading the
  stream, even without Content-Length. PDF downloads check the header signature.
- Android token acquisition uses its existing request timeout and reports an
  actionable session timeout; no automatic replay or role change.
- Linux/macOS verification script supports optional Flutter, fixture integration and
  browser checks. It does not provision live infrastructure or publish data.

## Verification

Run the CI suite or execute `bash scripts/verify-all.sh --browser` from the checkout.
The script needs Node 22+, npm, Flutter (unless skipped), and network access for
dependencies/test binaries. On Linux, Playwright may require system browser libraries
(`cd web && npx --no-install playwright install-deps chromium`).
The new regression tests cover request deadlines, authorization headers, size-bounded
streams, mobile token failures and API caching/throttling. Live acceptance remains
required; no release is authorized by these changes alone.
