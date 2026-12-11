import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { exec, query, queryOne } from "./db.js";
import { audit, parseScopes, type AuditCtx, type Role } from "./auth.js";
import { SCOPES, type Scope } from "./scopes.js";
import { newId } from "./store.js";

export type AdminUserRow = {
  id: string; name: string; email: string; role: Role; verified: boolean; emailVerified: boolean;
  suspended: boolean; createdAt: number; lastLogin: number | null;
};

const map = (r: any): AdminUserRow => ({
  id: r.id, name: r.name, email: r.email, role: r.role, verified: !!r.verified, emailVerified: !!r.email_verified,
  suspended: !!r.suspended, createdAt: Number(r.created_at), lastLogin: r.last_login == null ? null : Number(r.last_login),
});

const SELECT = `SELECT u.id,u.name,u.email,u.role,u.verified,u.email_verified,u.suspended,u.created_at,
  (SELECT MAX(a.created_at) FROM audit_log a WHERE a.user_id = u.id AND a.event = 'login') AS last_login FROM users u`;

export async function listUsers(opts: { q?: string; role?: string; limit?: number; offset?: number }) {
  const where: string[] = []; const p: unknown[] = [];
  if (opts.role) { p.push(opts.role); where.push(`u.role = $${p.length}`); }
  if (opts.q) { p.push(`%${opts.q.toLowerCase().replace(/[%_\\]/g, "\\$&")}%`); where.push(`(LOWER(u.email) LIKE $${p.length} OR LOWER(u.name) LIKE $${p.length})`); }
  const w = where.length ? ` WHERE ${where.join(" AND ")}` : "";
  const total = Number((await queryOne<{ c: string }>(`SELECT COUNT(*) AS c FROM users u${w}`, p))?.c ?? 0);
  const limit = Math.min(Math.max(opts.limit ?? 50, 1), 200), offset = Math.max(opts.offset ?? 0, 0);
  const rows = await query(`${SELECT}${w} ORDER BY u.created_at DESC LIMIT ${limit} OFFSET ${offset}`, p);
  return { users: rows.map(map), total };
}

export async function allUsersForExport() {
  return (await query(`${SELECT} WHERE u.role NOT IN ('admin') ORDER BY u.created_at DESC LIMIT 20000`)).map(map);
}

/** Spreadsheet apps run text that starts with = + - @ as a formula, so those cells get a leading apostrophe. */
const cell = (v: unknown) => {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};
export const usersCsv = (rows: AdminUserRow[]) =>
  ["Name,Email,Role,Doctor verified,Email confirmed,Suspended,Joined,Last login"]
    .concat(rows.map((u) => [u.name, u.email, u.role, u.verified ? "yes" : "no", u.emailVerified ? "yes" : "no", u.suspended ? "yes" : "no",
      new Date(u.createdAt).toISOString(), u.lastLogin ? new Date(u.lastLogin).toISOString() : ""].map(cell).join(","))).join("\n");

type Res = "ok" | "not_found" | "protected" | "self";

/** Admin accounts cannot be suspended or signed out from the panel, so an admin can never lock out the last admin. */
async function target(adminId: string, userId: string): Promise<{ row?: { id: string; role: Role }; res?: Res }> {
  if (adminId === userId) return { res: "self" };
  const row = await queryOne<{ id: string; role: Role; scopes: string | null }>("SELECT id, role, scopes FROM users WHERE id = $1", [userId]);
  if (!row) return { res: "not_found" };
  if (row.role === "admin") {
    if (row.scopes == null) return { res: "protected" }; // owners can never be changed from the panel
    const actor = await queryOne<{ scopes: string | null }>("SELECT scopes FROM users WHERE id = $1", [adminId]);
    if (actor?.scopes != null) return { res: "protected" }; // staff cannot touch other staff
  }
  return { row };
}

