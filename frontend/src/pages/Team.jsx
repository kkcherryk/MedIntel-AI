import { useEffect, useState } from "react";
import { getTeam, addTeamMember, updateTeamMember } from "../api/client";
import { Loading } from "../components/Common";
import PhotoBanner from "../components/PhotoBanner";
import teamImg from "../assets/banners/team.webp";

const ROLES = [
  { value: "admin", label: "Admin", desc: "Everything, including plan, billing and team" },
  { value: "cfo", label: "CFO", desc: "Patients, beds, revenue, executive, compliance" },
  { value: "pharmacy_manager", label: "Pharmacy Manager", desc: "Medicine inventory & barcode scanner" },
  { value: "blood_bank_manager", label: "Blood Bank Manager", desc: "Blood inventory & forecasts" },
  { value: "doctor", label: "Doctor", desc: "Patients, beds, blood & medicine (read)" },
];

const EMPTY_FORM = { name: "", email: "", password: "", role: "pharmacy_manager" };

function errorText(err, fallback) {
  const d = err.response?.data?.detail;
  if (typeof d === "string") return d;
  if (Array.isArray(d)) return d.map((x) => `${x.loc?.[x.loc.length - 1]}: ${x.msg}`).join("; ");
  return fallback;
}

export default function Team() {
  const [members, setMembers] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null); // { type, text }

  function load() {
    getTeam().then(setMembers).catch((e) => setMsg({ type: "error", text: errorText(e, "Could not load team.") }));
  }
  useEffect(load, []);

  async function handleAdd(e) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const m = await addTeamMember(form);
      setMsg({ type: "success", text: `Added ${m.name}. Share their email and temporary password with them so they can sign in.` });
      setForm(EMPTY_FORM);
      load();
    } catch (err) {
      setMsg({ type: "error", text: errorText(err, "Could not add user.") });
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdate(id, payload) {
    setMsg(null);
    try {
      await updateTeamMember(id, payload);
      load();
    } catch (err) {
      setMsg({ type: "error", text: errorText(err, "Could not update user.") });
    }
  }

  if (!members) return msg ? <p className="text-sm text-red-600">{msg.text}</p> : <Loading />;

  return (
    <div>
      <PhotoBanner
        image={teamImg} eyebrow="Administration" icon="user-plus" position="center 35%"
        title="Team"
        subtitle="Add staff to your hospital and choose what each role can see."
      />

      {msg && (
        <div className={`mb-4 text-sm rounded-lg px-4 py-2 border ${
          msg.type === "success" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-red-50 text-red-700 border-red-200"
        }`}>{msg.text}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form onSubmit={handleAdd} className="card space-y-3 h-fit">
          <div className="font-semibold text-slate-700">Add a team member</div>
          <input required placeholder="Full name" value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
          <input required type="email" placeholder="Email" value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
          <input required type="text" minLength={6} placeholder="Temporary password (min 6)" value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
          <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white">
            {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
          <p className="text-xs text-slate-400">{ROLES.find((r) => r.value === form.role)?.desc}</p>
          <button type="submit" disabled={busy}
            className="w-full bg-brand-600 hover:bg-brand-700 text-white py-2 rounded-lg text-sm font-semibold disabled:opacity-60">
            {busy ? "Adding…" : "Add member"}
          </button>
        </form>

        <div className="card lg:col-span-2 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-400 border-b border-slate-100">
                <th className="pb-2 font-medium">Name</th>
                <th className="pb-2 font-medium">Role</th>
                <th className="pb-2 font-medium">Status</th>
                <th className="pb-2" />
              </tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.id} className="border-b border-slate-50 last:border-0">
                  <td className="py-2.5">
                    <div className="font-medium text-slate-700">{m.name}</div>
                    <div className="text-xs text-slate-400">{m.email}</div>
                  </td>
                  <td className="py-2.5">
                    <select value={m.role} onChange={(e) => handleUpdate(m.id, { role: e.target.value })}
                      className="border border-slate-200 rounded-md px-2 py-1 text-xs bg-white">
                      {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                    </select>
                  </td>
                  <td className="py-2.5">
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                      m.is_active ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"
                    }`}>{m.is_active ? "Active" : "Deactivated"}</span>
                  </td>
                  <td className="py-2.5 text-right">
                    <button onClick={() => handleUpdate(m.id, { is_active: !m.is_active })}
                      className="text-xs text-brand-600 hover:underline">
                      {m.is_active ? "Deactivate" : "Reactivate"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
