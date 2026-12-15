# Security setup and credential rotation

Keep `.env` and local project snapshots private. The pre-security ZIP backup contains the local `.env`; do not upload, email, or commit it. Docker build context and Git ignore rules exclude these files, but neither rule removes copies already shared.

Before deploying this project:

1. Replace every API key found in older scratch scripts, notes, backups, or shared copies. Revoke the old key in the dashboard or database, then issue a new scoped key. Review recent key usage and webhook deliveries for unexpected activity.
2. Generate a unique `JWT_SECRET` of at least 32 random characters. Changing it signs out existing dashboard sessions.
3. Set a unique session encryption secret (`ENCRYPTION_SECRET`; `SESSION_ENCRYPTION_KEY` is a legacy alias). Changing an existing secret without migrating encrypted session records makes saved WhatsApp sessions unreadable. Stop the worker, run `node scripts/rotate-session-encryption.mjs --prepare` to validate and back up the encrypted rows, then set a new `NEW_SESSION_SECRET` in your shell and run the script with `--apply`. It verifies every row inside one database transaction. Set `ENCRYPTION_SECRET` in `.env` to that same new value before restarting the worker. Keep `private-backups/` private; it contains recoverable session records. If there are no saved sessions, generate a new secret without a migration.
4. Rotate PostgreSQL and Redis passwords where an old value was exposed. Update `.env` and deployed secret stores together; use URL encoding for special characters in `DATABASE_URL`.
5. Rotate webhook signing secrets and notify webhook consumers of the new value.
6. Set `CORS_ORIGIN` to the dashboard's exact origin. Set `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_SOCKET_URL` to URLs reachable from users' browsers before building the web image; Next.js embeds these public URLs at build time.
7. Enable HTTPS before exposing the gateway or dashboard publicly. Docker Compose binds its HTTP listener to localhost only. The included Nginx file has only a commented HTTPS template. Supply a certificate and enable a TLS listener, or terminate TLS at a trusted upstream proxy. Compatibility URLs carry API keys in their path, so keep access and error logging disabled for `/waInstance` at every proxy layer.

Use `.env.example` only as a variable list. Generate secrets outside the repository and supply them through `.env` or a deployment secret store. Docker Compose now refuses to start when required secrets are unset. The gateway and worker refuse weak or missing JWT/session secrets at startup.

Historical `scratch/` scripts now use `GAREEN_TEST_API_KEY`, `GAREEN_TEST_INSTANCE_ID`, `GAREEN_TEST_PHONE`, and `GAREEN_TEST_CHAT_ID` where applicable. Supply these privately when a script is needed; do not paste them back into source files. Several scripts send real messages or alter sessions, so review each one before running it.

The old values must be treated as exposed even after they are removed from current source files. If this project is later put in Git, review the initial commit contents and never commit the pre-security ZIP, `.env`, or scratch JSON output.
