import { useState } from "react";
import { api, type User } from "../api";
import { ConsultArt, HistoryArt, LabArt, ShieldArt } from "../art";

/** Scripted example for the hero. Nothing here calls the AI; it shows what a session feels like. */
const ASK = [
  { topic: "Duration", q: "How long has the fever lasted?", a: "Since Monday. Na four days now." },
  { topic: "Fits", q: "Any fits or shaking?", a: "No shaking. The body just dey hot." },
  { topic: "Feeding", q: "Is he feeding?", a: "E no gree chop since yesterday. Small water only e dey drink." },
  { topic: "Urine", q: "Is he passing urine normally?", a: "E dey pass small small. E don reduce." },
  { topic: "Mosquito net", q: "Does he sleep under a net?", a: "We get net, but e don tear." },
  { topic: "Immunisation", q: "Is his immunisation up to date?", a: "We never finish the card." },
];

type Row = [string, string, string, boolean];
const LABS: { id: string; label: string; note: string; rows: Row[] }[] = [
  { id: "bp", label: "Blood pressure", note: "Adult", rows: [["Systolic", "142 mmHg", "under 120", true], ["Diastolic", "90 mmHg", "under 80", true], ["Pulse", "88 per min", "60 to 100", false]] },
  { id: "fbc", label: "Full blood count", note: "Child aged 4", rows: [["Haemoglobin", "9.6 g/dL", "11.5 to 13.5", true], ["White cells", "13.1 ×10⁹/L", "5.5 to 15.5", false], ["Platelets", "118 ×10⁹/L", "150 to 400", true]] },
  { id: "glu", label: "Blood glucose", note: "Adult, random sample", rows: [["Glucose", "14.2 mmol/L", "4.0 to 7.8", true]] },
  { id: "uri", label: "Urinalysis", note: "Dipstick", rows: [["Protein", "2+", "negative", true], ["Glucose", "negative", "negative", false], ["Blood", "negative", "negative", false]] },
  { id: "mal", label: "Malaria parasite test", note: "Rapid test", rows: [["Parasites", "seen", "not seen", true]] },
  { id: "lip", label: "Lipid profile", note: "Adult", rows: [["Total cholesterol", "6.4 mmol/L", "under 5.2", true], ["LDL", "4.2 mmol/L", "under 3.0", true], ["HDL", "1.1 mmol/L", "over 1.0", false]] },
];

const SAFETY = [
  { msg: "I have chest pain and I cannot breathe.", red: true,
    out: "Red flag found. The patient sees emergency guidance straight away: go to the nearest hospital now. Online consultation is blocked, and the AI is not asked." },
  { msg: "I have had a headache for two days.", red: false,
    out: "No red flag. The intake continues with one question, for example: “Where exactly is the headache, and does anything make it better or worse?”" },
];

const FAQ = [
  { q: "Does the AI diagnose patients?", a: "No. In patient intake the AI only collects symptoms and hands them to a doctor, and any reply that names a cause or gives advice is blocked. The simulation is for education only." },
  { q: "Who can see my symptom summary?", a: "Only a verified doctor, and only after they accept your consultation request." },
  { q: "What happens in an emergency?", a: "Red-flag rules run first and return emergency guidance immediately. Online consultation is blocked for those cases." },
  { q: "Is this a medical device?", a: "No. ClerkifyDx is a prototype and is not clinically validated. In an emergency, go to the nearest hospital." },
];

const DEMOS = [
  { label: "Try as student", email: "student@clerkifydx.demo" },
  { label: "Try as patient", email: "patient@clerkifydx.demo" },
  { label: "Try as doctor", email: "doctor@clerkifydx.demo" },
];

