import { TESTS, LAB_DISCLAIMER, getTestResult, isTestId, summarise } from "./labs.js";
import express, { type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { config, emailEnabled } from "./config.js";
import { cases, departments } from "./cases.js";
import { sims, triages } from "./store.js";
import { patientReply, reviewClerking } from "./simulation.js";
import { buildRecord, triageReply } from "./triage.js";
import { AI_DISCLAIMER, EMERGENCY_MESSAGE, detectEmergency } from "./safety.js";
import {
  audit, clearSession, ctxOf, deleteAccount, emailSchema, login, loginSchema, logoutEverywhere, optionalAuth, originGuard, recentAudit, register, registerSchema,
  requestPasswordReset, requireAuth, requireOwner, requireScope, resendVerification, resetPassword, resetSchema, seedAdmin, seedViewer, setSession, tokenSchema, verifyEmail,
} from "./auth.js";
import { consultMessages, consultations, profiles, type ConsRow } from "./professional.js";
import { caseAvailable, imageFilePath, publicImage, readImage } from "./visual.js";
import { removeDemo, seedDemo } from "./demo.js";
import { exec, initDb, query, queryOne } from "./db.js";
import { newId } from "./store.js";
import { allUsersForExport, createTeamMember, forceSignOut, listTeam, listUsers, setScopes, setSuspended, usersCsv } from "./admin.js";
import { isScope } from "./scopes.js";
import { PgStore } from "./ratestore.js";

const app = express();
if (config.isProd) app.set("trust proxy", 1); // behind Vercel's proxy: needed for correct client IPs in rate limiting
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(cors({ origin: config.corsOrigins, credentials: true }));
app.use(express.json({ limit: "100kb" }));
app.use("/api", originGuard);

// Brute-force protection on auth, and a cap on LLM-backed endpoints (cost control).
// Applied per route (not to /auth/me, which every page load calls).
const authLimit = rateLimit({ windowMs: 15 * 60_000, limit: 30, standardHeaders: true, legacyHeaders: false, store: new PgStore("auth:"), passOnStoreError: true });
// Emailing endpoints: stop anyone using us to spam a mailbox.
const emailLimit = rateLimit({ windowMs: 60 * 60_000, limit: 10, standardHeaders: true, legacyHeaders: false, store: new PgStore("email:"), passOnStoreError: true });
const aiLimit = rateLimit({ windowMs: 60_000, limit: 30, standardHeaders: true, legacyHeaders: false, store: new PgStore("ai:"), passOnStoreError: true });
// Anonymous intake start creates a database row, so cap it per IP.
const triageStartLimit = rateLimit({ windowMs: 60 * 60_000, limit: 20, standardHeaders: true, legacyHeaders: false, store: new PgStore("triage:"), passOnStoreError: true });
const MAX_INTAKE_TURNS = 40;

// Express 4 does not catch rejected promises; forward them to the error handler.
const ah =
  (fn: (req: Request, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) =>
    fn(req, res).catch(next);

const lang = z.enum(["en", "pcm"]).default("en");
const publicCase = (c: (typeof cases)[number]) => ({
  id: c.id,
  department: c.department,
  difficulty: c.difficulty,
  title: c.title,
  presentation: c.presentation,
  image: publicImage(c),
});
const caseTitle = (id: string) => cases.find((c) => c.id === id);

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, mockLlm: config.ai.mock, demo: config.demoSeed, email: emailEnabled });
});

// ---------- Auth ----------
app.post("/api/auth/register", authLimit, ah(async (req, res) => {
  if (req.body?.acceptTerms !== true) return res.status(400).json({ error: "Please accept the Terms of use and Privacy policy" });
  const input = registerSchema.parse(req.body);
  const result = await register(input, ctxOf(req));
  if (!result) return res.status(409).json({ error: "An account with this email already exists" }); // only when email is not configured
  if (result.kind === "logged_in") {
    setSession(res, result.user.id, result.tokenVersion);
    return res.status(201).json({ user: result.user });
  }
  // Same answer whether or not the address was already registered.
  res.status(202).json({ pending: true, message: "Check your email to confirm your address, then log in." });
}));

