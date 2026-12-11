/** What a staff admin can open. The owner (the admin made from ADMIN_EMAIL) always has all of these plus team management. */
export const SCOPES = ["overview", "doctors", "users", "feedback", "announce", "audit"] as const;
export type Scope = (typeof SCOPES)[number];
export const isScope = (s: string): s is Scope => (SCOPES as readonly string[]).includes(s);
