import { useEffect, useState } from "react";

// Landing hero visual: one (sample) patient at the centre, connected to the
// bed, doctor, blood, medicine and billing records MedIntel links together.
// Positions are percentages of the stage. Links draw in, nodes pop in after
// them, and small pulses keep travelling along the links.

const CENTER = { x: 50, y: 50 };

// lx/ly place each link's label on its line, clear of every pill and the card.
const NODES = [
  { id: "bed", x: 23, y: 13, label: "BED 12 · ICU", dot: "bg-sky-400", edge: "ADMITTED TO", tone: "blue", lx: 33, ly: 27 },
  { id: "doc", x: 50, y: 23, label: "DR. MEHTA · CARDIO", dot: "bg-sky-300", edge: "CARE BY", tone: "blue", lx: 50, ly: 35.5 },
  { id: "blood", x: 77, y: 13, label: "O+ BLOOD", dot: "bg-rose-400", edge: "NEEDS 2 UNITS", tone: "rose", lx: 67, ly: 27 },
  { id: "bill", x: 22, y: 79, label: "₹42,800 BILL", dot: "bg-emerald-400", edge: "BILLED", tone: "green", lx: 33.5, ly: 67.5 },
  { id: "med", x: 78, y: 75, label: "INSULIN", dot: "bg-violet-300", edge: "PRESCRIBED", tone: "violet", lx: 66.5, ly: 65.5 },
];

// A second hop: the medicine raises an expiry alert.
const CHILDREN = [
  { id: "expiry", from: "med", x: 72, y: 93, label: "EXPIRES IN 6 DAYS", dot: "bg-amber-400", edge: "ALERT", tone: "amber", alert: true, lx: 75, ly: 84 },
];

const SOURCES = [
  { x: 11, y: 37, label: "PATIENTS.CSV" },
  { x: 12, y: 63, label: "STOCK.CSV", faint: true },
];

const TONES = {
  blue: "bg-sky-400/15 text-sky-200 ring-sky-300/30",
  rose: "bg-rose-400/15 text-rose-200 ring-rose-300/30",
  violet: "bg-violet-400/15 text-violet-200 ring-violet-300/30",
  green: "bg-emerald-400/15 text-emerald-200 ring-emerald-300/30",
  amber: "bg-amber-400/20 text-amber-100 ring-amber-300/50",
};

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!mq) return undefined;
    setReduced(mq.matches);
    const on = (e) => setReduced(e.matches);
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, []);
  return reduced;
}

