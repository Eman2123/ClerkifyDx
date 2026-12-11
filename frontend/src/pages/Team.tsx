import { useCallback, useEffect, useState } from "react";
import { api, type TeamMember } from "../api";
import { initials } from "../ui";

export const SCOPE_INFO: { key: string; label: string; hint: string }[] = [
  { key: "overview", label: "Platform overview", hint: "See totals and the sign-up chart" },
  { key: "doctors", label: "Doctor verification", hint: "Approve or reject doctors" },
  { key: "users", label: "Users", hint: "Search users, suspend them, sign them out" },
  { key: "feedback", label: "Feedback", hint: "Read and close user feedback" },
  { key: "announce", label: "Announcements", hint: "Post a notice to all users" },
  { key: "audit", label: "Activity log", hint: "See logins and admin actions" },
];

function Scopes({ value, onChange, disabled }: { value: string[]; onChange: (v: string[]) => void; disabled?: boolean }) {
  return (
    <div className="tm-scopes">
      {SCOPE_INFO.map((s) => (
        <label key={s.key} className="tm-scope">
          <input type="checkbox" disabled={disabled} checked={value.includes(s.key)} onChange={(e) => onChange(e.target.checked ? [...value, s.key] : value.filter((x) => x !== s.key))} />
          <span><b>{s.label}</b><small>{s.hint}</small></span>
        </label>
      ))}
    </div>
  );
}

export default function Team({ meId }: { meId: string }) {
  const [members, setMembers] = useState<TeamMember[] | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<"staff" | "viewer">("staff");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [scopes, setScopes] = useState<string[]>(["overview"]);
  const [busy, setBusy] = useState(false);
  const [made, setMade] = useState<{ email: string; password: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [edit, setEdit] = useState<{ id: string; scopes: string[] } | null>(null);

  const load = useCallback(() => { api.team().then((r) => setMembers(r.members)).catch((e: Error) => setError(e.message)); }, []);
  useEffect(load, [load]);

  async function create(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    try {
      setMade(await api.addTeamMember({ name: name.trim(), email: email.trim(), kind, scopes: kind === "staff" ? scopes : [] }));
      setName(""); setEmail(""); load();
    } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
  }
  async function saveScopes() {
    if (!edit) return;
    try { await api.setScopes(edit.id, edit.scopes); setEdit(null); load(); } catch (e) { setError((e as Error).message); }
  }
  async function suspend(m: TeamMember) {
    if (!m.suspended && !window.confirm(`Suspend ${m.name}? They are signed out now.`)) return;
    try { await api.suspendUser(m.id, !m.suspended); load(); } catch (e) { setError((e as Error).message); }
  }
  const copy = async () => {
    if (!made) return;
    try { await navigator.clipboard.writeText(`Email: ${made.email}\nPassword: ${made.password}`); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* select the text by hand */ }
  };

  return (
    <div className="dash">
      <div className="dash-head">
        <div><h1>Team and access</h1><p className="muted">Decide who can open what. Staff only see the pages you allow. Viewers see platform totals and nothing else.</p></div>
        <button onClick={() => { setOpen((o) => !o); setMade(null); setError(""); }}>{open ? "Close" : "Add a team member"}</button>
      </div>

      {open && (
        <div className="sheet tm-form">
          {made ? (
            <div className="adm-vdone" role="status">
              <p><b>Account created.</b> Send these to the person now. The password is not shown again, and they can change it after logging in.</p>
              <code>Email: {made.email}<br />Password: {made.password}</code>
              <div className="tm-row"><button className="secondary" onClick={copy}>{copied ? "Copied" : "Copy login"}</button><button className="secondary" onClick={() => setMade(null)}>Add another</button></div>
            </div>
          ) : (
            <form onSubmit={create}>
              <div className="ftabs" role="radiogroup" aria-label="Type of access">
                <button type="button" role="radio" aria-checked={kind === "staff"} className={kind === "staff" ? "on" : ""} onClick={() => setKind("staff")}>Staff (choose pages)</button>
                <button type="button" role="radio" aria-checked={kind === "viewer"} className={kind === "viewer" ? "on" : ""} onClick={() => setKind("viewer")}>Viewer (totals only)</button>
              </div>
              <div className="tm-fields">
                <input required minLength={2} placeholder="Full name" aria-label="Full name" value={name} onChange={(e) => setName(e.target.value)} />
                <input required type="email" placeholder="Email address" aria-label="Email address" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              {kind === "staff" && <><p className="tm-label">They can open</p><Scopes value={scopes} onChange={setScopes} /></>}
              {error && <p className="error" role="alert">{error}</p>}
              <button disabled={busy || (kind === "staff" && scopes.length === 0)}>{busy ? "Creating…" : "Create account"}</button>
            </form>
          )}
        </div>
      )}
      {!open && error && <p className="error" role="alert">{error}</p>}

      <div className="sheet">
        {members === null ? <p className="pad muted">Loading team…</p> : members.map((m) => (
          <div key={m.id} className="tm-member">
            <div className="row-line static adm-user">
              <span className="avatar" aria-hidden="true">{initials(m.name)}</span>
              <div className="grow"><b>{m.name}{m.id === meId ? " (you)" : ""}</b><small>{m.email}</small></div>
              <span className="adm-role">{m.owner ? "Owner" : m.role === "admin" ? "Staff" : "Viewer"}</span>
              <span className="adm-state"><i className={`dot ${m.suspended ? "st-declined" : "st-completed"}`} aria-hidden="true" />{m.suspended ? "Suspended" : "Active"}</span>
              <span className="adm-acts">
                {m.owner ? <small>Full access</small> : <>
                  {m.role === "admin" && <button className="secondary" onClick={() => setEdit(edit?.id === m.id ? null : { id: m.id, scopes: m.scopes })}>{edit?.id === m.id ? "Cancel" : "Permissions"}</button>}
                  <button className="secondary" onClick={() => suspend(m)}>{m.suspended ? "Reactivate" : "Suspend"}</button>
                </>}
              </span>
            </div>
            {!m.owner && m.role === "admin" && edit?.id !== m.id && <p className="tm-sum">Can open: {m.scopes.length ? m.scopes.map((s) => SCOPE_INFO.find((x) => x.key === s)?.label ?? s).join(", ") : "nothing"}</p>}
            {edit?.id === m.id && (
              <div className="tm-edit">
                <Scopes value={edit.scopes} onChange={(v) => setEdit({ id: m.id, scopes: v })} />
                <p className="muted tm-note">Saving signs this person out so the new permissions apply.</p>
                <button disabled={edit.scopes.length === 0} onClick={saveScopes}>Save permissions</button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
