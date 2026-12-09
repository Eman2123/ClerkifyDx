import { useEffect, useState } from "react";
import { api, type PlatformStats } from "../api";

/** Platform totals. Shown to admins and to the read-only viewer role. Contains no personal data. */
export default function Overview({ viewerOnly = false }: { viewerOnly?: boolean }) {
  const [s, setS] = useState<PlatformStats | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { api.adminStats().then(setS).catch((e: Error) => setError(e.message)); }, []);

  if (error) return <div className="dash"><p className="error" role="alert">{error}</p></div>;
  if (!s) return <div className="dash"><p className="muted">Loading totals…</p></div>;
  const peak = Math.max(1, ...s.daily.map((d) => d.count));
  const mix: [string, number][] = [["Students", s.users.students], ["Intern doctors", s.users.interns], ["Patients", s.users.patients], ["Doctors", s.users.doctors]];
  return (
    <div className="dash">
      <div className="dash-head">
        <div>
          <h1>Platform overview</h1>
          <p className="muted">{viewerOnly ? "Read-only totals. No personal or clinical data is shown here." : "Totals across the whole platform."}</p>
        </div>
      </div>
      <div className="band">
        <div><b className="num">{s.users.total}</b><span>Total users</span></div>
        <div><b className="num">{s.newLast7}</b><span>New in 7 days</span></div>
        <div><b className="num">{s.newLast30}</b><span>New in 30 days</span></div>
        <div><b className="num">{s.doctorsVerified}</b><span>Verified doctors</span></div>
        <div><b className="num">{s.doctorsPending}</b><span>Doctors waiting</span></div>
      </div>
      <div className="band">
        <div><b className="num">{s.simulations}</b><span>Simulation cases started</span></div>
        <div><b className="num">{s.intakes}</b><span>Patient intakes</span></div>
        <div><b className="num">{s.consultations}</b><span>Consultations</span></div>
      </div>
      <div className="sheet">
        <h2>Users by type</h2>
        {mix.map(([l, v]) => (
          <div className="row-line" key={l}>
            <span style={{ flex: 1 }}>{l}</span>
            <div style={{ flex: 2, height: 8, borderRadius: 4, background: "var(--soft)", overflow: "hidden" }}>
              <div style={{ width: `${s.users.total ? (v / s.users.total) * 100 : 0}%`, height: "100%", background: "var(--brand)" }} />
            </div>
            <b style={{ width: 40, textAlign: "right" }}>{v}</b>
          </div>
        ))}
      </div>
      <div className="sheet">
        <h2>Sign-ups, last 14 days</h2>
        {s.daily.length === 0 ? <p className="muted">No sign-ups in this period yet.</p> : (
          <div role="img" aria-label="Daily sign-ups" style={{ display: "flex", alignItems: "flex-end", gap: 6, height: 120, paddingTop: 8 }}>
            {s.daily.map((d) => (
              <div key={d.date} title={`${d.date}: ${d.count}`} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, justifyContent: "flex-end", height: "100%" }}>
                <span style={{ fontSize: 11, fontWeight: 700 }}>{d.count}</span>
                <div style={{ width: "100%", height: `${(d.count / peak) * 80}%`, minHeight: 3, background: "var(--brand)", borderRadius: 2 }} />
                <span style={{ fontSize: 10, color: "var(--muted)" }}>{d.date.slice(8)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
