import { useEffect, useMemo, useRef, useState } from "react";
import "./landing.css";
import { api, type User } from "../api";
import { Logo } from "../ui";

/** Scripted example for the hero. Nothing here calls the AI; it shows what a session feels like. */
const ASK = [
  { topic: "Duration", q: "How long has the fever lasted?", a: "Since Monday. Na four days now." },
  { topic: "Fits", q: "Any fits or shaking?", a: "No shaking. The body just dey hot." },
  { topic: "Feeding", q: "Is he feeding?", a: "E no gree chop since yesterday. Small water only e dey drink." },
  { topic: "Urine", q: "Is he passing urine normally?", a: "E dey pass small small. E don reduce." },
  { topic: "Mosquito net", q: "Does he sleep under a net?", a: "We get net, but e don tear." },
  { topic: "Immunisation", q: "Is his immunisation up to date?", a: "We never finish the card." },
];

/** Real questions from the ward, in the two ways a patient might hear them. */
const PHRASES = [
  "Wetin dey worry you?", "What brought you in today?", "How long e don start?", "Any fits or shaking?",
  "E dey pass urine well?", "Is he feeding?", "Where exactly e dey pain you?", "Does anything make it worse?",
];

const ORGS = [
  { id: "school", name: "Medical schools", line: "More clerking practice than the timetable allows.", who: "Students and tutors", demo: 0,
    points: ["Thirteen cases across four departments, from simple to complex.", "Every student meets the same case and the same fixed test results, so work is comparable.", "A structured review after each session, ready for self-study between rotations."] },
  { id: "hospital", name: "Teaching hospitals", line: "Rehearse the history before the ward round.", who: "Interns and house officers", demo: 0,
    points: ["Trainees practise histories on common presentations in a safe setting.", "Reviews flag red flags that were missed, not only the final diagnosis.", "Image cases let trainees describe a chest X-ray or a rash before committing to an answer."] },
  { id: "clinic", name: "Clinics and primary care", line: "A clear summary in front of the doctor before the consultation.", who: "Doctors and patients", demo: 2,
    points: ["Patients describe symptoms in English or Pidgin, one question at a time.", "The doctor reads a structured summary only after accepting the request.", "Emergency wording is checked first and never waits for the AI."] },
  { id: "people", name: "Individual learners", line: "Practise, or describe symptoms, on your own time.", who: "Learners and patients", demo: 1,
    points: ["Create a free account and work through cases at your own pace.", "Switch the whole app between English and Nigerian Pidgin.", "Start a symptom intake without an account when you need one."] },
];

type Row = [string, string, string, boolean];

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const PIDGIN = {
  en: { q: "Which part of your body is hurting, and when did it start?", a: "My stomach, since last night.", c: "I understand and consent to my information being processed for this purpose." },
  pcm: { q: "Which part of your body dey pain you, and when e start?", a: "My belly, since last night.", c: "I don understand and I gree make dem use my information for this thing." },
};

/** Adds the scroll effects: reveal on entry, a progress bar, and values for parallax. Respects reduced motion. */
function useScrollFx(root: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const el = root.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.classList.add("fx");
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    el.querySelectorAll("[data-r]").forEach((n) => io.observe(n));
    // The hero is the first thing seen, so it plays on load instead of waiting to scroll into view.
    const t = window.setTimeout(() => el.querySelectorAll(".lp-hero [data-r]").forEach((n) => n.classList.add("in")), 60);
    let raf = 0;
    const update = () => {
      raf = 0;
      const d = document.documentElement;
      el.style.setProperty("--sp", String(d.scrollTop / Math.max(1, d.scrollHeight - d.clientHeight)));
      el.style.setProperty("--sy", String(d.scrollTop));
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    window.addEventListener("scroll", onScroll, { passive: true });
    update();
    return () => { window.clearTimeout(t); io.disconnect(); window.removeEventListener("scroll", onScroll); if (raf) cancelAnimationFrame(raf); el.classList.remove("fx"); };
  }, [root]);
}

