/** Original illustrations in the brand palette. They use theme variables so they work in light and dark. */
const C = { blue: "#2262E0", deep: "#1E56C4", cyan: "#01F4FC", cyanD: "#00BED8", red: "#C62828" };
const base = { viewBox: "0 0 260 200", role: "img", xmlns: "http://www.w3.org/2000/svg" } as const;

export function HistoryArt() {
  return (
    <svg {...base} aria-label="A clerking sheet with ticked questions and two speech bubbles">
      <rect x="40" y="26" width="132" height="158" rx="6" fill="var(--card)" stroke="var(--ink)" strokeWidth="2.5" />
      <rect x="82" y="16" width="48" height="22" rx="5" fill={C.deep} />
      {[56, 86, 116, 146].map((y, i) => (
        <g key={y}>
          <rect x="58" y={y} width="14" height="14" rx="3" fill={i < 3 ? C.blue : "none"} stroke={C.blue} strokeWidth="2" />
          {i < 3 && <path d={`M61 ${y + 7} l3 3 l6 -7`} stroke="#fff" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />}
          <rect x="82" y={y + 4} width={i === 3 ? 56 : 72} height="6" rx="3" fill="var(--line)" />
        </g>
      ))}
      <path d="M150 62h86a8 8 0 0 1 8 8v34a8 8 0 0 1-8 8h-58l-16 14v-14h-12a8 8 0 0 1-8-8V70a8 8 0 0 1 8-8z" fill={C.blue} />
      <text x="197" y="97" textAnchor="middle" fontSize="30" fontWeight="800" fill={C.cyan} fontFamily="Archivo, sans-serif">?</text>
      <path d="M178 140h50a8 8 0 0 1 8 8v20a8 8 0 0 1-8 8h-4v12l-14-12h-32a8 8 0 0 1-8-8v-20a8 8 0 0 1 8-8z" fill="var(--tint)" stroke={C.cyanD} strokeWidth="2.5" />
      <rect x="184" y="152" width="40" height="5" rx="2.5" fill={C.cyanD} /><rect x="184" y="163" width="26" height="5" rx="2.5" fill={C.cyanD} opacity=".6" />
    </svg>
  );
}

export function LabArt() {
  const tubes = [
    { x: 44, h: 62, c: C.red }, { x: 94, h: 38, c: C.blue }, { x: 144, h: 74, c: C.cyanD },
  ];
  return (
    <svg {...base} aria-label="Three test tubes in a rack">
      {tubes.map((t) => (
        <g key={t.x}>
          <path d={`M${t.x} 40h30v92a15 15 0 0 1-30 0z`} fill="var(--card)" stroke="var(--ink)" strokeWidth="2.5" />
          <path d={`M${t.x + 2.5} ${147 - t.h}h25v${t.h - 15}a12.5 12.5 0 0 1-25 0z`} fill={t.c} />
          <rect x={t.x - 4} y="34" width="38" height="9" rx="3" fill="var(--ink)" />
        </g>
      ))}
      <rect x="28" y="150" width="190" height="14" rx="4" fill={C.deep} />
      <rect x="28" y="164" width="12" height="22" fill={C.deep} /><rect x="206" y="164" width="12" height="22" fill={C.deep} />
      <path d="M220 52c9 14 14 22 14 31a14 14 0 0 1-28 0c0-9 5-17 14-31z" fill={C.red} />
      <path d="M214 86a8 8 0 0 0 6 7" stroke="#fff" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function ShieldArt() {
  return (
    <svg {...base} aria-label="A shield with a heartbeat line through it">
      <path d="M130 18l78 28v52c0 44-30 72-78 86-48-14-78-42-78-86V46z" fill={C.deep} />
      <path d="M130 34l62 22v42c0 34-23 56-62 69-39-13-62-35-62-69V56z" fill={C.blue} />
      <path d="M72 102h30l10-24 16 52 12-34 8 6h34" stroke={C.cyan} strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="206" cy="38" r="20" fill="var(--card)" stroke={C.cyanD} strokeWidth="3" />
      <path d="M197 38l7 7 11-13" stroke={C.cyanD} strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ConsultArt() {
  return (
    <svg {...base} aria-label="A phone showing a conversation and a doctor's summary">
      <rect x="78" y="14" width="104" height="172" rx="16" fill="var(--card)" stroke="var(--ink)" strokeWidth="2.5" />
      <rect x="116" y="22" width="28" height="5" rx="2.5" fill="var(--ink)" />
      <rect x="92" y="42" width="62" height="24" rx="8" fill="var(--tint)" /><rect x="100" y="51" width="40" height="5" rx="2.5" fill={C.blue} />
      <rect x="106" y="74" width="62" height="24" rx="8" fill={C.blue} /><rect x="114" y="83" width="40" height="5" rx="2.5" fill="#fff" />
      <rect x="92" y="106" width="52" height="24" rx="8" fill="var(--tint)" /><rect x="100" y="115" width="32" height="5" rx="2.5" fill={C.blue} />
      <rect x="92" y="142" width="76" height="32" rx="6" fill="none" stroke={C.cyanD} strokeWidth="2.5" strokeDasharray="5 4" />
      <rect x="100" y="151" width="48" height="5" rx="2.5" fill={C.cyanD} /><rect x="100" y="161" width="30" height="5" rx="2.5" fill={C.cyanD} opacity=".6" />
      <circle cx="206" cy="62" r="26" fill={C.deep} />
      <path d="M206 48v28M192 62h28" stroke={C.cyan} strokeWidth="7" strokeLinecap="round" />
    </svg>
  );
}
