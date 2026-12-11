import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { createHash, randomBytes } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { config, emailEnabled } from "./config.js";
import { exec, query, queryOne } from "./db.js";
import { newId } from "./store.js";
import { mails, sendEmail } from "./email.js";

import { SCOPES, isScope, type Scope } from "./scopes.js";

export type Role = "student" | "intern" | "patient" | "doctor" | "admin" | "viewer";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  verified: boolean;
  /** Admins only. The owner has every scope and owner = true; staff have the scopes the owner gave them. */
  scopes?: string[];
  owner?: boolean;
}

declare module "express-serve-static-core" {
  interface Request {
    user?: AuthUser;
  }
}

if (config.isProd && config.jwtSecret === "dev-only-secret-change-me") {
  throw new Error("JWT_SECRET must be set in production");
}

// ---------- validation ----------
const password = z
  .string()
  .min(10, "Password must be at least 10 characters")
  .max(100)
  .refine((p) => /[A-Za-z]/.test(p) && /\d/.test(p), "Password must contain letters and numbers");

// Admins are never self-registered.
export const registerSchema = z.object({
  email: z.string().email().max(200).transform((s) => s.toLowerCase()),
  password,
  name: z.string().trim().min(1).max(100),
  role: z.enum(["student", "intern", "patient", "doctor"]),
});
export const loginSchema = z.object({ email: z.string().email().transform((s) => s.toLowerCase()), password: z.string().min(1).max(100) });
export const emailSchema = z.object({ email: z.string().email().transform((s) => s.toLowerCase()) });
export const tokenSchema = z.object({ token: z.string().min(20).max(200) });
export const resetSchema = z.object({ token: z.string().min(20).max(200), password });

// ---------- constants ----------
const SESSION_DAYS = 7;
const MAX_FAILED_LOGINS = 5;
const LOCK_MS = 15 * 60_000;
const VERIFY_TTL_MS = 24 * 60 * 60_000;
const RESET_TTL_MS = 60 * 60_000;
const RESEND_COOLDOWN_MS = 60_000;

type UserRow = {
  id: string; email: string; name: string; role: Role; verified: number; password_hash: string;
  email_verified: number; failed_logins: number; locked_until: number; token_version: number; suspended: number; scopes: string | null;
};
export const parseScopes = (s: string | null | undefined): string[] => (s ? s.split(",").filter(isScope) : []);
const toUser = (r: UserRow): AuthUser => {
  const base: AuthUser = { id: r.id, email: r.email, name: r.name, role: r.role, verified: !!r.verified };
  if (r.role === "admin") {
    const owner = r.scopes == null; // admins made before staff roles existed, and the env admin, are owners
    return { ...base, owner, scopes: owner ? [...SCOPES] : parseScopes(r.scopes) };
  }
  return base;
};
const hash = (s: string) => createHash("sha256").update(s).digest("hex");

// ---------- audit log ----------
export type AuditCtx = { ip?: string; ua?: string };
export const ctxOf = (req: Request): AuditCtx => ({ ip: req.ip, ua: req.get("user-agent") ?? undefined });

export async function audit(event: string, userId: string | null, ctx: AuditCtx = {}, detail?: string): Promise<void> {
  try {
    await exec("INSERT INTO audit_log (user_id,event,detail,ip,user_agent,created_at) VALUES ($1,$2,$3,$4,$5,$6)", [
      userId, event, detail?.slice(0, 300) ?? null, ctx.ip?.slice(0, 64) ?? null, ctx.ua?.slice(0, 200) ?? null, Date.now(),
    ]);
  } catch (e) {
    console.error("Audit log write failed:", e instanceof Error ? e.message : e); // never block a request on logging
  }
}

export const recentAudit = (limit = 200) =>
  query("SELECT l.id,l.user_id,u.email AS user_email,l.event,l.detail,l.ip,l.created_at FROM audit_log l LEFT JOIN users u ON u.id = l.user_id ORDER BY l.created_at DESC LIMIT $1", [Math.min(Math.max(limit, 1), 500)]);

// ---------- sessions (httpOnly cookie, with Bearer accepted for API clients) ----------
const COOKIE = config.isProd ? "__Host-cdx_session" : "cdx_session";
const sign = (u: { id: string }, tokenVersion: number) =>
  jwt.sign({ sub: u.id, tv: tokenVersion }, config.jwtSecret, { expiresIn: `${SESSION_DAYS}d` });

