# Architecture overview

ClerkifyDx is a TypeScript monorepo with two npm workspaces: `frontend` and `backend`.

## Runtime components

| Component | Technology | Responsibility |
|---|---|---|
| Frontend | React 18, Vite, TypeScript | Landing page and role-specific student, patient, doctor and admin screens |
| API | Express 4, TypeScript | Authentication, validation, learning, intake and consultation workflows |
| Validation | Zod | Runtime validation of request payloads |
| Persistence | PostgreSQL via `pg` | Users, learning sessions, intake sessions, doctor profiles, consultations and messages |
| AI integration | OpenAI-compatible AI model API | Simulated patient, clerking feedback, patient intake, structured summaries and image interpretation |
| Authentication | bcryptjs and jsonwebtoken | Password hashing and bearer-token sessions |
| Motion | GSAP | Interface transitions and motion effects |

## Repository layout

```text
.
├── backend/
│   ├── src/
│   │   ├── app.ts             # API routes and middleware
│   │   ├── auth.ts            # Registration, login and role middleware
│   │   ├── cases.ts           # Educational case definitions
│   │   ├── config.ts          # Environment configuration
│   │   ├── db.ts              # PostgreSQL pool and schema initialization
│   │   ├── llm.ts             # Model API client and response parsing
│   │   ├── professional.ts    # Doctor profiles and consultations
│   │   ├── safety.ts          # Deterministic emergency keyword checks
│   │   ├── simulation.ts      # Simulated patient and learner feedback
│   │   ├── triage.ts          # Intake conversation and structured record
│   │   └── visual.ts          # Case-image access and image interpretation
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── pages/             # Role-specific screens
│   │   ├── api.ts             # Typed API client
│   │   ├── App.tsx            # Authentication and application navigation
│   │   ├── i18n.ts            # English and Nigerian Pidgin interface text
│   │   ├── motion.ts          # Motion preferences and GSAP setup
│   │   └── ui.tsx             # Shared interface components
│   └── .env.example
├── docs/
└── package.json
```

## Main request flows

### Learner simulation

1. A student or intern signs in and receives a JWT.
2. The frontend requests the available case list.
3. The backend creates a session linked to the authenticated learner.
4. Learner messages are passed to the simulation module and the transcript is persisted.
5. On submission, the backend generates structured feedback, stores the result and returns the case reveal.

### Patient intake

1. The patient explicitly consents and starts an intake session; registration is not required to receive emergency guidance.
2. Each message is checked by deterministic emergency patterns before a model-backed reply is requested.
3. When the patient finishes, the conversation is converted into a structured record with unknown fields marked.
4. A patient can choose to share the record when requesting a consultation.

### Doctor verification and consultation

1. A doctor submits professional details and remains pending.
2. An administrator reviews the profile.
3. Only verified doctors appear in the patient directory.
4. A patient requests a consultation with a verified doctor.
5. The doctor can accept, decline or complete the request.
6. The doctor-facing consultation view exposes the intake record through the consultation workflow; messaging is limited to the participants and enabled after acceptance.

## Data model

The database schema is initialized by `backend/src/db.ts` and currently includes:

- `users`: identity, password hash, role and verification flag
- `sim_sessions`: learner case, language, transcript and submitted feedback
- `triage_sessions`: optional user association, language, messages, emergency flag and structured record
- `doctor_profiles`: professional details and review status
- `consultations`: patient, doctor, linked intake session and lifecycle status
- `consultation_messages`: participant messages ordered by timestamp and sequence

The database uses PostgreSQL parameterized queries. Multi-statement doctor-profile review updates run inside a transaction.

## Deployment shape

The repository includes a Vercel API entry point and configuration for a single-project deployment. The frontend is built as a static Vite application, while the backend is bundled for the serverless API route. Neon PostgreSQL provides persistent storage.

See [Local development](LOCAL_DEVELOPMENT.md), [API reference](API_REFERENCE.md), and [Security and privacy](SECURITY_AND_PRIVACY.md) for operational details.