app.post("/api/auth/login", authLimit, ah(async (req, res) => {
  const { email, password } = loginSchema.parse(req.body);
  const r = await login(email, password, ctxOf(req));
  if (!r.ok) {
    if (r.reason === "locked") return res.status(429).json({ error: "Too many failed attempts. Try again in 15 minutes, or reset your password.", code: "locked" });
    if (r.reason === "suspended") return res.status(403).json({ error: "This account has been suspended. Contact an administrator.", code: "suspended" });
    if (r.reason === "unverified") return res.status(403).json({ error: "Please confirm your email first. Check your inbox.", code: "email_unverified" });
    return res.status(401).json({ error: "Incorrect email or password" });
  }
  setSession(res, r.user.id, r.tokenVersion);
  res.json({ user: r.user });
}));

app.delete("/api/me", authLimit, requireAuth(), ah(async (req, res) => {
  const { password } = z.object({ password: z.string().min(1).max(200) }).parse(req.body);
  const r = await deleteAccount(req.user!.id, password, ctxOf(req));
  if (r === "not_allowed") return res.status(403).json({ error: "This account type cannot be deleted here. Contact an administrator." });
  if (r === "bad_password") return res.status(401).json({ error: "Password is incorrect" });
  clearSession(res);
  res.json({ ok: true });
}));

app.post("/api/auth/logout", optionalAuth, ah(async (req, res) => {
  if (req.user) await logoutEverywhere(req.user.id, ctxOf(req));
  clearSession(res);
  res.json({ ok: true });
}));

app.get("/api/auth/me", requireAuth(), ah(async (req, res) => {
  res.json({ user: req.user });
}));

app.post("/api/auth/verify-email", authLimit, ah(async (req, res) => {
  const { token } = tokenSchema.parse(req.body);
  if (!(await verifyEmail(token, ctxOf(req)))) return res.status(400).json({ error: "This confirmation link is invalid or has expired. Request a new one from the login page." });
  res.json({ ok: true });
}));

app.post("/api/auth/resend-verification", emailLimit, ah(async (req, res) => {
  const { email } = emailSchema.parse(req.body);
  await resendVerification(email, ctxOf(req));
  res.status(202).json({ message: "If that address needs confirming, we have sent a new link." });
}));

app.post("/api/auth/forgot-password", emailLimit, ah(async (req, res) => {
  const { email } = emailSchema.parse(req.body);
  await requestPasswordReset(email, ctxOf(req));
  res.status(202).json({ message: "If an account exists for that address, we have sent a reset link." });
}));

app.post("/api/auth/reset-password", authLimit, ah(async (req, res) => {
  const { token, password } = resetSchema.parse(req.body);
  if (!(await resetPassword(token, password, ctxOf(req)))) return res.status(400).json({ error: "This reset link is invalid or has expired. Request a new one." });
  clearSession(res);
  res.json({ ok: true });
}));

// ---------- Student simulation (students & interns only) ----------
const learner = requireAuth("student", "intern");

app.get("/api/cases", learner, ah(async (req, res) => {
  const { department, difficulty } = req.query;
  const list = cases
    .filter(caseAvailable)
    .filter((c) => !department || c.department === department)
    .filter((c) => !difficulty || c.difficulty === difficulty)
    .map(publicCase);
  res.json({ departments, cases: list });
}));

app.post("/api/simulation/start", learner, ah(async (req, res) => {
  const { caseId, language } = z.object({ caseId: z.string(), language: lang }).parse(req.body);
  const c = cases.find((x) => x.id === caseId);
  if (!c || !caseAvailable(c)) return res.status(404).json({ error: "Case not found" });
  const s = await sims.create(req.user!.id, caseId, language);
  res.json({ sessionId: s.id, case: publicCase(c), notice: "This is a simulated patient for education only." });
}));

// Case images: public on purpose (an <img> tag cannot send a bearer token). File names are neutral and never reveal the diagnosis.
app.get("/api/case-images/:file", ah(async (req, res) => {
  const known = cases.find((c) => c.image?.file === req.params.file);
  const path = known && imageFilePath(known.image!.file);
  if (!path) return res.status(404).json({ error: "Not found" });
  res.set("Cache-Control", "public, max-age=86400");
  res.sendFile(path);
}));