export function setSession(res: Response, userId: string, tokenVersion: number) {
  res.cookie(COOKIE, sign({ id: userId }, tokenVersion), {
    httpOnly: true,
    secure: config.isProd || config.cookieSameSite === "none",
    sameSite: config.cookieSameSite,
    path: "/",
    maxAge: SESSION_DAYS * 86_400_000,
  });
}
export function clearSession(res: Response) {
  res.clearCookie(COOKIE, { httpOnly: true, secure: config.isProd || config.cookieSameSite === "none", sameSite: config.cookieSameSite, path: "/" });
}
function readCookie(req: Request, name: string): string | undefined {
  for (const part of (req.headers.cookie ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
}

async function userFromRequest(req: Request): Promise<AuthUser | null> {
  const header = req.headers.authorization;
  const token = readCookie(req, COOKIE) ?? (header?.startsWith("Bearer ") ? header.slice(7) : undefined);
  if (!token) return null;
  try {
    const payload = jwt.verify(token, config.jwtSecret) as { sub: string; tv?: number };
    const row = await queryOne<UserRow>("SELECT * FROM users WHERE id = $1", [payload.sub]);
    // A bumped token_version (logout, password reset) invalidates every older session.
    if (!row || (payload.tv ?? 0) !== row.token_version || row.suspended) return null;
    return toUser(row);
  } catch {
    return null;
  }
}

/**
 * Blocks cross-site writes that carry the session cookie. SameSite already stops most of this;
 * this is a second check: a browser Origin must be our own host or an allowed CORS origin.
 */
export function originGuard(req: Request, res: Response, next: NextFunction) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
  const origin = req.get("origin");
  if (!origin) return next(); // non-browser clients (curl, server-to-server) send no Origin
  try {
    const o = new URL(origin);
    if (o.host === req.get("host") || config.corsOrigins.includes(origin.replace(/\/$/, ""))) return next();
  } catch { /* fall through */ }
  res.status(403).json({ error: "Request blocked: origin not allowed" });
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    req.user = (await userFromRequest(req)) ?? undefined;
    next();
  } catch (e) {
    next(e);
  }
}

/** Staff admins need the scope. The owner passes every scope check. `viewer` also lets the read-only viewer through. */
export function requireScope(scope: Scope, opts: { viewer?: boolean } = {}) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = await userFromRequest(req);
      if (!user) return res.status(401).json({ error: "Please log in" });
      const ok = (user.role === "admin" && (user.owner || user.scopes?.includes(scope))) || (opts.viewer && user.role === "viewer");
      if (!ok) return res.status(403).json({ error: "You do not have permission for this" });
      req.user = user;
      next();
    } catch (e) { next(e); }
  };
}

/** Owner only: managing the team, exporting user data. */
export function requireOwner() {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = await userFromRequest(req);
      if (!user) return res.status(401).json({ error: "Please log in" });
      if (user.role !== "admin" || !user.owner) return res.status(403).json({ error: "Only the owner can do this" });
      req.user = user;
      next();
    } catch (e) { next(e); }
  };
}

export function requireAuth(...roles: Role[]) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = await userFromRequest(req);
      if (!user) return res.status(401).json({ error: "Please log in" });
      if (roles.length && !roles.includes(user.role)) return res.status(403).json({ error: "Not allowed for your role" });
      req.user = user;
      next();
    } catch (e) {
      next(e);
    }
  };
}

// ---------- one-time email tokens ----------
async function issueToken(userId: string, kind: "verify" | "reset"): Promise<string> {
  const raw = randomBytes(32).toString("hex");
  await exec("DELETE FROM auth_tokens WHERE user_id = $1 AND kind = $2", [userId, kind]); // only the newest link works
  await exec("INSERT INTO auth_tokens (id,user_id,kind,token_hash,expires_at,created_at) VALUES ($1,$2,$3,$4,$5,$6)", [
    newId(), userId, kind, hash(raw), Date.now() + (kind === "verify" ? VERIFY_TTL_MS : RESET_TTL_MS), Date.now(),
  ]);
  return raw;
}

/** Single use: the UPDATE only succeeds for the first caller, so a link cannot be replayed or raced. */
async function consumeToken(raw: string, kind: "verify" | "reset"): Promise<string | null> {
  const row = await queryOne<{ id: string; user_id: string }>(
    "SELECT id,user_id FROM auth_tokens WHERE token_hash = $1 AND kind = $2 AND used_at IS NULL AND expires_at > $3",
    [hash(raw), kind, Date.now()],
  );
  if (!row) return null;
  const n = await exec("UPDATE auth_tokens SET used_at = $1 WHERE id = $2 AND used_at IS NULL", [Date.now(), row.id]);
  return n === 1 ? row.user_id : null;
}