/** A stained blood smear as seen down the microscope: eosin pink cells, hematoxylin purple nuclei. */
function MicroField() {
  const cells = useMemo(() => {
    let s = 11;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    return Array.from({ length: 64 }, (_, i) => ({ x: 14 + r() * 292, y: 14 + r() * 292, r: 8 + r() * 14, w: i % 4 === 0 }));
  }, []);
  return (
    <svg viewBox="0 0 320 320" role="img" aria-label="A stained blood smear under the microscope">
      <defs><clipPath id="mf"><circle cx="160" cy="160" r="152" /></clipPath></defs>
      <circle cx="160" cy="160" r="158" fill="var(--eosin)" />
      <g clipPath="url(#mf)">
        {cells.map((c, i) => c.w ? (
          <g key={i}>
            <circle cx={c.x} cy={c.y} r={c.r * 1.15} fill="#EE86A2" opacity=".55" />
            <circle cx={c.x + 1} cy={c.y} r={c.r * .62} fill="#3A1F96" />
          </g>
        ) : (
          <g key={i}>
            <circle cx={c.x} cy={c.y} r={c.r} fill="#EE86A2" opacity=".8" />
            <circle cx={c.x} cy={c.y} r={c.r * .42} fill="var(--eosin)" />
          </g>
        ))}
      </g>
      <circle cx="160" cy="160" r="157" fill="none" stroke="var(--hema)" strokeWidth="6" />
    </svg>
  );
}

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
  { q: "Is this a medical device?", a: "No. ClerkifyDx is educational software and does not diagnose or treat. Its emergency rules are a safety net, not a replacement for care. In an emergency, go to the nearest hospital." },
];

const DEMOS = [
  { label: "Try as student", email: "student@clerkifydx.demo" },
  { label: "Try as patient", email: "patient@clerkifydx.demo" },
  { label: "Try as doctor", email: "doctor@clerkifydx.demo" },
];

const dly = (n: number) => ({ "--d": n }) as React.CSSProperties;

