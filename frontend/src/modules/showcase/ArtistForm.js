import { useState } from "react";
import axios from "axios";
import { Mic2, Plus, X, Loader2 } from "lucide-react";
import { API_BASE, inputClass } from "./ui";

const CURRENT_YEAR = new Date().getFullYear();
const MAX_MEMBERS = 30;
const EMPTY = { name: "", type: "group", agency: "", debutYear: "", description: "" };

const labelClass = "block text-white/40 text-xs uppercase tracking-wider font-semibold mb-2";
const errClass = "text-rose-400 text-xs mt-1.5";

// Mirrors the validation in backend/routes/artists.js (the backend is the source of truth).
function validate(form, members) {
  const e = {};
  const name = form.name.trim();
  const agency = form.agency.trim();
  if (!name) e.name = "Artist name is required.";
  else if (name.length > 100) e.name = "Name must be 100 characters or fewer.";
  if (!agency) e.agency = "Agency is required.";
  else if (agency.length > 100) e.agency = "Agency must be 100 characters or fewer.";
  if (form.debutYear !== "") {
    const y = Number(form.debutYear);
    if (!Number.isInteger(y) || y < 1900 || y > CURRENT_YEAR + 1) {
      e.debutYear = `Enter a whole year between 1900 and ${CURRENT_YEAR + 1}.`;
    }
  }
  if (form.type === "group" && members.length === 0) e.members = "A group needs at least one member.";
  if (form.description.trim().length > 1000) e.description = "Description must be 1000 characters or fewer.";
  return e;
}

