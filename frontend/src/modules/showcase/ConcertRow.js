import { useState } from "react";
import { MapPin, Calendar, Music, Ticket, ChevronDown, ChevronUp } from "lucide-react";
import { Badge, fmt } from "./ui";

// One concert: date, venue / city / country, price, availability, status, setlist, booking shortcut.
export default function ConcertRow({ concert: c, onBook }) {
  const [showSetlist, setShowSetlist] = useState(false);

  const available = Number(c.availableTickets) || 0;
  const capacity = Number(c.venue?.capacity) || 0;
  const pct = capacity > 0 ? Math.max(0, Math.min(100, (available / capacity) * 100)) : available > 0 ? 100 : 0;
  const cancelled = c.status === "Cancelled";
  const soldOut = !cancelled && (available <= 0 || c.status === "Sold Out");
  const bookable = !cancelled && !soldOut;
  const statusLabel = cancelled ? "Cancelled" : soldOut ? "Sold Out" : c.status || "Scheduled";
  const barColor = pct > 40 ? "bg-emerald-500" : pct > 10 ? "bg-amber-500" : "bg-rose-500";
  const setlist = Array.isArray(c.setlist) ? c.setlist : [];

  return (
    <div className="bg-white/4 border border-white/8 rounded-2xl p-4">
      <div className="flex justify-between items-start gap-3 flex-wrap">
        <div className="min-w-0">
          <p className="text-white text-sm font-semibold flex items-center gap-2">
            <Calendar size={13} className="text-violet-400 shrink-0" /> {fmt.date(c.date)}
          </p>
          <p className="text-white/60 text-xs flex items-center gap-1 mt-1">
            <MapPin size={11} className="text-violet-400 shrink-0" />
            <span>{c.venue?.name || "Venue TBA"}</span>
          </p>
          <p className="text-white/40 text-xs mt-0.5 pl-4">
            {[c.venue?.city, c.venue?.country].filter(Boolean).join(", ") || "Location TBA"}
          </p>
        </div>
        <div className="text-right">
          <p className="text-violet-300 font-bold">{fmt.money(c.ticketPrice)}</p>
          <div className="mt-1"><Badge label={statusLabel} /></div>
        </div>
      </div>

      <div className="mt-3">
        <div className="flex justify-between text-xs text-white/30 mb-1">
          <span>{available.toLocaleString()} tickets left</span>
          {capacity > 0 && <span>{Math.round(pct)}% available</span>}
        </div>
        <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
          <div className={`h-full rounded-full transition-all ${barColor}`} style={{ width: `${pct}%` }} />
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 mt-3 flex-wrap">
        {setlist.length > 0 ? (
          <button
            type="button"
            onClick={() => setShowSetlist((v) => !v)}
            className="text-xs text-white/50 hover:text-violet-300 flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Music size={11} /> Setlist ({setlist.length})
            {showSetlist ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          </button>
        ) : (
          <span className="text-xs text-white/25 flex items-center gap-1.5"><Music size={11} /> Setlist not announced</span>
        )}

        {onBook && (
          <button
            type="button"
            disabled={!bookable}
            onClick={() => bookable && onBook()}
            className={`text-xs font-bold px-4 py-2 rounded-full flex items-center gap-1.5 transition-all duration-200 ${
              bookable
                ? "bg-violet-600 hover:bg-violet-500 text-white hover:scale-[1.03] hover:shadow-lg hover:shadow-violet-500/30 cursor-pointer"
                : "bg-white/5 text-white/30 border border-white/10 cursor-not-allowed"
            }`}
          >
            <Ticket size={12} /> {bookable ? "Book in Ticket Office" : statusLabel}
          </button>
        )}
      </div>

      {showSetlist && setlist.length > 0 && (
        <ol className="mt-3 pt-3 border-t border-white/5 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1">
          {setlist.map((song, i) => (
            <li key={`${song}-${i}`} className="flex items-center gap-2 text-violet-300 text-xs">
              <span className="text-white/20 w-5 text-right">{i + 1}.</span>
              <span className="truncate">{song}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