export default function Landing({ demo, onAuth, onPatient, onSignup }: { demo: boolean; onAuth: (u: User) => void; onPatient: () => void; onSignup: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [asked, setAsked] = useState<number[]>([]);
  const [lab, setLab] = useState(1);
  const [safe, setSafe] = useState<number | null>(null);
  const [org, setOrg] = useState(0);
  const [pl, setPl] = useState<"en" | "pcm">("en");
  const [typing, setTyping] = useState("");
  const [pending, setPending] = useState<number | null>(null);
  const manual = useRef(false);

  // The hero demo plays itself once, then hands over to the visitor.
  useEffect(() => {
    if (reduced()) { setAsked([0, 2]); return; }
    let dead = false;
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    (async () => {
      await wait(1100);
      for (const i of [0, 2, 3]) {
        for (let k = 1; k <= ASK[i].q.length; k++) {
          if (dead || manual.current) return;
          setTyping(ASK[i].q.slice(0, k));
          await wait(24);
        }
        await wait(300);
        if (dead || manual.current) return;
        setTyping("");
        setAsked((s) => (s.includes(i) ? s : [...s, i]));
        setPending(i);
        await wait(800);
        if (dead || manual.current) return;
        setPending(null);
        await wait(1500);
      }
    })();
    return () => { dead = true; setTyping(""); setPending(null); };
  }, []);
  const pick = (i: number) => { manual.current = true; setTyping(""); setPending(null); setAsked((s) => (s.includes(i) ? s : [...s, i])); };
  const root = useRef<HTMLDivElement>(null);
  useScrollFx(root);

  async function tryDemo(email: string) {
    setBusy(true); setError("");
    try { const r = await api.login(email, "Demo12345"); onAuth(r.user); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  const left = ASK.filter((_, i) => !asked.includes(i)).map((a) => a.topic.toLowerCase());
  const last = asked.length ? asked[asked.length - 1] : null;

  return (
    <div className="lp" ref={root}>
      <div className="lp-prog" aria-hidden="true" />

      <section className="lp-hero">
        <div className="lp-mark" aria-hidden="true"><Logo /></div>
        <div className="lp-in">
          <h1 className="lp-quote" data-r><span className="q">“</span>The body just dey hot since Monday, e no gree chop.<span className="q">”</span></h1>
          <p className="lp-who" data-r style={dly(1)}>The mother of a four-year-old, on the paediatric ward. You are the clerk.</p>

          <div className="lp-hero-row">
            <div className="lp-hero-copy" data-r style={dly(2)}>
              <p className="lp-lead">
                ClerkifyDx is a simulated ward. Take a history from an AI patient, order tests, and see exactly what you missed.
                Patients can describe symptoms in English or Nigerian Pidgin, and a verified doctor reads the summary.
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

            <div className="lp-ask" data-r="scale" style={dly(3)} role="group" aria-label="Try asking the patient's mother">
              <p className="lp-q" aria-live="polite">
                {typing ? <>{typing}<u /></> : last !== null ? ASK[last].q : "Pick a question to ask her."}
              </p>
              <p className="lp-a">
                {pending !== null ? <span className="dots"><i /><i /><i /></span> : last !== null ? ASK[last].a : "She only answers what you ask."}
              </p>
              <div className="lp-wells" aria-hidden="true">{ASK.map((_, i) => <i key={i} className={asked.includes(i) ? "on" : ""} />)}</div>
              <div className="lp-qs">
                {ASK.map((a, i) => (
                  <button key={a.q} disabled={asked.includes(i)} onClick={() => pick(i)}>{a.topic}</button>
                ))}
              </div>
              <p className="lp-gap" aria-live="polite">{left.length === 0 ? "You covered everything on this list." : <>{asked.length} of {ASK.length} asked. Still to ask: {left.join(", ")}.</>}</p>
            </div>
          </div>
        </div>
      </section>

      <div className="lp-band" aria-hidden="true"><div className="lp-band-run">{[...PHRASES, ...PHRASES].map((w, i) => <span key={i}>{w}</span>)}</div></div>

      <section className="lp-sec s-white" id="for">
        <div className="lp-in">
          <h2 className="lp-title" data-r>Built for the places medicine is learned and practised.</h2>
          <div className="lp-orgs">
            {ORGS.map((x, i) => (
              <div key={x.id} className={"lp-org" + (org === i ? " on" : "")} data-r style={dly(i)}>
                <button className="lp-org-h" aria-expanded={org === i} aria-controls={"org-" + x.id} onClick={() => setOrg(i)}>
                  <span className="nm">{x.name}</span><span className="wh">{x.who}</span>
                </button>
                {org === i && (
                  <div className="lp-org-body" id={"org-" + x.id}>
                    <h3>{x.line}</h3>
                    <ul>{x.points.map((p) => <li key={p}>{p}</li>)}</ul>
                    {demo && <button className="secondary" disabled={busy} onClick={() => tryDemo(DEMOS[x.demo].email)}>{DEMOS[x.demo].label.replace("Try as", "Open the")} view</button>}
                  </div>
                )}
              </div>
            ))}
          </div>
          <p className="lp-note" data-r>Cases and emergency rules should be reviewed by your clinical lead before formal teaching use.</p>
        </div>
      </section>

      <section className="lp-sec s-paper">
        <div className="lp-in lp-split">
          <div>
            <h2 className="lp-title" data-r>Take the history, then see the gaps.</h2>
            <ol className="lp-steps">
              <li data-r><b>Pick a case.</b> Thirteen cases across paediatrics, obstetrics, surgery and internal medicine, from simple to complex.</li>
              <li data-r style={dly(1)}><b>Ask in your own words.</b> The patient answers only what you ask, in English or Pidgin, and never names the diagnosis.</li>
              <li data-r style={dly(2)}><b>Read the review.</b> Strengths, questions you missed, red flags that slipped by, and how your reasoning held up.</li>
            </ol>
            <p data-r><button onClick={onSignup}>Start practising</button></p>
          </div>
          <figure className="lp-marked" data-r="scale">
            <figcaption>Your history of the child with fever, marked</figcaption>
            <p>
              Four-day fever, <mark className="ok">since Monday</mark>. No fits. Not feeding since yesterday.
              Sleeps under a torn net. <span className="miss">No question about urine output.</span> <span className="miss">Immunisation card not asked about.</span>
            </p>
            <ul>
              <li className="miss"><b>Urine output.</b> Reduced intake and fever in a child: you did not rule out dehydration.</li>
              <li className="miss"><b>Immunisation.</b> An unfinished card changes which causes are likely.</li>
              <li className="ok"><b>Fits.</b> You asked early. Good.</li>
            </ul>
            <small>Example review written for this page, not a real student.</small>
          </figure>
        </div>
      </section>

      <section className="lp-sec s-white">
        <div className="lp-in lp-split flip">
          <div className="lp-art" data-r="scale"><MicroField /></div>
          <div>
            <h2 className="lp-title" data-r>Request tests and read the results.</h2>
            <p className="lp-p" data-r>Blood pressure, full blood count, blood glucose, urinalysis, malaria parasite test and lipid profile. Results are fixed teaching data written for each case, not generated by AI, and your review notes which tests you chose.</p>
            <div className="lp-tabs" role="tablist" aria-label="Choose a test" data-r>
              {LABS.map((l, i) => (
                <button key={l.id} role="tab" aria-selected={lab === i} className={lab === i ? "on" : ""} onClick={() => setLab(i)}>{l.label}</button>
              ))}
            </div>
            <table className="lp-table" data-r>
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

      <section className="lp-sec s-navy">
        <div className="lp-in">
          <h2 className="lp-title" data-r>Emergencies are checked before the AI sees a word.</h2>
          <p className="lp-p" data-r>Every patient message passes a rule-based red-flag check first, so urgent guidance does not depend on a model or the network.</p>
          <div className="lp-safe">
            <div className="lp-try" data-r>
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
            <ol className="lp-chain" data-r="draw">
              <li><b>Patient sends a message</b>For example: chest pain and difficulty breathing.</li>
              <li className="stop"><b>Red-flag rules run</b>A match returns emergency guidance at once and blocks online consultation.</li>
              <li><b>The AI carries on</b>Only if nothing urgent is found. It asks about symptoms and nothing else.</li>
            </ol>
          </div>
        </div>
      </section>

      <section className="lp-sec s-tint">
        <div className="lp-in lp-split">
          <div>
            <h2 className="lp-title" data-r>Patients describe. Doctors decide.</h2>
            <p className="lp-p" data-r>Intake asks one question at a time, with your consent first. The AI collects symptoms and passes them on. It does not explain causes, name conditions or suggest treatment. A doctor sees the summary only after accepting your request.</p>
            <p className="lp-states" data-r><span className="tag requested">requested</span> <span className="tag accepted">accepted</span> <span className="tag completed">completed</span> <span className="tag declined">declined</span></p>
            <p data-r><button onClick={onPatient}>Start intake</button></p>
          </div>
          <div className="lp-lang" data-r="scale">
            <div className="lp-lang-t" role="group" aria-label="Language">
              <button className={pl === "en" ? "on" : ""} aria-pressed={pl === "en"} onClick={() => setPl("en")}>English</button>
              <button className={pl === "pcm" ? "on" : ""} aria-pressed={pl === "pcm"} onClick={() => setPl("pcm")}>Pidgin</button>
            </div>
            <div className="lp-msg them"><p>{PIDGIN[pl].q}</p></div>
            <div className="lp-msg you"><p>{PIDGIN[pl].a}</p></div>
            <small>{PIDGIN[pl].c}</small>
          </div>
        </div>
      </section>

      <section className="lp-sec s-white">
        <div className="lp-in lp-faq-wrap">
          <h2 className="lp-title" data-r>Questions people ask</h2>
          <div className="lp-faq" data-r>
            {FAQ.map((f) => (<details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>))}
          </div>
        </div>
      </section>

      <section className="lp-close">
        <div className="lp-in">
          <h2 data-r>See it in under three minutes.</h2>
          <p data-r>{demo ? "Use a shared demo account. There is no real patient data in it." : "Create an account, or start an intake without one."}</p>
          <div className="lp-cta" data-r>
            {demo ? DEMOS.map((x, i) => <button key={x.email} className={"big " + (i === 0 ? "lp-primary" : "lp-ghost")} disabled={busy} onClick={() => tryDemo(x.email)}>{x.label}</button>)
                  : <button className="big lp-primary" onClick={onSignup}>Create an account</button>}
          </div>
          <small>Educational software. Not a medical device, and it does not replace a doctor.</small>
        </div>
      </section>
    </div>
  );
}
