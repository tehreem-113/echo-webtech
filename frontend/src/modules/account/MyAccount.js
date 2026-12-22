import { useState, useEffect, useCallback } from "react";
import axios from "axios";
import {
  User, Ticket, Package, MessageSquare, Mail, Calendar, ShieldCheck,
  MapPin, AlertTriangle, RefreshCw,
} from "lucide-react";
import { API_BASE, fmt, Skeleton } from "../showcase/ui";
import MyOrders from "../merch/MyOrders";

const SECTIONS = [
  { id: "profile", label: "Profile", icon: User },
  { id: "tickets", label: "Tickets", icon: Ticket },
  { id: "orders", label: "Orders", icon: Package },
  { id: "reviews", label: "Reviews", icon: MessageSquare },
];

const TICKET_STYLES = {
  Confirmed: "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30",
  Refunded: "bg-zinc-500/20 text-zinc-400 border border-zinc-500/30",
};

const authConfig = (token) => ({ headers: { Authorization: `Bearer ${token}` } });

// Loads one /api/me/* endpoint and returns { data, loading, error, reload }.
function useAccountData(path, token, fallbackError) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API_BASE}${path}`, authConfig(token));
      setData(res.data.data);
      setError("");
    } catch (err) {
      setError(err?.response?.data?.message || fallbackError);
    } finally {
      setLoading(false);
    }
  }, [path, token, fallbackError]);

  useEffect(() => {
    load();
  }, [load]);

  return { data, loading, error, reload: load };
}

function ErrorNotice({ message, onRetry }) {
  return (
    <div className="text-center py-10 bg-red-950/20 border border-red-500/20 rounded-3xl">
      <AlertTriangle size={28} className="mx-auto mb-3 text-red-400" />
      <p className="text-red-300 mb-4">{message}</p>
      <button
        onClick={onRetry}
        className="border border-red-400/40 text-red-300 hover:bg-red-500/10 text-sm px-5 py-2 rounded-full inline-flex items-center gap-2 cursor-pointer"
      >
        <RefreshCw size={14} /> Try again
      </button>
    </div>
  );
}

function EmptyState({ icon: Icon, text }) {
  return (
    <div className="text-center py-16 text-white/30 bg-white/5 border border-dashed border-white/10 rounded-3xl">
      <Icon size={36} className="mx-auto mb-3 opacity-30" />
      <p>{text}</p>
    </div>
  );
}

// ─── Profile ─────────────────────────────────────────────────────────────────
function ProfileSection({ token }) {
  const { data: profile, loading, error, reload } = useAccountData(
    "/api/me/profile", token, "Could not load your profile."
  );

  if (loading) return <Skeleton className="h-48 w-full" />;
  if (error) return <ErrorNotice message={error} onRetry={reload} />;
  if (!profile) return null;

  const rows = [
    { icon: User, label: "Username", value: profile.username },
    { icon: Mail, label: "Email", value: profile.email },
    { icon: ShieldCheck, label: "Account type", value: profile.role === "manager" ? "Admin" : "Fan" },
    { icon: Calendar, label: "Member since", value: profile.createdAt ? fmt.date(profile.createdAt) : "—" },
  ];

  return (
    <div className="bg-white/5 border border-white/10 rounded-3xl p-6 md:p-8">
      <h3 className="text-xl font-bold text-white mb-6">My Profile</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {rows.map(({ icon: Icon, label, value }) => (
          <div key={label} className="bg-black/30 border border-white/10 rounded-2xl px-5 py-4">
            <p className="text-white/40 text-xs uppercase tracking-wider font-semibold flex items-center gap-2">
              <Icon size={12} /> {label}
            </p>
            <p className="text-white font-semibold mt-1 break-all">{value || "—"}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Tickets ─────────────────────────────────────────────────────────────────
function TicketsSection({ token }) {
  const { data, loading, error, reload } = useAccountData(
    "/api/me/tickets", token, "Could not load your tickets."
  );
  const tickets = data || [];

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }
  if (error) return <ErrorNotice message={error} onRetry={reload} />;
  if (tickets.length === 0) {
    return <EmptyState icon={Ticket} text="You have not booked any tickets yet." />;
  }

  return (
    <div className="space-y-4">
      <p className="text-white/40 text-xs">
        {tickets.length} ticket{tickets.length === 1 ? "" : "s"}. Each seat is listed separately.
      </p>
      {tickets.map((t) => (
        <div key={t._id} className="bg-white/5 border border-white/10 rounded-2xl p-5 flex flex-wrap justify-between gap-4">
          <div className="min-w-0">
            <p className="text-white font-bold break-words">{t.tour?.title || "Tour no longer available"}</p>
            {t.tour?.artist?.name && (
              <p className="text-rose-400 text-sm font-semibold">{t.tour.artist.name}</p>
            )}
            <p className="text-white/50 text-xs mt-3 flex items-center gap-1.5">
              <Calendar size={12} className="text-violet-400" />
              {t.concert?.date ? fmt.date(t.concert.date) : "Date TBA"}
            </p>
            <p className="text-white/50 text-xs mt-1 flex items-center gap-1.5">
              <MapPin size={12} className="text-violet-400" />
              {t.concert?.venue ? `${t.concert.venue.name}, ${t.concert.venue.city}` : "Venue TBA"}
            </p>
            {t.concert?.status === "Cancelled" && (
              <p className="text-red-400 text-xs mt-2 font-semibold">This concert was cancelled.</p>
            )}
          </div>
          <div className="text-right">
            <p className="text-violet-300 font-bold">{t.seatCategory} · {fmt.money(t.totalPaid)}</p>
            <span className={`inline-block mt-2 text-xs font-semibold px-2.5 py-0.5 rounded-full ${TICKET_STYLES[t.status] || "bg-white/10 text-white/60"}`}>
              {t.status}
            </span>
            <p className="text-white/30 text-xs mt-2">Purchased {fmt.date(t.purchaseDate)}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Reviews ─────────────────────────────────────────────────────────────────
function ReviewsSection({ token }) {
  const { data, loading, error, reload } = useAccountData(
    "/api/me/reviews", token, "Could not load your reviews."
  );
  const reviews = data || [];

  if (loading) return <Skeleton className="h-32 w-full" />;
  if (error) return <ErrorNotice message={error} onRetry={reload} />;
  if (reviews.length === 0) {
    return <EmptyState icon={MessageSquare} text="You have not written any reviews yet." />;
  }

  return (
    <div className="space-y-4">
      {reviews.map((r) => {
        const stars = Math.max(0, Math.min(5, Number(r.rating) || 0));
        return (
          <div key={r._id} className="bg-white/5 border border-white/10 rounded-2xl p-5">
            <div className="flex flex-wrap justify-between gap-3">
              <div className="min-w-0">
                <p className="text-white font-bold break-words">{r.tour?.title || "Tour no longer available"}</p>
                <p className="text-rose-400 text-xs font-semibold mt-1">
                  {[r.artist?.name, r.tour?.year].filter(Boolean).join(" · ")}
                </p>
              </div>
              <p className="text-amber-300 text-sm tracking-wide">
                {"★".repeat(stars)}{"☆".repeat(5 - stars)}
              </p>
            </div>
            <p className="text-white/70 text-sm mt-3 whitespace-pre-line">{r.comment}</p>
            <p className="text-white/30 text-xs mt-3">
              {fmt.date(r.createdAt)}
              {r.sentiment && r.sentiment !== "Unanalyzed" ? ` · ${r.sentiment}` : ""}
            </p>
          </div>
        );
      })}
    </div>
  );
}

// ─── Container ───────────────────────────────────────────────────────────────
export default function MyAccount({ token, showToast, currentUser }) {
  const [section, setSection] = useState("profile");

  return (
    <div className="max-w-4xl mx-auto px-6 py-10 space-y-8">
      <div>
        <h2 className="text-3xl font-black text-white mb-1">My Account</h2>
        <p className="text-white/40">Welcome back, {currentUser?.username || "fan"}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {SECTIONS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setSection(id)}
            className={`px-5 py-2 rounded-full text-sm font-semibold flex items-center gap-2 border transition-all cursor-pointer ${
              section === id
                ? "bg-violet-600 border-violet-500 text-white shadow-lg shadow-violet-500/20"
                : "bg-white/5 border-white/10 text-white/50 hover:text-white hover:border-white/20"
            }`}
          >
            <Icon size={14} /> {label}
          </button>
        ))}
      </div>

      {section === "profile" && <ProfileSection token={token} />}
      {section === "tickets" && <TicketsSection token={token} />}
      {section === "orders" && <MyOrders token={token} showToast={showToast} />}
      {section === "reviews" && <ReviewsSection token={token} />}
    </div>
  );
}