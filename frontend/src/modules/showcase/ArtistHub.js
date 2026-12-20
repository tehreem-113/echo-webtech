import { useState, useMemo } from "react";
import {
  Search, X, Mic2, Users, ArrowLeft, Calendar, Globe, RefreshCw, Plus,
  AlertTriangle, ChevronDown, ChevronUp, Ticket,
} from "lucide-react";
import ReviewsPanel from "../../components/ReviewsPanel";
import { Badge, Skeleton, TypeBadge } from "./ui";
import ConcertRow from "./ConcertRow";
import TourDiscovery from "./TourDiscovery";
import useArtists from "./useArtists";

const TYPE_FILTERS = [
  { id: "all", label: "All" },
  { id: "group", label: "Groups" },
  { id: "soloist", label: "Soloists" },
];

const Avatar = ({ name, size = "w-14 h-14 text-xl" }) => (
  <div className={`${size} shrink-0 bg-gradient-to-br from-violet-600 to-rose-500 rounded-2xl flex items-center justify-center text-white font-black`}>
    {name?.[0]?.toUpperCase() || "?"}
  </div>
);

// ─── Artist profile (detail view) ────────────────────────────────────────────
function ArtistProfile({ artist, tours, onBack, goToTickets }) {
  const [openTour, setOpenTour] = useState(null);
  const sortedTours = useMemo(() => [...tours].sort((a, b) => (b.year || 0) - (a.year || 0)), [tours]);
  const members = Array.isArray(artist.members) ? artist.members : [];

  const stats = [
    { label: "Debut", value: artist.debutYear || "—" },
    { label: "Agency", value: artist.agency || "—" },
    { label: artist.type === "group" ? "Members" : "Format", value: artist.type === "group" ? members.length : "Solo" },
    { label: "Tours", value: tours.length },
  ];

  return (
    <div>
      <button
        onClick={onBack}
        className="mb-6 text-white/50 hover:text-white text-sm flex items-center gap-2 cursor-pointer transition-colors"
      >
        <ArrowLeft size={16} /> Back to artists
      </button>

      {/* Hero */}
      <div className="relative overflow-hidden bg-white/4 border border-white/10 rounded-3xl p-6 md:p-8 mb-6">
        <div className="absolute inset-0 bg-gradient-to-br from-violet-950/50 via-transparent to-rose-950/30 pointer-events-none" />
        <div
          className="absolute inset-0 opacity-30 pointer-events-none"
          style={{ backgroundImage: "radial-gradient(ellipse at 15% 20%, rgb(124,58,237,0.35) 0%, transparent 55%), radial-gradient(ellipse at 90% 90%, rgb(232,121,160,0.25) 0%, transparent 50%)" }}
        />
        <div className="relative flex items-center gap-5 flex-wrap">
          <Avatar name={artist.name} size="w-20 h-20 md:w-24 md:h-24 text-3xl md:text-4xl" />
          <div className="min-w-0">
            <div className="flex items-center gap-3 flex-wrap mb-2">
              <TypeBadge type={artist.type} />
            </div>
            <h2 className="text-3xl md:text-5xl font-black text-white leading-tight break-words">
              <span className="bg-gradient-to-r from-violet-300 via-fuchsia-300 to-rose-300 bg-clip-text text-transparent">{artist.name}</span>
            </h2>
            <p className="text-white/50 mt-1">{artist.agency}</p>
          </div>
        </div>

        <div className="relative grid grid-cols-2 md:grid-cols-4 gap-3 mt-8">
          {stats.map(({ label, value }) => (
            <div key={label} className="bg-black/30 border border-white/8 rounded-2xl px-4 py-3">
              <p className="text-white/30 text-xs uppercase tracking-wider font-semibold">{label}</p>
              <p className="text-white font-bold text-lg mt-0.5 truncate" title={String(value)}>{value}</p>
            </div>
          ))}
        </div>
      </div>

      {/* About + Members */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        <div className="lg:col-span-2 bg-white/4 border border-white/10 rounded-3xl p-6">
          <p className="text-white/40 text-xs uppercase tracking-widest font-semibold mb-3">About</p>
          {artist.description ? (
            <p className="text-white/70 text-sm leading-relaxed whitespace-pre-line">{artist.description}</p>
          ) : (
            <p className="text-white/30 text-sm">No description has been added for this artist yet.</p>
          )}
        </div>
        <div className="bg-white/4 border border-white/10 rounded-3xl p-6">
          <p className="text-white/40 text-xs uppercase tracking-widest font-semibold mb-3">
            {artist.type === "group" ? `Members (${members.length})` : "Members"}
          </p>
          {artist.type === "soloist" ? (
            <p className="text-white/40 text-sm">Solo artist</p>
          ) : members.length === 0 ? (
            <p className="text-white/30 text-sm">No members listed.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {members.map((m) => (
                <span key={m} className="bg-violet-600/20 border border-violet-500/30 text-violet-300 text-xs px-3 py-1 rounded-full font-medium">
                  {m}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Tours */}
      <p className="text-white/40 text-xs uppercase tracking-widest font-semibold mb-4">Tours ({sortedTours.length})</p>
      {sortedTours.length === 0 ? (
        <div className="text-center py-12 text-white/30 bg-white/3 border border-dashed border-white/10 rounded-3xl">
          <Globe size={32} className="mx-auto mb-2 opacity-30" />
          <p>No tours announced for {artist.name} yet.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {sortedTours.map((tour) => {
            const isOpen = openTour === tour._id;
            const concerts = [...(tour.concerts || [])].sort((a, b) => new Date(a.date) - new Date(b.date));
            return (
              <div key={tour._id} className="bg-white/4 border border-white/10 rounded-3xl overflow-hidden hover:border-violet-500/20 transition-all">
                <button
                  onClick={() => setOpenTour(isOpen ? null : tour._id)}
                  className="w-full flex items-center justify-between gap-3 px-5 py-4 cursor-pointer text-left"
                >
                  <div className="flex items-center gap-3 flex-wrap min-w-0">
                    <span className="text-white font-bold break-words">{tour.title}</span>
                    <span className="text-white/30 text-xs">{tour.year}</span>
                    <Badge label={tour.status} />
                    <span className="text-white/30 text-xs flex items-center gap-1">
                      <Calendar size={11} /> {concerts.length} concert{concerts.length === 1 ? "" : "s"}
                    </span>
                  </div>
                  {isOpen ? <ChevronUp size={18} className="text-white/30 shrink-0" /> : <ChevronDown size={18} className="text-white/30 shrink-0" />}
                </button>
                {isOpen && (
                  <div className="px-5 pb-5 pt-4 border-t border-white/5 space-y-3">
                    {concerts.length === 0 ? (
                      <p className="text-white/30 text-sm text-center py-4">No concerts scheduled for this tour yet.</p>
                    ) : (
                      concerts.map((c, i) => (
                        <ConcertRow key={c.concertId || c._id || i} concert={c} onBook={() => goToTickets(tour.title)} />
                      ))
                    )}
                    {concerts.length > 0 && (
                      <button
                        onClick={() => goToTickets(tour.title)}
                        className="w-full mt-2 bg-violet-600/20 hover:bg-violet-600/30 border border-violet-500/30 text-violet-200 text-sm font-semibold py-2.5 rounded-full flex items-center justify-center gap-2 cursor-pointer transition-all"
                      >
                        <Ticket size={14} /> See this tour in the Ticket Office
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Fan Reviews & AI Pulse */}
      {sortedTours.length > 0 && (
        <div className="mt-8 pt-6 border-t border-white/10">
          <p className="text-white/40 text-xs uppercase tracking-widest font-semibold mb-3">
            Fan Reviews & Ratings
          </p>
          <ReviewsPanel
            tourId={sortedTours[0]._id}
            artistId={artist._id}
          />
        </div>
      )}
    </div>
  );
}

// ─── Artist Hub (artist discovery + tour discovery) ──────────────────────────
export default function ArtistHubTab({ tours, toursLoading, userRole, setActiveTab, goToTickets }) {
  const [view, setView] = useState("artists"); // "artists" | "tours"
  const [selectedId, setSelectedId] = useState(null);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [sort, setSort] = useState("name");
  const { artists, loading, error, refetch } = useArtists();

  const toursByArtist = useMemo(() => {
    const map = {};
    tours.forEach((t) => {
      const id = t.artist?._id;
      if (!id) return;
      (map[id] = map[id] || []).push(t);
    });
    return map;
  }, [tours]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = artists.filter((a) => {
      if (typeFilter !== "all" && a.type !== typeFilter) return false;
      if (!q) return true;
      return [a.name, a.agency, ...(a.members || [])].filter(Boolean).join(" ").toLowerCase().includes(q);
    });
    const sorted = [...list];
    if (sort === "debut") sorted.sort((a, b) => (b.debutYear || 0) - (a.debutYear || 0));
    else if (sort === "tours") sorted.sort((a, b) => (toursByArtist[b._id]?.length || 0) - (toursByArtist[a._id]?.length || 0));
    else sorted.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    return sorted;
  }, [artists, search, typeFilter, sort, toursByArtist]);

  const selected = selectedId ? artists.find((a) => a._id === selectedId) : null;

  const openArtist = (id) => { setSelectedId(id); setView("artists"); window.scrollTo({ top: 0, behavior: "smooth" }); };

  return (
    <div className="px-4 sm:px-6 py-10 max-w-7xl mx-auto">
      <div className="mb-8 flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-3xl font-black text-white mb-1">Artist Hub</h2>
          <p className="text-white/40">Discover artists, their tours, concerts and setlists</p>
        </div>
        {userRole === "manager" && (
          <button
            onClick={() => setActiveTab("panel")}
            className="bg-violet-600 hover:bg-violet-500 text-white text-sm font-bold px-5 py-2.5 rounded-full flex items-center gap-2 cursor-pointer transition-all hover:scale-105 hover:shadow-lg hover:shadow-violet-500/30"
          >
            <Plus size={15} /> Add Artist
          </button>
        )}
      </div>

      {/* Section switch */}
      {!selected && (
        <div className="inline-flex bg-white/5 border border-white/10 rounded-full p-1 mb-8">
          {[
            { id: "artists", label: "Artists", icon: Mic2 },
            { id: "tours", label: "Tours & Concerts", icon: Globe },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setView(id)}
              className={`px-5 py-2 rounded-full text-sm font-semibold flex items-center gap-2 cursor-pointer transition-all ${
                view === id ? "bg-violet-600 text-white shadow-lg shadow-violet-500/30" : "text-white/50 hover:text-white"
              }`}
            >
              <Icon size={14} /> {label}
            </button>
          ))}
        </div>
      )}

      {view === "tours" && !selected ? (
        <TourDiscovery tours={tours} toursLoading={toursLoading} onOpenArtist={openArtist} goToTickets={goToTickets} />
      ) : selected ? (
        <ArtistProfile
          artist={selected}
          tours={toursByArtist[selected._id] || []}
          onBack={() => setSelectedId(null)}
          goToTickets={goToTickets}
        />
      ) : (
        <div>
          {/* Search + filters */}
          <div className="relative mb-4">
            <Search size={16} className="absolute left-5 top-1/2 -translate-y-1/2 text-white/30 pointer-events-none" />
            <input
              type="text"
              placeholder="Search artists by name, agency or member…"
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

          <div className="flex flex-wrap items-center gap-3 mb-6">
            <div className="flex gap-2">
              {TYPE_FILTERS.map(({ id, label }) => (
                <button
                  key={id}
                  onClick={() => setTypeFilter(id)}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                    typeFilter === id
                      ? "bg-violet-600 border-violet-500 text-white shadow-lg shadow-violet-500/20"
                      : "bg-white/5 border-white/10 text-white/50 hover:text-white hover:border-white/20"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              aria-label="Sort artists"
              className="bg-zinc-900 border border-white/10 text-white/70 text-xs px-3 py-2 rounded-full focus:outline-none focus:border-violet-500/50 cursor-pointer sm:ml-auto"
            >
              <option value="name">Name A–Z</option>
              <option value="debut">Newest debut</option>
              <option value="tours">Most tours</option>
            </select>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((i) => <Skeleton key={i} className="h-48" />)}
            </div>
          ) : error ? (
            <div className="text-center py-16 bg-red-950/20 border border-red-500/20 rounded-3xl">
              <AlertTriangle size={32} className="mx-auto mb-3 text-red-400" />
              <p className="text-red-300 mb-4">{error}</p>
              <button onClick={refetch} className="border border-red-400/40 text-red-300 hover:bg-red-500/10 text-sm px-5 py-2 rounded-full inline-flex items-center gap-2 cursor-pointer">
                <RefreshCw size={14} /> Try again
              </button>
            </div>
          ) : artists.length === 0 ? (
            <div className="text-center py-20 text-white/30">
              <Mic2 size={40} className="mx-auto mb-3 opacity-30" />
              <p>No artists in the database yet.</p>
              {userRole === "manager" && (
                <button onClick={() => setActiveTab("panel")} className="mt-4 text-violet-400 hover:text-violet-300 text-sm cursor-pointer">
                  Add the first artist in the Control Panel
                </button>
              )}
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-20 text-white/30">
              <Search size={40} className="mx-auto mb-3 opacity-30" />
              <p>No artists match your search.</p>
              <button onClick={() => { setSearch(""); setTypeFilter("all"); }} className="mt-4 text-violet-400 hover:text-violet-300 text-sm cursor-pointer">
                Reset filters
              </button>
            </div>
          ) : (
            <>
              <p className="text-white/30 text-xs mb-4">{filtered.length} artist{filtered.length === 1 ? "" : "s"}</p>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filtered.map((a) => {
                  const tourCount = toursByArtist[a._id]?.length || 0;
                  const memberCount = a.members?.length || 0;
                  return (
                    <button
                      key={a._id}
                      onClick={() => openArtist(a._id)}
                      className="text-left bg-white/4 border border-white/10 rounded-3xl p-6 hover:border-violet-500/40 hover:bg-white/6 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-violet-900/20 transition-all duration-300 cursor-pointer flex flex-col"
                    >
                      <div className="flex items-center gap-4 mb-4">
                        <Avatar name={a.name} />
                        <div className="min-w-0">
                          <h3 className="text-white font-bold text-lg leading-tight truncate">{a.name}</h3>
                          <p className="text-white/40 text-xs truncate mt-0.5">{a.agency}</p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 mb-3">
                        <TypeBadge type={a.type} />
                        {a.debutYear && <span className="text-white/40 text-xs">Debut {a.debutYear}</span>}
                      </div>
                      <p className="text-white/50 text-sm leading-relaxed line-clamp-3 flex-1">
                        {a.description || "No description yet."}
                      </p>
                      <div className="flex items-center gap-4 mt-4 pt-4 border-t border-white/5 text-xs text-white/40">
                        {a.type === "group" && (
                          <span className="flex items-center gap-1.5"><Users size={12} className="text-violet-400" /> {memberCount} member{memberCount === 1 ? "" : "s"}</span>
                        )}
                        <span className="flex items-center gap-1.5"><Globe size={12} className="text-violet-400" /> {tourCount} tour{tourCount === 1 ? "" : "s"}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}