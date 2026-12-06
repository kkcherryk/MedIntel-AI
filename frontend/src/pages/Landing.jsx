import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Icon } from "../components/AppShell";
import DnaHelix from "../components/DnaHelix";
import heroImg from "../assets/banners/landing-hero.webp";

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
      <section id="top" className="relative max-w-7xl mx-auto px-6 pt-6 pb-20">
        <div className="relative rounded-[32px] overflow-hidden bg-[linear-gradient(135deg,#071027_0%,#0b1736_45%,#122d66_100%)] shadow-[0_30px_80px_-20px_rgba(10,30,70,0.55)] ring-1 ring-white/10">
          <DnaHelix className="absolute inset-0 w-full h-full opacity-70" cx={0.5} cxWide={0.52} tilt={-0.35} intensity={0.8} />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_15%_45%,rgba(7,16,39,0.92),transparent_55%)]" />
          <div className="absolute -top-32 right-1/4 w-[420px] h-[420px] rounded-full bg-brand-500/20 blur-[120px]" aria-hidden="true" />

          <div className="relative grid lg:grid-cols-[1.08fr_0.92fr] gap-10 lg:gap-6 px-7 sm:px-12 pt-12 sm:pt-16 pb-10 lg:pb-14">
            {/* copy */}
            <div className="flex flex-col justify-center">
              <span className="self-start inline-flex items-center gap-2 rounded-full bg-white/10 ring-1 ring-white/15 backdrop-blur px-3.5 py-1.5 text-xs font-medium text-brand-100">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-300 animate-pulse" /> Your Hospital Intelligence Partner
              </span>
              <h1 className="mt-6 text-white font-semibold tracking-tight text-4xl sm:text-5xl xl:text-[60px] leading-[1.05]">
                A smarter hospital starts with{" "}
                <span className="bg-gradient-to-r from-sky-300 via-brand-300 to-indigo-300 bg-clip-text text-transparent">real-time intelligence.</span>
              </h1>
              <p className="mt-6 text-[15px] sm:text-base leading-relaxed text-slate-300 max-w-[500px]">
                Beds, blood, medicines, revenue and compliance in one place, with AI forecasts that tell you
                what happens next week, not just what happened last week.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link to={user ? "/" : "/login?mode=signup"} className="inline-flex items-center gap-2 rounded-full bg-white text-slate-900 text-sm font-semibold px-6 py-3 hover:bg-brand-50 transition">
                  {user ? "Open dashboard" : "Start free"}
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                </Link>
                <a href="#modules" className="inline-flex items-center gap-2 rounded-full bg-white/10 text-white ring-1 ring-white/20 backdrop-blur text-sm font-semibold px-6 py-3 hover:bg-white/15 transition">
                  Explore modules
                </a>
              </div>

              {/* stats */}
              <div className="mt-12 grid grid-cols-2 sm:grid-cols-4 gap-y-5 border-t border-white/10 pt-6">
                {STATS.map(([k, v], i) => (
                  <div key={v} className={i > 0 ? "sm:border-l sm:border-white/10 sm:pl-5" : ""}>
                    <div className="text-2xl sm:text-[28px] font-semibold text-white tracking-tight">{k}</div>
                    <div className="text-xs text-slate-400 mt-1">{v}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* visual */}
            <div className="relative mx-auto w-full max-w-[460px] lg:max-w-none">
              <div className="relative aspect-[4/5] rounded-[26px] overflow-hidden ring-1 ring-white/15 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.6)]">
                <img src={heroImg} alt="Doctor reviewing hospital data on a tablet" className="absolute inset-0 w-full h-full object-cover banner-zoom" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#071027]/85 via-transparent to-transparent" />

                {/* live modules strip */}
                <div className="absolute inset-x-4 bottom-4 rounded-2xl bg-white/10 backdrop-blur-xl ring-1 ring-white/20 p-3">
                  <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.12em] text-sky-200 px-1">
                    <span>Live modules</span>
                    <span className="inline-flex items-center gap-1.5 normal-case tracking-normal text-emerald-300"><span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />All systems on</span>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {[["droplet", "Blood Bank"], ["package", "Pharmacy"], ["bed", "Beds"]].map(([icon, label]) => (
                      <div key={label} className="flex items-center justify-center sm:justify-start gap-2 rounded-xl bg-white/90 px-2 sm:px-2.5 py-2">
                        <span className="hidden sm:flex w-7 h-7 shrink-0 rounded-lg bg-brand-50 text-brand-600 items-center justify-center"><Icon name={icon} size={14} /></span>
                        <span className="text-[12px] font-semibold text-slate-800 truncate">{label}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* copilot card */}
              <div className="hidden sm:block absolute -left-6 xl:-left-14 top-8 w-[230px] rounded-2xl bg-gradient-to-br from-brand-500 to-sky-600 text-white p-4 shadow-[0_20px_50px_-12px_rgba(37,99,235,0.6)] ring-1 ring-white/20">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center"><Icon name="sparkle" size={16} /></div>
                  <div>
                    <div className="text-[13px] font-semibold leading-tight">MedIntel Copilot</div>
                    <div className="text-[11px] text-white/70">AI hospital assistant</div>
                  </div>
                </div>
                <p className="text-sm font-medium leading-snug mt-3">Which medicines expire this week?</p>
                <div className="mt-2.5 rounded-xl bg-white/15 ring-1 ring-white/20 px-3 py-2 text-[12px] leading-snug text-white/90">
                  6 batches expire in 7 days. Earliest: Amoxicillin, Friday.
                </div>
              </div>

              {/* health score card */}
              <div className="hidden sm:block absolute -right-3 xl:-right-6 top-[38%] w-[200px] rounded-2xl bg-white p-4 shadow-[0_20px_50px_-12px_rgba(0,0,0,0.45)]">
                <div className="text-xs font-semibold text-slate-500">Hospital Health Score</div>
                <div className="flex items-center justify-between mt-1.5">
                  <span className="text-3xl font-bold text-slate-900 tracking-tight">82<span className="text-sm text-slate-400 font-medium">/100</span></span>
                  <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 rounded-full px-2 py-0.5">↑ 4 pts</span>
                </div>
                <Sparkline />
              </div>
            </div>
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