const link = (param: "verify" | "reset", token: string) => `${config.appUrl}/?${param}=${token}`;

async function mailSafely(label: string, fn: () => Promise<void>) {
  try {
    await fn();
  } catch (e) {
    console.error(`${label} email failed:`, e instanceof Error ? e.message : e);
  }
}

// ---------- registration / login ----------
export type RegisterResult =
  | { kind: "logged_in"; user: AuthUser; tokenVersion: number } // email is not configured: account is active at once
  | { kind: "verify_email" }; // an email was (or would have been) sent; says nothing about whether the address was new

export async function register(input: z.infer<typeof registerSchema>, ctx: AuditCtx = {}, opts: { emailVerified?: boolean } = {}): Promise<RegisterResult | null> {
  const existing = await queryOne<UserRow>("SELECT * FROM users WHERE email = $1", [input.email]);
  if (existing) {
    await audit("register_duplicate", existing.id, ctx);
    if (!emailEnabled) return null; // dev only: nothing can be emailed, so tell the caller
    await mailSafely("already-registered", () => sendEmail(mails.alreadyRegistered(existing.email, existing.name, `${config.appUrl}/?forgot=1`)));
    return { kind: "verify_email" };
  }
  const id = newId();
  const autoVerify = opts.emailVerified ?? !emailEnabled;
  // Doctors stay unverified (professionally) until an admin checks their registration (MDCN).
  try {
    await exec("INSERT INTO users (id,email,name,password_hash,role,verified,email_verified,created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)", [
      id, input.email, input.name, await bcrypt.hash(input.password, 11), input.role, 0, autoVerify ? 1 : 0, Date.now(),
    ]);
  } catch (e) {
    if ((e as { code?: string }).code === "23505") return emailEnabled ? { kind: "verify_email" } : null; // registered at the same moment
    throw e;
  }
  await audit("register", id, ctx, input.role);
  if (autoVerify) return { kind: "logged_in", user: { id, email: input.email, name: input.name, role: input.role, verified: false }, tokenVersion: 0 };
  const token = await issueToken(id, "verify");
  await mailSafely("verification", () => sendEmail(mails.verify(input.email, input.name, link("verify", token))));
  return { kind: "verify_email" };
}

export type LoginResult =
  | { ok: true; user: AuthUser; tokenVersion: number }
  | { ok: false; reason: "invalid" | "locked" | "unverified" | "suspended" };

const DUMMY_HASH = "$2a$11$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidi";

export async function login(email: string, pw: string, ctx: AuditCtx = {}): Promise<LoginResult> {
  const row = await queryOne<UserRow>("SELECT * FROM users WHERE email = $1", [email]);
  // Always run a compare so response time does not reveal whether the account exists.
  const ok = await bcrypt.compare(pw, row?.password_hash ?? DUMMY_HASH);
  if (!row) return { ok: false, reason: "invalid" };
  if (row.locked_until > Date.now()) {
    await audit("login_blocked_locked", row.id, ctx);
    return { ok: false, reason: "locked" };
  }
  if (!ok) {
    const failures = row.failed_logins + 1;
    if (failures >= MAX_FAILED_LOGINS) {
      await exec("UPDATE users SET failed_logins = 0, locked_until = $1 WHERE id = $2", [Date.now() + LOCK_MS, row.id]);
      await audit("account_locked", row.id, ctx, `${MAX_FAILED_LOGINS} failed logins`);
    } else {
      await exec("UPDATE users SET failed_logins = $1 WHERE id = $2", [failures, row.id]);
      await audit("login_failed", row.id, ctx);
    }
    return { ok: false, reason: "invalid" };
  }
  if (row.suspended) {
    await audit("login_blocked_suspended", row.id, ctx);
    return { ok: false, reason: "suspended" }; // only revealed after the correct password
  }
  if (!row.email_verified) {
    await audit("login_unverified", row.id, ctx);
    return { ok: false, reason: "unverified" }; // only revealed after the correct password
  }
  if (row.failed_logins) await exec("UPDATE users SET failed_logins = 0 WHERE id = $1", [row.id]);
  await audit("login", row.id, ctx);
  return { ok: true, user: toUser(row), tokenVersion: row.token_version };
}

