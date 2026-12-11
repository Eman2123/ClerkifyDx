import { useLayoutEffect, useRef, useState } from "react";
import { api, type Language, type PatientRecord, type User } from "../api";
import { FindDoctor } from "./Consult";
import { tr } from "../i18n";
import { Check } from "../ui";
import { gsap, prefersReduced } from "../motion";
import IntakeChat from "./IntakeChat";

interface Msg {
  from: "you" | "ai";
  text: string;
  emergency?: boolean;
}

const T = {
  en: {
    badge: "AI-assisted intake",
    how: "How it works",
    s1: "Describe what is wrong in your own words",
    s2: "Answer one question at a time",
    s3: "Get a clear summary a doctor can read in a minute",
    before: "Before we begin",
    assistant: "Intake assistant",
    online: "Online · never diagnoses",
    quick: "Quick start",
    progress: "Intake progress",
    progressHint: (n: number) => (n < 3 ? "Keep going, a few more answers help the doctor." : "Good detail. You can finish whenever you are ready."),
    tips: "Helpful details",
    tip1: "When it started and how it has changed",
    tip2: "How strong it feels, from 1 to 10",
    tip3: "Medicines you take and any allergies",
    emergency: "Emergency?",
    emergencyText: "Chest pain, trouble breathing, heavy bleeding or fits: go to the nearest hospital now. Do not wait for this chat.",
    typing: "Assistant is typing",
    chips: ["I have a fever", "Headache since yesterday", "Stomach pain", "I feel dizzy"],
    finish: "Finish and summarise",
    stay: "Your answers stay private until you choose to share them.",
    answersOf: (n: number) => `${Math.min(n, 6)} of 6 answers`,
    finishHint: "You can finish after a few answers.",
  },
  pcm: {
    badge: "AI go help collect your story",
    how: "How e dey work",
    s1: "Talk wetin dey do you with your own mouth",
    s2: "Answer one question at a time",
    s3: "Get clear summary wey doctor fit read quick quick",
    before: "Before we start",
    assistant: "Intake assistant",
    online: "E dey online · e no dey diagnose",
    quick: "Quick start",
    progress: "How far you don go",
    progressHint: (n: number) => (n < 3 ? "Continue small, more answer go help doctor." : "Na good detail be that. You fit finish when you ready."),
    tips: "Wetin go help",
    tip1: "When e start and how e don change",
    tip2: "How e strong reach, from 1 to 10",
    tip3: "Drugs wey you dey take and any allergy",
    emergency: "Na emergency?",
    emergencyText: "Chest pain, wahala to breathe, plenty blood or fits: run go the nearest hospital now. No wait for this chat.",
    typing: "Assistant dey type",
    chips: ["Fever dey worry me", "Headache since yesterday", "My belle dey pain me", "Head dey turn me"],
    finish: "Finish and summarise",
    stay: "Your answers go stay private until you gree share am.",
    answersOf: (n: number) => `${Math.min(n, 6)} of 6 answer`,
    finishHint: "You fit finish after small answers.",
  },
};

export type Tx = (typeof T)[Language];
const PulseIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12h5l2-5 4 11 3-8 1.5 2H22" /></svg>
);
const SendIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
);

function urgencyClass(u: string) {
  if (u.includes("emergency")) return "complex";
  if (u.includes("urgent") || u.includes("soon")) return "intermediate";
  return "";
}

export default function Patient({ language, user }: { language: Language; user: User | null }) {
  const t = T[language];
  const [consent, setConsent] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [disclaimer, setDisclaimer] = useState("");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [record, setRecord] = useState<{ record: PatientRecord; notice: string } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const chatRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const answers = msgs.filter((m) => m.from === "you").length;

  // reveal the intro quietly; the chat view handles its own motion
  useLayoutEffect(() => {
    if (prefersReduced() || !root.current || sessionId) return;
    gsap.from(".pt-intro > *", { y: 10, opacity: 0, duration: 0.4, stagger: 0.04, ease: "power2.out", clearProps: "transform,opacity" });
  }, [sessionId]);

  function restart() {
    setSessionId(null);
    setMsgs([]);
    setRecord(null);
    setError("");
    setConsent(false);
  }

  async function start() {
    setError("");
    try {
      const s = await api.startTriage(language, consent);
      setSessionId(s.sessionId);
      setDisclaimer(s.disclaimer);
      setMsgs([{ from: "ai", text: s.message }]);
      setRecord(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function send(override?: string) {
    const text = (override ?? input).trim();
    if (!sessionId || !text || busy) return;
    setInput("");
    setError("");
    setMsgs((m) => [...m, { from: "you", text }]);
    setBusy(true);
    try {
      const r = await api.triageMessage(sessionId, text);
      setMsgs((m) => [...m, { from: "ai", text: r.message, emergency: r.emergency }]);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function finish() {
    if (!sessionId) return;
    setBusy(true);
    try {
      setRecord(await api.triageRecord(sessionId));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  /* ---------------- start screen ---------------- */
  if (!sessionId) {
    return (
      <div className="pt-start" ref={root}>
        <section className="pt-intro">
          <h2>{tr(language, "intake_title")}</h2>
          <p className="lead">{tr(language, "intake_intro")}</p>
          <ul className="assure">
            <li><Check /><span>{tr(language, "assure1")}</span></li>
            <li><Check /><span>{tr(language, "assure2")}</span></li>
            <li><Check /><span>{tr(language, "assure3")}</span></li>
          </ul>
          <h3>{t.how}</h3>
          <ol className="mini-steps">
            <li><span>1</span>{t.s1}</li>
            <li><span>2</span>{t.s2}</li>
            <li><span>3</span>{t.s3}</li>
          </ol>
          <label className="check consent">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            {tr(language, "consent")}
          </label>
          <button className="big" onClick={start} disabled={!consent}>{tr(language, "start")} <SendIcon /></button>
          <p className="muted small">{t.stay}</p>
          {error && <p className="error" role="alert">{error}</p>}
        </section>
        <aside className="pt-side">
          <div className="side-card alert" role="note">
            <h4>{t.emergency}</h4>
            <p>{t.emergencyText}</p>
          </div>
          <div className="side-card">
            <h4>{t.tips}</h4>
            <ul className="tips"><li>{t.tip1}</li><li>{t.tip2}</li><li>{t.tip3}</li></ul>
          </div>
        </aside>
      </div>
    );
  }

  /* ---------------- chat screen ---------------- */
  return (
    <IntakeChat
      language={language} user={user} t={t} sessionId={sessionId} disclaimer={disclaimer}
      msgs={msgs} busy={busy} error={error} record={record}
      onSend={(x) => send(x)} onFinish={finish} onRestart={restart}
    />
  );
}
