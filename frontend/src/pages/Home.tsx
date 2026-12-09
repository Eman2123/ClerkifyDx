import { useEffect, useState } from "react";
import { api, type CaseSummary, type Consultation, type LearningHistory, type User } from "../api";
import { Icon } from "../icons";

function greeting(name: string) {
  const h = new Date().getHours();
  return `${h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"}, ${name.split(" ")[0]}`;
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const today = () => new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
const ago = (t: number) => {
  const m = Math.max(1, Math.round((Date.now() - t) / 60000));
  if (m < 60) return `${m} min ago`;
  if (m < 1440) return `${Math.round(m / 60)} h ago`;
  return `${Math.round(m / 1440)} d ago`;
};

function Band({ items }: { items: { n: string | number; l: string }[] }) {
  return (
    <div className="band" role="list">
      {items.map((i) => (
        <div key={i.l} role="listitem"><b>{i.n}</b><span>{i.l}</span></div>
      ))}
    </div>
  );
}

export function StudentHome({ user, go }: { user: User; go: (t: "student" | "history" | "patient") => void }) {
  const [h, setH] = useState<LearningHistory | null>(null);
  const [cases, setCases] = useState<CaseSummary[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    api.learning().then(setH).catch((e: Error) => setError(e.message));
    api.cases().then((d) => setCases(d.cases)).catch(() => { /* suggestions are optional */ });
  }, []);

  const started = h?.totals.started ?? 0;
  const done = h?.totals.completed ?? 0;
  const open = h?.sessions.filter((s) => !s.submitted) ?? [];
  const seen = new Set(h?.sessions.map((s) => s.title));
  const next = cases.filter((c) => !seen.has(c.title)).slice(0, 4);
  const maxGap = Math.max(1, ...(h?.recurringOmissions.map((o) => o.count) ?? [1]));

  return (
    <section className="dash">
      <header className="dash-head">
        <div><p className="dash-date">{today()}</p><h1>{greeting(user.name)}</h1></div>
        <button className="cta-go" onClick={() => go("student")}><Icon name="plus" size={18} />Start a case</button>
      </header>
      {error && <p className="error">{error}</p>}
      <Band items={[
        { n: started, l: "cases started" },
        { n: done, l: "reviewed with feedback" },
        { n: started ? `${Math.round((done / started) * 100)}%` : "0%", l: "completion rate" },
        { n: h?.recurringOmissions.length ?? 0, l: "recurring gaps" },
      ]} />

      <div className="dash-cols">
        <div className="dash-main">
          <div className="sheet">
            <h2>Waiting for you</h2>
            {open.length === 0 && <p className="muted pad">Nothing unfinished. Pick a case below to take a history.</p>}
            {open.map((s) => (
              <button key={s.id} className="row-line" onClick={() => go("student")}>
                <span className="dot warn" aria-hidden="true" />
                <span className="grow"><b>{s.title}</b><small>{s.department} · started {ago(s.createdAt)}</small></span>
                <span className="act">Continue<Icon name="arrow" size={16} /></span>
              </button>
            ))}
          </div>

          <div className="sheet">
            <h2>Cases to try next</h2>
            {next.length === 0 && <p className="muted pad">You have opened every case. Review your gaps to choose what to repeat.</p>}
            {next.map((c) => (
              <button key={c.id} className="row-line" onClick={() => go("student")}>
                <span className={`dot lvl-${c.difficulty}`} aria-hidden="true" />
                <span className="grow"><b>{c.title}</b><small>{c.department} · {cap(c.difficulty)}</small></span>
                <span className="act">Open<Icon name="arrow" size={16} /></span>
              </button>
            ))}
          </div>
        </div>

        <aside className="dash-side">
          <div className="sheet">
            <h2>Gaps to work on</h2>
            {(h?.recurringOmissions.length ?? 0) === 0 && <p className="muted pad">After a few cases, the questions you skip most often show up here.</p>}
            {h?.recurringOmissions.slice(0, 5).map((o) => (
              <div key={o.item} className="gap">
                <div><span>{o.item}</span><b>{o.count}x</b></div>
                <i style={{ width: `${(o.count / maxGap) * 100}%` }} />
              </div>
            ))}
            <button className="link" onClick={() => go("history")}>See all past cases</button>
          </div>
          <div className="sheet note">
            <h2>Remember</h2>
            <p>Results are teaching data, not a measure of clinical competence. Ask your tutor to review your clerking.</p>
          </div>
        </aside>
      </div>
    </section>
  );
}

const STATUS: Record<string, string> = { requested: "Waiting for a doctor", accepted: "Accepted", completed: "Completed", declined: "Declined", cancelled: "Cancelled" };

export function PatientHome({ user, go }: { user: User; go: (t: "patient" | "consults") => void }) {
  const [list, setList] = useState<Consultation[] | null>(null);
  const [saved, setSaved] = useState(0);
  useEffect(() => {
    api.consultations().then((r) => setList(r.consultations)).catch(() => setList([]));
    api.records().then((r) => setSaved(r.records.length)).catch(() => { /* optional */ });
  }, []);
  const c = (s: string) => list?.filter((x) => x.status === s).length ?? 0;

  return (
    <section className="dash">
      <header className="dash-head">
        <div><p className="dash-date">{today()}</p><h1>{greeting(user.name)}</h1></div>
        <button className="cta-go" onClick={() => go("patient")}><Icon name="plus" size={18} />New intake</button>
      </header>
      <Band items={[
        { n: saved, l: "saved summaries" },
        { n: c("requested"), l: "waiting for a doctor" },
        { n: c("accepted"), l: "with a doctor" },
        { n: c("completed"), l: "completed" },
      ]} />

      <div className="alert-line" role="note">
        <b>Emergency?</b> Chest pain, trouble breathing, heavy bleeding, a seizure or loss of consciousness: go to the nearest hospital or call emergency services now. Do not use this app.
      </div>

      <div className="dash-cols">
        <div className="dash-main">
          <div className="sheet">
            <h2>Your consultations</h2>
            {list === null && <p className="muted pad">Loading...</p>}
            {list?.length === 0 && <p className="muted pad">None yet. Finish an intake, then choose a verified doctor to share your summary with.</p>}
            {list?.map((x) => (
              <button key={x.id} className="row-line" onClick={() => go("consults")}>
                <span className={`dot st-${x.status}`} aria-hidden="true" />
                <span className="grow"><b>{x.doctorName ?? "Doctor"}{x.specialty ? `, ${x.specialty}` : ""}</b><small>{x.reason || "No reason given"} · {ago(x.createdAt)}</small></span>
                <span className="act">{STATUS[x.status] ?? x.status}</span>
              </button>
            ))}
          </div>
        </div>
        <aside className="dash-side">
          <div className="sheet">
            <h2>How a visit works</h2>
            <ol className="how">
              <li>Describe what is wrong in your own words.</li>
              <li>Answer one question at a time.</li>
              <li>Review the summary, then choose whether to share it with a doctor.</li>
            </ol>
            <button className="cta-go full" onClick={() => go("patient")}>Start intake</button>
          </div>
          <div className="sheet note">
            <h2>Your privacy</h2>
            <p>A doctor sees your summary only if you choose to share it and they accept your request.</p>
          </div>
        </aside>
      </div>
    </section>
  );
}
