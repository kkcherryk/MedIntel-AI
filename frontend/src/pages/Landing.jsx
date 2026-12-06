import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Icon } from "../components/AppShell";
import DnaHelix from "../components/DnaHelix";

const MODULES = [
  { icon: "users", title: "Patients", text: "Footfall, admissions and repeat-visit trends at a glance." },
  { icon: "bed", title: "Bed Management", text: "Live occupancy by department, so you know where capacity is." },
  { icon: "droplet", title: "Blood Bank", text: "Stock by blood group with a 7-day demand forecast." },
  { icon: "package", title: "Pharmacy", text: "Stock, reorder levels, expiry tracking and a barcode scanner." },
  { icon: "trending-up", title: "Revenue", text: "Department-wise revenue, trends and unusual-day detection." },
  { icon: "grid", title: "Executive Dashboard", text: "One health score, the KPIs that matter and AI recommendations." },
  { icon: "shield", title: "Compliance", text: "Licence renewals and NABH readiness, tracked before they lapse." },
  { icon: "bell", title: "Smart Alerts", text: "Low stock, expiries and spikes sent to WhatsApp, SMS or email." },
  { icon: "sparkle", title: "AI Copilot", text: "Ask questions in plain English and get answers from your data." },
];

const STEPS = [
  ["Connect your data", "Upload CSVs for patients, inventory and revenue, or start with the demo hospital."],
  ["Get forecasts & alerts", "Prophet, ARIMA and anomaly models watch the numbers and flag what needs attention."],
  ["Act with confidence", "Each role sees its own modules, and the Copilot answers follow-up questions instantly."],
];

const STATS = [
  ["9", "Hospital modules"],
  ["7-day", "Demand forecasts"],
  ["5", "Staff roles"],
  ["24/7", "Automated alerts"],
];

function Logo({ dark = false }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-400 to-sky-500 flex items-center justify-center shadow-lg shadow-brand-500/25">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
      </div>
      <span className={`font-bold text-[17px] tracking-tight ${dark ? "text-white" : "text-slate-900"}`}>
        MEDINTEL<span className="text-brand-500"> AI</span>
      </span>
    </div>
  );
}

