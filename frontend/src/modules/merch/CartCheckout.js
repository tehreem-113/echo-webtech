import { useState, useEffect, useRef } from "react";
import axios from "axios";
import { Trash2, Minus, Plus, CheckCircle } from "lucide-react";
import { API_BASE, inputClass } from "../showcase/ui";
import { money, authHeader, errorText, maxQty, MAX_LINE_QTY, stockForSize } from "./shared";

const FIELDS = [
  ["name", "Full name", 100],
  ["line1", "Street address", 200],
  ["city", "City", 100],
  ["country", "Country", 100],
  ["phone", "Phone number", 20],
];

const newRequestId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

// Applies current price, size-specific stock and availability to the saved cart lines.
// Each size has its own stock, so lines of the same product no longer share a limit.
// Older saved carts (which stored the product's shared stock) are corrected here.
const reconcile = (lines, products) => {
  const byId = new Map(products.map((p) => [p._id, p]));
  const next = [];
  lines.forEach((l) => {
    const p = byId.get(l.id);
    if (!p) return;
    const sizeOk = p.sizes.length ? p.sizes.includes(l.size) : !l.size;
    if (!sizeOk) return;
    const stock = stockForSize(p, l.size);
    const quantity = Math.min(l.quantity, stock, MAX_LINE_QTY);
    if (quantity < 1) return;
    next.push({ ...l, name: p.name, price: p.price, stock, imageUrl: p.imageUrl || "", quantity });
  });
  return next;
};

