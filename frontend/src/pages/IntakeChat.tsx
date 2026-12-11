import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Language, PatientRecord, User } from "../api";
import { FindDoctor } from "./Consult";
import { tr } from "../i18n";
import { gsap, prefersReduced } from "../motion";
import type { Tx } from "./Patient";

export interface ChatMsg { from: "you" | "ai"; text: string; emergency?: boolean }
type Tool = null | "body" | "pain" | "when";

const X = {
  en: {
    sheet: "Intake sheet", sheetLive: "Updates as you talk", concern: "Main concern", where: "Where", when: "How long", severity: "How strong",
    notYet: "Not yet", covered: "Covered so far", cOnset: "When it started", cSev: "How strong it is", cMeds: "Medicines", cAll: "Allergies", cPmh: "Past illnesses",
    flag: "Emergency signs were flagged in this chat. Please go to the nearest hospital.", noFlag: "No emergency signs flagged so far.",
    body: "Body map", pain: "Pain level", dur: "How long", mic: "Speak", listening: "Listening…",
    bodyTitle: "Where do you feel it?", front: "Front", back: "Back", addBody: "Add to chat", pickRegion: "Tap the area on the body",
    painTitle: "How strong is it right now?", mild: "Mild", moderate: "Moderate", severe: "Severe", worst: "Worst",
    whenTitle: "When did it start?",
    whenOpts: ["Today", "1 to 2 days ago", "About a week ago", "A few weeks ago", "Months or longer"],
    newChat: "New chat", save: "Save chat", sheetBtn: "Sheet", close: "Close", micBlocked: "Microphone is blocked. Allow it in the address bar, then try again.", micQuiet: "I did not hear anything. Try again and speak closer to the microphone.", micFail: "Voice input is not available in this browser. Please type instead.", copy: "Copy summary", copied: "Copied", download: "Download summary",
    ph: "Describe your symptoms…", hint: "Enter to send, Shift+Enter for a new line", you: "You", asst: "Assistant",
    regions: { head: "head", neck: "neck", chest: "chest", upperAbdomen: "upper belly", lowerAbdomen: "lower belly", leftArm: "left arm", rightArm: "right arm", leftLeg: "left leg", rightLeg: "right leg", upperBack: "upper back", lowerBack: "lower back", hips: "hips and buttocks", backHead: "back of the head" },
    painText: (n: number) => `My pain is ${n} out of 10.`, whenText: (s: string) => `It started: ${s.toLowerCase()}.`, bodyText: (r: string) => `The problem is in my ${r}.`,
  },
  pcm: {
    sheet: "Intake sheet", sheetLive: "E dey update as you dey talk", concern: "Wetin dey do you", where: "Where e dey", when: "How long", severity: "How e strong",
    notYet: "Never yet", covered: "Wetin we don cover", cOnset: "When e start", cSev: "How e strong reach", cMeds: "Drugs", cAll: "Allergy", cPmh: "Old sickness",
    flag: "Emergency sign show for this chat. Abeg go the nearest hospital.", noFlag: "No emergency sign show so far.",
    body: "Body map", pain: "Pain level", dur: "How long", mic: "Talk", listening: "I dey hear you…",
    bodyTitle: "Where e dey pain you?", front: "Front", back: "Back", addBody: "Add am", pickRegion: "Touch the place for body",
    painTitle: "How the pain strong reach now?", mild: "Small", moderate: "Middle", severe: "Strong", worst: "Pass all",
    whenTitle: "When e start?",
    whenOpts: ["Today", "1 or 2 days ago", "Like one week ago", "Some weeks ago", "Months or more"],
    newChat: "New chat", save: "Save chat", sheetBtn: "Sheet", close: "Close", micBlocked: "Microphone dey blocked. Allow am for address bar, then try again.", micQuiet: "I no hear anything. Try again and talk near the mic.", micFail: "Voice no dey work for this browser. Abeg type am.", copy: "Copy summary", copied: "Don copy", download: "Download summary",
    ph: "Talk wetin dey do you…", hint: "Enter to send, Shift+Enter for new line", you: "You", asst: "Assistant",
    regions: { head: "head", neck: "neck", chest: "chest", upperAbdomen: "upper belle", lowerAbdomen: "lower belle", leftArm: "left hand", rightArm: "right hand", leftLeg: "left leg", rightLeg: "right leg", upperBack: "upper back", lowerBack: "lower back", hips: "waist and yansh", backHead: "back of head" },
    painText: (n: number) => `Pain dey ${n} for 10.`, whenText: (s: string) => `E start: ${s.toLowerCase()}.`, bodyText: (r: string) => `Na my ${r} dey do me.`,
  },
};