app.post("/api/simulation/:id/image-read", learner, aiLimit, ah(async (req, res) => {
  const { interpretation } = z.object({ interpretation: z.string().min(3).max(1500) }).parse(req.body);
  const session = await sims.get(req.params.id, req.user!.id);
  if (!session) return res.status(404).json({ error: "Session not found" });
  if (session.submitted) return res.status(409).json({ error: "This case was already submitted" });
  const c = caseTitle(session.caseId)!;
  if (!c.image || !caseAvailable(c)) return res.status(400).json({ error: "This case has no image" });
  const reading = await readImage(c, interpretation, session.language);
  session.transcript.push({ role: "learner", content: `[Image interpretation] ${interpretation}` });
  await sims.saveTranscript(session);
  res.json({ reading, disclaimer: "AI feedback is a learning aid and may contain errors." });
}));

app.post("/api/simulation/:id/message", learner, aiLimit, ah(async (req, res) => {
  const { message } = z.object({ message: z.string().min(1).max(500) }).parse(req.body);
  const session = await sims.get(req.params.id, req.user!.id);
  if (!session) return res.status(404).json({ error: "Session not found" });
  if (session.submitted) return res.status(409).json({ error: "This case was already submitted" });
  const c = caseTitle(session.caseId)!;
  const reply = await patientReply(c, session, message);
  session.transcript.push({ role: "learner", content: message }, { role: "patient", content: reply });
  await sims.saveTranscript(session);
  res.json({ reply });
}));

// Simulated investigations. Deterministic teaching data (see labs.ts), so no AI call and no rate-limit cost.
app.get("/api/simulation/tests", learner, (_req, res) => {
  res.json({ tests: TESTS, disclaimer: LAB_DISCLAIMER });
});

app.post("/api/simulation/:id/test", learner, ah(async (req, res) => {
  const { test } = z.object({ test: z.string() }).parse(req.body);
  if (!isTestId(test)) return res.status(400).json({ error: "Unknown test" });
  const session = await sims.get(req.params.id, req.user!.id);
  if (!session) return res.status(404).json({ error: "Session not found" });
  if (session.submitted) return res.status(409).json({ error: "This case was already submitted" });
  const result = getTestResult(session.caseId, test);
  const already = session.transcript.some((m) => m.role === "learner" && m.content.startsWith(`[Test requested] ${result.label}:`));
  if (!already) {
    session.transcript.push({ role: "learner", content: `[Test requested] ${summarise(result)}` });
    await sims.saveTranscript(session);
  }
  res.json({ result, disclaimer: LAB_DISCLAIMER });
}));

app.post("/api/simulation/:id/submit", learner, aiLimit, ah(async (req, res) => {
  const body = z
    .object({
      historySummary: z.string().min(1).max(4000),
      diagnosis: z.string().min(1).max(300),
      differentials: z.array(z.string().max(200)).max(8).default([]),
      reasoning: z.string().max(3000).optional(),
    })
    .parse(req.body);
  const session = await sims.get(req.params.id, req.user!.id);
  if (!session) return res.status(404).json({ error: "Session not found" });
  if (session.submitted) return res.status(409).json({ error: "This case was already submitted" });
  const c = caseTitle(session.caseId)!;
  const feedback = await reviewClerking(c, session, body);
  await sims.saveResult(session.id, body, feedback);
  res.json({
    feedback,
    reveal: { diagnosis: c.diagnosis, differentials: c.differentials, learningPoints: c.learningPoints },
    disclaimer: "AI feedback is a learning aid, may contain errors and is not an assessment of clinical competence.",
  });
}));

/** Learning history: past cases, feedback and recurring omissions. */
app.get("/api/me/learning", learner, ah(async (req, res) => {
  const rows = await sims.list(req.user!.id);
  const done = rows.filter((r) => r.submitted);
  const omissions = new Map<string, number>();
  for (const r of done) {
    const fb = r.feedback as { missed?: { item: string }[] } | undefined;
    for (const m of fb?.missed ?? []) omissions.set(m.item, (omissions.get(m.item) ?? 0) + 1);
  }
  res.json({
    totals: { started: rows.length, completed: done.length },
    recurringOmissions: [...omissions.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([item, count]) => ({ item, count })),
    sessions: rows.map((r) => {
      const c = caseTitle(r.caseId);
      return {
        id: r.id,
        caseId: r.caseId,
        title: c?.title ?? r.caseId,
        department: c?.department,
        difficulty: c?.difficulty,
        submitted: r.submitted,
        diagnosisAssessment: (r.feedback as { diagnosisAssessment?: string } | undefined)?.diagnosisAssessment ?? null,
        createdAt: r.createdAt,
      };
    }),
  });
}));

