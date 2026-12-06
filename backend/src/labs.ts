/**
 * Simulated investigations for the student clerking flow.
 * Results are fixed, case-consistent teaching data (NOT real patient results and NOT AI-generated),
 * so they are deterministic, instant and free. Every response carries an educational disclaimer.
 */
export type TestId = "bp" | "fbc" | "glucose" | "urinalysis" | "malaria" | "lipid";
export type Flag = "normal" | "high" | "low" | "abnormal";

export interface Parameter {
  name: string;
  value: string;
  unit?: string;
  reference?: string;
  flag: Flag;
}
export interface TestResult {
  test: TestId;
  label: string;
  parameters: Parameter[];
  note?: string;
}

export const TESTS: { id: TestId; label: string }[] = [
  { id: "bp", label: "Blood pressure" },
  { id: "fbc", label: "Full blood count (FBC)" },
  { id: "glucose", label: "Blood glucose (random)" },
  { id: "urinalysis", label: "Urinalysis (dipstick)" },
  { id: "malaria", label: "Malaria parasite test" },
  { id: "lipid", label: "Lipid profile" },
];

type Profile = "adult" | "child" | "infant" | "neonate" | "pregnant";
const PROFILE: Record<string, Profile> = {
  "paeds-fever-001": "child",
  "obgyn-bleed-001": "pregnant",
  "med-sob-001": "adult",
  "paeds-diarrhoea-001": "infant",
  "paeds-neonate-001": "neonate",
  "obs-preeclampsia-001": "pregnant",
  "surg-appendix-001": "adult",
  "med-diabetes-001": "adult",
  "med-tb-001": "adult",
  "paeds-sickle-001": "child",
  "med-typhoid-001": "adult",
  "med-pneumonia-img-001": "adult",
  "paeds-rash-img-001": "child",
};

const p = (name: string, value: string, unit?: string, reference?: string, flag: Flag = "normal"): Parameter => ({ name, value, unit, reference, flag });

/* ---------- normal baselines by age group ---------- */
const NORMAL_BP: Record<Profile, [string, string]> = {
  adult: ["118/76", "90-120 / 60-80"],
  child: ["98/60", "90-110 / 55-70"],
  infant: ["88/56", "80-100 / 50-65"],
  neonate: ["72/42", "60-90 / 30-60"],
  pregnant: ["112/70", "< 140 / < 90"],
};
const NORMAL_FBC: Record<Profile, Parameter[]> = {
  adult: [p("Haemoglobin", "13.8", "g/dL", "12.0-16.0"), p("WBC", "6.8", "x10^9/L", "4.0-11.0"), p("Platelets", "260", "x10^9/L", "150-450")],
  child: [p("Haemoglobin", "12.2", "g/dL", "11.5-13.5"), p("WBC", "8.4", "x10^9/L", "5.5-15.5"), p("Platelets", "300", "x10^9/L", "150-450")],
  infant: [p("Haemoglobin", "11.6", "g/dL", "10.5-13.5"), p("WBC", "9.6", "x10^9/L", "6.0-17.0"), p("Platelets", "340", "x10^9/L", "150-450")],
  neonate: [p("Haemoglobin", "17.0", "g/dL", "14.0-22.0"), p("WBC", "12.0", "x10^9/L", "9.0-30.0"), p("Platelets", "260", "x10^9/L", "150-450")],
  pregnant: [p("Haemoglobin", "11.8", "g/dL", "> 11.0"), p("WBC", "9.4", "x10^9/L", "4.0-14.0"), p("Platelets", "230", "x10^9/L", "150-450")],
};

const bp = (v: string, ref: string, flag: Flag = "normal"): Parameter[] => [p("Blood pressure", v, "mmHg", ref, flag)];

