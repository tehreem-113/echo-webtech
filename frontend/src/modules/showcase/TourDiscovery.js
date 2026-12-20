import { useState, useMemo } from "react";
import { Search, X, Globe, Calendar, Ticket, Mic2 } from "lucide-react";
import { Badge, Skeleton, TypeBadge, fmt } from "./ui";
import ConcertRow from "./ConcertRow";

const STATUSES = ["All", "Upcoming", "Ongoing", "Completed"];
const SORTS = [
  { id: "date", label: "Soonest show" },
  { id: "price", label: "Price: low to high" },
  { id: "year", label: "Newest year" },
  { id: "title", label: "Title A–Z" },
];
const FAR = 9e15;

const isBookable = (c) =>
  c.status !== "Cancelled" && c.status !== "Sold Out" && (Number(c.availableTickets) || 0) > 0;

// Upcoming shows sort first (soonest first), then past tours (most recent first), then tours with no concerts.
const nextDateKey = (tour) => {
  const now = Date.now();
  const dates = (tour.concerts || []).map((c) => new Date(c.date).getTime()).filter((n) => !Number.isNaN(n));
  if (dates.length === 0) return FAR;
  const upcoming = dates.filter((d) => d >= now);
  if (upcoming.length) return Math.min(...upcoming);
  return 4e15 + (now - Math.max(...dates));
};

const minPrice = (tour) => {
  const prices = (tour.concerts || []).map((c) => Number(c.ticketPrice)).filter((n) => !Number.isNaN(n));
  return prices.length ? Math.min(...prices) : FAR;
};

