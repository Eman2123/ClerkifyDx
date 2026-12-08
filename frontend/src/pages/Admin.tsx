import { useEffect, useMemo, useState } from "react";
import "./admin.css";
import { api, type PendingDoctor } from "../api";
import { initials } from "../ui";

type St = "pending" | "verified" | "rejected";
const TABS: { id: St; label: string; hint: string }[] = [
  { id: "pending", label: "Waiting for review", hint: "New sign-ups" },
  { id: "verified", label: "Verified", hint: "Listed to patients" },
  { id: "rejected", label: "Rejected", hint: "Not listed" },
];
type Data = Record<St, PendingDoctor[] | null>;

export default function Admin() {
  const [status, setStatus] = useState<St>("pending");
  const [data, setData] = useState<Data>({ pending: null, verified: null, rejected: null });
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [q, setQ] = useState("");

  // All three lists load together so each tab can show its count.
  const loadAll = () =>
    Promise.all(TABS.map((t) => api.adminDoctors(t.id).then((r) => [t.id, r.doctors] as const)))
      .then((es) => setData(Object.fromEntries(es) as Data))
      .catch((e: Error) => setError(e.message));
  useEffect(() => { loadAll(); }, []);

  async function review(id: string, approve: boolean) {
    setBusyId(id); setError("");
    try { await api.reviewDoctor(id, approve); await loadAll(); } catch (e) { setError((e as Error).message); }
    finally { setBusyId(""); }
  }

  const list = data[status];
  const shown = useMemo(() => {
    const k = q.trim().toLowerCase();
    if (!list || !k) return list;
    return list.filter((d) => [d.name, d.email, d.mdcn_number, d.specialty].some((v) => v?.toLowerCase().includes(k)));
  }, [list, q]);

  return (
    <div className="adm">
      <div className="adm-in">
        <header className="adm-head">
          <p className="adm-eyebrow">Administration</p>
          <h1>Doctor verification</h1>
          <p className="adm-lead">Only verified doctors are listed to patients. Check each MDCN number against the official register before you approve.</p>
        </header>

        <div className="adm-tabs" role="tablist" aria-label="Verification status">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={status === t.id} className={status === t.id ? "on" : ""} onClick={() => { setStatus(t.id); setQ(""); }}>
              <span className="n">{data[t.id] === null ? "·" : String(data[t.id]!.length).padStart(2, "0")}</span>
              <span className="l">{t.label}</span>
              <span className="h">{t.hint}</span>
            </button>
          ))}
        </div>

        <div className="adm-bar">
          <label className="adm-search">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>
            <span className="sr">Search doctors</span>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, MDCN, specialty" />
          </label>
          <span className="adm-count" aria-live="polite">{shown ? `${shown.length} ${shown.length === 1 ? "doctor" : "doctors"}` : ""}</span>
        </div>

        {error && <p className="adm-err" role="alert">{error}</p>}

        {list === null && !error && (
          <div className="adm-list" aria-busy="true">
            {[0, 1, 2].map((i) => <div key={i} className="adm-skel" style={{ animationDelay: `${i * 120}ms` }} />)}
          </div>
        )}

        {shown?.length === 0 && (
          <div className="adm-empty">
            <svg viewBox="0 0 64 72" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
              <path d="M32 4 56 13v21c0 17-10 28-24 34C18 62 8 51 8 34V13z" /><path d="M32 11 50 18v16c0 13-7 21-18 26-11-5-18-13-18-26V18z" opacity=".45" /><path d="m22 36 7 7 14-16" />
            </svg>
            <h3>{q ? "No match for that search" : status === "pending" ? "Nothing waiting for review" : `No ${status} doctors yet`}</h3>
            <p>{q ? "Try a different name or MDCN number." : status === "pending" ? "New doctor sign-ups will appear here." : "They will show up here after you review a request."}</p>
          </div>
        )}

        <div className="adm-list">
          {shown?.map((d, i) => (
            <article key={d.user_id} className="adm-row" style={{ animationDelay: `${Math.min(i, 8) * 60}ms` }}>
              <span className="adm-mono" aria-hidden="true">{initials(d.name)}</span>
              <div className="adm-who">
                <b>{d.name}</b>
                <span>{d.email}</span>
              </div>
              <dl className="adm-meta">
                <div><dt>Specialty</dt><dd>{d.specialty || "Not given"}</dd></div>
                <div><dt>MDCN number</dt><dd className="num">{d.mdcn_number}</dd></div>
              </dl>
              <div className="adm-act">
                {status !== "pending" && <span className={"adm-badge " + status}>{status === "verified" ? "Verified" : "Rejected"}</span>}
                {status !== "verified" && <button className="adm-go" disabled={busyId === d.user_id} onClick={() => review(d.user_id, true)}>Approve</button>}
                {status !== "rejected" && <button className="adm-no" disabled={busyId === d.user_id} onClick={() => review(d.user_id, false)}>{status === "verified" ? "Revoke" : "Reject"}</button>}
              </div>
              {d.bio && <p className="adm-bio">“{d.bio}”</p>}
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