function Sparkline() {
  return (
    <svg viewBox="0 0 160 44" className="w-full h-11 mt-2" aria-hidden="true">
      <defs>
        <linearGradient id="spark-fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d="M0 34 C20 30 28 38 44 30 S70 14 88 22 S118 30 132 14 S152 8 160 6 L160 44 L0 44 Z" fill="url(#spark-fill)" />
      <path d="M0 34 C20 30 28 38 44 30 S70 14 88 22 S118 30 132 14 S152 8 160 6" fill="none" stroke="#3b82f6" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export default function Landing() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#e8f0fd_0%,#eef2fb_45%,#f6f8fc_100%)] text-slate-800 overflow-x-hidden">
      {/* Nav */}
      <header className="relative z-20 max-w-7xl mx-auto px-6 pt-6">
        <nav className="flex items-center justify-between rounded-2xl bg-white/80 backdrop-blur-md ring-1 ring-white shadow-card px-5 py-3">
          <Logo />
          <div className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600">
            <a href="#top" className="text-brand-600">Home</a>
            <a href="#modules" className="hover:text-slate-900">Modules</a>
            <a href="#how" className="hover:text-slate-900">How it works</a>
            <a href="#roles" className="hover:text-slate-900">For your team</a>
          </div>
          <div className="flex items-center gap-2">
            {user ? (
              <Link to="/" className="inline-flex items-center gap-2 rounded-full bg-slate-900 text-white text-sm font-semibold px-5 py-2.5 hover:bg-slate-800">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-400" /> Open dashboard
              </Link>
            ) : (
              <>
                <Link to="/login" className="hidden sm:inline text-sm font-semibold text-slate-700 hover:text-slate-900 px-3">Sign in</Link>
                <Link to="/login?mode=signup" className="inline-flex items-center gap-2 rounded-full bg-slate-900 text-white text-sm font-semibold px-5 py-2.5 hover:bg-slate-800">
                  <span className="w-1.5 h-1.5 rounded-full bg-brand-400" /> Get started
                </Link>
              </>
            )}
          </div>
        </nav>
      </header>

      {/* Hero */}
      <section id="top" className="relative max-w-7xl mx-auto px-6 pt-8 pb-20">
        {/* giant faded wordmark */}
        <div
          aria-hidden="true"
          className="select-none text-center font-extrabold leading-none tracking-tight text-[18vw] xl:text-[220px] bg-gradient-to-b from-brand-500/25 to-sky-500/5 bg-clip-text text-transparent"
        >
          MEDINTEL
        </div>

        <div className="relative -mt-[9vw] xl:-mt-[110px]">
          {/* hero panel */}
          <div className="relative xl:mx-24 rounded-[28px] overflow-hidden bg-[linear-gradient(135deg,#0b1736_0%,#102a5c_55%,#1e3a8a_100%)] shadow-[0_30px_80px_-20px_rgba(10,40,70,0.55)] ring-1 ring-white/10">
            <DnaHelix className="absolute inset-0 w-full h-full" cx={0.62} cxWide={0.74} tilt={-0.5} intensity={1.1} />
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_20%_40%,rgba(8,18,48,0.85),transparent_60%)]" />

            <div className="relative px-7 sm:px-12 xl:pl-40 pt-14 pb-8 min-h-[600px] flex flex-col">
              <span className="self-start inline-flex items-center gap-2 rounded-full bg-white/10 ring-1 ring-white/15 backdrop-blur px-3.5 py-1.5 text-xs font-medium text-brand-100">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-300 animate-pulse" /> Your Hospital Intelligence Partner
              </span>
              <h1 className="mt-6 text-white font-semibold tracking-tight text-4xl sm:text-5xl lg:text-[58px] leading-[1.06] max-w-[620px]">
                A Smarter Hospital Starts With Real-Time Intelligence.
              </h1>
              <p className="mt-6 text-[15px] leading-relaxed text-slate-300 max-w-[480px]">
                Beds, blood, medicines, revenue and compliance in one place, with AI forecasts that tell you
                what happens next week, not just what happened last week.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link to={user ? "/" : "/login?mode=signup"} className="inline-flex items-center gap-2 rounded-full bg-white text-slate-900 text-sm font-semibold px-6 py-3 hover:bg-brand-50 transition">
                  <span className="w-1.5 h-1.5 rounded-full bg-brand-500" /> {user ? "Open dashboard" : "Start free"}
                </Link>
                <a href="#modules" className="inline-flex items-center gap-2 rounded-full bg-white/10 text-white ring-1 ring-white/20 backdrop-blur text-sm font-semibold px-6 py-3 hover:bg-white/15 transition">
                  <span className="w-1.5 h-1.5 rounded-full bg-white/70" /> Explore modules
                </a>
              </div>

              {/* stats strip */}
              <div className="mt-auto pt-14">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-y-6 rounded-2xl bg-white/[0.07] ring-1 ring-white/15 backdrop-blur-md px-6 py-5">
                  {STATS.map(([k, v]) => (
                    <div key={v}>
                      <div className="text-2xl sm:text-3xl font-semibold text-white tracking-tight">{k}</div>
                      <div className="text-xs text-slate-300 mt-1">{v}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* floating cards (wide screens) */}
          <div className="hidden xl:block absolute left-0 top-16 w-[240px] rounded-2xl bg-gradient-to-br from-brand-500 to-sky-600 text-white p-4 shadow-[0_20px_50px_-12px_rgba(14,116,144,0.55)] ring-1 ring-white/20">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center"><Icon name="sparkle" size={18} /></div>
              <div>
                <div className="text-sm font-semibold leading-tight">MedIntel Copilot</div>
                <div className="text-[11px] text-white/70">AI hospital assistant</div>
              </div>
            </div>
            <p className="text-[15px] font-medium leading-snug mt-3">Which medicines expire this week?</p>
            <div className="mt-3 flex items-center justify-between rounded-full bg-white/15 ring-1 ring-white/20 pl-3.5 pr-1 py-1">
              <span className="text-xs text-white/70">Ask a question…</span>
              <span className="w-7 h-7 rounded-full bg-white text-brand-600 flex items-center justify-center">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4z" /></svg>
              </span>
            </div>
          </div>

          <div className="hidden xl:block absolute left-0 bottom-36 w-[240px] rounded-2xl bg-white p-4 shadow-[0_20px_50px_-12px_rgba(15,40,60,0.35)] ring-1 ring-slate-100">
            <div className="text-sm font-semibold text-slate-800">Hospital Health Score</div>
            <div className="flex items-center justify-between mt-2">
              <span className="text-3xl font-bold text-slate-900 tracking-tight">82<span className="text-base text-slate-400 font-medium">/100</span></span>
              <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 rounded-full px-2 py-1">↑ 4 pts</span>
            </div>
            <Sparkline />
          </div>

          <div className="hidden xl:block absolute right-0 top-[34%] w-[270px] rounded-2xl bg-white/15 backdrop-blur-xl ring-1 ring-white/40 p-4 shadow-[0_20px_50px_-12px_rgba(15,40,60,0.4)]">
            <div className="text-sm font-semibold text-white mb-3">Live Modules</div>
            {[["droplet", "Blood Bank"], ["package", "Pharmacy"], ["bed", "Bed Management"]].map(([icon, label]) => (
              <div key={label} className="flex items-center gap-3 rounded-xl bg-white/90 px-3 py-2.5 mb-2 last:mb-0">
                <span className="w-8 h-8 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center"><Icon name={icon} size={16} /></span>
                <span className="flex-1 text-sm font-semibold text-slate-800">{label}</span>
                <span className="w-5 h-5 rounded-full bg-brand-600 text-white flex items-center justify-center">
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 5 5L20 7" /></svg>
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Modules */}
      <section id="modules" className="max-w-7xl mx-auto px-6 py-20">
        <div className="max-w-2xl">
          <div className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-600">Modules</div>
          <h2 className="mt-3 text-3xl sm:text-[40px] leading-tight font-semibold tracking-tight text-slate-900">
            Everything your hospital runs on, in one dashboard.
          </h2>
          <p className="mt-4 text-slate-500">
            Each module works on its own and gets smarter together. Turn on what you need as you grow.
          </p>
        </div>
        <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {MODULES.map((m) => (
            <div key={m.title} className="group rounded-2xl bg-white/80 backdrop-blur ring-1 ring-white shadow-card p-6 hover:shadow-lift hover:-translate-y-0.5 transition">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-brand-500 to-sky-500 text-white flex items-center justify-center shadow-md shadow-brand-500/20">
                <Icon name={m.icon} size={20} />
              </div>
              <h3 className="mt-5 font-semibold text-slate-900">{m.title}</h3>
              <p className="mt-1.5 text-sm text-slate-500 leading-relaxed">{m.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="max-w-7xl mx-auto px-6 py-20">
        <div className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-600">How it works</div>
        <h2 className="mt-3 text-3xl sm:text-[40px] leading-tight font-semibold tracking-tight text-slate-900 max-w-2xl">
          From spreadsheets to signal in three steps.
        </h2>
        <div className="mt-12 grid lg:grid-cols-3 gap-5">
          {STEPS.map(([title, text], i) => (
            <div key={title} className="rounded-2xl bg-white ring-1 ring-slate-100 shadow-card p-7">
              <div className="text-5xl font-light tracking-tight text-slate-900">0{i + 1}</div>
              <h3 className="mt-6 text-xl font-semibold text-slate-900">{title}</h3>
              <p className="mt-2 text-sm text-slate-500 leading-relaxed">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Roles */}
      <section id="roles" className="max-w-7xl mx-auto px-6 py-20">
        <div className="grid lg:grid-cols-2 gap-10 items-center">
          <div>
            <div className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-600">For your team</div>
            <h2 className="mt-3 text-3xl sm:text-[40px] leading-tight font-semibold tracking-tight text-slate-900">
              The right view for every role.
            </h2>
            <p className="mt-4 text-slate-500 max-w-lg">
              Admins invite their team and pick each person's role. Everyone sees only the modules they need,
              and the Copilot respects the same limits.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            {[
              ["Admin", "Everything, plus team, plan and billing"],
              ["CFO", "Revenue, executive view, compliance"],
              ["Pharmacy Manager", "Medicines, scanner and expiry alerts"],
              ["Blood Bank Manager", "Blood stock and demand forecasts"],
              ["Doctor", "Patients, beds, blood and medicines"],
            ].map(([role, text]) => (
              <div key={role} className="rounded-2xl bg-white/80 ring-1 ring-white shadow-card px-5 py-4">
                <div className="font-semibold text-slate-900 text-sm">{role}</div>
                <div className="text-xs text-slate-500 mt-1">{text}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="max-w-7xl mx-auto px-6 pb-20">
        <div className="relative overflow-hidden rounded-[28px] bg-[linear-gradient(135deg,#0b1736_0%,#102a5c_55%,#1e3a8a_100%)] px-8 sm:px-14 py-14">
          <DnaHelix className="absolute inset-0 w-full h-full" cx={0.85} tilt={-1.2} intensity={0.7} turns={3} />
          <div className="relative max-w-xl">
            <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-white leading-tight">
              See your hospital clearly, starting today.
            </h2>
            <p className="mt-3 text-slate-300">Create a free workspace, or open the demo hospital and look around.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to={user ? "/" : "/login?mode=signup"} className="rounded-full bg-white text-slate-900 text-sm font-semibold px-6 py-3 hover:bg-brand-50">
                {user ? "Open dashboard" : "Create free workspace"}
              </Link>
              {!user && (
                <Link to="/login" className="rounded-full bg-white/10 text-white ring-1 ring-white/20 text-sm font-semibold px-6 py-3 hover:bg-white/15">
                  Try the demo
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200/70">
        <div className="max-w-7xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-slate-500">
          <Logo />
          <span>Healthcare Business Intelligence Platform · © {new Date().getFullYear()} MedIntel AI</span>
        </div>
      </footer>
    </div>
  );
}
