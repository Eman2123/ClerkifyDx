import { useState } from "react";
import { api, type User } from "../api";

/** Scripted example for the hero. Nothing here calls the AI; it shows what a session feels like. */
const ASK = [
  { topic: "Duration", q: "How long has the fever lasted?", a: "Since Monday. Na four days now." },
  { topic: "Fits", q: "Any fits or shaking?", a: "No shaking. The body just dey hot." },
  { topic: "Feeding", q: "Is he feeding?", a: "E no gree chop since yesterday. Small water only e dey drink." },
  { topic: "Urine", q: "Is he passing urine normally?", a: "E dey pass small small. E don reduce." },
  { topic: "Mosquito net", q: "Does he sleep under a net?", a: "We get net, but e don tear." },
  { topic: "Immunisation", q: "Is his immunisation up to date?", a: "We never finish the card." },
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
        <section className="lp-row">
          <h2 className="lp-label">History</h2>
          <div>
            <h3 className="lp-h">Take the history, then see the gaps.</h3>
            <dl className="lp-steps">
              <div><dt>Pick a case</dt><dd>Eleven cases across paediatrics, obstetrics, surgery and internal medicine, from simple to complex.</dd></div>
              <div><dt>Ask in your own words</dt><dd>The patient answers only what you ask, in English or Pidgin, and does not name the diagnosis.</dd></div>
              <div><dt>Read the review</dt><dd>Strengths, questions you missed, red flags that slipped by, and how your reasoning held up.</dd></div>
            </dl>
            <p><button onClick={onSignup}>Start practising</button></p>
          </div>
        </section>

        <section className="lp-row">
          <h2 className="lp-label">Investigations</h2>
          <div>
            <h3 className="lp-h">Request tests and read the results.</h3>
            <p className="lp-p">Blood pressure, full blood count, blood glucose, urinalysis, malaria parasite test and lipid profile. Results are fixed teaching data written for each case, not generated by AI, and your review notes which tests you chose.</p>
            <table className="lp-table">
              <caption>Example: full blood count, child aged 4</caption>
              <thead><tr><th>Test</th><th>Result</th><th>Reference</th><th><span className="sr">Flag</span></th></tr></thead>
              <tbody>
                <tr><td>Haemoglobin</td><td>9.6 g/dL</td><td>11.5 to 13.5</td><td className="lo">Low</td></tr>
                <tr><td>White cells</td><td>13.1 ×10⁹/L</td><td>5.5 to 15.5</td><td>Normal</td></tr>
                <tr><td>Platelets</td><td>118 ×10⁹/L</td><td>150 to 400</td><td className="lo">Low</td></tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="lp-row">
          <h2 className="lp-label">Safety</h2>
          <div>
            <h3 className="lp-h">Emergencies are checked before the AI sees a word.</h3>
            <p className="lp-p">Every patient message passes a rule-based red-flag check first, so urgent guidance does not depend on a model or the network.</p>
            <ol className="lp-chain">
              <li><b>Patient sends a message</b>For example: chest pain and difficulty breathing.</li>
              <li className="stop"><b>Red-flag rules run</b>A match returns emergency guidance at once and blocks online consultation.</li>
              <li><b>The AI carries on</b>Only if nothing urgent is found. It asks about symptoms and nothing else.</li>
            </ol>
          </div>
        </section>

        <section className="lp-row">
          <h2 className="lp-label">Patients</h2>
          <div>
            <h3 className="lp-h">Patients describe. Doctors decide.</h3>
            <p className="lp-p">Intake asks one question at a time, with your consent first. The AI collects symptoms and passes them on. It does not explain causes, name conditions or suggest treatment. A doctor sees the summary only after accepting your request.</p>
            <p className="lp-states"><span className="tag requested">requested</span> <span className="tag accepted">accepted</span> <span className="tag completed">completed</span> <span className="tag declined">declined</span></p>
            <p><button className="secondary" onClick={onPatient}>Start intake</button></p>
          </div>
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