// Manager-only form that creates an artist via POST /api/artists.
export default function ArtistForm({ userRole, token, showToast, onCreated }) {
  const [form, setForm] = useState(EMPTY);
  const [members, setMembers] = useState([]);
  const [memberInput, setMemberInput] = useState("");
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  if (userRole !== "manager") return null;

  const setField = (key, value) => {
    setForm((p) => ({ ...p, [key]: value }));
    setErrors((p) => ({ ...p, [key]: undefined }));
  };

  const setType = (type) => {
    setForm((p) => ({ ...p, type }));
    setErrors((p) => ({ ...p, members: undefined }));
    if (type === "soloist") { setMembers([]); setMemberInput(""); }
  };

  const addMembers = (raw) => {
    const incoming = raw.split(",").map((m) => m.trim()).filter(Boolean);
    if (incoming.length === 0) return;
    setMembers((prev) => {
      const next = [...prev];
      incoming.forEach((m) => {
        if (m.length > 60) return;
        if (next.length >= MAX_MEMBERS) return;
        if (!next.some((x) => x.toLowerCase() === m.toLowerCase())) next.push(m);
      });
      return next;
    });
    setErrors((p) => ({ ...p, members: undefined }));
    setMemberInput("");
  };

  const handleSubmit = async (ev) => {
    ev.preventDefault();
    // Include a member the manager typed but did not press Enter on.
    const pending = memberInput.trim();
    const allMembers = form.type === "group" && pending && !members.some((m) => m.toLowerCase() === pending.toLowerCase())
      ? [...members, pending]
      : members;

    const found = validate(form, allMembers);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      showToast("Please fix the highlighted fields.", "error");
      return;
    }

    setLoading(true);
    try {
      const payload = {
        name: form.name.trim(),
        type: form.type,
        agency: form.agency.trim(),
        members: form.type === "group" ? allMembers : [],
        description: form.description.trim(),
      };
      if (form.debutYear !== "") payload.debutYear = Number(form.debutYear);

      const res = await axios.post(`${API_BASE}/api/artists`, payload, { headers: { Authorization: `Bearer ${token}` } });
      showToast(`Artist "${payload.name}" created!`, "success");
      setForm(EMPTY);
      setMembers([]);
      setMemberInput("");
      setErrors({});
      if (onCreated) onCreated(res.data.data);
    } catch (err) {
      const status = err?.response?.status;
      const message = err?.response?.data?.message || "Failed to create artist. Is the server running?";
      if (status === 409) setErrors({ name: message });
      showToast(message, "error");
    } finally {
      setLoading(false);
    }
  };

  const isGroup = form.type === "group";

  return (
    <form onSubmit={handleSubmit} noValidate className="bg-white/4 border border-white/10 rounded-3xl p-5 sm:p-8 mb-8">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-9 h-9 bg-fuchsia-600/20 rounded-xl flex items-center justify-center">
          <Mic2 size={16} className="text-fuchsia-400" />
        </div>
        <h3 className="text-lg font-bold text-white">Add New Artist</h3>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
        <div>
          <label className={labelClass}>Artist Name</label>
          <input
            type="text"
            maxLength={100}
            placeholder="e.g. AESPA"
            value={form.name}
            onChange={(e) => setField("name", e.target.value)}
            className={`${inputClass} ${errors.name ? "!border-rose-500/60" : ""}`}
          />
          {errors.name && <p className={errClass}>{errors.name}</p>}
        </div>

        <div>
          <label className={labelClass}>Type</label>
          <div className="flex gap-2">
            {[{ id: "group", label: "Group" }, { id: "soloist", label: "Soloist" }].map(({ id, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => setType(id)}
                className={`flex-1 py-3 rounded-xl text-sm font-semibold border transition-all cursor-pointer ${
                  form.type === id
                    ? "bg-violet-600 border-violet-500 text-white shadow-lg shadow-violet-500/20"
                    : "bg-white/5 border-white/10 text-white/50 hover:text-white hover:border-white/20"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className={labelClass}>Agency</label>
          <input
            type="text"
            maxLength={100}
            placeholder="e.g. SM Entertainment"
            value={form.agency}
            onChange={(e) => setField("agency", e.target.value)}
            className={`${inputClass} ${errors.agency ? "!border-rose-500/60" : ""}`}
          />
          {errors.agency && <p className={errClass}>{errors.agency}</p>}
        </div>

        <div>
          <label className={labelClass}>Debut Year <span className="normal-case text-white/25">(optional)</span></label>
          <input
            type="number"
            min={1900}
            max={CURRENT_YEAR + 1}
            placeholder={String(CURRENT_YEAR)}
            value={form.debutYear}
            onChange={(e) => setField("debutYear", e.target.value)}
            className={`${inputClass} ${errors.debutYear ? "!border-rose-500/60" : ""}`}
          />
          {errors.debutYear && <p className={errClass}>{errors.debutYear}</p>}
        </div>

        <div className="md:col-span-2">
          <label className={labelClass}>
            Members {isGroup ? <span className="normal-case text-white/25">(press Enter or comma to add)</span> : <span className="normal-case text-white/25">(not used for soloists)</span>}
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              maxLength={60}
              disabled={!isGroup || members.length >= MAX_MEMBERS}
              placeholder={isGroup ? "e.g. Karina" : "Soloists have no members"}
              value={memberInput}
              onChange={(e) => {
                const v = e.target.value;
                if (v.includes(",")) addMembers(v); else setMemberInput(v);
              }}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addMembers(memberInput); } }}
              className={`${inputClass} disabled:opacity-40 ${errors.members ? "!border-rose-500/60" : ""}`}
            />
            <button
              type="button"
              disabled={!isGroup || !memberInput.trim()}
              onClick={() => addMembers(memberInput)}
              className="px-4 rounded-xl bg-white/5 border border-white/10 text-white/70 hover:text-white hover:border-violet-500/40 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-all flex items-center"
              aria-label="Add member"
            >
              <Plus size={16} />
            </button>
          </div>
          {members.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-3">
              {members.map((m) => (
                <span key={m} className="bg-violet-600/20 border border-violet-500/30 text-violet-300 text-xs pl-3 pr-2 py-1 rounded-full font-medium flex items-center gap-1.5">
                  {m}
                  <button
                    type="button"
                    onClick={() => setMembers((prev) => prev.filter((x) => x !== m))}
                    className="text-violet-300/60 hover:text-white cursor-pointer"
                    aria-label={`Remove ${m}`}
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
          )}
          {errors.members && <p className={errClass}>{errors.members}</p>}
        </div>

        <div className="md:col-span-2">
          <label className={labelClass}>Description <span className="normal-case text-white/25">(optional)</span></label>
          <textarea
            rows={4}
            maxLength={1000}
            placeholder="A short bio shown on the artist profile…"
            value={form.description}
            onChange={(e) => setField("description", e.target.value)}
            className={`${inputClass} resize-y ${errors.description ? "!border-rose-500/60" : ""}`}
          />
          <div className="flex justify-between mt-1.5">
            {errors.description ? <p className="text-rose-400 text-xs">{errors.description}</p> : <span />}
            <span className="text-white/25 text-xs">{form.description.length}/1000</span>
          </div>
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white font-bold px-8 py-3 rounded-full transition-all duration-200 hover:scale-105 hover:shadow-lg hover:shadow-violet-500/30 cursor-pointer flex items-center gap-2"
      >
        {loading ? <><Loader2 size={15} className="animate-spin" /> Creating...</> : <><Plus size={15} /> Create Artist</>}
      </button>
    </form>
  );
}
