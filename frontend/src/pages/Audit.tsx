import { useEffect, useMemo, useState } from "react";
import { api, type AuditEvent } from "../api";

const LABEL: Record<string, [string, "ok" | "warn" | "bad"]> = {
  login: ["Logged in", "ok"], login_failed: ["Wrong password", "warn"], account_locked: ["Account locked after failed logins", "bad"],
  login_blocked_locked: ["Login blocked while locked", "warn"], login_blocked_suspended: ["Suspended user tried to log in", "warn"], login_unverified: ["Login before email confirmed", "warn"],
  register: ["Account created", "ok"], logout: ["Logged out", "ok"], account_delete: ["Account deleted by user", "warn"],
  doctor_review: ["Doctor reviewed", "ok"], admin_suspend: ["Admin suspended an account", "bad"], admin_unsuspend: ["Admin reactivated an account", "ok"],
  admin_signout: ["Admin signed a user out", "warn"], admin_create_viewer: ["Admin created a viewer", "ok"], admin_export_users: ["Admin exported users", "warn"],
};
const label = (e: string) => LABEL[e] ?? [e.replace(/_/g, " "), "ok" as const];

export default function Audit() {
  const [rows, setRows] = useState<AuditEvent[] | null>(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const load = () => api.adminAudit().then((r) => setRows(r.events)).catch((e: Error) => setError(e.message));
  useEffect(() => { load(); }, []);
  const shown = useMemo(() => {
    const k = q.trim().toLowerCase();
    return !rows || !k ? rows : rows.filter((r) => [r.user_email, r.event, label(r.event)[0], r.detail, r.ip].some((v) => v?.toLowerCase().includes(k)));
  }, [rows, q]);

  return (
    <div className="dash">
      <div className="dash-head">
        <div><h1>Activity log</h1><p className="muted">The latest 200 security events: logins, sign-ups and admin actions.</p></div>
        <button className="secondary" onClick={load}>Refresh</button>
      </div>
      <div className="adm-filters"><input type="search" placeholder="Search by email, event or IP" aria-label="Search activity" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="sheet">
        {shown === null ? <p className="pad muted">Loading activity…</p> : shown.length === 0 ? <p className="pad muted">No matching events.</p> : shown.map((r) => {
          const [text, tone] = label(r.event);
          return (
            <div key={r.id} className="row-line static">
              <i className={`dot ${tone === "bad" ? "st-declined" : tone === "warn" ? "warn" : "st-completed"}`} aria-hidden="true" />
              <div className="grow"><b>{text}</b><small>{r.user_email ?? "Unknown user"}{r.detail ? ` · ${r.detail}` : ""}</small></div>
              <small className="adm-ip">{r.ip ?? ""}</small>
              <small className="adm-when">{new Date(r.created_at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</small>
            </div>
          );
        })}
      </div>
    </div>
  );
}
