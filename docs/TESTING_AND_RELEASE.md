# Testing and release checklist

Use this checklist before merging or deploying changes. It is a workflow guide, not a claim that every check has already been run.

## Local verification

From the repository root:

```bash
npm install
npm run typecheck
npm run build
npm run test -w backend
```

The root type-check and build scripts cover both workspaces. The backend test script uses Node's test runner through `tsx` and discovers tests under `backend/src`.

## Functional smoke tests

### Authentication

- [ ] Register a student, intern, patient and doctor account.
- [ ] Confirm public registration cannot create an admin.
- [ ] Sign in with valid credentials and reject invalid credentials.
- [ ] Confirm protected routes reject missing or invalid tokens.
- [ ] Confirm role-restricted routes reject users with the wrong role.

### Student learning

- [ ] List cases as a student or intern.
- [ ] Start a case in English and Nigerian Pidgin.
- [ ] Send a message and confirm the transcript is persisted.
- [ ] Submit a clerking and confirm the session cannot be submitted again.
- [ ] Confirm another learner cannot retrieve the session.
- [ ] Check the learning-history totals and recurring omissions.

### Patient intake and safety

- [ ] Confirm intake requires explicit consent.
- [ ] Start intake without an account.
- [ ] Confirm normal answers are collected one question at a time.
- [ ] Test configured emergency phrases in English and Nigerian Pidgin.
- [ ] Confirm emergency guidance is returned before an LLM response is requested.
- [ ] Generate a structured record and check that unknown fields are represented.
- [ ] Confirm a patient can access only their own saved records.

### Doctor and consultation workflow

- [ ] Submit a doctor profile and confirm it starts as pending.
- [ ] Confirm pending and rejected doctors do not appear in the directory.
- [ ] Approve a doctor as an administrator and confirm the directory includes them.
- [ ] Request a consultation as a patient.
- [ ] Confirm the doctor can accept, decline or complete only their own consultation.
- [ ] Confirm messages are unavailable before acceptance.
- [ ] Confirm only the consultation participants can read or send messages.
- [ ] Confirm patient cancellation follows the allowed status rules.

## Deployment checklist

- [ ] Set a unique production `JWT_SECRET`.
- [ ] Set the production `DATABASE_URL` and verify connectivity.
- [ ] Set `CORS_ORIGIN` to the deployed frontend origin.
- [ ] Set `MODEL_API_KEY` only in server-side environment variables.
- [ ] Check `/api/health` and verify the expected `mockLlm` value.
- [ ] Keep `ALLOW_DEMO_SEED` disabled unless the environment is isolated and contains synthetic demo accounts only.
- [ ] Verify the deployed frontend can reach the API.
- [ ] Run the smoke tests against the deployed environment using synthetic accounts.
- [ ] Confirm no secrets, real patient data or local environment files are included in the release.

## After deployment

Check server logs for database errors, model-provider failures, rate-limit spikes and unexpected 4xx/5xx responses. Verify the health endpoint after deployment and keep a rollback path available.