export default function TourDiscovery({ tours, toursLoading, onOpenArtist, goToTickets }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [country, setCountry] = useState("All");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [sort, setSort] = useState("date");

  const countries = useMemo(() => {
    const set = new Set();
    tours.forEach((t) => (t.concerts || []).forEach((c) => c.venue?.country && set.add(c.venue.country)));
    return Array.from(set).sort();
  }, [tours]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = tours.filter((t) => {
      if (status !== "All" && t.status !== status) return false;
      if (country !== "All" && !(t.concerts || []).some((c) => c.venue?.country === country)) return false;
      if (availableOnly && !(t.concerts || []).some(isBookable)) return false;
      if (!q) return true;
      const haystack = [
        t.title,
        t.artist?.name,
        ...(t.concerts || []).flatMap((c) => [c.venue?.city, c.venue?.country, c.venue?.name]),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });

    const sorted = [...list];
    if (sort === "date") sorted.sort((a, b) => nextDateKey(a) - nextDateKey(b));
    else if (sort === "price") sorted.sort((a, b) => minPrice(a) - minPrice(b));
    else if (sort === "year") sorted.sort((a, b) => (b.year || 0) - (a.year || 0));
    else sorted.sort((a, b) => (a.title || "").localeCompare(b.title || ""));
    return sorted;
  }, [tours, search, status, country, availableOnly, sort]);

  const hasFilters = search || status !== "All" || country !== "All" || availableOnly;
  const clearAll = () => { setSearch(""); setStatus("All"); setCountry("All"); setAvailableOnly(false); };

  return (
    <div>
      {/* Search */}
      <div className="relative mb-4">
        <Search size={16} className="absolute left-5 top-1/2 -translate-y-1/2 text-white/30 pointer-events-none" />
        <input
          type="text"
          placeholder="Search by tour, artist, city, country or venue…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full bg-white/5 border border-white/10 rounded-full pl-12 pr-12 py-3.5 text-white placeholder-white/30 focus:outline-none focus:border-violet-500/50 focus:bg-white/8 transition-all"
        />
        {search && (
          <button onClick={() => setSearch("")} className="absolute right-4 top-1/2 -translate-y-1/2 text-white/30 hover:text-white cursor-pointer" aria-label="Clear search">
            <X size={16} />
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <div className="flex flex-wrap gap-2">
          {STATUSES.map((s) => (
            <button
              key={s}
              onClick={() => setStatus(s)}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                status === s
                  ? "bg-violet-600 border-violet-500 text-white shadow-lg shadow-violet-500/20"
                  : "bg-white/5 border-white/10 text-white/50 hover:text-white hover:border-white/20"
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        <select
          value={country}
          onChange={(e) => setCountry(e.target.value)}
          aria-label="Filter by country"
          className="bg-zinc-900 border border-white/10 text-white/70 text-xs px-3 py-2 rounded-full focus:outline-none focus:border-violet-500/50 cursor-pointer"
        >
          <option value="All">All countries</option>
          {countries.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>

        <button
          onClick={() => setAvailableOnly((v) => !v)}
          className={`px-4 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer flex items-center gap-1.5 ${
            availableOnly
              ? "bg-emerald-600/80 border-emerald-500 text-white"
              : "bg-white/5 border-white/10 text-white/50 hover:text-white hover:border-white/20"
          }`}
        >
          <Ticket size={12} /> Tickets available
        </button>

        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          aria-label="Sort tours"
          className="bg-zinc-900 border border-white/10 text-white/70 text-xs px-3 py-2 rounded-full focus:outline-none focus:border-violet-500/50 cursor-pointer sm:ml-auto"
        >
          {SORTS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
      </div>

      {!toursLoading && (
        <p className="text-white/30 text-xs mb-4">
          {filtered.length} tour{filtered.length === 1 ? "" : "s"} found
          {hasFilters && (
            <button onClick={clearAll} className="ml-3 text-violet-400 hover:text-violet-300 cursor-pointer underline-offset-2 hover:underline">
              Clear filters
            </button>
          )}
        </p>
      )}

      {/* Results */}
      {toursLoading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {[1, 2].map((i) => <Skeleton key={i} className="h-80" />)}
        </div>
      ) : tours.length === 0 ? (
        <div className="text-center py-20 text-white/30">
          <Globe size={40} className="mx-auto mb-3 opacity-30" />
          <p>No tours have been announced yet.</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20 text-white/30">
          <Search size={40} className="mx-auto mb-3 opacity-30" />
          <p>No tours match your filters.</p>
          <button onClick={clearAll} className="mt-4 text-violet-400 hover:text-violet-300 text-sm cursor-pointer">Reset filters</button>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {filtered.map((tour) => {
            const concerts = [...(tour.concerts || [])].sort((a, b) => new Date(a.date) - new Date(b.date));
            const countrySet = new Set(concerts.map((c) => c.venue?.country).filter(Boolean));
            const from = minPrice(tour);
            return (
              <div key={tour._id} className="bg-white/4 border border-white/10 rounded-3xl p-6 hover:border-violet-500/30 transition-all duration-300 flex flex-col">
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div className="min-w-0">
                    <h3 className="text-xl font-bold text-white leading-tight break-words">{tour.title}</h3>
                    <div className="flex items-center gap-2 flex-wrap mt-2">
                      {tour.artist ? (
                        <button
                          onClick={() => onOpenArtist(tour.artist._id)}
                          className="text-rose-400 hover:text-rose-300 text-sm font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                          title="View artist profile"
                        >
                          <Mic2 size={13} /> {tour.artist.name}
                        </button>
                      ) : (
                        <span className="text-white/30 text-sm">Unknown artist</span>
                      )}
                      {tour.artist?.type && <TypeBadge type={tour.artist.type} />}
                      <span className="text-white/30 text-xs">· {tour.year}</span>
                    </div>
                  </div>
                  <Badge label={tour.status} />
                </div>

                <div className="flex flex-wrap gap-2 mb-4 text-xs">
                  <span className="bg-white/5 border border-white/10 text-white/60 px-3 py-1 rounded-full flex items-center gap-1.5">
                    <Calendar size={11} className="text-violet-400" /> {concerts.length} concert{concerts.length === 1 ? "" : "s"}
                  </span>
                  {countrySet.size > 0 && (
                    <span className="bg-white/5 border border-white/10 text-white/60 px-3 py-1 rounded-full flex items-center gap-1.5">
                      <Globe size={11} className="text-violet-400" /> {countrySet.size} countr{countrySet.size === 1 ? "y" : "ies"}
                    </span>
                  )}
                  {from < FAR && (
                    <span className="bg-white/5 border border-white/10 text-white/60 px-3 py-1 rounded-full">
                      From {fmt.money(from)}
                    </span>
                  )}
                </div>

                <div className="space-y-3 flex-1">
                  {concerts.length === 0 ? (
                    <p className="text-white/30 text-sm text-center py-6 bg-white/3 rounded-2xl border border-dashed border-white/10">
                      No concerts scheduled for this tour yet.
                    </p>
                  ) : (
                    concerts.map((c, i) => (
                      <ConcertRow key={c.concertId || c._id || i} concert={c} onBook={() => goToTickets(tour.title)} />
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
