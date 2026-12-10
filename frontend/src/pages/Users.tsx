import { useCallback, useEffect, useState } from "react";
import { api, apiUrl, type AdminUser } from "../api";
import { initials } from "../ui";

const ROLES = [["", "All roles"], ["student", "Students"], ["intern", "Intern doctors"], ["patient", "Patients"], ["doctor", "Doctors"], ["viewer", "Viewers"]] as const;
const when = (t: number | null) => (t ? new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "Never");

export default function Users() {
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const [rows, setRows] = useState<AdminUser[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  const load = useCallback((append = false) => {
    api.adminUsers({ q: q.trim() || undefined, role: role || undefined, offset: append ? rows?.length ?? 0 : 0 })
      .then((r) => { setRows((cur) => (append && cur ? [...cur, ...r.users] : r.users)); setTotal(r.total); setError(""); })
      .catch((e: Error) => setError(e.message));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, role, rows?.length]);
  useEffect(() => { const t = setTimeout(() => load(false), 250); return () => clearTimeout(t); /* eslint-disable-next-line */ }, [q, role]);

  async function act(u: AdminUser, kind: "suspend" | "unsuspend" | "signout") {
    const msg = kind === "suspend" ? `Suspend ${u.name}? They are signed out now and cannot log in until you reactivate them.`
      : kind === "signout" ? `Sign ${u.name} out of every device?` : "";
    if (msg && !window.confirm(msg)) return;
    setBusy(u.id); setError("");
    try {
      if (kind === "signout") await api.signOutUser(u.id); else await api.suspendUser(u.id, kind === "suspend");
      load(false);
    } catch (e) { setError((e as Error).message); } finally { setBusy(""); }
  }

  async function exportCsv() {
    setError("");
    try {
      const res = await fetch(apiUrl("/api/admin/users.csv"), { credentials: "include" });
      if (!res.ok) throw new Error("Export failed. Try again.");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(await res.blob());
      a.download = `clerkifydx-users-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click(); URL.revokeObjectURL(a.href);
    } catch (e) { setError((e as Error).message); }
  }

  return (
    <div className="dash">
      <div className="dash-head">
        <div><h1>Users</h1><p className="muted">Everyone who has signed up. Suspend an account to block it, or sign it out of every device.</p></div>
        <button className="secondary" onClick={exportCsv}>Export CSV</button>
      </div>

      <Viewers />

      <div className="adm-filters">
        <input type="search" placeholder="Search by name or email" aria-label="Search users" value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label="Filter by role" value={role} onChange={(e) => setRole(e.target.value)}>
          {ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <span className="muted">{rows ? `${total} ${total === 1 ? "user" : "users"}` : ""}</span>
      </div>
      {error && <p className="error" role="alert">{error}</p>}

      <div className="sheet">
        {rows === null ? <p className="pad muted">Loading users…</p> : rows.length === 0 ? <p className="pad muted">No users match this search.</p> : rows.map((u) => (
          <div key={u.id} className="row-line static adm-user">
            <span className="avatar" aria-hidden="true">{initials(u.name)}</span>
            <div className="grow">
              <b>{u.name}</b>
              <small>{u.email}</small>
            </div>
            <span className="adm-role">{u.role === "intern" ? "Intern doctor" : u.role}</span>
            <span className="adm-state">
              <i className={`dot ${u.suspended ? "st-declined" : !u.emailVerified ? "warn" : "st-completed"}`} aria-hidden="true" />
              {u.suspended ? "Suspended" : !u.emailVerified ? "Email not confirmed" : "Active"}
            </span>
            <span className="adm-last"><small>Last login</small>{when(u.lastLogin)}</span>
            <span className="adm-acts">
              {u.role === "admin" ? <small>Protected</small> : <>
                <button className="secondary" disabled={busy === u.id} onClick={() => act(u, u.suspended ? "unsuspend" : "suspend")}>{u.suspended ? "Reactivate" : "Suspend"}</button>
                <button className="secondary" disabled={busy === u.id} onClick={() => act(u, "signout")}>Sign out</button>
              </>}
            </span>
          </div>
        ))}
      </div>
      {rows && rows.length < total && <button className="secondary adm-more" onClick={() => load(true)}>Show more</button>}
    </div>
  );
}

/** Read-only partner or judge access. The password is shown once, here, and never stored in plain text. */
function Viewers() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [made, setMade] = useState<{ email: string; password: string } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  async function create(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    try { setMade(await api.createViewer({ name: name.trim(), email: email.trim() })); setName(""); setEmail(""); }
    catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  }
  const copy = async () => {
    if (!made) return;
    try { await navigator.clipboard.writeText(`Email: ${made.email}\nPassword: ${made.password}`); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* user can select the text */ }
  };

  return (
    <div className="sheet adm-viewers">
      <div className="adm-vhead">
        <div><b>Read-only access</b><small>Give a partner or judge a login that shows platform totals only. No personal data, no actions.</small></div>
        <button className="secondary" onClick={() => { setOpen((o) => !o); setMade(null); setError(""); }}>{open ? "Close" : "Add a viewer"}</button>
      </div>
      {open && !made && (
        <form className="adm-vform" onSubmit={create}>
          <input required minLength={2} placeholder="Full name" aria-label="Full name" value={name} onChange={(e) => setName(e.target.value)} />
          <input required type="email" placeholder="Email address" aria-label="Email address" value={email} onChange={(e) => setEmail(e.target.value)} />
          <button disabled={busy}>{busy ? "Creating…" : "Create viewer"}</button>
          {error && <p className="error" role="alert">{error}</p>}
        </form>
      )}
      {made && (
        <div className="adm-vdone" role="status">
          <p><b>Viewer created.</b> Copy these now. The password is not shown again.</p>
          <code>Email: {made.email}<br />Password: {made.password}</code>
          <button className="secondary" onClick={copy}>{copied ? "Copied" : "Copy login"}</button>
        </div>
      )}
    </div>
  );
}
