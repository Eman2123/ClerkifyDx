import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Role } from "./api";

type Slide = { title: string; body: string; visual: ReactNode };

const Bubble = ({ me, children }: { me?: boolean; children: ReactNode }) => <div className={`tv-b ${me ? "me" : ""}`}>{children}</div>;
const Chips = ({ items, done = 0 }: { items: string[]; done?: number }) => (
  <div className="tv-chips">{items.map((c, i) => <span key={c} className={i < done ? "done" : ""}>{i < done ? "✓ " : ""}{c}</span>)}</div>
);

const visuals = {
  welcomeLearn: <div className="tv-card"><b>Child with fever</b><small>Paediatrics · 3-year-old boy</small><div className="tv-note">My son has been hot since Monday and he is not eating.</div></div>,
  ask: <div className="tv-card"><Bubble me>How long has he had the fever?</Bubble><Bubble>Since Monday, doctor. Four days now.</Bubble><Chips items={["Onset", "Character", "Past history", "Drugs"]} done={1} /></div>,
  tests: <div className="tv-card"><Chips items={["Full blood count", "Malaria test", "Blood glucose"]} done={2} /><div className="tv-row"><span>Haemoglobin</span><b className="bad">9.6 g/dL ▼</b></div><div className="tv-row"><span>Parasites</span><b className="bad">Seen</b></div></div>,
  feedback: <div className="tv-card"><b>Your clerking</b><div className="tv-line" /><div className="tv-line s" /><div className="tv-fb"><i>Strengths</i><i>What you missed</i><i>Study next</i></div></div>,
  welcomePatient: <div className="tv-card"><Bubble>Hello. I will ask a few questions so a doctor can review your case. I do not diagnose.</Bubble></div>,
  intake: <div className="tv-card"><Bubble me>Headache for three days, getting worse.</Bubble><Bubble>Where is the pain, and does light make it worse?</Bubble><Chips items={["No fever", "Vomiting", "Not sure"]} /></div>,
  summary: <div className="tv-card"><b>Summary for the doctor</b><div className="tv-note">Headache, 3 days, worse with light</div><div className="tv-line" /><div className="tv-line s" /><div className="tv-btn">Request a doctor</div></div>,
  emergency: <div className="tv-card tv-warn"><b>Emergency?</b><p>Chest pain, trouble breathing, heavy bleeding or a seizure: call your local emergency number now.</p></div>,
  verify: <div className="tv-card"><b>Dr Bello Musa</b><small>Paediatrics</small><div className="tv-row"><span>MDCN number</span><b>Submitted</b></div><div className="tv-row"><span>Status</span><b className="ok">Verified</b></div></div>,
  queue: <div className="tv-card"><div className="tv-row"><span>Fever for four days</span><b className="warn">Waiting</b></div><div className="tv-row"><span>Back pain, two weeks</span><b>In progress</b></div><div className="tv-row"><span>Follow-up</span><b className="ok">Completed</b></div></div>,
  record: <div className="tv-card"><b>Patient summary</b><div className="tv-note">Urgency: consultation</div><div className="tv-line" /><div className="tv-line s" /><small>Not asked: allergies, medicines</small></div>,
};

const SLIDES: Partial<Record<Role, Slide[]>> = {
  student: [
    { title: "Welcome to the teaching ward", body: "Practise taking a history on simulated patients before you meet real ones. Pick a case, then start talking.", visual: visuals.welcomeLearn },
    { title: "Ask your questions", body: "Type any question, or tap a topic such as onset or past history. Topics turn green as you cover them.", visual: visuals.ask },
    { title: "Order tests when you need them", body: "Request investigations and read simulated results. Results are for teaching only.", visual: visuals.tests },
    { title: "Write it up and get feedback", body: "Finish with your clerking and diagnosis. You get feedback on what you did well and what you missed, and My learning keeps track of it.", visual: visuals.feedback },
  ],
  patient: [
    { title: "Welcome to ClerkifyDx", body: "Tell us what is wrong in a short chat. A doctor on the platform can then review your summary.", visual: visuals.welcomePatient },
    { title: "Answer a few questions", body: "The assistant only collects your history. It does not diagnose or give treatment advice.", visual: visuals.intake },
    { title: "Share it with a doctor", body: "You get a summary of your answers. Choose a verified doctor and decide whether to share it.", visual: visuals.summary },
    { title: "In an emergency, do not wait", body: "ClerkifyDx is not for emergencies. If you have chest pain, trouble breathing, heavy bleeding or a seizure, call your local emergency number straight away.", visual: visuals.emergency },
  ],
  doctor: [
    { title: "Welcome, doctor", body: "Review patient summaries and answer consultation requests in one place.", visual: visuals.queue },
    { title: "Get verified first", body: "Submit your MDCN number and specialty. An administrator checks it before you are listed to patients.", visual: visuals.verify },
    { title: "Work through your requests", body: "Requests appear as Waiting, In progress or Completed. Accept a request to see the patient.", visual: visuals.queue },
    { title: "Read the summary", body: "After you accept, you see the AI-written summary, urgency and what the patient was not asked. Always confirm with the patient.", visual: visuals.record },
  ],
};
SLIDES.intern = SLIDES.student;

export const hasTour = (role: Role) => !!SLIDES[role];
export const tourKey = (id: string) => `cdx-tour-${id}`;

export default function Tour({ role, onClose }: { role: Role; onClose: () => void }) {
  const slides = SLIDES[role] ?? [];
  const [i, setI] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const last = i === slides.length - 1;

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    return () => prev?.focus?.();
  }, []);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") onClose();
    else if (e.key === "ArrowRight" && !last) setI((n) => n + 1);
    else if (e.key === "ArrowLeft" && i > 0) setI((n) => n - 1);
    else if (e.key === "Tab") { // keep focus inside the dialog
      const f = ref.current?.querySelectorAll<HTMLElement>("button:not(:disabled)");
      if (!f || !f.length) return;
      const first = f[0], end = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); end.focus(); }
      else if (!e.shiftKey && document.activeElement === end) { e.preventDefault(); first.focus(); }
    }
  };

  if (!slides.length) return null;
  const s = slides[i];
  return (
    <div className="tour-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="tour" role="dialog" aria-modal="true" aria-labelledby="tour-title" tabIndex={-1} ref={ref} onKeyDown={onKey}>
        <button className="tour-skip" onClick={onClose}>Skip tour</button>
        <div className="tour-vis" aria-hidden="true">{s.visual}</div>
        <div className="tour-text" aria-live="polite">
          <small>Step {i + 1} of {slides.length}</small>
          <h2 id="tour-title">{s.title}</h2>
          <p>{s.body}</p>
        </div>
        <div className="tour-nav">
          <div className="tour-dots" aria-hidden="true">{slides.map((_, n) => <i key={n} className={n === i ? "on" : ""} />)}</div>
          <button className="secondary" disabled={i === 0} onClick={() => setI(i - 1)}>Back</button>
          <button onClick={() => (last ? onClose() : setI(i + 1))}>{last ? "Get started" : "Next"}</button>
        </div>
      </div>
    </div>
  );
}