export default function Landing({ demo, onAuth, onPatient, onSignup }: { demo: boolean; onAuth: (u: User) => void; onPatient: () => void; onSignup: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [asked, setAsked] = useState<number[]>([]);
  const [lab, setLab] = useState(1);
  const [safe, setSafe] = useState<number | null>(null);

  async function tryDemo(email: string) {
    setBusy(true); setError("");
    try { const r = await api.login(email, "Demo12345"); onAuth(r.user); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  const left = ASK.filter((_, i) => !asked.includes(i)).map((a) => a.topic.toLowerCase());

  return (
    <div className="lp">
      <section className="lp-hero">
        <div className="lp-in lp-hero-grid">
          <div>
            <h1><span className="hang">“</span>The body just dey hot since Monday, e no gree chop.”</h1>
            <p className="lp-by">The mother of a four-year-old. Paediatrics, simple case.</p>
            <p className="lp-lead">
              ClerkifyDx is where medical students practise taking that history from an AI patient, and see what they missed.
              Patients can describe symptoms in English or Nigerian Pidgin, and a verified doctor gets the summary.
            </p>
            <div className="lp-cta">
              {demo ? (
                <button className="big lp-primary" disabled={busy} onClick={() => tryDemo(DEMOS[0].email)}>Try the student demo</button>
              ) : (
                <button className="big lp-primary" onClick={onSignup}>Create a free account</button>
              )}
              <button className="big lp-ghost" onClick={onPatient}>Describe my symptoms</button>
            </div>
            {error && <p className="lp-err">{error}</p>}
          </div>

          <div className="lp-ask" aria-label="Try asking the patient's mother">
            <div className="lp-ask-h"><b>Ask the mother</b><span aria-live="polite">{asked.length} of {ASK.length} covered</span></div>
            <div className="lp-log">
              {asked.length === 0 && <p className="lp-hint">Pick a question. She only answers what you ask.</p>}
              {asked.map((i) => (
                <div className="lp-qa" key={i}><p className="q">{ASK[i].q}</p><p className="a">{ASK[i].a}</p></div>
              ))}
            </div>
            <div className="lp-qs">
              {ASK.map((a, i) => (
                <button key={a.q} disabled={asked.includes(i)} onClick={() => setAsked((s) => [...s, i])}>{a.q}</button>
              ))}
            </div>
            <p className="lp-gap" aria-live="polite">
              {left.length === 0 ? "Everything on this list is covered." : <>Not asked yet: {left.join(", ")}.</>}
            </p>
          </div>
        </div>
      </section>

      <div className="lp-in lp-body">
        <section className="lp-row has-art">
          <h2 className="lp-label">History</h2>
          <div className="lp-main">
            <h3 className="lp-h">Take the history, then see the gaps.</h3>
            <dl className="lp-steps">
              <div><dt>Pick a case</dt><dd>Eleven cases across paediatrics, obstetrics, surgery and internal medicine, from simple to complex.</dd></div>
              <div><dt>Ask in your own words</dt><dd>The patient answers only what you ask, in English or Pidgin, and does not name the diagnosis.</dd></div>
              <div><dt>Read the review</dt><dd>Strengths, questions you missed, red flags that slipped by, and how your reasoning held up.</dd></div>
            </dl>
            <p><button onClick={onSignup}>Start practising</button></p>
          </div>
          <div className="lp-art" aria-hidden="false"><HistoryArt /></div>
        </section>

        <section className="lp-row has-art">
          <h2 className="lp-label">Investigations</h2>
          <div className="lp-main">
            <h3 className="lp-h">Request tests and read the results.</h3>
            <p className="lp-p">Blood pressure, full blood count, blood glucose, urinalysis, malaria parasite test and lipid profile. Results are fixed teaching data written for each case, not generated by AI, and your review notes which tests you chose.</p>
            <div className="lp-tabs" role="tablist" aria-label="Choose a test">
              {LABS.map((l, i) => (
                <button key={l.id} role="tab" aria-selected={lab === i} className={lab === i ? "on" : ""} onClick={() => setLab(i)}>{l.label}</button>
              ))}
            </div>
            <table className="lp-table">
              <caption>Example result. {LABS[lab].note}.</caption>
              <thead><tr><th>Test</th><th>Result</th><th>Reference</th><th><span className="sr">Flag</span></th></tr></thead>
              <tbody>
                {LABS[lab].rows.map((r) => (
                  <tr key={r[0]}><td>{r[0]}</td><td>{r[1]}</td><td>{r[2]}</td><td className={r[3] ? "lo" : ""}>{r[3] ? "Abnormal" : "Normal"}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="lp-art" aria-hidden="false"><LabArt /></div>
        </section>

        <section className="lp-row has-art">
          <h2 className="lp-label">Safety</h2>
          <div className="lp-main">
            <h3 className="lp-h">Emergencies are checked before the AI sees a word.</h3>
            <p className="lp-p">Every patient message passes a rule-based red-flag check first, so urgent guidance does not depend on a model or the network.</p>
            <div className="lp-try">
              <p className="lp-try-h">Try a patient message</p>
              <div className="lp-try-btns">
                {SAFETY.map((s, i) => (
                  <button key={s.msg} className={safe === i ? "on" : ""} aria-pressed={safe === i} onClick={() => setSafe(i)}>“{s.msg}”</button>
                ))}
              </div>
              <div className={"lp-try-out" + (safe !== null && SAFETY[safe].red ? " red" : "")} aria-live="polite">
                {safe === null ? "Pick a message to see what the system does." : SAFETY[safe].out}
              </div>
            </div>
            <ol className="lp-chain">
              <li><b>Patient sends a message</b>For example: chest pain and difficulty breathing.</li>
              <li className="stop"><b>Red-flag rules run</b>A match returns emergency guidance at once and blocks online consultation.</li>
              <li><b>The AI carries on</b>Only if nothing urgent is found. It asks about symptoms and nothing else.</li>
            </ol>
          </div>
          <div className="lp-art" aria-hidden="false"><ShieldArt /></div>
        </section>

        <section className="lp-row has-art">
          <h2 className="lp-label">Patients</h2>
          <div className="lp-main">
            <h3 className="lp-h">Patients describe. Doctors decide.</h3>
            <p className="lp-p">Intake asks one question at a time, with your consent first. The AI collects symptoms and passes them on. It does not explain causes, name conditions or suggest treatment. A doctor sees the summary only after accepting your request.</p>
            <p className="lp-states"><span className="tag requested">requested</span> <span className="tag accepted">accepted</span> <span className="tag completed">completed</span> <span className="tag declined">declined</span></p>
            <p><button className="secondary" onClick={onPatient}>Start intake</button></p>
          </div>
          <div className="lp-art" aria-hidden="false"><ConsultArt /></div>
        </section>

        <section className="lp-row">
          <h2 className="lp-label">Questions</h2>
          <div className="lp-faq">
            {FAQ.map((f) => (<details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>))}
          </div>
        </section>
      </div>

      <section className="lp-close">
        <div className="lp-in">
          <h2>See it in under three minutes.</h2>
          <p>{demo ? "Use a shared demo account. There is no real patient data in it." : "Create an account, or start an intake without one."}</p>
          <div className="lp-cta">
            {demo ? DEMOS.map((d, i) => <button key={d.email} className={"big " + (i === 0 ? "lp-primary" : "lp-ghost")} disabled={busy} onClick={() => tryDemo(d.email)}>{d.label}</button>)
                  : <button className="big lp-primary" onClick={onSignup}>Create an account</button>}
          </div>
          <small>Prototype. Not a medical device and not clinically validated.</small>
        </div>
      </section>
    </div>
  );
}
