import { useState, useEffect, useCallback } from "react";
import axios from "axios";
import { API_BASE, inputClass, fmt, Skeleton } from "../showcase/ui";
import { money, authHeader, errorText, orderTimeline } from "./shared";
import { ORDER_STYLES } from "./MyOrders";

const NEXT = { Placed: ["Shipped", "Cancelled"], Shipped: ["Delivered"], Delivered: [], Cancelled: [] };
const ACTION = { Shipped: "Mark shipped", Delivered: "Mark delivered", Cancelled: "Cancel order" };

export default function AdminOrders({ token, showToast }) {
  const [filters, setFilters] = useState({ status: "", q: "", page: 1 });
  const [result, setResult] = useState({ orders: [], pages: 1, counts: {} });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await axios.get(`${API_BASE}/api/admin/orders`, { ...authHeader(token), params: filters });
      setResult({ orders: res.data.data, pages: res.data.pages, counts: res.data.counts });
      setError("");
    } catch (err) {
      setError(errorText(err, "Could not load orders."));
    } finally {
      setLoading(false);
    }
  }, [token, filters]);

  useEffect(() => {
    load();
  }, [load]);

  const update = (patch) => setFilters((f) => ({ ...f, page: 1, ...patch }));

  const changeStatus = async (order, status) => {
    if (status === "Cancelled" && !window.confirm(`Cancel order ${order.orderRef}? Stock will be restored.`)) return;
    setBusyId(order._id);
    try {
      const res = await axios.patch(`${API_BASE}/api/admin/orders/${order._id}/status`, { status }, authHeader(token));
      showToast(res.data.message);
    } catch (err) {
      showToast(errorText(err, "Could not update the order."), "error");
    } finally {
      await load();
      setBusyId("");
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-6 py-10 space-y-4">
      <h2 className="text-3xl font-bold">Merch orders</h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <input
          aria-label="Search by order reference"
          placeholder="Search by order reference"
          maxLength={40}
          value={filters.q}
          onChange={(e) => update({ q: e.target.value })}
          className={inputClass}
        />
        <select aria-label="Status" value={filters.status} onChange={(e) => update({ status: e.target.value })} className={`${inputClass} [&>option]:bg-zinc-900`}>
          <option value="">All statuses</option>
          {Object.keys(NEXT).map((s) => (
            <option key={s} value={s}>{s} ({result.counts[s] || 0})</option>
          ))}
        </select>
      </div>

      {error && <p className="text-sm text-red-400">{error}</p>}
      {loading && <Skeleton className="h-24" />}
      {!loading && !error && !result.orders.length && <p className="text-sm text-white/40">No orders found.</p>}

      {result.orders.map((o) => (
        <div key={o._id} className="rounded-2xl border border-white/10 bg-white/4 p-4 space-y-3 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-bold">{o.orderRef}</p>
              <p className="text-xs text-white/40">
                {fmt.date(o.createdAt)}, {o.user?.username || "Deleted user"} {o.user?.email}
              </p>
            </div>
            <span className={`text-xs font-semibold px-3 py-1 rounded-full ${ORDER_STYLES[o.status]}`}>{o.status}</span>
            <span className="font-bold">{money(o.total)}</span>
          </div>
          <div className="text-white/70">
            {o.items.map((it) => (
              <p key={`${it.merchItem}-${it.size}`}>{it.quantity} x {it.name}{it.size && ` (${it.size})`}</p>
            ))}
          </div>
          <p className="text-xs text-white/40">
            Ship to: {o.shippingAddress.name}, {o.shippingAddress.line1}, {o.shippingAddress.city},{" "}
            {o.shippingAddress.country}, {o.shippingAddress.phone}
          </p>
          <div className="text-xs text-white/40 space-y-0.5">
            {orderTimeline(o).map((line) => <p key={line}>{line}</p>)}
          </div>
          <div className="flex gap-4">
            {(NEXT[o.status] || []).map((s) => (
              <button
                key={s}
                disabled={busyId === o._id}
                onClick={() => changeStatus(o, s)}
                className={`font-semibold cursor-pointer disabled:opacity-50 ${s === "Cancelled" ? "text-rose-400" : "text-violet-300"}`}
              >
                {ACTION[s]}
              </button>
            ))}
          </div>
        </div>
      ))}

      {result.pages > 1 && (
        <div className="flex justify-center gap-4 text-sm">
          <button disabled={filters.page <= 1} onClick={() => update({ page: filters.page - 1 })} className="disabled:opacity-30 cursor-pointer">Previous</button>
          <span className="text-white/40">Page {filters.page} of {result.pages}</span>
          <button disabled={filters.page >= result.pages} onClick={() => update({ page: filters.page + 1 })} className="disabled:opacity-30 cursor-pointer">Next</button>
        </div>
      )}
    </div>
  );
}