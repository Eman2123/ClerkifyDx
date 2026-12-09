# ClerkifyDx launch checklist

Check live status any time: open `/api/health`. For a real launch it must show `"demo": false`, `"email": true`, `"mockLlm": false`.

## Vercel environment variables (Production)

| Variable | Value | Why |
| --- | --- | --- |
| `DATABASE_URL` | Neon connection string | Database |
| `JWT_SECRET` | 40+ random characters | Signs sessions |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | your admin login, password of 12+ characters | Creates the admin account on first start |
| `VIEWER_EMAIL`, `VIEWER_PASSWORD` | optional read-only login for a partner or judge, password of 12+ characters | Creates a viewer account that sees platform totals only (no personal data, no actions) |
| `MODEL_API_BASE_URL`, `MODEL_NAME`, `MODEL_API_KEY` | AI provider | All three are needed, otherwise the AI runs in mock mode |
| `RESEND_API_KEY` | Resend key | Sends verification and reset emails |
| `EMAIL_FROM` | `ClerkifyDx <noreply@your-domain>` | Must be on a domain verified in Resend. The `resend.dev` sender only delivers to your own address, so the app keeps email off while it is used |
| `APP_URL` | `https://your-domain` | Links inside emails |
| `ALLOW_DEMO_SEED` | delete it | Demo accounts share a public password. With the flag off in production, the app removes them at the next start |
| `VITE_CONTACT_EMAIL` | optional | Shown on the Privacy and Terms pages |

Remove `MOCK_LLM` if it is set to `true`. Redeploy after any change.

## Outside the code

- Resend: add your domain, publish the DNS records, wait for "Verified".
- Neon: turn on point-in-time restore or scheduled backups. Test one restore.
- AI provider: confirm the plan does not train on prompts, because patient text passes through it.
- Have a lawyer review the Privacy policy and Terms, and a clinician review the red-flag rules and the cases.
- Have a native Pidgin speaker read the Pidgin lines.
- Add error monitoring (for example Sentry) and an uptime check on `/api/health`.
- Set a data-retention rule: how long intake text and audit logs are kept.

## What the code already does

Hashed passwords, httpOnly cookie sessions, lockout after repeated failures, origin check on writes, rate limits shared across serverless instances (stored in Postgres), security headers and CSP, audit log, account deletion, emergency pre-check before any AI reply, patient diagnosis guard, prompt-injection guard.
