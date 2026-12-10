import { useEffect, useMemo, useState } from "react";
import { api, type PlatformStats } from "../api";

const TYPES = [
  { key: "students", label: "Medical students", c: "var(--brand)" },
  { key: "interns", label: "Intern doctors", c: "var(--cyan-d)" },
  { key: "patients", label: "Patients", c: "#2F9E78" },
  { key: "doctors", label: "Doctors", c: "#B7791F" },
] as const;

/** Platform totals. Shown to admins and to the read-only viewer role. Contains no personal data. */
export default function Overview({ viewerOnly = false }: { viewerOnly?: boolean }) {
  const [s, setS] = useState<PlatformStats | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { api.adminStats().then(setS).catch((e: Error) => setError(e.message)); }, []);

  // Fill every one of the last 14 days so quiet days show as empty bars instead of disappearing.
  const days = useMemo(() => {
    if (!s) return [];
    const map = new Map(s.daily.map((d) => [d.date, d.count]));
    return Array.from({ length: 14 }, (_, i) => {
      const dt = new Date(Date.now() - (13 - i) * 86_400_000);
      const key = dt.toISOString().slice(0, 10);
      return { key, day: dt.getUTCDate(), count: map.get(key) ?? 0, first: i === 0 || dt.getUTCDate() === 1, month: dt.toLocaleString("en", { month: "short", timeZone: "UTC" }) };
    });
  }, [s]);

  if (error) return <div className="dash"><p className="error" role="alert">{error}</p></div>;
  if (!s) return <div className="dash"><p className="muted">Loading totals…</p></div>;

  const total = s.users.total;
  const top = Math.max(4, ...days.map((d) => d.count));
  const ticks = [top, Math.round(top / 2), 0];
  const pct = (v: number) => (total ? Math.round((v / total) * 100) : 0);

  return (
    <div className="dash ov">
      <div className="dash-head">
        <div>
          <h1>Platform overview</h1>
          <p className="muted">{viewerOnly ? "Read-only view. Totals only, with no personal or clinical data." : "Totals across the whole platform."}</p>
        </div>
        {viewerOnly && <span className="ov-badge">Read-only</span>}
      </div>

      <div className="ov-top">
        <section className="ov-hero" aria-label="Total users">
          <span className="ov-lab">Total users</span>
          <b className="ov-big">{total}</b>
          <span className="ov-sub">{s.newLast7} joined in the last 7 days</span>
          <div className="ov-split" role="img" aria-label="Users by type">
            {total > 0 && TYPES.map((t) => s.users[t.key] > 0 && <i key={t.key} style={{ flex: s.users[t.key], background: t.c }} />)}
          </div>
        </section>
        <div className="ov-grid">
          <div className="ov-stat"><span>New in 30 days</span><b>{s.newLast30}</b></div>
          <div className="ov-stat"><span>Verified doctors</span><b>{s.doctorsVerified}</b></div>
          <div className="ov-stat"><span>Doctors waiting for review</span><b>{s.doctorsPending}</b></div>
          <div className="ov-stat"><span>Consultations</span><b>{s.consultations}</b></div>
        </div>
      </div>

      <div className="ov-cols">
        <section className="sheet" aria-labelledby="ov-h1">
          <h2 id="ov-h1">Sign-ups, last 14 days</h2>
          <div className="ov-chart" role="img" aria-label={`Daily sign-ups. ${s.newLast30} in the last 30 days.`}>
            <div className="ov-y">{ticks.map((t) => <span key={t}>{t}</span>)}</div>
            <div className="ov-plot">
              <div className="ov-lines"><i /><i /><i /></div>
              <div className="ov-bars">
                {days.map((d) => (
                  <div key={d.key} className="ov-col" title={`${d.month} ${d.day}: ${d.count}`}>
                    <div className="ov-bar" style={{ height: `${(d.count / top) * 100}%`, minHeight: d.count ? 4 : 0 }} />
                    <span className="ov-x">{d.first ? `${d.month} ${d.day}` : d.day}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          {s.newLast30 === 0 && <p className="ov-empty">No sign-ups yet. They appear here as people join.</p>}
        </section>

        <section className="sheet" aria-labelledby="ov-h2">
          <h2 id="ov-h2">Who is using it</h2>
          <div className="ov-types">
            {TYPES.map((t) => (
              <div key={t.key} className="ov-type">
                <span className="ov-sw" style={{ background: t.c }} aria-hidden="true" />
                <span className="ov-tl">{t.label}</span>
                <b>{s.users[t.key]}</b>
                <small>{pct(s.users[t.key])}%</small>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="sheet" aria-labelledby="ov-h3">
        <h2 id="ov-h3">Activity so far</h2>
        <div className="ov-act">
          <div><b>{s.simulations}</b><span>Simulation cases started</span></div>
          <div><b>{s.intakes}</b><span>Patient intakes completed or started</span></div>
          <div><b>{s.consultations}</b><span>Consultations requested</span></div>
        </div>
      </section>
    </div>
  );
}