app.get("/api/simulation/:id", learner, ah(async (req, res) => {
  const s = await sims.get(req.params.id, req.user!.id);
  if (!s) return res.status(404).json({ error: "Session not found" });
  const c = caseTitle(s.caseId)!;
  res.json({
    case: publicCase(c),
    transcript: s.transcript,
    submission: s.submission ?? null,
    feedback: s.feedback ?? null,
    reveal: s.submitted ? { diagnosis: c.diagnosis, differentials: c.differentials, learningPoints: c.learningPoints } : null,
  });
}));

// ---------- Patient triage ----------
// Anonymous use is allowed on purpose: emergency guidance must never be blocked by registration.
app.post("/api/triage/start", optionalAuth, triageStartLimit, ah(async (req, res) => {
  const { language, consent } = z.object({ language: lang, consent: z.boolean() }).parse(req.body);
  if (!consent) return res.status(400).json({ error: "Consent is required to continue." });
  const s = await triages.create(req.user?.id ?? null, language);
  const first = language === "pcm" ? "Wetin dey worry you today?" : "What health concern brings you here today?";
  res.json({ sessionId: s.id, disclaimer: AI_DISCLAIMER[language], message: first });
}));

app.post("/api/triage/:id/message", optionalAuth, aiLimit, ah(async (req, res) => {
  const { message } = z.object({ message: z.string().min(1).max(1000) }).parse(req.body);
  const session = await triages.get(req.params.id, req.user?.id ?? null);
  if (!session) return res.status(404).json({ error: "Session not found" });
  if (session.messages.filter((m) => m.role === "user").length >= MAX_INTAKE_TURNS)
    return res.status(429).json({ error: "This intake is long enough. Please press Finish and summarise so a doctor can review it." });

  // Deterministic safety check runs first and never depends on the LLM.
  if (detectEmergency(message)) {
    session.emergency = true;
    session.messages.push({ role: "user", content: message });
    await triages.save(session);
    return res.json({ emergency: true, message: EMERGENCY_MESSAGE[session.language] });
  }
  try {
    const reply = await triageReply(session, message);
    await triages.save(session);
    res.json({ emergency: session.emergency, message: reply });
  } catch (err) {
    console.error("LLM call failed:", err instanceof Error ? err.message : err);
    res.status(503).json({
      error: "AI is temporarily unavailable. If this is urgent, go to the nearest hospital.",
      emergencyGuidance: EMERGENCY_MESSAGE[session.language],
    });
  }
}));

app.post("/api/triage/:id/record", optionalAuth, aiLimit, ah(async (req, res) => {
  const session = await triages.get(req.params.id, req.user?.id ?? null);
  if (!session) return res.status(404).json({ error: "Session not found" });
  const record = await buildRecord(session);
  await triages.saveRecord(session.id, record);
  res.json({
    record,
    status: "not_reviewed_by_clinician",
    notice: "AI-generated summary of what you told us. It is not a diagnosis and has not been reviewed by a doctor.",
  });
}));

app.get("/api/me/records", requireAuth("patient"), ah(async (req, res) => {
  res.json({
    records: (await triages.list(req.user!.id)).map((t) => ({
      id: t.id,
      createdAt: t.createdAt,
      emergency: t.emergency,
      record: t.record ?? null,
      status: "not_reviewed_by_clinician",
    })),
  });
}));

// ---------- Doctors & admin verification ----------
app.post("/api/doctor/profile", requireAuth("doctor"), ah(async (req, res) => {
  const b = z
    .object({ mdcnNumber: z.string().min(3).max(40), specialty: z.string().min(2).max(80), bio: z.string().max(600).default("") })
    .parse(req.body);
  await profiles.upsert(req.user!.id, b.mdcnNumber, b.specialty, b.bio);
  res.json({ status: "pending", notice: "Submitted. An administrator will check your registration before you are listed." });
}));

app.get("/api/doctor/profile", requireAuth("doctor"), ah(async (req, res) => {
  res.json({ profile: (await profiles.get(req.user!.id)) ?? null });
}));

app.get("/api/admin/doctors", requireScope("doctors"), ah(async (req, res) => {
  const status = z.enum(["pending", "verified", "rejected"]).default("pending").parse(req.query.status ?? "pending");
  res.json({ doctors: await profiles.listByStatus(status) });
}));

