import { exec, query, queryOne } from "./db.js";
import { register } from "./auth.js";
import { profiles } from "./professional.js";

/** Demo accounts for local testing and public demos only. */
export const DEMO_PASSWORD = "Demo12345";
export const demoAccounts = [
  { email: "student@clerkifydx.demo", name: "Demo Student", role: "student" as const },
  { email: "intern@clerkifydx.demo", name: "Demo Intern", role: "intern" as const },
  { email: "patient@clerkifydx.demo", name: "Demo Patient", role: "patient" as const },
  { email: "doctor@clerkifydx.demo", name: "Dr Demo Paediatrician", role: "doctor" as const },
];

export async function seedDemo(log: (m: string) => void = () => {}): Promise<void> {
  for (const a of demoAccounts) {
    if (await queryOne("SELECT 1 AS x FROM users WHERE email = $1", [a.email])) { log(`exists   ${a.email}`); continue; }
    await register({ ...a, password: DEMO_PASSWORD }, {}, { emailVerified: true });
    log(`created  ${a.email}`);
  }
  const doc = await queryOne<{ id: string }>("SELECT id FROM users WHERE email = $1", ["doctor@clerkifydx.demo"]);
  if (doc && !(await profiles.get(doc.id))) {
    await profiles.upsert(doc.id, "MDCN-DEMO-0001", "Paediatrics", "Demo doctor for the walkthrough. Not a real clinician.");
    await profiles.review(doc.id, true);
    log("demo doctor marked verified");
  }
}

/** Removes the public demo accounts (known password) and everything attached to them. Used when demo mode is off in production. */
export async function removeDemo(log: (m: string) => void = () => {}): Promise<void> {
  const ids = (await query<{ id: string }>("SELECT id FROM users WHERE email = ANY($1) AND role <> 'admin'", [demoAccounts.map((a) => a.email)])).map((r) => r.id);
  if (!ids.length) return;
  await exec("DELETE FROM triage_sessions WHERE user_id = ANY($1)", [ids]);
  await exec("DELETE FROM users WHERE id = ANY($1)", [ids]);
  log(`removed ${ids.length} demo account(s)`);
}