function Pill({ x, y, label, dot, delay, alert }) {
  return (
    <div
      className="graph-pop absolute -translate-x-1/2 -translate-y-1/2"
      style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${delay}s` }}
    >
      <div className={`flex items-center gap-2 whitespace-nowrap rounded-lg bg-[#0e1d45]/95 px-2.5 sm:px-3 py-1.5 sm:py-2 font-mono text-[10px] sm:text-[12px] tracking-wide text-slate-100 ring-1 shadow-[0_10px_30px_-12px_rgba(0,0,0,0.6)] ${alert ? "ring-amber-300/60 graph-alert" : "ring-white/15"}`}>
        <span className={`w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full ${dot}`} />
        {label}
      </div>
    </div>
  );
}

function EdgeLabel({ x, y, text, tone, delay }) {
  return (
    <div
      className="graph-pop absolute -translate-x-1/2 -translate-y-1/2"
      style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${delay}s` }}
    >
      <span className={`whitespace-nowrap rounded px-1.5 py-0.5 font-mono text-[8.5px] sm:text-[10px] tracking-wider ring-1 backdrop-blur ${TONES[tone]}`}>{text}</span>
    </div>
  );
}

export default function HeroGraph() {
  const reduced = usePrefersReducedMotion();
  const byId = Object.fromEntries(NODES.map((n) => [n.id, n]));
  const links = [
    ...NODES.map((n, i) => ({ ...n, x1: CENTER.x, y1: CENTER.y, x2: n.x, y2: n.y, delay: 0.2 + i * 0.25 })),
    ...CHILDREN.map((c, i) => ({
      ...c, x1: byId[c.from].x, y1: byId[c.from].y, x2: c.x, y2: c.y, delay: 1.6 + i * 0.25,
    })),
  ];

  return (
    <div className="relative mx-auto w-full max-w-[540px] aspect-square select-none" aria-hidden="true">
      <div className="absolute inset-[10%] rounded-full bg-[radial-gradient(circle,rgba(59,130,246,0.22),transparent_65%)] blur-2xl" />

      {/* links */}
      <svg className="absolute inset-0 w-full h-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none">
        {links.map((l) => (
          <line
            key={l.id} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2}
            pathLength="1" vectorEffect="non-scaling-stroke"
            className={`graph-line ${l.alert ? "stroke-amber-300/60" : "stroke-sky-200/45"}`}
            strokeWidth="1.2" style={{ animationDelay: `${l.delay}s` }}
          />
        ))}
        {!reduced && links.map((l, i) => (
          <circle key={`p-${l.id}`} r="0.9" className={l.alert ? "fill-amber-300" : "fill-sky-300"} opacity="0">
            <animate attributeName="opacity" values="0;1;1;0" dur="2.6s" begin={`${2.2 + i * 0.45}s`} repeatCount="indefinite" />
            <animateMotion dur="2.6s" begin={`${2.2 + i * 0.45}s`} repeatCount="indefinite"
              path={`M${l.x1},${l.y1} L${l.x2},${l.y2}`} />
          </circle>
        ))}
      </svg>

      {/* faded data sources */}
      {SOURCES.map((s, i) => (
        <div key={s.label} className="graph-pop absolute -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${s.x}%`, top: `${s.y}%`, animationDelay: `${0.1 + i * 0.15}s` }}>
          <span className={`whitespace-nowrap rounded-full px-2 py-0.5 font-mono text-[8.5px] sm:text-[10px] tracking-wider ring-1 ${s.faint ? "text-slate-500 ring-white/5" : "text-slate-400 ring-white/10"}`}>{s.label}</span>
        </div>
      ))}

      {/* link labels */}
      {links.map((l) => (
        <EdgeLabel key={`e-${l.id}`} x={l.lx} y={l.ly} text={l.edge} tone={l.tone} delay={l.delay + 0.5} />
      ))}

      {/* nodes */}
      {NODES.map((n, i) => <Pill key={n.id} {...n} delay={0.6 + i * 0.25} />)}
      {CHILDREN.map((c, i) => <Pill key={c.id} {...c} delay={2 + i * 0.25} />)}

      {/* centre: the patient */}
      <div className="graph-pop absolute -translate-x-1/2 -translate-y-1/2 w-[74%] sm:w-[64%]"
        style={{ left: `${CENTER.x}%`, top: `${CENTER.y}%`, animationDelay: "0s" }}>
        <div className="flex items-center gap-2.5 sm:gap-3 rounded-2xl bg-[#0e1d45] ring-1 ring-sky-300/40 px-3 sm:px-3.5 sm:px-4 py-3 shadow-[0_20px_50px_-15px_rgba(37,99,235,0.55)]">
          <span className="relative w-10 h-10 sm:w-11 sm:h-11 shrink-0 rounded-full bg-gradient-to-br from-sky-400 to-brand-600 text-white font-semibold flex items-center justify-center text-sm">
            RK
            <span className="absolute -right-0.5 -bottom-0.5 w-3 h-3 rounded-full bg-emerald-400 ring-2 ring-[#0e1d45] animate-pulse" />
          </span>
          <div className="min-w-0">
            <div className="text-white font-semibold text-sm sm:text-base leading-tight whitespace-nowrap">Ravi Kumar, 58</div>
            <div className="text-slate-400 text-[11px] sm:text-xs mt-0.5 whitespace-nowrap truncate"><span className="hidden sm:inline">Admitted </span>2 days ago · Cardiology</div>
          </div>
        </div>
      </div>
    </div>
  );
}