const I = {
  body: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="5" r="2.4"/><path d="M6 21l1.6-9L5 9.5M18 21l-1.6-9L19 9.5M8.5 9h7M12 11v4"/></svg>,
  gauge: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 17a8 8 0 1116 0"/><path d="M12 17l4-5"/></svg>,
  clock: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>,
  mic: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0013 0M12 17.5V21"/></svg>,
  send: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>,
  down: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg>,
  redo: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 0114-5.3L20 9M20 4v5h-5M20 12a8 8 0 01-14 5.3L4 15M4 20v-5h5"/></svg>,
  sheet: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>,
  pulse: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12h5l2-5 4 11 3-8 1.5 2H22"/></svg>,
  tick: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>,
  x: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>,
};

/* body regions: [key, shape props] drawn on a 200x400 canvas */
type Reg = { key: keyof typeof X.en.regions; x: number; y: number; w: number; h: number; r: number };
const FRONT: Reg[] = [
  { key: "head", x: 76, y: 14, w: 48, h: 54, r: 24 },
  { key: "neck", x: 90, y: 70, w: 20, h: 16, r: 6 },
  { key: "chest", x: 62, y: 90, w: 76, h: 62, r: 14 },
  { key: "upperAbdomen", x: 66, y: 156, w: 68, h: 40, r: 10 },
  { key: "lowerAbdomen", x: 66, y: 200, w: 68, h: 44, r: 14 },
  { key: "rightArm", x: 28, y: 92, w: 28, h: 150, r: 14 },
  { key: "leftArm", x: 144, y: 92, w: 28, h: 150, r: 14 },
  { key: "rightLeg", x: 68, y: 250, w: 30, h: 136, r: 14 },
  { key: "leftLeg", x: 102, y: 250, w: 30, h: 136, r: 14 },
];
const BACK: Reg[] = [
  { key: "backHead", x: 76, y: 14, w: 48, h: 54, r: 24 },
  { key: "neck", x: 90, y: 70, w: 20, h: 16, r: 6 },
  { key: "upperBack", x: 62, y: 90, w: 76, h: 70, r: 14 },
  { key: "lowerBack", x: 66, y: 164, w: 68, h: 52, r: 12 },
  { key: "hips", x: 66, y: 220, w: 68, h: 30, r: 14 },
  { key: "leftArm", x: 28, y: 92, w: 28, h: 150, r: 14 },
  { key: "rightArm", x: 144, y: 92, w: 28, h: 150, r: 14 },
  { key: "leftLeg", x: 68, y: 254, w: 30, h: 132, r: 14 },
  { key: "rightLeg", x: 102, y: 254, w: 30, h: 132, r: 14 },
];

const clock = (t: number) => new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

