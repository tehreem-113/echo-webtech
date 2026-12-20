import { Loader2, RefreshCw, AlertTriangle } from "lucide-react";

// Artist dropdown used by the "Add New Tour" form.
// Shows the artist's real name and submits the real ObjectId (value = artist._id).
// Handles loading / error / empty states.
export default function ArtistSelect({ artists, loading, error, value, onChange, onRetry }) {
  const labelClass = "block text-white/40 text-xs uppercase tracking-wider font-semibold mb-2";

  if (loading) {
    return (
      <div>
        <label className={labelClass}>Artist</label>
        <div className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white/40 text-sm flex items-center gap-2">
          <Loader2 size={14} className="animate-spin" /> Loading artists…
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <label className={labelClass}>Artist</label>
        <div className="w-full bg-red-950/30 border border-red-500/30 rounded-xl px-4 py-3 text-red-300 text-sm flex items-center justify-between gap-3 flex-wrap">
          <span className="flex items-center gap-2"><AlertTriangle size={14} /> {error}</span>
          <button
            type="button"
            onClick={onRetry}
            className="text-xs border border-red-400/40 hover:bg-red-500/10 px-3 py-1 rounded-full flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw size={11} /> Retry
          </button>
        </div>
      </div>
    );
  }

  if (artists.length === 0) {
    return (
      <div>
        <label className={labelClass}>Artist</label>
        <div className="w-full bg-white/5 border border-dashed border-white/15 rounded-xl px-4 py-3 text-white/50 text-sm">
          No artists in the database yet. Add one with the “Add New Artist” form above, then pick it here.
        </div>
      </div>
    );
  }

  return (
    <div>
      <label className={labelClass}>Artist</label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-zinc-900 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-violet-500/50 transition-all text-sm cursor-pointer"
      >
        <option value="">Select an artist…</option>
        {artists.map((a) => (
          <option key={a._id} value={a._id}>
            {a.name} ({a.type === "group" ? "Group" : "Soloist"} · {a.agency})
          </option>
        ))}
      </select>
    </div>
  );
}
