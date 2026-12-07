# Security and privacy notes

ClerkifyDx is a prototype for clinical-skills education and structured patient intake. It is not a medical device, has not been clinically validated, and must not be used as a substitute for professional medical care.

## Authentication and authorization

- Passwords are hashed with bcrypt before storage.
- Authentication uses signed JWT bearer tokens with a seven-day expiry.
- Public registration accepts only student, intern, patient and doctor roles. Admin accounts are bootstrapped from server environment variables.
- Protected routes enforce role checks in backend middleware.
- Learner sessions are loaded by both session ID and authenticated user ID.
- Consultation routes verify the caller's role and relationship to the consultation.
- Doctor directory entries are limited to profiles approved by an administrator.

## Request and application protections

- Helmet applies common HTTP security headers.
- CORS is restricted to the configured `CORS_ORIGIN` list.
- JSON request bodies are limited to 100 KB.
- Authentication endpoints and AI-backed operations have rate limits.
- Request payloads are validated with Zod schemas.
- Database statements use parameter placeholders rather than interpolating user input into SQL.
- Multi-step doctor review operations use a database transaction.

These controls reduce common application risks but do not constitute a formal security audit.

## Patient safety boundaries

- The intake assistant is instructed not to diagnose or prescribe.
- Deterministic keyword-based red-flag screening runs before the model-backed intake response.
- Emergency guidance tells users not to wait for the chat and clarifies that the application cannot call an ambulance.
- Structured summaries use information supplied in the intake conversation and identify unknown fields.
- Consultation summaries are exposed to the doctor through the consultation workflow; the patient must explicitly choose to share the summary when requesting a consultation.
- AI feedback is a learning aid, not an assessment of clinical competence.

The current emergency patterns are a prototype keyword list. They can miss emergencies, produce false positives, and do not replace clinician-reviewed triage protocols. Do not rely on this prototype to make real-world clinical decisions.

## Model and data handling

The AI provider, endpoint and model are set through environment variables. Choose a mode that does not train on prompts, and review the provider's current data terms and applicable law before processing any sensitive information.

The patient intake assistant is restricted to collecting information. Its prompt forbids diagnosis and advice, and a server-side check replaces any reply that contains diagnosis, treatment or reassurance wording with a plain intake question. This check is keyword-based and is not a substitute for clinical review.

The public demo must use synthetic data only. Do not enter real patient names, contact details, medical records, or other identifiable health information into a public deployment.

## Environment and deployment hygiene

- Keep `MODEL_API_KEY`, `DATABASE_URL`, `JWT_SECRET`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` in server-side environment configuration.
- Never put backend secrets in frontend `VITE_*` variables; those values are exposed to the browser.
- Never commit `.env` files or credentials.
- Use a unique, high-entropy JWT secret in production. The backend rejects its development fallback in production.
- Enable `ALLOW_DEMO_SEED=true` only for an isolated demo environment with synthetic accounts. The code explicitly warns against enabling shared demo accounts where real users are present.
- Restrict database access and rotate credentials if they are exposed.

## Before any real-world pilot

Obtain a security review, privacy/legal review, clinician-reviewed emergency protocols, clinically reviewed educational cases, a documented retention/deletion policy, and an appropriate consent process. Disable public demo seeding and use a controlled environment. Do not represent the application as clinically validated until that work has actually been completed.

## Authentication and sessions

- Passwords are hashed with bcrypt (cost 11) and must be at least 10 characters with letters and numbers.
- Sessions use a signed token in an `httpOnly`, `Secure`, `SameSite=Lax` cookie (`__Host-` prefixed in production), so page scripts cannot read it. Logout and password reset increase a per-user token version, which ends every existing session on the server.
- Email must be confirmed before first login. Confirmation and reset links hold a random 256-bit token; only its SHA-256 hash is stored. Links are single use and expire (24 hours for confirmation, 1 hour for reset).
- Sign-up, resend and forgot-password give the same reply whether or not an address is registered, so they cannot be used to discover accounts. A person who already has an account is emailed instead.
- After 5 wrong passwords an account is locked for 15 minutes. Login, sign-up, reset and email endpoints are also rate limited per IP.
- Write requests that carry the cookie must come from this site or an allowed CORS origin.
- An audit log records registrations, logins, failures, lockouts, verifications, resets and doctor reviews (never passwords or tokens). Admins can read it at `/api/admin/audit`.
- Not yet implemented: two-factor authentication, per-device session management, and automatic pruning of old audit and token rows.

## AI safeguards (server-side, tested)

- **Patient intake**: replies that contain a diagnosis or advice are blocked and replaced with a symptom question (`violatesIntakeRules`).
- **Simulated patient**: replies that name the case diagnosis are retried once, then replaced by an in-character line; attempts to extract the script or break character are answered in character without a model call (`backend/src/guards.ts`).
- **AI feedback and image reading**: model JSON is type-checked and enum values validated; bad output falls back to safe defaults (`backend/src/validate.ts`).
- **Consent** states that a third-party AI provider processes the text.
- Run the checks with `npm test -w backend`. Feedback is still an AI opinion and must be reviewed by a clinician-educator.