/* ---------- case-specific results (anything missing falls back to a normal result) ---------- */
interface Override { params: Parameter[]; note?: string }
const O: Record<string, Partial<Record<TestId, Override>>> = {
  "paeds-fever-001": {
    bp: { params: bp("94/58", "90-110 / 55-70") },
    fbc: { params: [p("Haemoglobin", "9.6", "g/dL", "11.5-13.5", "low"), p("WBC", "6.1", "x10^9/L", "5.5-15.5"), p("Platelets", "98", "x10^9/L", "150-450", "low")] },
    glucose: { params: [p("Random blood glucose", "4.6", "mmol/L", "3.9-7.8")] },
    urinalysis: { params: urine({ ketones: "trace" }) },
    malaria: { params: [p("Rapid diagnostic test", "POSITIVE (P. falciparum)", undefined, "Negative", "abnormal"), p("Thick film parasite density", "15,200", "parasites/uL", "0", "high")], note: "Thin film: ring forms only, no schizonts." },
  },
  "obgyn-bleed-001": {
    bp: { params: bp("108/66", "< 140 / < 90") },
    fbc: { params: [p("Haemoglobin", "9.8", "g/dL", "> 11.0", "low"), p("WBC", "11.9", "x10^9/L", "4.0-14.0"), p("Platelets", "224", "x10^9/L", "150-450")] },
    glucose: { params: [p("Random blood glucose", "5.2", "mmol/L", "3.9-7.8")] },
    lipid: { params: lipid("6.1", "3.5", "1.6", "2.4"), note: "Lipids rise physiologically in pregnancy." },
  },
  "med-sob-001": {
    bp: { params: bp("168/102", "90-120 / 60-80", "high") },
    fbc: { params: [p("Haemoglobin", "12.1", "g/dL", "13.0-17.0", "low"), p("WBC", "7.4", "x10^9/L", "4.0-11.0"), p("Platelets", "245", "x10^9/L", "150-450")] },
    glucose: { params: [p("Random blood glucose", "6.1", "mmol/L", "3.9-7.8")] },
    urinalysis: { params: urine({ protein: "trace" }) },
    lipid: { params: lipid("6.2", "4.1", "0.9", "2.3", true) },
  },
  "paeds-diarrhoea-001": {
    bp: { params: bp("78/42", "80-100 / 50-65", "low") , note: "Low for age. Interpret with hydration status." },
    glucose: { params: [p("Random blood glucose", "4.0", "mmol/L", "3.3-7.8")] },
    urinalysis: { params: urine({ sg: "1.030", ketones: "+" }, "sg") },
  },
  "paeds-neonate-001": {
    bp: { params: bp("64/36", "60-90 / 30-60") },
    fbc: { params: [p("Haemoglobin", "16.2", "g/dL", "14.0-22.0"), p("WBC", "3.4", "x10^9/L", "9.0-30.0", "low"), p("Platelets", "92", "x10^9/L", "150-450", "low")] },
    glucose: { params: [p("Random blood glucose", "2.2", "mmol/L", "2.6-7.0", "low")] },
  },
  "obs-preeclampsia-001": {
    bp: { params: bp("168/112", "< 140 / < 90", "high"), note: "Repeat reading 15 minutes later: 164/110 mmHg." },
    fbc: { params: [p("Haemoglobin", "11.4", "g/dL", "> 11.0"), p("WBC", "10.2", "x10^9/L", "4.0-14.0"), p("Platelets", "88", "x10^9/L", "150-450", "low")] },
    glucose: { params: [p("Random blood glucose", "4.8", "mmol/L", "3.9-7.8")] },
    urinalysis: { params: urine({ protein: "+++" }) },
    lipid: { params: lipid("6.0", "3.4", "1.6", "2.3"), note: "Lipids rise physiologically in pregnancy." },
  },
  "surg-appendix-001": {
    bp: { params: bp("118/74", "90-120 / 60-80") },
    fbc: { params: [p("Haemoglobin", "14.2", "g/dL", "13.0-17.0"), p("WBC", "15.6", "x10^9/L", "4.0-11.0", "high"), p("Platelets", "290", "x10^9/L", "150-450")], note: "Neutrophilia on differential (82%)." },
    glucose: { params: [p("Random blood glucose", "5.6", "mmol/L", "3.9-7.8")] },
    urinalysis: { params: urine({ ketones: "+", leuco: "trace" }), note: "Mild leucocyturia can occur with an inflamed appendix near the bladder." },
  },
  "med-diabetes-001": {
    bp: { params: bp("134/86", "90-120 / 60-80", "high") },
    glucose: { params: [p("Random blood glucose", "18.6", "mmol/L", "3.9-7.8", "high")] },
    urinalysis: { params: urine({ sg: "1.032", glucose: "++++", ketones: "trace" }, "sg") },
    lipid: { params: lipid("6.0", "3.9", "0.9", "2.8", true) },
  },
  "med-tb-001": {
    fbc: { params: [p("Haemoglobin", "10.9", "g/dL", "13.0-17.0", "low"), p("WBC", "9.8", "x10^9/L", "4.0-11.0"), p("Platelets", "420", "x10^9/L", "150-450")] },
    glucose: { params: [p("Random blood glucose", "5.0", "mmol/L", "3.9-7.8")] },
  },
  "paeds-sickle-001": {
    bp: { params: bp("100/62", "90-110 / 55-70") },
    fbc: { params: [p("Haemoglobin", "7.2", "g/dL", "11.5-13.5", "low"), p("WBC", "14.8", "x10^9/L", "5.5-15.5", "high"), p("Platelets", "480", "x10^9/L", "150-450", "high")], note: "Reticulocytosis; sickle cells seen on film. Interpret against his usual steady-state haemoglobin." },
    urinalysis: { params: urine({ sg: "1.006", protein: "trace" }, "sg"), note: "Dilute urine: reduced concentrating ability is typical in sickle cell disease." },
  },
  "med-typhoid-001": {
    fbc: { params: [p("Haemoglobin", "11.4", "g/dL", "12.0-16.0", "low"), p("WBC", "3.6", "x10^9/L", "4.0-11.0", "low"), p("Platelets", "138", "x10^9/L", "150-450", "low")] },
    urinalysis: { params: urine({ ketones: "+" }) },
    malaria: { params: [p("Rapid diagnostic test", "Negative", undefined, "Negative"), p("Thick film", "No parasites seen", undefined, "None")], note: "Patient took an antimalarial before testing; a negative result does not fully exclude partially treated infection." },
  },
  "med-pneumonia-img-001": {
    fbc: { params: [p("Haemoglobin", "14.0", "g/dL", "13.0-17.0"), p("WBC", "17.9", "x10^9/L", "4.0-11.0", "high"), p("Platelets", "360", "x10^9/L", "150-450")], note: "Neutrophilia on differential (86%)." },
    glucose: { params: [p("Random blood glucose", "6.3", "mmol/L", "3.9-7.8")] },
  },
  "paeds-rash-img-001": {
    bp: { params: bp("94/56", "90-110 / 55-70") },
    fbc: { params: [p("Haemoglobin", "11.8", "g/dL", "11.5-13.5"), p("WBC", "4.4", "x10^9/L", "5.5-15.5", "low"), p("Platelets", "210", "x10^9/L", "150-450")], note: "Lymphopenia on differential." },
    urinalysis: { params: urine({ sg: "1.028", ketones: "+" }, "sg") },
  },
};

