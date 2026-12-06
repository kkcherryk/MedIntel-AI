import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import DnaHelix from "../components/DnaHelix";
import { useAuth } from "../context/AuthContext";
import GoogleSignInButton from "../components/GoogleSignInButton";

// Demo roles open the read-only demo hospital with one click (no password).
const DEMO_ROLES = [
  { role: "admin", label: "Admin", desc: "Every module" },
  { role: "pharmacy_manager", label: "Pharmacy Manager", desc: "Medicines + scanner" },
  { role: "blood_bank_manager", label: "Blood Bank Manager", desc: "Blood stock + forecasts" },
  { role: "cfo", label: "CFO", desc: "Revenue + executive" },
];

// FastAPI validation errors come back as a list of {msg, loc}; flatten them.
function formatError(detail) {
  if (!detail) return "";
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail.map((d) => `${d.loc?.[d.loc.length - 1] ?? ""}: ${d.msg}`).join("; ");
  }
  return "";
}

export default function Login() {
  const [params] = useSearchParams();
  const startSignup = params.get("mode") === "signup";
  const [mode, setMode] = useState(startSignup ? "signup" : "login"); // "login" | "signup"

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [hospitalName, setHospitalName] = useState("");

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { login, register, loginWithGoogle, loginDemo } = useAuth();

  async function handleDemo(role) {
    setError("");
    setLoading(true);
    try {
      await loginDemo(role);
      navigate("/");
    } catch (err) {
      setError(formatError(err.response?.data?.detail) || "The demo isn't available right now.");
    } finally {
      setLoading(false);
    }
  }
  const navigate = useNavigate();

  async function handleGoogleCredential(credential) {
    setError("");
    setLoading(true);
    try {
      // A first-time Google user always gets their own new hospital: the name
      // they typed on the signup tab, or "<Their Name>'s Hospital" otherwise.
      await loginWithGoogle(credential, mode === "signup" ? hospitalName.trim() : null);
      navigate("/");
    } catch (err) {
      setError(formatError(err.response?.data?.detail) || "Google sign-in failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (mode === "login") {
        await login(email, password);
      } else {
        if (!name || !hospitalName) {
          setError("Please fill in your name and hospital name.");
          setLoading(false);
          return;
        }
        await register(name, email, password, hospitalName);
      }
      navigate("/");
    } catch (err) {
      setError(
        mode === "login"
          ? "Invalid email or password."
          : formatError(err.response?.data?.detail) || "Could not create account."
      );
    } finally {
      setLoading(false);
    }
  }

  function switchMode(next) {
    setMode(next);
    setError("");
    setEmail(""); setPassword("");
  }

  const inputCls = "mt-1.5 w-full border border-slate-200 px-3.5 py-2.5 text-sm";

  return (
    <div className="relative min-h-screen overflow-hidden bg-[linear-gradient(135deg,#081430_0%,#0d2250_55%,#141f55_100%)]">
      {/* rotating DNA, full screen behind everything */}
      <DnaHelix className="absolute inset-0 w-full h-full" cx={0.5} cxWide={0.4} tilt={-0.45} />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_85%_50%,rgba(6,14,40,0.75),transparent_55%)]" />
      <div className="absolute inset-0 hidden lg:block bg-[radial-gradient(ellipse_at_12%_58%,rgba(6,14,40,0.9),transparent_45%)]" />

      <div className="relative min-h-screen grid lg:grid-cols-[1.1fr_1fr]">
        {/* Brand side */}
        <div className="hidden lg:flex flex-col justify-between p-12 text-white">
          <Link to="/welcome" className="flex items-center gap-2.5 self-start">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-brand-400 to-sky-500 flex items-center justify-center">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
            </div>
            <span className="font-bold text-lg tracking-tight">MEDINTEL<span className="text-brand-300"> AI</span></span>
          </Link>

          <div className="max-w-md">
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-300">Purpose of MedIntel</div>
            <h1 className="mt-3 text-[44px] leading-[1.08] font-semibold tracking-tight">
              Detailed diagnostics of your hospital.
            </h1>
            <p className="text-slate-300 mt-4 text-[15px] leading-relaxed">
              Beds, blood, medicines, revenue and compliance in one place, with AI forecasts that tell you what
              happens next week.
            </p>
            <div className="grid grid-cols-3 gap-3 mt-10">
              {[["7-day", "blood demand forecast"], ["24/7", "WhatsApp & email alerts"], ["NABH", "readiness tracking"]].map(([k, v]) => (
                <div key={k} className="rounded-2xl bg-white/[0.06] ring-1 ring-white/10 backdrop-blur-md p-4">
                  <div className="text-xl font-bold text-brand-300">{k}</div>
                  <div className="text-xs text-slate-300/80 mt-1 leading-snug">{v}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="text-xs text-slate-400">Healthcare Business Intelligence Platform</div>
        </div>

        {/* Form side */}
        <div className="flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-[440px] rounded-[28px] bg-white/95 backdrop-blur-xl shadow-[0_30px_80px_-20px_rgba(0,0,0,0.6)] ring-1 ring-white/50 px-7 sm:px-9 py-9">
          <div className="flex items-center justify-between mb-7">
            <Link to="/welcome" className="lg:hidden flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-500 to-sky-500 flex items-center justify-center">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
              </div>
              <span className="font-bold text-lg tracking-tight">MedIntel AI</span>
            </Link>
            <Link to="/welcome" className="ml-auto text-xs font-semibold text-slate-400 hover:text-slate-700">← Back to home</Link>
          </div>

          <h2 className="text-2xl font-bold text-slate-900">
            {mode === "login" ? "Welcome back" : "Create your hospital workspace"}
          </h2>
          <p className="text-sm text-slate-500 mt-1.5">
            {mode === "login" ? "Sign in to your hospital dashboard." : "You'll be the admin — invite your team afterwards."}
          </p>

          <div className="grid grid-cols-2 p-1 mt-6 mb-6 rounded-xl bg-slate-100">
            {[["login", "Sign in"], ["signup", "Create account"]].map(([key, label]) => (
              <button
                key={key} type="button" onClick={() => switchMode(key)}
                className={`py-2 rounded-lg text-sm font-semibold transition ${
                  mode === key ? "bg-white text-slate-900 shadow-card" : "text-slate-500 hover:text-slate-700"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "signup" && (
              <>
                <div>
                  <label className="text-[13px] font-semibold text-slate-700">Your name</label>
                  <input type="text" value={name} onChange={(e) => setName(e.target.value)}
                    className={inputCls} placeholder="Dr. Karthik" required />
                </div>
                <div>
                  <label className="text-[13px] font-semibold text-slate-700">Hospital name</label>
                  <input type="text" value={hospitalName} onChange={(e) => setHospitalName(e.target.value)}
                    className={inputCls} placeholder="City General Hospital" required />
                  <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                    Creates a separate workspace — your data never mixes with other hospitals'. Joining an existing
                    hospital? Ask its admin to add you from their Team page.
                  </p>
                </div>
              </>
            )}

            <div>
              <label className="text-[13px] font-semibold text-slate-700">Email</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} required />
            </div>
            <div>
              <label className="text-[13px] font-semibold text-slate-700">Password</label>
              <input
                type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                className={inputCls} required minLength={mode === "signup" ? 6 : undefined}
              />
              {mode === "signup" && <p className="text-xs text-slate-400 mt-1.5">At least 6 characters.</p>}
            </div>

            {error && (
              <p className="text-sm text-rose-700 bg-rose-50 ring-1 ring-rose-200 rounded-xl px-3.5 py-2.5">{error}</p>
            )}

            <button
              type="submit" disabled={loading}
              className="w-full bg-brand-600 hover:bg-brand-700 text-white font-semibold py-3 rounded-xl transition disabled:opacity-60"
            >
              {loading ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}
            </button>

            <div className="flex items-center gap-3 py-1">
              <div className="flex-1 h-px bg-slate-200" />
              <span className="text-xs text-slate-400">or</span>
              <div className="flex-1 h-px bg-slate-200" />
            </div>
            <GoogleSignInButton onCredential={handleGoogleCredential} onError={(msg) => setError(msg)} />

            {mode === "login" && (
              <div className="pt-4 mt-2 border-t border-slate-100">
                <p className="text-xs font-semibold text-slate-500">Just looking? Try the demo hospital</p>
                <p className="text-[11px] text-slate-400 mt-0.5 mb-2.5">One click, no password. Read-only sample data.</p>
                <div className="grid grid-cols-2 gap-2">
                  {DEMO_ROLES.map((d) => (
                    <button
                      key={d.role} type="button" disabled={loading}
                      onClick={() => handleDemo(d.role)}
                      className="text-left text-xs px-3 py-2 rounded-xl ring-1 ring-slate-200 text-slate-600 hover:ring-brand-300 hover:bg-brand-50 transition disabled:opacity-60"
                    >
                      <span className="font-semibold block">{d.label}</span>
                      <span className="text-slate-400 truncate block">{d.desc}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </form>
        </div>
        </div>
      </div>
    </div>
  );
}