app.post("/api/admin/doctors/:userId/review", requireScope("doctors"), ah(async (req, res) => {
  const { approve } = z.object({ approve: z.boolean() }).parse(req.body);
  if (!(await profiles.review(req.params.userId, approve))) return res.status(404).json({ error: "Doctor profile not found" });
  await audit("doctor_review", req.user!.id, ctxOf(req), `${approve ? "approved" : "rejected"} ${req.params.userId}`);
  res.json({ ok: true });
}));

/** Platform totals only. No names, emails or clinical text, so it is safe for the read-only viewer role. */
app.get("/api/admin/stats", requireScope("overview", { viewer: true }), ah(async (_req, res) => {
  const now = Date.now(), day = 86_400_000;
  const n = async (sql: string, p: unknown[] = []) => Number((await queryOne<{ c: string }>(sql, p))?.c ?? 0);
  const roles = await query<{ role: string; c: string }>("SELECT role, COUNT(*) AS c FROM users GROUP BY role");
  const by = (r: string) => Number(roles.find((x) => x.role === r)?.c ?? 0);
  const series = await query<{ d: string; c: string }>(
    "SELECT to_char(to_timestamp(created_at/1000.0) AT TIME ZONE 'UTC','YYYY-MM-DD') AS d, COUNT(*) AS c FROM users WHERE created_at >= $1 AND role NOT IN ('admin','viewer') GROUP BY d ORDER BY d", [now - 14 * day]);
  res.json({
    users: { students: by("student"), interns: by("intern"), patients: by("patient"), doctors: by("doctor"), total: by("student") + by("intern") + by("patient") + by("doctor") },
    doctorsVerified: await n("SELECT COUNT(*) AS c FROM doctor_profiles WHERE status = 'verified'"),
    doctorsPending: await n("SELECT COUNT(*) AS c FROM doctor_profiles WHERE status = 'pending'"),
    newLast7: await n("SELECT COUNT(*) AS c FROM users WHERE created_at >= $1 AND role NOT IN ('admin','viewer')", [now - 7 * day]),
    newLast30: await n("SELECT COUNT(*) AS c FROM users WHERE created_at >= $1 AND role NOT IN ('admin','viewer')", [now - 30 * day]),
    simulations: await n("SELECT COUNT(*) AS c FROM sim_sessions"),
    intakes: await n("SELECT COUNT(*) AS c FROM triage_sessions"),
    consultations: await n("SELECT COUNT(*) AS c FROM consultations"),
    daily: series.map((s) => ({ date: s.d, count: Number(s.c) })),
  });
}));

const feedbackLimit = rateLimit({ windowMs: 60 * 60_000, limit: 10, standardHeaders: true, legacyHeaders: false, store: new PgStore("feedback:"), passOnStoreError: true });

/** Any signed-in user can send feedback. Kept even if the account is later deleted (the link to the user is dropped). */
app.post("/api/feedback", requireAuth("student", "intern", "patient", "doctor"), feedbackLimit, ah(async (req, res) => {
  const b = z.object({
    rating: z.number().int().min(1).max(5).optional(),
    category: z.enum(["idea", "problem", "praise", "other"]),
    message: z.string().trim().min(5, "Please write at least a few words.").max(1500),
    page: z.string().max(40).optional(),
  }).parse(req.body);
  await exec("INSERT INTO feedback (id,user_id,role,rating,category,message,page,status,created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,'new',$8)", [
    newId(), req.user!.id, req.user!.role, b.rating ?? null, b.category, b.message, b.page ?? null, Date.now(),
  ]);
  res.json({ ok: true });
}));

app.get("/api/admin/feedback", requireScope("feedback"), ah(async (req, res) => {
  const status = z.enum(["new", "done", "all"]).default("new").parse(req.query.status ?? "new");
  const rows = await query(
    `SELECT f.id,f.role,f.rating,f.category,f.message,f.page,f.status,f.created_at,u.name AS user_name,u.email AS user_email
     FROM feedback f LEFT JOIN users u ON u.id = f.user_id ${status === "all" ? "" : "WHERE f.status = $1"} ORDER BY f.created_at DESC LIMIT 300`,
    status === "all" ? [] : [status]);
  const counts = await query<{ status: string; c: string }>("SELECT status, COUNT(*) AS c FROM feedback GROUP BY status");
  const avg = await queryOne<{ a: string | null }>("SELECT AVG(rating) AS a FROM feedback WHERE rating IS NOT NULL");
  res.json({
    items: rows.map((r: any) => ({ id: r.id, role: r.role, rating: r.rating, category: r.category, message: r.message, page: r.page, status: r.status, createdAt: Number(r.created_at), userName: r.user_name, userEmail: r.user_email })),
    newCount: Number(counts.find((c) => c.status === "new")?.c ?? 0), doneCount: Number(counts.find((c) => c.status === "done")?.c ?? 0),
    averageRating: avg?.a == null ? null : Math.round(Number(avg.a) * 10) / 10,
  });
}));

