import { useEffect, useState } from "react";
import { api, type LearningHistory } from "../api";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default function History() {
  const [h, setH] = useState<LearningHistory | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api.learning().then(setH).catch((e: Error) => setError(e.message));
  }, []);

  if (error) return <p className="error">{error}</p>;
  if (!h) return <p className="muted">Loading...</p>;
  const maxGap = Math.max(1, ...h.recurringOmissions.map((o) => o.count));

  return (
    <section className="dash">
      <header className="dash-head"><div><p className="dash-date">Teaching ward</p><h1>My learning</h1></div></header>
      <div className="band" role="list">
        <div role="listitem"><b>{h.totals.started}</b><span>cases started</span></div>
        <div role="listitem"><b>{h.totals.completed}</b><span>reviewed with feedback</span></div>
        <div role="listitem"><b>{h.recurringOmissions.length}</b><span>recurring gaps</span></div>
      </div>
      <div className="dash-cols">
        <div className="sheet">
          <h2>Past cases</h2>
          {h.sessions.length === 0 && <p className="muted pad">No cases yet. Start one from the Simulation page.</p>}
          {h.sessions.map((s) => (
            <div key={s.id} className="row-line static">
              <span className={`dot ${s.submitted ? "st-completed" : "warn"}`} aria-hidden="true" />
              <span className="grow">
                <b>{s.title}</b>
                <small>{s.department}{s.difficulty ? ` · ${cap(s.difficulty)}` : ""} · {new Date(s.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</small>
              </span>
              <span className="act">{s.submitted ? `Reviewed${s.diagnosisAssessment ? `, ${s.diagnosisAssessment.replace(/_/g, " ")}` : ""}` : "Not submitted"}</span>
            </div>
          ))}
        </div>
        <aside className="dash-side">
          <div className="sheet">
            <h2>Things you often miss</h2>
            {h.recurringOmissions.length === 0 && <p className="muted pad">Nothing repeats yet.</p>}
            {h.recurringOmissions.map((o) => (
              <div key={o.item} className="gap"><div><span>{o.item}</span><b>{o.count}x</b></div><i style={{ width: `${(o.count / maxGap) * 100}%` }} /></div>
            ))}
            <div style={{ height: 10 }} />
          </div>
          <div className="sheet note"><p>Progress here is educational information, not an assessment of clinical competence.</p></div>
        </aside>
      </div>
    </section>
  );
}