export default function IntakeChat(p: {
  language: Language; user: User | null; t: Tx; sessionId: string; disclaimer: string; msgs: ChatMsg[]; busy: boolean; error: string;
  record: { record: PatientRecord; notice: string } | null; onSend: (s: string) => void; onFinish: () => void; onRestart: () => void;
}) {
  const { language, user, t, msgs, busy, record } = p;
  const x = X[language];
  const [input, setInput] = useState("");
  const [tool, setTool] = useState<Tool>(null);
  const [side, setSide] = useState<"front" | "back">("front");
  const [picked, setPicked] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [copied, setCopied] = useState(false);
  const [micErr, setMicErr] = useState("");
  const [facts, setFacts] = useState<{ where?: string; when?: string; pain?: number }>({});
  const root = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const ta = useRef<HTMLTextAreaElement>(null);
  const recog = useRef<any>(null);
  const times = useRef<number[]>([]);
  while (times.current.length < msgs.length) times.current.push(Date.now());
  if (times.current.length > msgs.length) times.current.length = msgs.length;

  const speechOk = typeof window !== "undefined" && !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

  /* the page hands all its height to this view while it is open */
  useEffect(() => {
    document.body.classList.add("pt-live");
    return () => document.body.classList.remove("pt-live");
  }, []);

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [msgs, busy, tool]);

  useLayoutEffect(() => {
    if (prefersReduced() || !root.current) return;
    const ctx = gsap.context(() => {
      gsap.from(".ix-top", { y: -14, opacity: 0, duration: 0.45, ease: "power3.out" });
      gsap.from(".ix-sheet", { x: 24, opacity: 0, duration: 0.55, ease: "power3.out", clearProps: "transform,opacity" });
      gsap.from(".ix-dock", { y: 22, opacity: 0, duration: 0.5, delay: 0.1, ease: "power3.out", clearProps: "transform,opacity" });
    }, root);
    return () => ctx.revert();
  }, []);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (prefersReduced() || !el) return;
    const fresh = Array.from(el.querySelectorAll<HTMLElement>(".ix-msg")).filter((r) => !r.dataset.anim);
    fresh.forEach((r) => { r.dataset.anim = "1"; });
    if (fresh.length) gsap.from(fresh, { y: 14, opacity: 0, duration: 0.38, stagger: 0.07, ease: "power2.out", clearProps: "transform,opacity" });
  }, [msgs]);

  useLayoutEffect(() => {
    if (!record || prefersReduced()) return;
    document.querySelector(".ix-sum")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [record]);

  useEffect(() => {
    const a = ta.current;
    if (!a) return;
    a.style.height = "auto";
    a.style.height = Math.min(a.scrollHeight, 160) + "px";
  }, [input]);

  /* what the patient has told us so far, worked out on this device only */
  const sheet = useMemo(() => {
    const mine = msgs.filter((m) => m.from === "you").map((m) => m.text);
    const all = mine.join(" \n ");
    const painMatch = all.match(/(\d{1,2})\s*(?:\/|out of|for)\s*10/i);
    const pain = facts.pain ?? (painMatch ? Number(painMatch[1]) : undefined);
    const when = /\b(since|for|ago|started|start|day|days|week|weeks|month|months|hour|hours|yesterday|today|morning|night|tonight)\b/i.test(all);
    const sev = pain != null || /\b(mild|moderate|severe|unbearable|worse|better)\b/i.test(all);
    const meds = /(medic|drug|tablet|paracetamol|panadol|ibuprofen|antibiotic|pill|syrup|not taking|no medicine)/i.test(all);
    const allergy = /allerg/i.test(all);
    const pmh = /(diabet|hypertens|asthma|surger|operation|past|history|condition|blood pressure|sickle|ulcer|none|nothing else)/i.test(all);
    const list = [
      { k: x.cOnset, ok: when || !!facts.when },
      { k: x.cSev, ok: sev },
      { k: x.cMeds, ok: meds },
      { k: x.cAll, ok: allergy },
      { k: x.cPmh, ok: pmh },
    ];
    return { concern: mine[0], pain, list, done: list.filter((l) => l.ok).length, flagged: msgs.some((m) => m.emergency) };
  }, [msgs, facts, x]);

  const ringPct = Math.round((sheet.done / 5) * 100);

  function submit(text?: string) {
    const v = (text ?? input).trim();
    if (!v || busy) return;
    p.onSend(v);
    setInput("");
    setTool(null);
  }

  function toggleMic() {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return;
    if (listening) { recog.current?.stop(); return; }
    const r = new SR();
    r.lang = language === "pcm" ? "en-NG" : "en-US";
    r.interimResults = true;
    const base = input ? input.trimEnd() + " " : "";
    r.onresult = (e: any) => {
      let s = "";
      for (let i = 0; i < e.results.length; i++) s += e.results[i][0].transcript;
      setInput(base + s);
    };
    r.onend = () => setListening(false);
    r.onerror = (e: any) => {
      setListening(false);
      setMicErr(e?.error === "not-allowed" || e?.error === "service-not-allowed" ? x.micBlocked : e?.error === "no-speech" ? x.micQuiet : x.micFail);
    };
    recog.current = r;
    setMicErr("");
    try { r.start(); setListening(true); } catch { setMicErr(x.micFail); }
  }

  function sendBody() {
    if (!picked.length) return;
    const names = picked.map((k) => x.regions[k as keyof typeof x.regions]);
    const where = names.length > 1 ? names.slice(0, -1).join(", ") + " and " + names[names.length - 1] : names[0];
    setFacts((f) => ({ ...f, where }));
    submit(x.bodyText(where));
    setPicked([]);
  }

  function summaryText() {
    if (!record) return "";
    const r = record.record;
    return [
      `${tr(language, "complaint")}: ${r.presentingComplaint}`,
      `${tr(language, "history")}: ${r.historyOfComplaint}`,
      `${tr(language, "associated")}: ${r.associatedSymptoms.join(", ") || tr(language, "none")}`,
      `${tr(language, "pmh")}: ${r.pastMedicalHistory}`,
      `${tr(language, "meds")}: ${r.medications}`,
      `${tr(language, "allergies")}: ${r.allergies}`,
      `${tr(language, "unknown")}: ${r.unknown.join(", ") || "-"}`,
      `Urgency: ${r.suggestedUrgency.replace(/_/g, " ")}`,
      "", record.notice,
    ].join("\n");
  }

  function saveFile(name: string, body: string) {
    const url = URL.createObjectURL(new Blob([body], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url; a.download = name; a.click();
    URL.revokeObjectURL(url);
  }

  function saveChat() {
    saveFile("clerkifydx-intake-chat.txt", msgs.map((m, i) => `[${clock(times.current[i])}] ${m.from === "you" ? x.you : x.asst}: ${m.text}`).join("\n\n"));
  }

  async function copySummary() {
    try { await navigator.clipboard.writeText(summaryText()); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* clipboard blocked */ }
  }

  const regs = side === "front" ? FRONT : BACK;
  const urgent = record ? urgencyOf(record.record.suggestedUrgency) : "";

  return (
    <div className="ix" ref={root}>
      <section className="ix-main" aria-label={t.assistant}>
        <header className="ix-top">
          <span className="ix-av">{I.pulse}</span>
          <div className="ix-id">
            <b>{t.assistant}</b>
            <small><i className="ix-live" />{t.online}</small>
          </div>
          <div className="ix-acts">
            <button type="button" className="ix-ghost ix-sheetbtn" onClick={() => setOpen(true)}>{I.sheet}<span>{x.sheetBtn}</span></button>
            <button type="button" className="ix-ghost ix-hide-s" onClick={saveChat} title={x.save}>{I.down}<span>{x.save}</span></button>
            <button type="button" className="ix-ghost ix-hide-s" onClick={p.onRestart} title={x.newChat}>{I.redo}<span>{x.newChat}</span></button>
            <button type="button" className="ix-finish" onClick={p.onFinish} disabled={busy || msgs.length < 3} title={msgs.length < 3 ? t.finishHint : undefined}>{t.finish}</button>
          </div>
        </header>
        <p className="ix-alert" role="note"><b>{t.emergency}</b> {t.emergencyText}</p>

        <div className="ix-scroll" ref={scroller} aria-live="polite">
          <div className="ix-col">
            <p className="ix-note">{p.disclaimer}</p>
            {msgs.map((m, i) => (
              <div key={i} className={`ix-msg ${m.from}`}>
                {m.from === "ai" && <span className="ix-av sm">{I.pulse}</span>}
                <div className="ix-body">
                  <div className={`ix-bub ${m.emergency ? "emergency" : ""}`}>{m.text}</div>
                  <time>{m.from === "ai" ? x.asst : x.you} · {clock(times.current[i])}</time>
                </div>
              </div>
            ))}
            {busy && (
              <div className="ix-msg ai" aria-label={t.typing}>
                <span className="ix-av sm">{I.pulse}</span>
                <div className="ix-body"><div className="ix-bub typing"><i /><i /><i /></div></div>
              </div>
            )}
            {msgs.length === 1 && !busy && (
              <div className="ix-start">
                <div className="ix-cards" aria-label={t.quick}>
                  {t.chips.map((c) => <button key={c} type="button" onClick={() => submit(c)}>{c}</button>)}
                </div>
                <div className="ix-or"><button type="button" onClick={() => setTool("body")}>{I.body}{x.body}</button><button type="button" onClick={() => setTool("pain")}>{I.gauge}{x.pain}</button><button type="button" onClick={() => setTool("when")}>{I.clock}{x.dur}</button></div>
              </div>
            )}
            {record && (
              <section className="ix-sum">
                <header>
                  <h3>{tr(language, "summary")}</h3>
                  <span className={`tag ${urgent}`}>{record.record.suggestedUrgency.replace(/_/g, " ")}</span>
                </header>
                <dl className="ix-grid">
                  <div className="wide"><dt>{tr(language, "complaint")}</dt><dd>{record.record.presentingComplaint}</dd></div>
                  <div className="wide"><dt>{tr(language, "history")}</dt><dd>{record.record.historyOfComplaint}</dd></div>
                  <div><dt>{tr(language, "associated")}</dt><dd>{record.record.associatedSymptoms.join(", ") || tr(language, "none")}</dd></div>
                  <div><dt>{tr(language, "pmh")}</dt><dd>{record.record.pastMedicalHistory}</dd></div>
                  <div><dt>{tr(language, "meds")}</dt><dd>{record.record.medications}</dd></div>
                  <div><dt>{tr(language, "allergies")}</dt><dd>{record.record.allergies}</dd></div>
                  <div className="wide"><dt>{tr(language, "unknown")}</dt><dd>{record.record.unknown.join(", ") || "-"}</dd></div>
                </dl>
                <p className="muted">{record.notice}</p>
                <div className="ix-sumacts">
                  <button type="button" className="secondary" onClick={copySummary}>{copied ? x.copied : x.copy}</button>
                  <button type="button" className="secondary" onClick={() => saveFile("clerkifydx-intake-summary.txt", summaryText())}>{x.download}</button>
                </div>
                {user?.role === "patient" && record.record.suggestedUrgency !== "emergency_now" && (
                  <FindDoctor triageSessionId={p.sessionId} />
                )}
                {!user && <p className="muted">Create a patient account to request a doctor consultation.</p>}
              </section>
            )}
          </div>
        </div>

        <div className="ix-dock">
          {(p.error || micErr) && <p className="error ix-err">{p.error || micErr}</p>}
          {tool && (
            <div className="ix-pop" role="dialog" aria-label={tool === "body" ? x.bodyTitle : tool === "pain" ? x.painTitle : x.whenTitle}>
              <button type="button" className="ix-x" onClick={() => setTool(null)} aria-label={x.close}>{I.x}</button>
              {tool === "body" && (
                <div className="ix-bm">
                  <div className="ix-bmfig">
                    <div className="ix-seg" role="group">
                      <button type="button" aria-pressed={side === "front"} onClick={() => setSide("front")}>{x.front}</button>
                      <button type="button" aria-pressed={side === "back"} onClick={() => setSide("back")}>{x.back}</button>
                    </div>
                    <svg viewBox="0 0 200 400" role="group" aria-label={x.bodyTitle}>
                      {regs.map((r) => (
                        <rect key={r.key} className={`bm-r ${picked.includes(r.key) ? "on" : ""}`} x={r.x} y={r.y} width={r.w} height={r.h} rx={r.r}
                          tabIndex={0} role="button" aria-pressed={picked.includes(r.key)} aria-label={x.regions[r.key]}
                          onClick={() => setPicked((s) => (s.includes(r.key) ? s.filter((k) => k !== r.key) : [...s, r.key]))}
                          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setPicked((s) => (s.includes(r.key) ? s.filter((k) => k !== r.key) : [...s, r.key])); } }} />
                      ))}
                    </svg>
                  </div>
                  <div className="ix-bmside">
                    <h4>{x.bodyTitle}</h4>
                    <p className="muted">{picked.length ? picked.map((k) => x.regions[k as keyof typeof x.regions]).join(", ") : x.pickRegion}</p>
                    <button type="button" onClick={sendBody} disabled={!picked.length || busy}>{x.addBody}</button>
                  </div>
                </div>
              )}
              {tool === "pain" && (
                <div className="ix-pain">
                  <h4>{x.painTitle}</h4>
                  <div className="ix-scale">
                    {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                      <button key={n} type="button" className={n >= 7 ? "hi" : n >= 4 ? "mid" : ""} disabled={busy}
                        onClick={() => { setFacts((f) => ({ ...f, pain: n })); submit(x.painText(n)); }}>{n}</button>
                    ))}
                  </div>
                  <div className="ix-scalekey"><span>{x.mild}</span><span>{x.moderate}</span><span>{x.severe}</span></div>
                </div>
              )}
              {tool === "when" && (
                <div className="ix-when">
                  <h4>{x.whenTitle}</h4>
                  <div className="ix-chips">
                    {x.whenOpts.map((o) => <button key={o} type="button" disabled={busy} onClick={() => { setFacts((f) => ({ ...f, when: o })); submit(x.whenText(o)); }}>{o}</button>)}
                  </div>
                </div>
              )}
            </div>
          )}
          <div className="ix-tray" role="toolbar" aria-label="Quick inputs">
            <button type="button" aria-pressed={tool === "body"} onClick={() => setTool(tool === "body" ? null : "body")}>{I.body}{x.body}</button>
            <button type="button" aria-pressed={tool === "pain"} onClick={() => setTool(tool === "pain" ? null : "pain")}>{I.gauge}{x.pain}</button>
            <button type="button" aria-pressed={tool === "when"} onClick={() => setTool(tool === "when" ? null : "when")}>{I.clock}{x.dur}</button>
          </div>
          <div className="ix-box">
            <textarea ref={ta} rows={1} value={input} onChange={(e) => setInput(e.target.value)} placeholder={listening ? x.listening : x.ph || tr(language, "placeholder")} aria-label={tr(language, "placeholder")}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); } }} />
            {speechOk && <button type="button" className={`ix-mic ${listening ? "on" : ""}`} onClick={toggleMic} aria-pressed={listening} aria-label={x.mic}>{I.mic}</button>}
            <button type="button" className="ix-send" onClick={() => submit()} disabled={busy || !input.trim()} aria-label={tr(language, "send")}>{I.send}</button>
          </div>
          <p className="ix-fine">{t.stay} · {x.hint}</p>
        </div>
      </section>

      <button type="button" className={`ix-scrim ${open ? "on" : ""}`} aria-label={x.close} onClick={() => setOpen(false)} tabIndex={open ? 0 : -1} />
      <aside className={`ix-sheet ${open ? "open" : ""}`} aria-label={x.sheet}>
        <header className="ix-sh">
          <div><b>{x.sheet}</b><small>{x.sheetLive}</small></div>
          <button type="button" className="ix-x" onClick={() => setOpen(false)} aria-label={x.close}>{I.x}</button>
        </header>
        <div className="ix-ring" role="progressbar" aria-label={x.covered} aria-valuemin={0} aria-valuemax={100} aria-valuenow={ringPct}>
          <svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="18" /><circle className="v" cx="22" cy="22" r="18" strokeDasharray={`${(ringPct / 100) * 113.1} 113.1`} /></svg>
          <div><b>{sheet.done} / 5</b><span>{x.covered}</span></div>
        </div>
        <dl className="ix-fields">
          <div><dt>{x.concern}</dt><dd className={sheet.concern ? "" : "blank"}>{sheet.concern ?? x.notYet}</dd></div>
          <div><dt>{x.where}</dt><dd className={facts.where ? "" : "blank"}>{facts.where ?? x.notYet}</dd></div>
          <div><dt>{x.when}</dt><dd className={facts.when ? "" : "blank"}>{facts.when ?? x.notYet}</dd></div>
          <div><dt>{x.severity}</dt><dd className={sheet.pain != null ? "" : "blank"}>{sheet.pain != null ? <span className={`ix-pill ${sheet.pain >= 7 ? "hi" : sheet.pain >= 4 ? "mid" : ""}`}>{sheet.pain} / 10</span> : x.notYet}</dd></div>
        </dl>
        <ul className="ix-check">
          {sheet.list.map((l) => <li key={l.k} className={l.ok ? "ok" : ""}><span>{l.ok ? I.tick : null}</span>{l.k}</li>)}
        </ul>
        <p className={`ix-flag ${sheet.flagged ? "on" : ""}`}>{sheet.flagged ? x.flag : x.noFlag}</p>
        <div className="ix-shacts">
          <button type="button" className="ix-ghost" onClick={saveChat}>{I.down}<span>{x.save}</span></button>
          <button type="button" className="ix-ghost" onClick={p.onRestart}>{I.redo}<span>{x.newChat}</span></button>
        </div>
        <div className="ix-tipbox"><h4>{t.tips}</h4><ul><li>{t.tip1}</li><li>{t.tip2}</li><li>{t.tip3}</li></ul></div>
      </aside>
    </div>
  );
}

function urgencyOf(u: string) {
  if (u.includes("emergency")) return "complex";
  if (u.includes("urgent") || u.includes("soon")) return "intermediate";
  return "";
}