export default function CartCheckout({ cart, token, showToast, setActiveTab }) {
  const [step, setStep] = useState("cart");
  const [address, setAddress] = useState({ name: "", line1: "", city: "", country: "", phone: "" });
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [order, setOrder] = useState(null);
  const requestId = useRef(newRequestId());

  // A changed cart is a new order, so it gets a new idempotency key.
  useEffect(() => {
    requestId.current = newRequestId();
  }, [cart.items]);

  const refresh = async () => {
    const ids = [...new Set(cart.items.map((l) => l.id))];
    if (!ids.length) return;
    try {
      const res = await axios.get(`${API_BASE}/api/merch`, { params: { ids: ids.join(",") } });
      const products = res.data.data;
      if (JSON.stringify(reconcile(cart.items, products)) !== JSON.stringify(cart.items)) {
        setNotice("Your cart was updated to match current prices and stock.");
        cart.setItems((prev) => reconcile(prev, products));
      }
    } catch {
      setNotice("Could not check current stock. It will be checked again when you order.");
    }
  };

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const placeOrder = async (e) => {
    e.preventDefault();
    setPlacing(true);
    setError("");
    try {
      const res = await axios.post(
        `${API_BASE}/api/orders`,
        {
          items: cart.items.map((l) => ({ merchItemId: l.id, size: l.size, quantity: l.quantity })),
          shippingAddress: address,
          paymentMethod: "Mock",
          clientRequestId: requestId.current,
        },
        authHeader(token)
      );
      setOrder(res.data.data);
      cart.clear();
      showToast("Order placed.");
    } catch (err) {
      setError(errorText(err, "Could not place the order. Your cart is unchanged."));
      refresh();
    } finally {
      setPlacing(false);
    }
  };

  const linkButton = "rounded-xl bg-violet-600 hover:bg-violet-500 px-6 py-3 text-sm font-bold cursor-pointer disabled:opacity-50";

  if (order) {
    return (
      <div className="max-w-xl mx-auto px-6 py-12 space-y-5 text-center">
        <CheckCircle size={48} className="mx-auto text-emerald-400" />
        <h2 className="text-3xl font-bold">Order confirmed</h2>
        <p className="text-white/60">Reference {order.orderRef}</p>
        <div className="rounded-2xl border border-white/10 bg-white/4 p-5 text-left text-sm space-y-2">
          {order.items.map((it) => (
            <div key={`${it.merchItem}-${it.size}`} className="flex justify-between gap-3">
              <span>{it.quantity} x {it.name}{it.size && ` (${it.size})`}</span>
              <span>{money(it.unitPrice * it.quantity)}</span>
            </div>
          ))}
          <div className="flex justify-between font-bold border-t border-white/10 pt-2">
            <span>Total</span><span>{money(order.total)}</span>
          </div>
        </div>
        <p className="text-xs text-white/40">Payment was simulated. No money was charged.</p>
        <button onClick={() => setActiveTab("orders")} className={linkButton}>View my orders</button>
      </div>
    );
  }

  if (!cart.items.length) {
    return (
      <div className="max-w-xl mx-auto px-6 py-12 space-y-5 text-center">
        <h2 className="text-3xl font-bold">Your cart is empty</h2>
        {notice && <p className="text-sm text-amber-300">{notice}</p>}
        <button onClick={() => setActiveTab("merch")} className={linkButton}>Browse merch</button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-6 py-10 space-y-5">
      <h2 className="text-3xl font-bold">{step === "cart" ? "Your cart" : "Checkout"}</h2>
      {notice && <p className="text-sm text-amber-300">{notice}</p>}

      {step === "cart" &&
        cart.items.map((l) => (
          <div key={`${l.id}-${l.size}`} className="flex flex-wrap items-center gap-4 rounded-2xl border border-white/10 bg-white/4 p-4">
            <div className="flex-1 min-w-[140px]">
              <p className="font-semibold">{l.name}</p>
              <p className="text-xs text-white/40">{l.size && `Size ${l.size}, `}{money(l.price)} each</p>
            </div>
            <div className="flex items-center gap-3">
              <button aria-label={`Decrease ${l.name}`} disabled={l.quantity <= 1} onClick={() => cart.setQty(l.id, l.size, l.quantity - 1)} className="disabled:opacity-30 cursor-pointer">
                <Minus size={16} />
              </button>
              <span className="w-6 text-center">{l.quantity}</span>
              <button aria-label={`Increase ${l.name}`} disabled={l.quantity >= maxQty(cart.items, l)} onClick={() => cart.setQty(l.id, l.size, l.quantity + 1)} className="disabled:opacity-30 cursor-pointer">
                <Plus size={16} />
              </button>
            </div>
            <span className="w-20 text-right font-bold">{money(l.price * l.quantity)}</span>
            <button aria-label={`Remove ${l.name}`} onClick={() => cart.remove(l.id, l.size)} className="text-rose-400 cursor-pointer">
              <Trash2 size={16} />
            </button>
          </div>
        ))}

      <div className="flex justify-between text-lg font-bold border-t border-white/10 pt-4">
        <span>Total ({cart.count} items)</span>
        <span>{money(cart.total)}</span>
      </div>

      {step === "cart" ? (
        <button onClick={() => (token ? setStep("checkout") : setActiveTab("auth"))} className={`${linkButton} w-full`}>
          {token ? "Check out" : "Log in to check out"}
        </button>
      ) : (
        <form onSubmit={placeOrder} className="space-y-3">
          {FIELDS.map(([key, label, max]) => (
            <input
              key={key}
              required
              aria-label={label}
              placeholder={label}
              maxLength={max}
              type={key === "phone" ? "tel" : "text"}
              value={address[key]}
              onChange={(e) => setAddress({ ...address, [key]: e.target.value })}
              className={inputClass}
            />
          ))}
          <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
            Mock payment: this is a university project. No card details are needed and no money is charged.
          </p>
          {error && <p className="text-sm text-red-400">{error}</p>}
          <div className="flex gap-3">
            <button type="button" onClick={() => setStep("cart")} className="px-4 text-sm text-white/60 cursor-pointer">Back to cart</button>
            <button type="submit" disabled={placing} className={`${linkButton} flex-1`}>
              {placing ? "Placing order..." : "Place order (mock payment)"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}