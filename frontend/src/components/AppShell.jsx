import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { usePlan } from "../context/PlanContext";
import { Suspense, useState } from "react";
import CopilotDrawer from "./CopilotDrawer";

// Sidebar, grouped by area of the hospital. `feature` ties an item to a
// plan/role module; `adminOnly` items are only shown to hospital admins.
const NAV_SECTIONS = [
  {
    title: "Insights",
    items: [
      { to: "/", label: "Overview", icon: "grid", feature: null },
      { to: "/executive", label: "Executive", icon: "activity", feature: "executive" },
    ],
  },
  {
    title: "Clinical",
    items: [
      { to: "/patients", label: "Patients", icon: "users", feature: "patients" },
      { to: "/beds", label: "Beds", icon: "bed", feature: "beds" },
    ],
  },
  {
    title: "Inventory",
    items: [
      { to: "/blood", label: "Blood Bank", icon: "droplet", feature: "blood" },
      { to: "/medicine", label: "Medicines", icon: "package", feature: "medicine" },
      { to: "/medicine/scan", label: "Barcode Scanner", icon: "scan", feature: "medicine" },
    ],
  },
  {
    title: "Finance & Risk",
    items: [
      { to: "/revenue", label: "Revenue", icon: "trending-up", feature: "revenue" },
      { to: "/alerts", label: "Alerts", icon: "bell", feature: "alerts" },
      { to: "/compliance", label: "Compliance", icon: "shield", feature: "compliance" },
    ],
  },
  {
    title: "Administration",
    items: [
      { to: "/import", label: "Data Import", icon: "upload", feature: "upload" },
      { to: "/team", label: "Team", icon: "user-plus", adminOnly: true },
      { to: "/billing", label: "Billing", icon: "receipt", adminOnly: true },
    ],
  },
];

const PAGE_TITLES = {
  "/": "Overview", "/executive": "Executive Dashboard", "/patients": "Patient Analytics", "/beds": "Bed Occupancy",
  "/blood": "Blood Bank", "/medicine": "Medicine Inventory", "/medicine/scan": "Barcode Scanner",
  "/revenue": "Revenue Analytics", "/alerts": "Alerts", "/compliance": "Compliance & Audit",
  "/import": "Data Import", "/team": "Team", "/billing": "Billing", "/pricing": "Plans & Pricing",
};

const ICONS = {
  grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /></>,
  users: <><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
  bed: <><path d="M2 4v16M2 8h18a2 2 0 0 1 2 2v10M2 17h20M6 8v9" /></>,
  droplet: <path d="M12 2.7s6.5 7.6 6.5 12.3a6.5 6.5 0 1 1-13 0C5.5 10.3 12 2.7 12 2.7z" />,
  package: <><path d="M21 8V6a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 6v12a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 18v-2" /><path d="M3.27 6.96 12 12l8.73-5.04M12 22.08V12" /></>,
  scan: <><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2" /><line x1="7" y1="12" x2="17" y2="12" /></>,
  "trending-up": <><path d="M23 6l-9.5 9.5-5-5L1 18" /><path d="M17 6h6v6" /></>,
  activity: <path d="M22 12h-4l-3 9L9 3l-3 9H2" />,
  bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></>,
  shield: <><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="m9 12 2 2 4-4" /></>,
  upload: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="M17 8l-5-5-5 5" /><path d="M12 3v12" /></>,
  "user-plus": <><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="8.5" cy="7" r="4" /><path d="M20 8v6M23 11h-6" /></>,
  receipt: <><path d="M4 2v20l3-2 3 2 3-2 3 2 3-2 3 2V2l-3 2-3-2-3 2-3-2-3 2z" /><path d="M8 8h8M8 12h8M8 16h5" /></>,
  lock: <><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
  sparkle: <><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" /><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" /></>,
  logout: <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="M16 17l5-5-5-5M21 12H9" /></>,
  menu: <><path d="M3 6h18M3 12h18M3 18h18" /></>,
};