app.post("/api/admin/feedback/:id/status", requireScope("feedback"), ah(async (req, res) => {
  const { status } = z.object({ status: z.enum(["new", "done"]) }).parse(req.body);
  await exec("UPDATE feedback SET status = $1 WHERE id = $2", [status, req.params.id]);
  await audit("admin_feedback_" + status, req.user!.id, ctxOf(req), req.params.id);
  res.json({ ok: true });
}));

const adminRes = (r: string, res: express.Response) =>
  r === "ok" ? res.json({ ok: true })
    : res.status(r === "not_found" ? 404 : 400).json({ error: r === "self" ? "You cannot do this to your own account." : r === "protected" ? "Administrator accounts cannot be changed here." : "User not found" });

app.get("/api/admin/users", requireScope("users"), ah(async (req, res) => {
  const q = z.object({
    q: z.string().max(100).optional(), role: z.enum(["student", "intern", "patient", "doctor", "viewer"]).optional(),
    limit: z.coerce.number().int().optional(), offset: z.coerce.number().int().optional(),
  }).parse(req.query);
  res.json(await listUsers(q));
}));

app.get("/api/admin/users.csv", requireOwner(), ah(async (req, res) => {
  await audit("admin_export_users", req.user!.id, ctxOf(req));
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="clerkifydx-users-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.send(usersCsv(await allUsersForExport()));
}));

app.post("/api/admin/users/:id/suspend", requireScope("users"), ah(async (req, res) => {
  const { suspend } = z.object({ suspend: z.boolean() }).parse(req.body);
  adminRes(await setSuspended(req.user!.id, req.params.id, suspend, ctxOf(req)), res);
}));

app.post("/api/admin/users/:id/signout", requireScope("users"), ah(async (req, res) => {
  adminRes(await forceSignOut(req.user!.id, req.params.id, ctxOf(req)), res);
}));

app.get("/api/admin/team", requireOwner(), ah(async (_req, res) => { res.json({ members: await listTeam() }); }));

app.post("/api/admin/team", requireOwner(), ah(async (req, res) => {
  const b = z.object({
    email: z.string().email().transform((s) => s.toLowerCase()), name: z.string().trim().min(2).max(80),
    kind: z.enum(["staff", "viewer"]), scopes: z.array(z.string()).default([]),
  }).parse(req.body);
  const scopes = b.scopes.filter(isScope);
  if (b.kind === "staff" && scopes.length === 0) return res.status(400).json({ error: "Choose at least one permission for a staff member." });
  const r = await createTeamMember(req.user!.id, { ...b, scopes }, ctxOf(req));
  if (!r.ok) return res.status(409).json({ error: "An account with this email already exists." });
  res.json({ id: r.id, email: b.email, password: r.password });
}));

app.post("/api/admin/team/:id/scopes", requireOwner(), ah(async (req, res) => {
  const { scopes } = z.object({ scopes: z.array(z.string()) }).parse(req.body);
  const list = scopes.filter(isScope);
  if (list.length === 0) return res.status(400).json({ error: "Choose at least one permission." });
  adminRes(await setScopes(req.user!.id, req.params.id, list, ctxOf(req)), res);
}));

/** Small badge numbers for the sidebar. Only counts the caller is allowed to see are returned. */
app.get("/api/admin/counts", requireAuth("admin"), ah(async (req, res) => {
  const u = req.user!; const can = (s: string) => u.owner || u.scopes?.includes(s);
  const n = async (sql: string) => Number((await queryOne<{ c: string }>(sql))?.c ?? 0);
  res.json({
    feedbackNew: can("feedback") ? await n("SELECT COUNT(*) AS c FROM feedback WHERE status = 'new'") : null,
    doctorsPending: can("doctors") ? await n("SELECT COUNT(*) AS c FROM doctor_profiles WHERE status = 'pending'") : null,
  });
}));

