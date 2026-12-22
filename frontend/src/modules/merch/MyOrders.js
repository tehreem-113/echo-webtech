import { useState, useEffect, useCallback } from "react";
import axios from "axios";
import { API_BASE, fmt, Skeleton } from "../showcase/ui";
import { money, authHeader, errorText, orderTimeline } from "./shared";

export const ORDER_STYLES = {
  Placed: "bg-violet-500/20 text-violet-300",
  Shipped: "bg-sky-500/20 text-sky-300",
  Delivered: "bg-emerald-500/20 text-emerald-300",
  Cancelled: "bg-red-800/20 text-red-400",
};

export default function MyOrders({ token, showToast }) {
  const [orders, setOrders] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [openId, setOpenId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API_BASE}/api/orders/mine`, { ...authHeader(token), params: { page } });
      setOrders(res.data.data);
      setPages(res.data.pages);
      setError("");
    } catch (err) {
      setError(errorText(err, "Could not load your orders."));
    } finally {
      setLoading(false);
    }
  }, [token, page]);

  useEffect(() => {
    load();
  }, [load]);

  const cancel = async (order) => {
    if (!window.confirm(`Cancel order ${order.orderRef}?`)) return;
    setBusyId(order._id);
    try {
      const res = await axios.post(`${API_BASE}/api/orders/${order._id}/cancel`, {}, authHeader(token));
      showToast(res.data.message);
    } catch (err) {
      showToast(errorText(err, "Could not cancel the order."), "error");
    } finally {
      setBusyId("");
      load();
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-6 py-10 space-y-4">
      <h2 className="text-3xl font-bold">My orders</h2>
      {error && <p className="text-sm text-red-400">{error}</p>}
      {loading && <Skeleton className="h-24" />}
      {!loading && !error && !orders.length && <p className="text-sm text-white/40">You have no orders yet.</p>}

      {!loading &&
        orders.map((o) => (
          <div key={o._id} className="rounded-2xl border border-white/10 bg-white/4 p-4 space-y-3">
            <button
              onClick={() => setOpenId(openId === o._id ? "" : o._id)}
              aria-expanded={openId === o._id}
              className="w-full flex flex-wrap items-center justify-between gap-3 text-left cursor-pointer"
            >
              <div>
                <p className="font-bold">{o.orderRef}</p>
                <p className="text-xs text-white/40">{fmt.date(o.createdAt)}</p>
              </div>
              <span className={`text-xs font-semibold px-3 py-1 rounded-full ${ORDER_STYLES[o.status]}`}>{o.status}</span>
              <span className="font-bold">{money(o.total)}</span>
            </button>

            {openId === o._id && (
              <div className="border-t border-white/10 pt-3 text-sm space-y-2">
                {o.items.map((it) => (
                  <div key={`${it.merchItem}-${it.size}`} className="flex justify-between gap-3">
                    <span>{it.quantity} x {it.name}{it.size && ` (${it.size})`}</span>
                    <span>{money(it.unitPrice * it.quantity)}</span>
                  </div>
                ))}
                <p className="text-white/40">
                  Ship to: {o.shippingAddress.name}, {o.shippingAddress.line1}, {o.shippingAddress.city},{" "}
                  {o.shippingAddress.country}, {o.shippingAddress.phone}
                </p>
                <div className="text-xs text-white/40 space-y-0.5">
                  {orderTimeline(o).map((line) => <p key={line}>{line}</p>)}
                </div>
                {o.status === "Placed" && (
                  <button onClick={() => cancel(o)} disabled={busyId === o._id} className="text-rose-400 font-semibold cursor-pointer disabled:opacity-50">
                    {busyId === o._id ? "Cancelling..." : "Cancel order"}
                  </button>
                )}
              </div>
            )}
          </div>
        ))}

      {pages > 1 && (
        <div className="flex justify-center gap-4 text-sm">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="disabled:opacity-30 cursor-pointer">Previous</button>
          <span className="text-white/40">Page {page} of {pages}</span>
          <button disabled={page >= pages} onClick={() => setPage(page + 1)} className="disabled:opacity-30 cursor-pointer">Next</button>
        </div>
      )}
    </div>
  );
}