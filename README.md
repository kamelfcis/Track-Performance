# TrackPlayer

Node 24, PostgreSQL, Express, React and Tailwind. Install with pnpm install, then run `npm ci --prefix live --ignore-scripts` and build with pnpm build. Configure .env from .env.example with a dedicated empty database and admin credentials. Run pnpm start. Use pnpm test for a temporary embedded Postgres (PGlite), simulated S3 and Chrome mobile integration test on port 58673.

## Administrator

The server creates the first admin from environment credentials only when no admin exists. Subsequent restarts preserve account edits. Use Settings to update your profile or password. Keep deployment verification credentials in sync separately. Keep server and application passwords separate. Six failed login attempts lock the account for ten minutes.

Admins can open a coach under Coaches and confirm their own password to reset access. This ends the coach's sessions and blocks password login until they set a new password. Share the single-use link privately within 30 minutes. Generating another link invalidates the previous one. No email is sent. Admins can review activity in Settings with times shown in Cairo time.
Use Coaches to create a coach and share the 24-hour invitation through a private channel. Replace invitation invalidates the old one. Disabling a coach revokes existing sessions. Open Athletes to assign one coach per athlete. Verify medical access at each transfer. Results are append-only. The previous demo and snapshots are not imported.

## Test management and field entry

Only admins can manage test definitions. Deletion archives the test and preserves existing results. Changing the unit creates a new series. Updating the scoring direction recalculates historical comparisons in that series. Restoring a test requires an unused active name.

On Tests choose Group entry. Each filled row creates one positive measurement. Search hides rows without clearing them. Save writes all filled rows to IndexedDB together. Sync sends up to 40 results per request and handles each result independently. A conflict for one athlete leaves the other athletes' valid results intact. Replaying a result ID with identical values does not create a duplicate.

## Reports

Install Chrome for the service account and playwright-core alongside the backend. Deploy report.css, report-template.mjs and report-pdf.mjs with server.mjs and the built dist assets. The report endpoint generates the PDF in memory and checks the active session and assignment before sending it. It accepts inclusive Cairo dates and en or ar. Medical notes, contact details and unsynced entries are excluded. Run node sample-report.mjs for synthetic examples in output/pdf.

## Private photos

Copy .env.example to .env. Use the Cloudflare account ID, private bucket name and R2 S3 access key ID and secret with object read/write limited to this bucket. Restart the server. Open an athlete as admin to upload a photo. Confirm with an assigned coach and verify denial after transfer. Keep the bucket private. The server streams authorized images, never returns credentials, and rejects uploads above 2 MiB.

## Offline behavior

Only the current roster, test definitions and pending results are stored in IndexedDB. Saved result history, photos and medical notes are excluded from the roster cache. The roster expires within 30 minutes offline. Pending entries stay on that browser after logout until the same user signs in. Use trusted devices only. Local data is not separately encrypted. Browser data clearing removes unsent results. Offline devices cannot learn of revocation until reconnecting.

The active app retries on reconnect, focus and every 15 seconds. Requests carry a unique result ID, the signed-in user ID and the assignment version. A conflict stays in the local queue. Review it with the administrator before discarding. Changes to coach, medical access or coach status invalidate old queued versions. There is no closed-app background delivery guarantee.

## Specialist access and live updates

Use Coaches → Permissions to pick a preset or configure individual capabilities. Select a player in the scope list to see effective rights. Assign specialist preserves the primary coach. A player override takes precedence over general settings. Reset that override to inherit the defaults again. Injury management includes injury records. Medical history and nutrition have separate switches. Existing medical assignments retain their previous nutrition access until customized.

Deploy rights.mjs and the live directory alongside server.mjs. Install the dependencies locked in live/package-lock.json before building or starting. Allow same-origin WebSocket upgrades on /socket.io/. The current deployment uses a single Node process with in-memory Socket.IO rooms. Configure a shared adapter before scaling to multiple processes. Events tell the client to fetch authorized data. Periodic refresh remains available on connection loss.

Enable device notifications in Settings → Notification preferences. Web Push uses the browser subscription and VAPID keys generated in PostgreSQL. Keep push_keys private and preserve it through database restores. Only a generic alert appears outside the app. The inbox loads the latest 300 entries and expires stored entries after 90 days. Delivery is best effort after successful responses. The audit log is separate.

## Deployment

The Windows server uses C:\TrackPlayer and a dedicated Node executable under node_modules\node-win-x64\bin. Only dist is public. The service listens on loopback port 58322. Forward HTTPS through Cloudflare Tunnel with the original Host header. Never upload private, .env, SQLite files or the source workspace as static files. Use a persistent PostgreSQL database, scheduled database backups and tested restores before onboarding real players. The initial tests are imported from tests.json, which preserves the four SQLite IDs. No old sessions, invitations or temporary demo identities are migrated.

## Athlete viewing links
Open an athlete and select Share. Admins and the assigned coach can issue or revoke one link per athlete. Send privately. Anyone holding the unused link can redeem it once within 24 hours. The timer starts on explicit confirmation. The viewer uses a separate, tab-scoped token for 5, 15, 30 or 60 minutes. Sharing another link, profile revisions, transfers and archiving invalidate existing access. An open page checks access every 12 seconds. The public page excludes medical data and contacts. WhatsApp opens a draft using the saved number, without checking account membership or automatically sending a message. Local Egyptian mobile numbers are converted to international format. Use an explicit country code for other countries.

## Adding players
The required inputs are the player name, phone region and number. The UI and API use the same libphonenumber-js metadata and normalize valid numbers to E.164. Nationality is independent and optional. Known positions are stored as codes and rendered in English or Arabic. Other positions preserve the supplied text. Existing free-text entries are preserved until changed. Admins can leave players unassigned. Coaches with creation rights can attach a photo at creation and their new players are assigned to them. Replacing an existing photo requires an admin. Deploy player-data.mjs, report-template.mjs, server.mjs, the dependency and the built frontend together.

New staff sessions persist for 30 days from sign-in on the same browser profile. Sign out on shared devices. Legacy sessions retain their original idle and absolute limits. The offline roster and temporary player links have separate lifetimes.