/** A short notice shown to everyone who is signed in (maintenance, new feature). Public read, staff write. */
app.get("/api/announcement", ah(async (_req, res) => {
  const row = await queryOne<{ value: string }>("SELECT value FROM settings WHERE key = 'announcement'");
  res.json({ message: row?.value ?? "" });
}));
app.put("/api/admin/announcement", requireScope("announce"), ah(async (req, res) => {
  const { message } = z.object({ message: z.string().trim().max(280) }).parse(req.body);
  if (message) await exec("INSERT INTO settings (key,value,updated_at) VALUES ('announcement',$1,$2) ON CONFLICT (key) DO UPDATE SET value = $1, updated_at = $2", [message, Date.now()]);
  else await exec("DELETE FROM settings WHERE key = 'announcement'");
  await audit("admin_announcement", req.user!.id, ctxOf(req), message ? "set" : "cleared");
  res.json({ ok: true });
}));

app.get("/api/admin/audit", requireScope("audit"), ah(async (req, res) => {
  res.json({ events: await recentAudit(Number(req.query.limit) || 200) });
}));

/** Verified doctors only. No contact details are exposed. */
app.get("/api/doctors", requireAuth("patient"), ah(async (req, res) => {
  res.json({ doctors: await profiles.directory(typeof req.query.specialty === "string" ? req.query.specialty : undefined) });
}));

// ---------- Consultations (request -> doctor accepts/declines -> completed) ----------
const consView = (c: ConsRow) => ({
  id: c.id, status: c.status, reason: c.reason, doctorNote: c.doctor_note, createdAt: c.created_at, updatedAt: c.updated_at,
});

app.post("/api/consultations", requireAuth("patient"), ah(async (req, res) => {
  const b = z
    .object({ doctorId: z.string(), triageSessionId: z.string(), reason: z.string().max(500).default(""), shareSummary: z.boolean() })
    .parse(req.body);
  if (!b.shareSummary) return res.status(400).json({ error: "You must agree to share your summary with this doctor." });
  const session = await triages.get(b.triageSessionId, req.user!.id);
  if (!session || session.userId !== req.user!.id) return res.status(404).json({ error: "Intake session not found" });
  if (session.emergency)
    return res.status(409).json({ error: "Your intake flagged possible emergency symptoms. Please go to the nearest hospital now instead of booking an online consultation." });
  if (!session.record) return res.status(409).json({ error: "Please finish your intake summary first." });
  const doc = (await profiles.directory()).find((d) => d.id === b.doctorId);
  if (!doc) return res.status(404).json({ error: "Doctor not available" });
  if (await consultations.duplicateOpen(req.user!.id, doc.id, session.id)) return res.status(409).json({ error: "You already have an open request with this doctor." });
  const id = await consultations.create(req.user!.id, doc.id, session.id, b.reason);
  res.status(201).json({ id, status: "requested", notice: "Request sent. No doctor has reviewed your case yet. If your symptoms get worse, go to a hospital." });
}));

app.get("/api/consultations", requireAuth("patient", "doctor"), ah(async (req, res) => {
  if (req.user!.role === "patient") {
    return res.json({ consultations: (await consultations.forPatient(req.user!.id)).map((c) => ({ ...consView(c), doctorName: c.doctor_name, specialty: c.specialty })) });
  }
  res.json({ consultations: (await consultations.forDoctor(req.user!.id)).map((c) => ({ ...consView(c), patientName: c.patient_name })) });
}));

app.get("/api/consultations/:id", requireAuth("doctor"), ah(async (req, res) => {
  const c = await consultations.get(req.params.id);
  if (!c || c.doctor_id !== req.user!.id) return res.status(404).json({ error: "Not found" });
  // Minimum necessary: the patient's summary is shared only after the doctor accepts.
  const canSee = c.status === "accepted" || c.status === "completed";
  const record = canSee ? ((await triages.getUnchecked(c.triage_session_id))?.record ?? null) : null;
  res.json({ ...consView(c), reason: c.reason, record, recordShared: canSee, notice: "AI-generated patient summary. Verify with the patient." });
}));