/** Ends this and every other session for the user. */
/** Permanently deletes the signed-in user's account and everything linked to it. Needs the current password. */
export async function deleteAccount(userId: string, pw: string, ctx: AuditCtx = {}): Promise<"ok" | "bad_password" | "not_allowed"> {
  const row = await queryOne<UserRow>("SELECT * FROM users WHERE id = $1", [userId]);
  if (!row || row.role === "admin" || row.role === "viewer") return "not_allowed";
  if (!(await bcrypt.compare(pw, row.password_hash))) { await audit("account_delete_failed", userId, ctx); return "bad_password"; }
  await exec("DELETE FROM triage_sessions WHERE user_id = $1", [userId]); // intake rows are only set to NULL by the foreign key, so remove them explicitly
  await exec("DELETE FROM users WHERE id = $1", [userId]);
  await audit("account_deleted", userId, ctx);
  return "ok";
}

export async function logoutEverywhere(userId: string, ctx: AuditCtx = {}) {
  await exec("UPDATE users SET token_version = token_version + 1 WHERE id = $1", [userId]);
  await audit("logout", userId, ctx);
}

// ---------- email verification and password reset ----------
export async function verifyEmail(raw: string, ctx: AuditCtx = {}): Promise<boolean> {
  const userId = await consumeToken(raw, "verify");
  if (!userId) return false;
  await exec("UPDATE users SET email_verified = 1 WHERE id = $1", [userId]);
  await audit("email_verified", userId, ctx);
  return true;
}

/** Always succeeds from the caller's point of view, so it cannot be used to discover which emails are registered. */
export async function resendVerification(email: string, ctx: AuditCtx = {}) {
  if (!emailEnabled) return;
  const row = await queryOne<UserRow>("SELECT * FROM users WHERE email = $1", [email]);
  if (!row || row.email_verified) return;
  const last = await queryOne<{ created_at: number }>("SELECT created_at FROM auth_tokens WHERE user_id = $1 AND kind = 'verify' ORDER BY created_at DESC LIMIT 1", [row.id]);
  if (last && Date.now() - last.created_at < RESEND_COOLDOWN_MS) return;
  const token = await issueToken(row.id, "verify");
  await audit("verification_resent", row.id, ctx);
  await mailSafely("verification", () => sendEmail(mails.verify(row.email, row.name, link("verify", token))));
}

export async function requestPasswordReset(email: string, ctx: AuditCtx = {}) {
  if (!emailEnabled) return;
  const row = await queryOne<UserRow>("SELECT * FROM users WHERE email = $1", [email]);
  if (!row) return;
  const last = await queryOne<{ created_at: number }>("SELECT created_at FROM auth_tokens WHERE user_id = $1 AND kind = 'reset' ORDER BY created_at DESC LIMIT 1", [row.id]);
  if (last && Date.now() - last.created_at < RESEND_COOLDOWN_MS) return;
  const token = await issueToken(row.id, "reset");
  await audit("password_reset_requested", row.id, ctx);
  await mailSafely("password-reset", () => sendEmail(mails.reset(row.email, row.name, link("reset", token))));
}

export async function resetPassword(raw: string, newPassword: string, ctx: AuditCtx = {}): Promise<boolean> {
  const userId = await consumeToken(raw, "reset");
  if (!userId) return false;
  // Ending all sessions and clearing any lockout: the person has just proved they control the mailbox.
  await exec(
    "UPDATE users SET password_hash = $1, token_version = token_version + 1, failed_logins = 0, locked_until = 0, email_verified = 1 WHERE id = $2",
    [await bcrypt.hash(newPassword, 11), userId],
  );
  await exec("DELETE FROM auth_tokens WHERE user_id = $1", [userId]);
  await audit("password_reset", userId, ctx);
  return true;
}

/** Read-only account that can see platform totals only (no personal data, no actions). Created from env vars. */
export async function seedViewer() {
  if (!config.viewerEmail || !config.viewerPassword) return;
  const row = await queryOne("SELECT id FROM users WHERE email = $1", [config.viewerEmail]);
  if (row) return;
  await exec("INSERT INTO users (id,email,name,password_hash,role,verified,email_verified,created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)", [
    newId(), config.viewerEmail, "Viewer", await bcrypt.hash(config.viewerPassword, 11), "viewer", 1, 1, Date.now(),
  ]);
  console.log(`Viewer account created for ${config.viewerEmail}`);
}

/** Creates the first admin from env vars (admins can never self-register). */
export async function seedAdmin() {
  if (!config.adminEmail || !config.adminPassword) return;
  const row = await queryOne("SELECT id FROM users WHERE email = $1", [config.adminEmail]);
  if (row) return;
  await exec("INSERT INTO users (id,email,name,password_hash,role,verified,email_verified,created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)", [
    newId(), config.adminEmail, "Administrator", await bcrypt.hash(config.adminPassword, 11), "admin", 1, 1, Date.now(),
  ]);
  console.log(`Admin account created for ${config.adminEmail}`);
}
