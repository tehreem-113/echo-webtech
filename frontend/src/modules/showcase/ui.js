// Shared helpers for the Showcase module (Nabira).
// NOTE: fmt / STATUS_STYLES / Badge / Skeleton intentionally mirror the ones inside
// App.js so the module does not import from App.js (that would be circular).
// When App.js is split into modules, point both at one shared file.
import React from "react";

export const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:5000";

export const fmt = {
  date: (d) => new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
  money: (n) => "$" + Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 0 }),
};

export const STATUS_STYLES = {
  Upcoming:  "bg-violet-500/20 text-violet-300 border border-violet-500/30",
  Ongoing:   "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30",
  Completed: "bg-zinc-500/20 text-zinc-400 border border-zinc-500/30",
  Scheduled: "bg-sky-500/20 text-sky-300 border border-sky-500/30",
  "Sold Out":"bg-rose-500/20 text-rose-300 border border-rose-500/30",
  Cancelled: "bg-red-800/20 text-red-400 border border-red-800/30",
};

export const Badge = ({ label, className = "" }) => (
  <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full whitespace-nowrap ${STATUS_STYLES[label] || "bg-white/10 text-white/60"} ${className}`}>
    {label}
  </span>
);

export const Skeleton = ({ className = "" }) => (
  <div className={`animate-pulse bg-white/8 rounded-xl ${className}`} />
);

export const TypeBadge = ({ type }) => (
  <span
    className={`text-xs font-semibold px-2.5 py-0.5 rounded-full capitalize whitespace-nowrap ${
      type === "group"
        ? "bg-fuchsia-500/15 text-fuchsia-300 border border-fuchsia-500/30"
        : "bg-rose-500/15 text-rose-300 border border-rose-500/30"
    }`}
  >
    {type === "group" ? "Group" : "Soloist"}
  </span>
);

export const inputClass =
  "w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/20 focus:outline-none focus:border-violet-500/50 transition-all text-sm";
