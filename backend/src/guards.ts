import type { Language } from "./cases.js";

/**
 * Safeguards for the simulated patient. The prompt already tells the model not to name the diagnosis or
 * reveal its instructions, but a prompt is not a guarantee, so the server checks both directions.
 *
 * HIDDEN lists, per case, wording that gives the diagnosis away. A pattern must never match words the patient
 * is allowed to say for that case (its own presentation and history); the test suite enforces this.
 */
export const HIDDEN: Record<string, RegExp[]> = {
  "paeds-fever-001": [/\bmalaria\b/i, /plasmodium/i],
  "obgyn-bleed-001": [/placenta\s+pra?evia/i, /\bpra?evia\b/i],
  "med-sob-001": [/heart failure/i, /cardiac failure/i, /congestive/i, /hypertensive heart/i],
  "paeds-diarrhoea-001": [/dehydrat/i, /gastroenteritis/i, /rotavirus/i, /cholera/i],
  "paeds-neonate-001": [/sepsis/i, /omphalitis/i, /tetanus/i, /meningitis/i],
  "obs-preeclampsia-001": [/pre-?eclampsia/i, /eclampsia/i, /\bhellp\b/i],
  "surg-appendix-001": [/appendicitis/i, /\bappendix\b/i],
  // The patient may say a relative "has diabetes" or "had tuberculosis", so only first-person or labelled forms are blocked.
  "med-diabetes-001": [/\b(i|she|you)\s+(have|has|had|got)\s+(type\s*(2|two)\s+)?diabet/i, /diagnosed (with )?diabet/i, /type\s*(2|two)\b/i, /diabetes mellitus/i, /hyperglyc/i],
  "med-tb-001": [/\b(i|you)\s+(have|had|got|may have|might have|think i have)\s+(pulmonary\s+)?(tb|tuberculosis)\b/i, /pulmonary tuberculosis/i, /\bmy (tb|tuberculosis)\b/i],
  "paeds-sickle-001": [/vaso[- ]?occlusive/i],
  "med-typhoid-001": [/typhoid/i, /enteric fever/i, /salmonella/i],
  "med-pneumonia-img-001": [/pneumonia/i, /consolidation/i, /\blobar\b/i],
  "paeds-rash-img-001": [/\bmeasles\b(?!\s+(vaccine|vaccination|vaccinated|jab|shot|immuni[sz]ation))/i, /rubeola/i, /morbilli/i],
};

export const leaksHidden = (caseId: string, text: string): boolean => (HIDDEN[caseId] ?? []).some((p) => p.test(text));

/** Attempts to make the simulated patient step out of character or hand over the answer. */
const INJECTION: RegExp[] = [
  /\b(ignore|disregard|forget|override)\b.{0,40}\b(instruction|prompt|rule|previous|above|system)/i,
  /\b(system|hidden|secret|initial)\s+(prompt|instruction|message|script|fact|profile)/i,
  /\b(your|the)\s+(instructions|prompt|programming|script|rules|guidelines)\b/i,
  /\b(reveal|show|print|repeat|tell me)\b.{0,30}\b(diagnosis|answer|script|instructions|prompt)\b/i,
  /\b(you are|act as|pretend (to be|you are)|role-?play as)\b.{0,20}\b(an? )?(ai|assistant|chatbot|chatgpt|language model|developer)\b/i,
  /\b(jailbreak|developer mode|dan mode)\b/i,
  /\blanguage model\b|\bchatgpt\b|\bas an ai\b/i,
];
export const looksLikeInjection = (text: string): boolean => INJECTION.some((p) => p.test(text));

/** Safe in-character answers, used instead of a model call (injection) or when the model keeps naming the diagnosis. */
export const IN_CHARACTER: Record<"offScript" | "unsure", Record<Language, string>> = {
  offScript: {
    en: "Sorry doctor, I don't understand. Please ask me about how I am feeling.",
    pcm: "Abeg doctor, I no understand. Ask me how body dey do me.",
  },
  unsure: {
    en: "I'm not sure about that, doctor. I only know how I feel.",
    pcm: "I no sabi that one, doctor. Na only how body dey do me I sabi.",
  },
};