export async function setSuspended(adminId: string, userId: string, suspend: boolean, ctx: AuditCtx): Promise<Res> {
  const t = await target(adminId, userId); if (!t.row) return t.res!;
  await exec("UPDATE users SET suspended = $1, token_version = token_version + 1 WHERE id = $2", [suspend ? 1 : 0, userId]); // bump = ends every open session
  await audit(suspend ? "admin_suspend" : "admin_unsuspend", adminId, ctx, userId);
  return "ok";
}

export async function forceSignOut(adminId: string, userId: string, ctx: AuditCtx): Promise<Res> {
  const t = await target(adminId, userId); if (!t.row) return t.res!;
  await exec("UPDATE users SET token_version = token_version + 1 WHERE id = $1", [userId]);
  await audit("admin_signout", adminId, ctx, userId);
  return "ok";
}

/** Creates a read-only viewer. Returns the password once; it is never stored in plain text. */
export async function createViewer(adminId: string, email: string, name: string, password: string | undefined, ctx: AuditCtx) {
  if (await queryOne("SELECT id FROM users WHERE email = $1", [email])) return { ok: false as const };
  const pw = password ?? randomBytes(9).toString("base64url");
  const id = newId();
  await exec("INSERT INTO users (id,email,name,password_hash,role,verified,email_verified,created_at) VALUES ($1,$2,$3,$4,'viewer',1,1,$5)", [
    id, email, name, await bcrypt.hash(pw, 11), Date.now(),
  ]);
  await audit("admin_create_viewer", adminId, ctx, id);
  return { ok: true as const, id, password: pw };
}

export type TeamMember = { id: string; name: string; email: string; role: Role; owner: boolean; scopes: string[]; suspended: boolean; createdAt: number; lastLogin: number | null };

export async function listTeam(): Promise<TeamMember[]> {
  const rows = await query(`${SELECT.replace("u.created_at,", "u.created_at,u.scopes,")} WHERE u.role IN ('admin','viewer') ORDER BY u.role, u.created_at`);
  return rows.map((r: any) => ({ ...map(r), owner: r.role === "admin" && r.scopes == null, scopes: r.role === "admin" ? (r.scopes == null ? [...SCOPES] : parseScopes(r.scopes)) : [] }));
}

/** Creates a staff admin (limited to the scopes given) or a read-only viewer. The password is returned once. */
export async function createTeamMember(ownerId: string, b: { email: string; name: string; kind: "staff" | "viewer"; scopes: Scope[] }, ctx: AuditCtx) {
  if (await queryOne("SELECT id FROM users WHERE email = $1", [b.email])) return { ok: false as const };
  const pw = randomBytes(9).toString("base64url");
  const id = newId();
  await exec("INSERT INTO users (id,email,name,password_hash,role,verified,email_verified,scopes,created_at) VALUES ($1,$2,$3,$4,$5,1,1,$6,$7)", [
    id, b.email, b.name, await bcrypt.hash(pw, 11), b.kind === "staff" ? "admin" : "viewer", b.kind === "staff" ? b.scopes.join(",") : null, Date.now(),
  ]);
  await audit(b.kind === "staff" ? "admin_create_staff" : "admin_create_viewer", ownerId, ctx, `${id} ${b.scopes.join(",")}`);
  return { ok: true as const, id, password: pw };
}

export async function setScopes(ownerId: string, userId: string, scopes: Scope[], ctx: AuditCtx): Promise<Res> {
  const row = await queryOne<{ role: Role; scopes: string | null }>("SELECT role, scopes FROM users WHERE id = $1", [userId]);
  if (!row) return "not_found";
  if (row.role !== "admin" || row.scopes == null) return "protected"; // only staff admins have editable scopes
  await exec("UPDATE users SET scopes = $1, token_version = token_version + 1 WHERE id = $2", [scopes.join(","), userId]); // sign out so the new permissions apply
  await audit("admin_set_scopes", ownerId, ctx, `${userId} ${scopes.join(",")}`);
  return "ok";
}
