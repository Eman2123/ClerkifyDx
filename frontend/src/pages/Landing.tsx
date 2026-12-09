import { useEffect, useRef, useState } from "react";
import "./landing.css";
import { api, type User } from "../api";
import { Logo } from "../ui";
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

const TERMS = ["Presenting complaint", "History", "Systems review", "Drug history", "Family and social", "Examination", "Investigations", "Assessment", "Plan"];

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

/** Counts up to a number when it scrolls into view. */
function Count({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [n, setN] = useState(reduced() ? to : 0);
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced()) return;
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const step = (now: number) => {
        const k = Math.min(1, (now - t0) / 1200);
        setN(Math.round(to * (1 - Math.pow(1 - k, 3))));
        if (k < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [to]);
  return <span ref={ref}>{n}</span>;
}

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
    return () => { io.disconnect(); window.removeEventListener("scroll", onScroll); if (raf) cancelAnimationFrame(raf); el.classList.remove("fx"); };
  }, [root]);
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
  const logRef = useRef<HTMLDivElement>(null);
  useEffect(() => { logRef.current?.scrollTo({ top: 1e5, behavior: "smooth" }); }, [asked, pending]);

  // The hero demo plays itself once, then hands over to the visitor.
  useEffect(() => {
    if (reduced()) { setAsked([0, 2]); return; }
    let dead = false;
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    (async () => {
      await wait(900);
      for (const i of [0, 2, 3]) {
        for (let k = 1; k <= ASK[i].q.length; k++) {
          if (dead || manual.current) return;
          setTyping(ASK[i].q.slice(0, k));
          await wait(26);
        }
        await wait(350);
        if (dead || manual.current) return;
        setTyping("");
        setAsked((s) => (s.includes(i) ? s : [...s, i]));
        setPending(i);
        await wait(900);
        if (dead || manual.current) return;
        setPending(null);
        await wait(500);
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

  const o = ORGS[org];
  return (
    <div className="lp" ref={root}>
      <div className="lp-prog" aria-hidden="true" />

      <section className="lp-hero">
        <div className="lp-mark" aria-hidden="true"><Logo /></div>
        <svg className="lp-ecg" viewBox="0 0 1200 120" preserveAspectRatio="none" aria-hidden="true"><path d="M0 70h250l20-8 16 8h60l14 6 18-56 24 96 20-46h40l16-8 16 8h160l14 6 18-56 24 96 20-46h40l16-8 16 8h110" /></svg>
        <div className="lp-in lp-hero-grid">
          <div className="lp-hero-copy">
            <p className="lp-pill" data-r>One digital hospital for care, practice and learning</p>
            <h1 data-r style={{ "--d": 1 } as React.CSSProperties}>Nigeria’s First Digital Teaching Hospital.</h1>
            <p className="lp-lead" data-r style={{ "--d": 2 } as React.CSSProperties}>
              ClerkifyDx brings patient care, doctors and medical students together in one digital healthcare and learning environment.
              Patients describe symptoms in English or Nigerian Pidgin, doctors review and decide, and students practise clerking on simulated cases.
            </p>
            <div className="lp-cta" data-r style={{ "--d": 3 } as React.CSSProperties}>
              {demo ? (
                <button className="big lp-primary" disabled={busy} onClick={() => tryDemo(DEMOS[0].email)}>Try the student demo</button>
              ) : (
                <button className="big lp-primary" onClick={onSignup}>Create a free account</button>
              )}
              <button className="big lp-ghost" onClick={onPatient}>Describe my symptoms</button>
            </div>
            {error && <p className="lp-err">{error}</p>}
            <p className="lp-cue" data-r style={{ "--d": 3 } as React.CSSProperties}><a href="#for">See who it is built for</a></p>
            <div className="lp-stats" data-r style={{ "--d": 4 } as React.CSSProperties}>
              <div><b><Count to={13} /></b><span>clinical cases</span></div>
              <div><b><Count to={6} /></b><span>investigations</span></div>
              <div><b><Count to={2} /></b><span>languages</span></div>
            </div>
          </div>

          <div className="lp-stage" data-r="scale">
            <div className="lp-float f1" aria-hidden="true"><i className="d red" />Red flag caught first</div>
            <div className="lp-float f2" aria-hidden="true"><i className="d" />Hb 9.6 g/dL, low</div>
            <div className="lp-float f3" aria-hidden="true"><i className="d ok" />Doctor accepted</div>
            <div className="lp-win" aria-label="Try asking the patient's mother">
              <div className="lp-win-h">
                <span className="av"><Logo /></span>
                <div><b>Child with fever</b><small>Simulated patient, paediatrics</small></div>
                <span className="cov" aria-live="polite">{asked.length}/{ASK.length}</span>
              </div>
              <div className="lp-meter"><i style={{ width: `${(asked.length / ASK.length) * 100}%` }} /></div>
              <div className="lp-log" ref={logRef}>
                <div className="lp-msg them"><p>The body just dey hot since Monday, e no gree chop.</p></div>
                {asked.map((i) => (
                  <div key={i}>
                    <div className="lp-msg you"><p>{ASK[i].q}</p></div>
                    {pending === i
                      ? <div className="lp-msg them"><p className="dots"><i /><i /><i /></p></div>
                      : <div className="lp-msg them"><p>{ASK[i].a}</p></div>}
                  </div>
                ))}
              </div>
              <div className="lp-input">{typing ? <>{typing}<u /></> : <span>{manual.current || asked.length >= 3 ? "Choose a question below" : "Ask the patient a question"}</span>}</div>
              <div className="lp-chips">
                {ASK.map((a, i) => (
                  <button key={a.q} disabled={asked.includes(i)} onClick={() => pick(i)}>{a.topic}</button>
                ))}
              </div>
              <p className="lp-gap" aria-live="polite">{left.length === 0 ? "Everything on this list is covered." : <>Not asked yet: {left.join(", ")}.</>}</p>
            </div>
          </div>
        </div>
      </section>

      <div className="lp-band" aria-hidden="true"><div className="lp-band-run">{[...TERMS, ...TERMS].map((w, i) => <span key={i}>{w}</span>)}</div></div>

      <section className="lp-sec first s-white" id="for">
        <div className="lp-in">
          <h2 className="lp-title" data-r>Built for the places medicine is learned and practised.</h2>
          <div className="lp-orgs">
            <div className="lp-org-list" role="tablist" aria-label="Organisation type" data-r="left">
              {ORGS.map((x, i) => (
                <button key={x.id} role="tab" aria-selected={org === i} className={org === i ? "on" : ""} onClick={() => setOrg(i)}>
                  <b>{x.name}</b><small>{x.who}</small>
                </button>
              ))}
            </div>
            <div className="lp-org-body" key={o.id} role="tabpanel">
              <h3>{o.line}</h3>
              <ul>{o.points.map((p) => <li key={p}>{p}</li>)}</ul>
              {demo && <button className="secondary" disabled={busy} onClick={() => tryDemo(DEMOS[o.demo].email)}>{DEMOS[o.demo].label.replace("Try as", "Open the")} view</button>}
            </div>
          </div>
          <p className="lp-note" data-r>Cases and emergency rules should be reviewed by your clinical lead before formal teaching use.</p>
        </div>
      </section>

      <section className="lp-sec s-paper">
        <div className="lp-in lp-split">
          <div>
            <h2 className="lp-title" data-r>Take the history, then see the gaps.</h2>
            <p className="lp-p" data-r>Three steps, repeated until it feels natural.</p>
            <p data-r><button onClick={onSignup}>Start practising</button></p>
          </div>
          <div className="lp-art" data-r="scale"><HistoryArt /></div>
        </div>
        <div className="lp-in lp-cards">
          <article className="c1" data-r><span>1</span><h3>Pick a case</h3><p>Thirteen cases across paediatrics, obstetrics, surgery and internal medicine, from simple to complex.</p></article>
          <article className="c2" data-r style={{ "--d": 1 } as React.CSSProperties}><span>2</span><h3>Ask in your own words</h3><p>The patient answers only what you ask, in English or Pidgin, and never names the diagnosis.</p></article>
          <article className="c3" data-r style={{ "--d": 2 } as React.CSSProperties}><span>3</span><h3>Read the review</h3><p>Strengths, questions you missed, red flags that slipped by, and how your reasoning held up.</p></article>
        </div>
      </section>

      <section className="lp-sec s-white">
        <div className="lp-in lp-split flip">
          <div className="lp-art" data-r="scale"><LabArt /></div>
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
        <div className="lp-in lp-split">
          <div>
            <h2 className="lp-title" data-r>Emergencies are checked before the AI sees a word.</h2>
            <p className="lp-p" data-r>Every patient message passes a rule-based red-flag check first, so urgent guidance does not depend on a model or the network.</p>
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
          <div className="lp-art" data-r="scale"><ShieldArt /></div>
        </div>
      </section>

      <section className="lp-sec s-tint">
        <div className="lp-in lp-split flip">
          <div className="lp-art" data-r="scale"><ConsultArt /></div>
          <div>
            <h2 className="lp-title" data-r>Patients describe. Doctors decide.</h2>
            <p className="lp-p" data-r>Intake asks one question at a time, with your consent first. The AI collects symptoms and passes them on. It does not explain causes, name conditions or suggest treatment. A doctor sees the summary only after accepting your request.</p>
            <div className="lp-lang" data-r>
              <div className="lp-lang-t" role="group" aria-label="Language">
                <button className={pl === "en" ? "on" : ""} aria-pressed={pl === "en"} onClick={() => setPl("en")}>English</button>
                <button className={pl === "pcm" ? "on" : ""} aria-pressed={pl === "pcm"} onClick={() => setPl("pcm")}>Pidgin</button>
              </div>
              <div className="lp-msg them"><p>{PIDGIN[pl].q}</p></div>
              <div className="lp-msg you"><p>{PIDGIN[pl].a}</p></div>
              <small>{PIDGIN[pl].c}</small>
            </div>
            <p className="lp-states" data-r><span className="tag requested">requested</span> <span className="tag accepted">accepted</span> <span className="tag completed">completed</span> <span className="tag declined">declined</span></p>
            <p data-r><button onClick={onPatient}>Start intake</button></p>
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
            {demo ? DEMOS.map((d, i) => <button key={d.email} className={"big " + (i === 0 ? "lp-primary" : "lp-ghost")} disabled={busy} onClick={() => tryDemo(d.email)}>{d.label}</button>)
                  : <button className="big lp-primary" onClick={onSignup}>Create an account</button>}
          </div>
          <small>Educational software. Not a medical device, and it does not replace a doctor.</small>
        </div>
      </section>
    </div>
  );
}
