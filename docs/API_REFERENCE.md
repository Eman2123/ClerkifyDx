# API reference

Base path: `/api`. JSON request and response bodies are used unless noted. Protected endpoints require an `Authorization: Bearer <token>` header.

## Health and authentication

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/health` | Public | Service, model, mock-mode and demo status |
| POST | `/auth/register` | Public | Register a student, intern, patient or doctor |
| POST | `/auth/login` | Public | Authenticate and receive a token |
| GET | `/auth/me` | Authenticated | Return the current user |

Registration does not allow the `admin` role. Passwords must be at least 8 characters. Email addresses are normalized to lowercase.

## Student and intern learning

These routes require the `student` or `intern` role.

| Method | Path | Purpose |
|---|---|---|
| GET | `/cases` | List available cases; optional `department` and `difficulty` query filters |
| POST | `/auth/register` | Create an account. Password: 10+ characters with letters and numbers. Returns `202 {pending:true}` and emails a confirmation link (the same reply whether or not the address was already registered). Without an email provider the account is active at once and a session cookie is set |
| POST | `/auth/login` | Log in. Sets an httpOnly session cookie. `403 email_unverified` until the email is confirmed; `429 locked` for 15 minutes after 5 wrong passwords |
| POST | `/auth/logout` | Ends the session on the server for every device |
| GET | `/auth/me` | The current user, or 401 |
| POST | `/auth/verify-email` | `{token}` from the confirmation email. Single use, valid 24 hours |
| POST | `/auth/resend-verification` | `{email}`. Always `202`; throttled |
| POST | `/auth/forgot-password` | `{email}`. Always `202`; emails a link valid for 1 hour |
| POST | `/auth/reset-password` | `{token, password}`. Single use; ends all existing sessions and clears any lockout |
| GET | `/admin/audit` | Admin only. Recent security events (registrations, logins, failures, lockouts, resets, doctor reviews) |
| POST | `/simulation/start` | Start a case session with `caseId` and `language` (`en` or `pcm`) |
| GET | `/simulation/:id` | Retrieve an owned session, transcript and any submitted result |
| POST | `/simulation/:id/message` | Send a learner message (1–500 characters) |
| POST | `/simulation/:id/image-read` | Submit an image interpretation (3–1,500 characters) |
| GET | `/simulation/tests` | List requestable simulated investigations |
| POST | `/simulation/:id/test` | Request a simulated result for the case: `bp`, `fbc`, `glucose`, `urinalysis`, `malaria` or `lipid`. Deterministic teaching data, no AI call |
| POST | `/simulation/:id/submit` | Submit a history summary, diagnosis, differentials and optional reasoning |
| GET | `/me/learning` | Retrieve learning history and recurring omissions |

A session belongs to the authenticated learner. Submitting a session prevents further messages or another submission.

## Patient intake

Intake can be started without an account. If a bearer token is supplied, the optional-auth middleware associates the session with that user when possible.

| Method | Path | Purpose |
|---|---|---|
| POST | `/triage/start` | Start intake with `language` and explicit boolean `consent` |
| POST | `/triage/:id/message` | Add a patient response and receive the next intake response or emergency guidance |
| POST | `/triage/:id/record` | Generate a structured record for clinician review |
| GET | `/me/records` | List records belonging to the authenticated patient |

The intake language is `en` (English) or `pcm` (Nigerian Pidgin). Configured red-flag checks run in application code before an AI response is requested.

## Doctors and administrators

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/doctor/profile` | Doctor | Submit or update professional details for review |
| GET | `/doctor/profile` | Doctor | Retrieve the doctor's verification status |
| GET | `/admin/doctors` | Admin | List doctor profiles by status |
| POST | `/admin/doctors/:userId/review` | Admin | Approve or reject a doctor profile |
| GET | `/doctors` | Patient | List verified doctors |

Doctor profiles are not listed publicly until administrator approval.

## Consultations and messages

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/consultations` | Patient | Request a consultation with a verified doctor |
| GET | `/consultations` | Patient or doctor | List the caller's consultations |
| GET | `/consultations/:id` | Doctor | Retrieve a consultation and its clinician-facing record |
| POST | `/consultations/:id/respond` | Doctor | Accept, decline or complete a consultation |
| POST | `/consultations/:id/cancel` | Patient | Cancel a consultation |
| GET | `/consultations/:id/messages` | Consultation participant | List messages, optionally using the `since` query parameter |
| POST | `/consultations/:id/messages` | Consultation participant | Send a message after acceptance |

The backend enforces participant checks and consultation status transitions. Message access is limited to the patient and doctor attached to the consultation.

## Error handling and limits

Validation failures return client errors; missing or invalid authentication returns `401`; role or ownership violations return `403` or `404` depending on the route. Duplicate registration returns `409`.

Authentication routes have a dedicated rate limit. Model-backed routes share a per-minute limit, and consultation message creation has its own per-minute limit. Limits are enforced server-side and should not be treated as a substitute for monitoring.

This document describes the routes currently registered in `backend/src/app.ts`; verify implementation and request schemas there when making changes.
