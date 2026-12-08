import { useEffect, useRef, useState } from "react";
import { api, type User } from "../api";
import { gsap, ScrollTrigger, prefersReduced } from "../motion";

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
  const root = useRef<HTMLDivElement>(null);

  /** Scroll and intro animations. Everything is a "from" tween, so with no JS or reduced motion the page is simply static. */
  useEffect(() => {
    if (prefersReduced() || !root.current) return;
    const ctx = gsap.context(() => {
      const q = gsap.utils.selector(root);
      const once = (trigger: Element | string, start = "top 82%") => ({ trigger, start, once: true });

      // hero intro
      gsap.timeline({ defaults: { ease: "power3.out" } })
        .from(q(".lp-eyebrow"), { y: 14, opacity: 0, duration: 0.5 })
        .from(q(".lp-hero h1"), { y: 36, opacity: 0, duration: 0.8 }, "-=0.3")
        .from(q(".lp-hero .lp-by, .lp-hero .lp-lead, .lp-hero .lp-cta"), { y: 20, opacity: 0, duration: 0.6, stagger: 0.1 }, "-=0.5")
        .from(q(".lp-hero .sheet"), { y: 60, rotate: 2.5, opacity: 0, duration: 0.9, ease: "back.out(1.3)" }, 0.25)
        .from(q(".lp-note"), { opacity: 0, rotate: -14, scale: 0.8, duration: 0.5 }, "-=0.2")
        .from(q(".sheet-rows li"), { opacity: 0, x: 14, duration: 0.4, stagger: 0.06 }, "-=0.5");

      // hero sheet drifts slower than the text while scrolling away
      gsap.to(q(".lp-sheetwrap"), { yPercent: -7, ease: "none", scrollTrigger: { trigger: ".lp-hero", start: "top top", end: "bottom top", scrub: true } });

      // facts strip
      gsap.from(q(".lp-facts > div"), { y: 24, opacity: 0, duration: 0.6, stagger: 0.1, ease: "power2.out", scrollTrigger: once(".lp-facts", "top 92%") });

      // each numbered section
      q(".lp-row").forEach((row: Element) => {
        const num = row.querySelector(".lp-no");
        const label = row.querySelector(".lp-label");
        const body = row.querySelector(".lp-main, .lp-faq");
        const tl = gsap.timeline({ defaults: { ease: "power3.out" }, scrollTrigger: once(row) });
        if (num) tl.from(num, { yPercent: 60, opacity: 0, duration: 0.7 });
        if (label) tl.from(label, { opacity: 0, x: -12, duration: 0.5 }, "-=0.4");
        if (body) tl.from(Array.from(body.children), { y: 34, opacity: 0, duration: 0.7, stagger: 0.12 }, 0.05);
        if (num) gsap.to(num, { y: -26, ease: "none", scrollTrigger: { trigger: row, start: "top bottom", end: "bottom top", scrub: true } });
      });

      // step list, safety chain and review lines
      gsap.from(q(".lp-steps > div"), { opacity: 0, x: -24, duration: 0.55, stagger: 0.14, ease: "power2.out", scrollTrigger: once(".lp-steps", "top 80%") });
      gsap.from(q(".review dl > div"), { opacity: 0, y: 16, duration: 0.5, stagger: 0.18, ease: "power2.out", scrollTrigger: once(".review", "top 75%") });
      gsap.from(q(".lp-chain li"), { opacity: 0, y: 28, duration: 0.6, stagger: 0.18, ease: "power2.out", scrollTrigger: once(".lp-chain", "top 85%") });
      gsap.from(q(".lp-faq details"), { opacity: 0, y: 18, duration: 0.5, stagger: 0.09, ease: "power2.out", scrollTrigger: once(".lp-faq", "top 85%") });

      // closing band
      gsap.from(q(".lp-close h2, .lp-close p, .lp-close .lp-cta, .lp-close small"), { y: 36, opacity: 0, duration: 0.7, stagger: 0.12, ease: "power3.out", scrollTrigger: once(".lp-close", "top 78%") });

      // reading progress line
      gsap.to(q(".lp-progress"), { scaleX: 1, ease: "none", scrollTrigger: { trigger: document.body, start: "top top", end: "bottom bottom", scrub: 0.3 } });
    }, root);

    const refresh = () => ScrollTrigger.refresh();
    document.fonts?.ready.then(refresh).catch(() => {});
    return () => ctx.revert();
  }, []);

  const left = ASK.filter((_, i) => !asked.includes(i)).map((a) => a.topic.toLowerCase());

  return (
    <div className="lp" ref={root}>
      <div className="lp-progress" aria-hidden="true" />
      <section className="lp-hero">
        <div className="lp-in">
          <div className="lp-hero-grid">
            <div>
              <p className="lp-eyebrow">History-taking practice · English and Nigerian Pidgin</p>
              <h1><span className="hang">“</span>The body just dey hot since Monday, <mark>e no gree chop</mark>.”</h1>
              <p className="lp-by">The mother of a four-year-old · Paediatrics, simple case</p>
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

            <div className="lp-sheetwrap">
              <p className="lp-note" aria-hidden="true">
                <span>go on, ask her</span>
                <svg viewBox="0 0 48 30" width="48" height="30" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6c14-5 30-2 38 16" /><path d="M33 20l8 3 2-9" /></svg>
              </p>
              <div className="sheet" role="group" aria-label="Clerking sheet for the patient's mother. Choose a question to fill in a line.">
                <div className="sheet-head">
                  <b>Clerking sheet</b>
                  <span aria-live="polite">{asked.length} of {ASK.length} covered</span>
                </div>
                <dl className="sheet-id">
                  <div><dt>Patient</dt><dd>Child, 4 years</dd></div>
                  <div><dt>Informant</dt><dd>Mother</dd></div>
                  <div><dt>Unit</dt><dd>Paediatrics</dd></div>
                </dl>
                <p className="sheet-hint">Choose a line to ask. She only answers what you ask.</p>
                <ul className="sheet-rows">
                  {ASK.map((a, i) => {
                    const done = asked.includes(i);
                    return (
                      <li key={a.q}>
                        <span className="lbl">{a.topic}</span>
                        {done ? (
                          <div className="fill"><p className="sq">{a.q}</p><p className="ink">{a.a}</p></div>
                        ) : (
                          <button type="button" className="ask" onClick={() => setAsked((s) => [...s, i])}>
                            <span>{a.q}</span><i>Ask</i>
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
                <p className="sheet-foot" aria-live="polite">
                  {left.length === 0 ? "Everything on this list is covered." : <>Not asked yet: <span className="gap">{left.join(", ")}</span></>}
                </p>
              </div>
            </div>
          </div>

          <dl className="lp-facts">
            <div><dt>Cases</dt><dd>11</dd></div>
            <div><dt>Simulated tests</dt><dd>6</dd></div>
            <div><dt>Languages</dt><dd>English, Pidgin</dd></div>
            <div><dt>Emergencies</dt><dd>Checked before the AI</dd></div>
          </dl>
        </div>
      </section>

      <div className="lp-in lp-body">
        <section className="lp-row">
          <header className="lp-side"><span className="lp-no">01</span><h2 className="lp-label">History</h2></header>
          <div className="lp-main lp-split">
            <div>
              <h3 className="lp-h">Take the history, then see the gaps.</h3>
              <dl className="lp-steps">
                <div><dt>Pick a case</dt><dd>Eleven cases across paediatrics, obstetrics, surgery and internal medicine, from simple to complex.</dd></div>
                <div><dt>Ask in your own words</dt><dd>The patient answers only what you ask, in English or Pidgin, and does not name the diagnosis.</dd></div>
                <div><dt>Read the review</dt><dd>Strengths, questions you missed, red flags that slipped by, and how your reasoning held up.</dd></div>
              </dl>
              <p><button onClick={onSignup}>Start practising</button></p>
            </div>
            <aside className="sheet review" aria-label="Example review, written for this page">
              <div className="sheet-head"><b>Example review</b><span>Fever in a child</span></div>
              <dl>
                <div className="good"><dt>Strengths</dt><dd>Asked about duration and fits early.</dd></div>
                <div><dt>Missed</dt><dd><b>Immunisation:</b> vaccine gaps change which causes are likely.</dd></div>
                <div className="bad"><dt>Red flag</dt><dd><b>Urine output</b> with fever in a child was never asked about.</dd></div>
                <div><dt>Reasoning</dt><dd>The working diagnosis fits the history, but no alternatives were listed.</dd></div>
              </dl>
              <p className="sheet-foot">Example only. Not from a real student.</p>
            </aside>
          </div>
        </section>

        <section className="lp-row">
          <header className="lp-side"><span className="lp-no">02</span><h2 className="lp-label">Investigations</h2></header>
          <div className="lp-main">
            <h3 className="lp-h">Request tests and read the results.</h3>
            <p className="lp-p">Blood pressure, full blood count, blood glucose, urinalysis, malaria parasite test and lipid profile. Results are fixed teaching data written for each case, not generated by AI, and your review notes which tests you chose.</p>
            <div className="lp-tabs" role="tablist" aria-label="Choose a test">
              {LABS.map((l, i) => (
                <button key={l.id} role="tab" aria-selected={lab === i} className={lab === i ? "on" : ""} onClick={() => setLab(i)}>{l.label}</button>
              ))}
            </div>
            <div className="sheet slip">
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
          </div>
        </section>

        <section className="lp-row">
          <header className="lp-side"><span className="lp-no">03</span><h2 className="lp-label">Safety</h2></header>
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
        </section>

        <section className="lp-row">
          <header className="lp-side"><span className="lp-no">04</span><h2 className="lp-label">Patients</h2></header>
          <div className="lp-main">
            <h3 className="lp-h">Patients describe. Doctors decide.</h3>
            <p className="lp-p">Intake asks one question at a time, with your consent first. The AI collects symptoms and passes them on. It does not explain causes, name conditions or suggest treatment. A doctor sees the summary only after accepting your request.</p>
            <p className="lp-states"><span className="tag requested">requested</span> <span className="tag accepted">accepted</span> <span className="tag completed">completed</span> <span className="tag declined">declined</span></p>
            <p><button className="secondary" onClick={onPatient}>Start intake</button></p>
          </div>
        </section>

        <section className="lp-row">
          <header className="lp-side"><span className="lp-no">05</span><h2 className="lp-label">Questions</h2></header>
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
