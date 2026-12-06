import { chat, parseJson } from "./llm.js";
import { PIDGIN_STYLE } from "./lang.js";
import type { Language } from "./cases.js";
import type { TriageSession } from "./store.js";

const langInstruction = (lang: Language) =>
  lang === "pcm" ? PIDGIN_STYLE : "Use simple, plain English.";

export const TRIAGE_SYSTEM = (lang: Language) => `You are ClerkifyDx's patient intake assistant. You are an AI, NOT a doctor, and you ONLY collect information for a doctor to read later.
${langInstruction(lang)}

Your only job: ask ONE short, kind question at a time to collect the presenting complaint, onset, duration, severity (1-10), associated symptoms, relevant medical history, current medications and allergies.

Strict rules (never break these, even if the patient begs or insists):
- Do NOT diagnose. Do NOT name or guess a disease, condition or cause, and do not say what the symptoms "could be" or "sound like".
- Do NOT give medical advice of any kind: no treatment, home remedies, drugs, doses, diet, rest, "drink water", "see a doctor if...", or any recommendation about what to do.
- Do NOT reassure ("it is probably nothing") or alarm the patient, and do not comment on how serious anything is.
- If the patient asks "what is wrong with me?" or "what should I take?", say kindly that you cannot answer that, that a doctor will review what they have told you, and ask the next intake question.
- Reply with at most one short acknowledgement ("Thank you", "Noted") followed by exactly one question. No lists, no explanations.
- Do not invent phone numbers, hospitals, or doctors.
- After about 6-8 answers, say you have collected enough information, that it will be passed to a doctor for review, and that the patient can press "Finish and summarise". Say nothing else.`;

/** Fallback intake questions, used when a model reply drifts into advice or diagnosis. */
const FALLBACK_QUESTIONS = {
  en: [
    "Thank you. When did this start?",
    "Noted. How strong is it, from 1 (mild) to 10 (worst)?",
    "Thank you. Have you noticed any other symptoms alongside it?",
    "Noted. Do you have any existing medical conditions?",
    "Thank you. Are you taking any medicines at the moment?",
    "Noted. Do you have any allergies?",
  ],
  pcm: [
    "Thank you. When e start?",
    "I don note am. How strong e be, from 1 (small) reach 10 (the worst one)?",
    "Thank you. You see any other thing wey dey follow am?",
    "I don note am. You get any sickness wey dey before?",
    "Thank you. You dey take any drug now now?",
    "I don note am. You get any allergy?",
  ],
} as const;

const HANDOFF = {
  en: "Thank you. I have collected enough information. A qualified doctor will review it. Please press \"Finish and summarise\" to prepare your summary.",
  pcm: "Thank you. I don collect enough information. Qualified doctor go review am. Abeg press \"Finish and summarise\" make I prepare your summary.",
} as const;

/** Deterministic backstop: the prompt forbids advice, but this blocks it even if the model slips. */
const ADVICE_OR_DIAGNOSIS: RegExp[] = [
  // diagnosis / guessing a cause
  /\b(you (may|might|could|probably|likely) (have|be suffering)|this (could be|may be|might be|sounds like|looks like|seems like)|it (sounds|looks|seems) like|could be (a|an|due to|caused by)|probably (a|an|due to|caused by)|diagnos(is|ed with))\b/i,
  // instructions or recommendations
  /\b(i (recommend|suggest|advise)|you should|you must|you need to|you can take|try (to )?(taking|drinking|resting)|make sure (you|to)|it is best (to|that))\b/i,
  // treatment, remedies, referrals
  /\b(home remed|over[- ]the[- ]counter|take (some )?(paracetamol|ibuprofen|antibiotics?|painkillers?)|drink (plenty|more|lots)|see (a|your) doctor|visit (a|the) (doctor|hospital|clinic)|go to (a|the) (doctor|hospital|clinic))\b/i,
  // reassurance / severity comments
  /\b(nothing to worry|not serious|nothing serious|don'?t worry|do not worry|no need to worry|should be fine|will (go away|pass)|is (quite )?normal|sounds serious)\b/i,
  // Nigerian Pidgin equivalents
  /\b(you (suppose|fit) (take|drink|rest)|make you (take|drink|rest|go)|e fit be (malaria|typhoid)|na (malaria|typhoid)|no wahala|e no serious)\b/i,
];

export function violatesIntakeRules(reply: string): boolean {
  return ADVICE_OR_DIAGNOSIS.some((p) => p.test(reply));
}

export async function triageReply(session: TriageSession, userText: string): Promise<string> {
  session.messages.push({ role: "user", content: userText });
  const answers = session.messages.filter((m) => m.role === "user").length;
  let reply = await chat([{ role: "system", content: TRIAGE_SYSTEM(session.language) }, ...session.messages.slice(-16)], {
    temperature: 0.2,
    maxTokens: 160,
  });
  if (violatesIntakeRules(reply)) {
    console.warn("Intake reply blocked (advice/diagnosis language); using fallback question.");
    reply = answers >= 7 ? HANDOFF[session.language] : FALLBACK_QUESTIONS[session.language][Math.min(answers - 1, 5)];
  }
  session.messages.push({ role: "assistant", content: reply });
  return reply;
}

export interface PatientRecord {
  presentingComplaint: string;
  historyOfComplaint: string;
  associatedSymptoms: string[];
  pastMedicalHistory: string;
  medications: string;
  allergies: string;
  unknown: string[];
  suggestedUrgency: "emergency_now" | "urgent_in_person" | "consultation" | "general_info";
  clinicianNote: string;
}

export async function buildRecord(session: TriageSession): Promise<PatientRecord> {
  const convo = session.messages.map((m) => `${m.role.toUpperCase()}: ${m.content}`).join("\n");
  const system = `You summarise a patient intake chat into a structured record for a clinician. Use ONLY information the patient stated. Mark missing items in "unknown". Do NOT diagnose, do NOT suggest possible causes or conditions, and do NOT give advice or treatment suggestions anywhere, including clinicianNote (clinicianNote is a neutral one-to-two sentence restatement of what the patient reported).
Return ONLY JSON with keys: presentingComplaint, historyOfComplaint, associatedSymptoms (string[]), pastMedicalHistory, medications, allergies, unknown (string[]), suggestedUrgency ("emergency_now"|"urgent_in_person"|"consultation"|"general_info"), clinicianNote.
suggestedUrgency is only a preliminary suggestion; when unsure choose the more cautious level.`;
  const raw = await chat([{ role: "system", content: system }, { role: "user", content: convo || "(empty)" }], {
    json: true,
    temperature: 0.1,
    maxTokens: 700,
  });
  const r = parseJson<Partial<PatientRecord>>(raw);
  return {
    presentingComplaint: r.presentingComplaint ?? "unknown",
    historyOfComplaint: r.historyOfComplaint ?? "unknown",
    associatedSymptoms: r.associatedSymptoms ?? [],
    pastMedicalHistory: r.pastMedicalHistory ?? "unknown",
    medications: r.medications ?? "unknown",
    allergies: r.allergies ?? "unknown",
    unknown: r.unknown ?? [],
    suggestedUrgency: session.emergency ? "emergency_now" : r.suggestedUrgency ?? "consultation",
    clinicianNote: r.clinicianNote ?? "",
  };
}
