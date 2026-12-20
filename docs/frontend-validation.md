# Frontend/auth validation — 20 December 2026

Base revision: `60cccc4` (main at the start of this work).
Branch: `sasha/frontend-auth`.

## Passed

- `mvn verify`: 11 backend tests, zero failures/errors.
  - Registration and validation, HttpOnly cookie session, protected profile.
  - Case-insensitive username availability, rename, old-name rejection, email login.
  - Password change and invalidation of previous sessions; logout.
  - Cookie write Origin checks; sanitised errors; missing page returns 404.
  - Google-created account → local password, stable Google identity after rename.
  - Same-email collision requires the existing password before linking Google.
  - Google nonce required and single use; invalid credential/config fails closed.
  - Existing QR reward endpoints work with the new cookie session.
  - Legacy file HTML keeps Bearer login without setting browser session cookies.
- `npm test`: 3 validation test groups passed (username rules, BCrypt byte limit,
  post-login internal QR destination).
- `npm run build`: production bundle succeeds.
- Playwright: 3 browser scenarios passed on a fresh in-memory H2 database.
  - Desktop and mobile views, login, room, lamp, cat animation, QR, 8 shop items.
  - Registration, rename, logout, login by original email.
  - Guest confirmation → owner notification; closing toast preserves unread state;
    opening notification panel marks notifications read.
- Existing file-based H2 schema upgrade: recreated the old users schema without
  the new Google/password columns, restarted the new backend and verified that
  Ana's existing password, local-login flag and 5-cookie balance survived.
- `npm audit --omit=dev --audit-level=high`: zero reported vulnerabilities at check time.
- `git diff --check`: no whitespace errors.

## Manual verification

- Actual Google popup and returned credential with the team's Google Web Client ID.
  Positive Google account tests use a controlled identity verifier fixture. They
  exercise account logic, not Google's live UI or real credential issuance.
- Two physical phones on the deployed HTTPS origin, including direct `/scan/*`
  navigation, refresh, logged-in confirmation and guest confirmation.
- Deployment reverse proxy, secure cookies, allowed origins, persistence and backups.
- Email verification/password-reset delivery is not implemented. Do not promise
  email-based recovery. Existing QR/shop concurrency and abuse controls require
  separate backend review before a public launch.

Screenshots in `frontend-screenshots/` show actual application views with local
example accounts. They are not evidence of live Google sign-in or deployment.