/* ---------- builders ---------- */
function urine(o: Partial<Record<"sg" | "protein" | "glucose" | "ketones" | "leuco", string>> = {}, _flagSg?: "sg"): Parameter[] {
  const sg = o.sg ?? "1.018";
  const sgNum = Number(sg);
  const sgFlag: Flag = sgNum > 1.03 ? "high" : sgNum < 1.008 ? "low" : "normal";
  const neg = (v: string | undefined) => v ?? "Negative";
  const f = (v: string | undefined): Flag => (v && v !== "Negative" ? "abnormal" : "normal");
  return [
    p("Appearance", sgFlag === "low" ? "Pale, clear" : sgFlag === "high" ? "Dark yellow" : "Pale yellow, clear"),
    p("Specific gravity", sg, undefined, "1.005-1.030", sgFlag),
    p("pH", "6.0", undefined, "4.5-8.0"),
    p("Protein", neg(o.protein), undefined, "Negative", f(o.protein)),
    p("Glucose", neg(o.glucose), undefined, "Negative", f(o.glucose)),
    p("Ketones", neg(o.ketones), undefined, "Negative", f(o.ketones)),
    p("Blood", "Negative", undefined, "Negative"),
    p("Leucocytes", neg(o.leuco), undefined, "Negative", f(o.leuco)),
    p("Nitrite", "Negative", undefined, "Negative"),
  ];
}
function lipid(tc: string, ldl: string, hdl: string, tg: string, abnormal = false): Parameter[] {
  return [
    p("Total cholesterol", tc, "mmol/L", "< 5.2", abnormal ? "high" : "normal"),
    p("LDL cholesterol", ldl, "mmol/L", "< 3.4", abnormal ? "high" : "normal"),
    p("HDL cholesterol", hdl, "mmol/L", "> 1.0", abnormal ? "low" : "normal"),
    p("Triglycerides", tg, "mmol/L", "< 1.7", abnormal ? "high" : "normal"),
  ];
}

function normalResult(test: TestId, profile: Profile): Override {
  switch (test) {
    case "bp": { const [v, r] = NORMAL_BP[profile]; return { params: bp(v, r) }; }
    case "fbc": return { params: NORMAL_FBC[profile] };
    case "glucose": return { params: [p("Random blood glucose", "5.0", "mmol/L", "3.9-7.8")] };
    case "urinalysis": return { params: urine() };
    case "malaria": return { params: [p("Rapid diagnostic test", "Negative", undefined, "Negative"), p("Thick film", "No parasites seen", undefined, "None")] };
    case "lipid": return { params: lipid("4.6", "2.6", "1.3", "1.1"), note: profile === "adult" || profile === "pregnant" ? undefined : "Not routinely indicated at this age; values shown are normal for age." };
  }
}

export function isTestId(x: string): x is TestId {
  return TESTS.some((t) => t.id === x);
}

export function getTestResult(caseId: string, test: TestId): TestResult {
  const profile = PROFILE[caseId] ?? "adult";
  const base = normalResult(test, profile);
  const ov = O[caseId]?.[test];
  const chosen = ov ?? base;
  const label = TESTS.find((t) => t.id === test)!.label;
  return { test, label, parameters: chosen.params, note: chosen.note ?? base.note };
}

/** One-line summary stored in the transcript so the clerking review can see what the learner chose to investigate. */
export function summarise(r: TestResult): string {
  const abn = r.parameters.filter((x) => x.flag !== "normal");
  if (!abn.length) return `${r.label}: within normal limits`;
  return `${r.label}: ${abn.map((x) => `${x.name} ${x.value}${x.unit ? " " + x.unit : ""} (${x.flag})`).join(", ")}`;
}

export const LAB_DISCLAIMER = "Simulated teaching result for this case only. Not a real patient and not a clinical report.";