export function Icon({ name, size = 18, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}

function initials(name = "") {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "?";
}

export default function AppShell() {
  const { user, isAdmin, isDemo, logout } = useAuth();
  const { plan, canAccess, canSee, error: permError } = usePlan();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const copilotVisible = canSee("copilot");
  const copilotLocked = copilotVisible && !canAccess("copilot");

  function handleLogout() {
    logout();
    navigate("/login");
  }

  const today = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });

  const sidebar = (
    <aside className="w-[248px] h-full bg-brand-950 text-white flex flex-col">
      <div className="px-5 pt-5 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-300 to-brand-500 flex items-center justify-center shadow-lg shadow-black/20">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0b1736" strokeWidth="2.6" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
          </div>
          <div className="min-w-0">
            <div className="font-bold text-[15px] leading-none tracking-tight">MedIntel<span className="text-brand-300"> AI</span></div>
            <div className="text-[11px] text-brand-200/70 mt-1 truncate max-w-[160px]" title={user?.hospital_name || ""}>
              {user?.hospital_name || "…"}
            </div>
          </div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 pb-4">
        {NAV_SECTIONS.map((section) => {
          // Hide modules outside this user's job role; lock (-> Pricing)
          // modules their role includes but the plan doesn't.
          const items = section.items.filter((item) =>
            !(item.adminOnly && !isAdmin) && !(item.feature && !canSee(item.feature)));
          if (items.length === 0) return null;
          return (
            <div key={section.title}>
              <div className="nav-section">{section.title}</div>
              <div className="space-y-0.5">
                {items.map((item) => {
                  const locked = item.feature && !canAccess(item.feature);
                  return (
                    <NavLink
                      key={item.to}
                      to={locked ? "/pricing" : item.to}
                      end={item.to === "/" || item.to === "/medicine"}
                      onClick={() => setMobileNav(false)}
                      className={({ isActive }) =>
                        `group relative flex items-center gap-3 pl-3 pr-2.5 py-2 rounded-lg text-[13.5px] font-medium transition ${
                          locked
                            ? "text-brand-100/35 hover:bg-white/5"
                            : isActive
                            ? "bg-white/[0.09] text-white"
                            : "text-brand-100/75 hover:text-white hover:bg-white/5"
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {isActive && !locked && <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-brand-300" />}
                          <Icon name={item.icon} size={17} className={isActive && !locked ? "text-brand-300" : ""} />
                          <span className="flex-1">{item.label}</span>
                          {locked && <Icon name="lock" size={13} />}
                        </>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="p-3 border-t border-white/[0.07]">
        <NavLink
          to="/pricing"
          onClick={() => setMobileNav(false)}
          className="block rounded-xl bg-gradient-to-br from-white/[0.08] to-white/[0.03] ring-1 ring-white/10 px-3.5 py-3 hover:from-white/[0.11] transition"
        >
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] uppercase tracking-[0.12em] text-brand-200/60 font-semibold">Plan</span>
            <span className="text-[11px] text-brand-300 font-semibold">{isAdmin ? "Upgrade →" : "View →"}</span>
          </div>
          <div className="text-sm font-bold capitalize mt-0.5">{plan || "…"}</div>
        </NavLink>

        <div className="flex items-center gap-2.5 mt-3 px-1">
          <div className="w-8 h-8 rounded-full bg-brand-700 ring-2 ring-brand-500/40 flex items-center justify-center text-[11px] font-bold">
            {initials(user?.name)}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[13px] font-semibold truncate">{user?.name}</div>
            <div className="text-[11px] text-brand-200/60 capitalize truncate">{user?.role?.replace(/_/g, " ")}</div>
          </div>
          <button onClick={handleLogout} title="Sign out" aria-label="Sign out"
            className="p-1.5 rounded-lg text-brand-200/70 hover:text-white hover:bg-white/10 transition">
            <Icon name="logout" size={16} />
          </button>
        </div>
      </div>
    </aside>
  );

  return (
    <div className="min-h-screen flex">
      {/* Desktop sidebar */}
      <div className="hidden lg:block sticky top-0 h-screen shrink-0">{sidebar}</div>

      {/* Mobile sidebar */}
      {mobileNav && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setMobileNav(false)} />
          <div className="relative h-full">{sidebar}</div>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-[#f4f7fc]/85 backdrop-blur border-b border-slate-200/70">
          <div className="max-w-7xl mx-auto px-5 lg:px-8 h-14 flex items-center gap-3">
            <button className="lg:hidden p-1.5 -ml-1.5 rounded-lg hover:bg-slate-200/60" onClick={() => setMobileNav(true)} aria-label="Open menu">
              <Icon name="menu" />
            </button>
            <div className="min-w-0 flex items-center gap-2 text-sm">
              <span className="text-slate-400 truncate hidden sm:inline">{user?.hospital_name}</span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <span className="font-semibold text-slate-700 truncate">{PAGE_TITLES[pathname] || "MedIntel AI"}</span>
            </div>
            <div className="flex-1" />
            <span className="hidden md:inline text-xs text-slate-400">{today}</span>
            {copilotVisible && (
              <button
                onClick={() => (copilotLocked ? navigate("/pricing") : setCopilotOpen(true))}
                aria-label="AI Copilot"
                title={copilotLocked ? "AI Copilot needs the Professional plan or higher" : "Ask your hospital data anything"}
                className={`inline-flex items-center gap-2 h-9 px-3.5 rounded-xl text-[13px] font-semibold transition ${
                  copilotLocked
                    ? "bg-white text-slate-400 ring-1 ring-slate-200"
                    : "bg-brand-900 text-white hover:bg-brand-800 shadow-lift"
                }`}
              >
                <Icon name={copilotLocked ? "lock" : "sparkle"} size={15} className={copilotLocked ? "" : "text-brand-300"} />
                AI Copilot
              </button>
            )}
          </div>
        </header>

        <main className="flex-1">
          <div key={pathname} className="max-w-7xl mx-auto px-5 lg:px-8 py-7 animate-fade-up">
            {isDemo && (
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-brand-50 ring-1 ring-brand-200 px-4 py-3 text-sm text-brand-900">
                <span><span className="font-semibold">You're exploring the demo hospital.</span> It's sample data and read-only, so changes won't be saved.</span>
                <button type="button" onClick={() => { logout(); navigate("/login?mode=signup"); }}
                  className="rounded-full bg-brand-600 text-white text-xs font-semibold px-4 py-1.5 hover:bg-brand-700">
                  Create your own workspace
                </button>
              </div>
            )}
            {permError && (
              <div className="mb-6 text-sm text-rose-700 bg-rose-50 ring-1 ring-rose-200 rounded-xl px-4 py-3">{permError}</div>
            )}
            <Suspense fallback={<div className="py-24 flex justify-center"><span className="w-7 h-7 rounded-full border-2 border-brand-200 border-t-brand-600 animate-spin" /></div>}>
              <Outlet />
            </Suspense>
          </div>
        </main>
      </div>

      <CopilotDrawer open={copilotOpen && !copilotLocked} onClose={() => setCopilotOpen(false)} />
    </div>
  );
}
