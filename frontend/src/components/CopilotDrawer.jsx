import { useState, useRef, useEffect } from "react";
import { askCopilot } from "../api/client";

const SUGGESTIONS = [
  "Which medicines are expiring this month?",
  "Predict O+ blood demand for next week",
  "Show me last month's revenue",
  "What's the bed occupancy right now?",
  "Show blood stock levels",
];

function newSessionId() {
  return (crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`);
}

export default function CopilotDrawer({ open, onClose }) {
  const [messages, setMessages] = useState([
    { role: "assistant", text: "Hi! Ask me about inventory, blood demand forecasts, revenue, or bed occupancy — in English or your preferred language." },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);
  const sessionIdRef = useRef(newSessionId());

  useEffect(() => {
    if (open) sessionIdRef.current = newSessionId();
  }, [open]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);

  async function send(question) {
    const q = question ?? input;
    if (!q.trim()) return;
    setMessages((m) => [...m, { role: "user", text: q }]);
    setInput("");
    setLoading(true);
    try {
      const res = await askCopilot(q, sessionIdRef.current);
      setMessages((m) => [...m, { role: "assistant", text: res.answer, data: res.data, intent: res.matched_intent, source: res.source }]);
    } catch {
      setMessages((m) => [...m, { role: "assistant", text: "Something went wrong reaching the copilot." }]);
    } finally {
      setLoading(false);
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-slate-900/30 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative w-full max-w-md h-full bg-[#f8fafc] shadow-2xl flex flex-col animate-fade-up">
        <div className="px-5 py-4 flex items-center gap-3 bg-brand-950 text-white">
          <div className="w-9 h-9 rounded-xl bg-white/10 ring-1 ring-white/15 flex items-center justify-center">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#93c5fd" strokeWidth="1.8" strokeLinejoin="round">
              <path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" />
              <path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" />
            </svg>
          </div>
          <div className="flex-1">
            <div className="font-semibold text-[15px]">AI Copilot</div>
            <div className="text-xs text-brand-200/70">Ask your hospital data anything — any language</div>
          </div>
          <button onClick={onClose} aria-label="Close"
            className="w-8 h-8 rounded-lg text-brand-200 hover:text-white hover:bg-white/10 text-xl leading-none">×</button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-5 space-y-3">
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[85%] px-4 py-2.5 text-sm leading-relaxed ${
                  m.role === "user"
                    ? "bg-brand-700 text-white rounded-2xl rounded-br-md"
                    : "bg-white text-slate-700 rounded-2xl rounded-bl-md ring-1 ring-slate-200/80 shadow-card"
                }`}
              >
                {m.text}
                {m.data && m.data.length > 0 && (
                  <div className="mt-2.5 rounded-xl bg-slate-50 ring-1 ring-slate-200/70 p-2.5 space-y-1.5">
                    {m.data.slice(0, 4).map((row, j) => (
                      <div key={j} className="text-xs text-slate-500">
                        {row.tool ? (
                          <>
                            <span className="font-semibold text-slate-600">{row.tool}</span>
                            <pre className="whitespace-pre-wrap break-words mt-0.5 font-mono text-[10px]">
                              {JSON.stringify(row.result, null, 1)}
                            </pre>
                          </>
                        ) : (
                          <div className="tabular-nums">{Object.entries(row).map(([k, v]) => `${k.replace(/_/g, " ")}: ${v}`).join(" · ")}</div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                {m.source && (
                  <div className="mt-2 text-[10px] uppercase tracking-wider font-semibold text-slate-400">
                    {m.source === "llm" ? "AI reasoning" : "Rule-based"}
                  </div>
                )}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex gap-1 px-3 py-2">
              {[0, 1, 2].map((d) => (
                <span key={d} className="w-1.5 h-1.5 rounded-full bg-brand-400 animate-bounce" style={{ animationDelay: `${d * 120}ms` }} />
              ))}
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <div className="px-4 pb-2 flex flex-wrap gap-1.5">
          {SUGGESTIONS.map((s) => (
            <button
              key={s} onClick={() => send(s)}
              className="text-xs px-3 py-1.5 rounded-full bg-white ring-1 ring-slate-200 text-slate-600 hover:ring-brand-300 hover:text-brand-700 transition"
            >
              {s}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => { e.preventDefault(); send(); }}
          className="p-4 flex gap-2"
        >
          <input
            value={input} onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a question…"
            className="flex-1 border border-slate-200 px-4 py-2.5 text-sm shadow-card"
          />
          <button type="submit" disabled={loading}
            className="bg-brand-600 hover:bg-brand-700 text-white px-4 rounded-xl text-sm font-semibold disabled:opacity-60">
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