app.post("/api/consultations/:id/respond", requireAuth("doctor"), ah(async (req, res) => {
  if (!req.user!.verified) return res.status(403).json({ error: "Your account is not verified yet" });
  const { action, note } = z.object({ action: z.enum(["accept", "decline", "complete"]), note: z.string().max(1000).optional() }).parse(req.body);
  const c = await consultations.get(req.params.id);
  if (!c || c.doctor_id !== req.user!.id) return res.status(404).json({ error: "Not found" });
  const ok =
    action === "accept" ? await consultations.transition(c.id, ["requested"], "accepted", note)
    : action === "decline" ? await consultations.transition(c.id, ["requested"], "declined", note)
    : await consultations.transition(c.id, ["accepted"], "completed", note);
  if (!ok) return res.status(409).json({ error: `Cannot ${action} a consultation that is ${c.status}` });
  res.json({ status: (await consultations.get(c.id))!.status });
}));

app.post("/api/consultations/:id/cancel", requireAuth("patient"), ah(async (req, res) => {
  const c = await consultations.get(req.params.id);
  if (!c || c.patient_id !== req.user!.id) return res.status(404).json({ error: "Not found" });
  if (!(await consultations.transition(c.id, ["requested", "accepted"], "cancelled"))) return res.status(409).json({ error: `Cannot cancel a ${c.status} consultation` });
  res.json({ status: "cancelled" });
}));

// Chat for an accepted consultation (polling-based). Participants only; opens only after the doctor accepts.
const chatParty = requireAuth("patient", "doctor");
const loadChat = async (req: Request, res: Response) => {
  const c = await consultations.get(req.params.id);
  if (!c || (c.patient_id !== req.user!.id && c.doctor_id !== req.user!.id)) {
    res.status(404).json({ error: "Not found" });
    return null;
  }
  if (c.status !== "accepted" && c.status !== "completed") {
    res.status(409).json({ error: "Chat opens only after the doctor accepts the request." });
    return null;
  }
  return c;
};
const chatView = async (c: ConsRow, userId: string) =>
  (await consultMessages.list(c.id)).map((m) => ({ id: m.id, mine: m.sender_id === userId, from: m.sender_id === c.doctor_id ? "doctor" : "patient", body: m.body, createdAt: m.created_at }));

app.get("/api/consultations/:id/messages", chatParty, ah(async (req, res) => {
  const c = await loadChat(req, res);
  if (!c) return;
  res.json({ status: c.status, messages: await chatView(c, req.user!.id) });
}));

app.post("/api/consultations/:id/messages", chatParty, rateLimit({ windowMs: 60_000, limit: 40 }), ah(async (req, res) => {
  const { body } = z.object({ body: z.string().trim().min(1).max(1000) }).parse(req.body);
  const c = await loadChat(req, res);
  if (!c) return;
  if (c.status !== "accepted") return res.status(409).json({ error: "This consultation is completed; the chat is read-only." });
  await consultMessages.add(c.id, req.user!.id, body);
  // Chat is not an emergency channel: patients writing red-flag symptoms get the same deterministic guidance.
  const emergencyNotice = req.user!.role === "patient" && detectEmergency(body) ? EMERGENCY_MESSAGE.en : undefined;
  res.status(201).json({ messages: await chatView(c, req.user!.id), emergencyNotice });
}));

// ---------- Errors ----------
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof z.ZodError) return res.status(400).json({ error: "Invalid request", details: err.flatten() });
  // Malformed JSON, oversized bodies and similar client errors carry their own 4xx status.
  const status = typeof (err as { status?: unknown })?.status === "number" ? (err as { status: number }).status : 500;
  if (status >= 400 && status < 500) return res.status(status).json({ error: status === 413 ? "Request too large" : "Invalid request" });
  console.error(err);
  res.status(500).json({ error: "Something went wrong" });
});

let readyPromise: Promise<void> | null = null;

/** One-time startup work (schema, admin, demo accounts). Memoised so serverless cold starts do it once per instance. */
export function ready(): Promise<void> {
  if (!config.databaseUrl) return Promise.reject(new Error("DATABASE_URL is not set. Add your Neon connection string in the Vercel project's environment variables."));
  readyPromise ??= (async () => {
    await initDb();
    await seedAdmin();
    await seedViewer();
    if (config.demoSeed) await seedDemo(console.log);
    else if (config.isProd) await removeDemo(console.log); // shared demo passwords must never exist on a live system
  })().catch((e) => {
    readyPromise = null; // allow a retry on the next request
    throw e;
  });
  return readyPromise;
}

export { app };
