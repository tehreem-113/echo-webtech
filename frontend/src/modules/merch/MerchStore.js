import { useState, useEffect } from "react";
import axios from "axios";
import { X, ShoppingBag } from "lucide-react";
import { API_BASE, inputClass, Skeleton } from "../showcase/ui";
import { CATEGORIES, MAX_LINE_QTY, money, errorText, stockForSize } from "./shared";
import useArtists from "../showcase/useArtists";

const selectClass = `${inputClass} [&>option]:bg-zinc-900`;

const ProductImage = ({ src, alt }) => {
  const [failed, setFailed] = useState(false);
  return (
    <div className="aspect-square w-full bg-white/5 flex items-center justify-center overflow-hidden">
      {src && !failed ? (
        <img src={src} alt={alt} onError={() => setFailed(true)} className="w-full h-full object-cover" />
      ) : (
        <ShoppingBag size={40} className="text-white/20" />
      )}
    </div>
  );
};

const ProductModal = ({ product, cart, canBuy, showToast, onClose }) => {
  const [size, setSize] = useState("");
  const [quantity, setQuantity] = useState(1);

  const needsSize = product.sizes.length > 0;
  const soldOut = product.stock < 1;

  // Stock of the selected size (or of the product when it has no sizes).
  // null = a size has to be chosen first.
  const sizeStock = needsSize ? (size ? stockForSize(product, size) : null) : product.stock;
  const inCart = cart.items
    .filter((l) => l.id === product._id && l.size === size)
    .reduce((sum, l) => sum + l.quantity, 0);
  const remaining = sizeStock === null ? 0 : Math.max(0, Math.min(MAX_LINE_QTY, sizeStock) - inCart);
  const qty = Math.min(quantity, Math.max(1, remaining));

  const chooseSize = (s) => {
    setSize(s);
    setQuantity(1);
  };

  const handleAdd = () => {
    if (needsSize && !size) return showToast("Choose a size first.", "error");
    if (remaining < 1) {
      return showToast("No more of this size can be added (check stock and the 10 per item limit).", "error");
    }
    if (!cart.add(product, size, qty)) {
      return showToast("Cart limit reached: check available stock (max 10 per item).", "error");
    }
    showToast(`${product.name}${size ? ` (${size})` : ""} added to cart.`);
    onClose();
  };

  let stockText;
  if (soldOut) stockText = "Sold out";
  else if (needsSize && !size) stockText = `${product.stock} in stock across all sizes. Choose a size to see its availability.`;
  else if (sizeStock < 1) stockText = `Size ${size} is sold out`;
  else stockText = `${sizeStock} in stock${needsSize ? ` in size ${size}` : ""}`;

  return (
    <div className="fixed inset-0 z-[60] bg-black/80 flex items-center justify-center p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-label={product.name}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl border border-white/10 bg-zinc-950"
      >
        <ProductImage src={product.imageUrl} alt={product.name} />
        <div className="p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-xl font-bold">{product.name}</h3>
              <p className="text-sm text-white/40">
                {[product.artist?.name, product.category].filter(Boolean).join(", ")}
              </p>
            </div>
            <button onClick={onClose} aria-label="Close" className="text-white/50 hover:text-white cursor-pointer">
              <X size={20} />
            </button>
          </div>
          <p className="text-2xl font-bold text-violet-300">{money(product.price)}</p>
          {product.description && <p className="text-sm text-white/60">{product.description}</p>}
          <p className="text-xs text-white/40">{stockText}</p>

          {needsSize && (
            <div className="flex flex-wrap gap-2">
              {product.sizes.map((s) => {
                const left = stockForSize(product, s);
                const out = left < 1;
                return (
                  <button
                    key={s}
                    onClick={() => chooseSize(s)}
                    disabled={out}
                    aria-pressed={size === s}
                    aria-label={out ? `${s}, sold out` : `${s}, ${left} left`}
                    className={`px-4 py-2 rounded-xl border text-sm text-center ${
                      out
                        ? "border-white/5 text-white/20 cursor-not-allowed"
                        : size === s
                        ? "bg-violet-600 border-violet-500 cursor-pointer"
                        : "border-white/10 text-white/60 cursor-pointer"
                    }`}
                  >
                    <span className={out ? "line-through" : ""}>{s}</span>
                    {out && <span className="block text-[10px] text-rose-400/80">Sold out</span>}
                    {!out && left <= 5 && <span className="block text-[10px] text-amber-300">{left} left</span>}
                  </button>
                );
              })}
            </div>
          )}

          {canBuy && !soldOut && (
            <>
              {size && sizeStock > 0 && remaining < 1 && (
                <p className="text-xs text-amber-300">You already have the maximum available of this size in your cart.</p>
              )}
              <div className="flex gap-3">
                <select
                  aria-label="Quantity"
                  value={qty}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  disabled={remaining < 1}
                  className={`${selectClass} !w-24`}
                >
                  {Array.from({ length: Math.max(1, remaining) }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
                <button
                  onClick={handleAdd}
                  disabled={!!size && remaining < 1}
                  className="flex-1 rounded-xl bg-violet-600 hover:bg-violet-500 font-bold text-sm cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Add to cart
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default function MerchStore({ cart, userRole, showToast }) {
  const [filters, setFilters] = useState({ q: "", category: "", artist: "", inStock: false, sort: "newest", page: 1 });
  const { artists } = useArtists();
  const [result, setResult] = useState({ items: [], pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const params = { ...filters };
        if (!params.artist) delete params.artist;
        if (!params.inStock) delete params.inStock;
        const res = await axios.get(`${API_BASE}/api/merch`, { params });
        if (!cancelled) {
          setResult({ items: res.data.data, pages: res.data.pages });
          setError("");
        }
      } catch (err) {
        if (!cancelled) setError(errorText(err, "Could not load the store."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [filters]);

  const update = (patch) => setFilters((f) => ({ ...f, page: 1, ...patch }));

  return (
    <div className="max-w-6xl mx-auto px-6 py-10 space-y-6">
      <h2 className="text-3xl font-bold">Merch store</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <input
          aria-label="Search merchandise"
          placeholder="Search products or artists"
          value={filters.q}
          maxLength={100}
          onChange={(e) => update({ q: e.target.value })}
          className={inputClass}
        />
        <select aria-label="Category" value={filters.category} onChange={(e) => update({ category: e.target.value })} className={selectClass}>
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select aria-label="Artist" value={filters.artist} onChange={(e) => update({ artist: e.target.value })} className={selectClass}>
          <option value="">All artists</option>
          {artists.map((a) => <option key={a._id} value={a._id}>{a.name}</option>)}
        </select>
        <select aria-label="Sort by" value={filters.sort} onChange={(e) => update({ sort: e.target.value })} className={selectClass}>
          <option value="newest">Newest</option>
          <option value="price_asc">Price: low to high</option>
          <option value="price_desc">Price: high to low</option>
          <option value="name">Name</option>
        </select>
      </div>

      <label className="flex items-center gap-2 text-sm text-white/60 cursor-pointer w-fit">
        <input
          type="checkbox"
          checked={filters.inStock}
          onChange={(e) => update({ inStock: e.target.checked })}
          className="accent-violet-600"
        />
        In stock only
      </label>

      {error && <p className="text-red-400 text-sm">{error}</p>}

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-72" />)}
        </div>
      ) : !error && result.items.length === 0 ? (
        <p className="text-white/40 text-sm">No products match. Try a different search or category.</p>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {result.items.map((p) => (
            <button
              key={p._id}
              onClick={() => setSelected(p)}
              className="text-left rounded-2xl overflow-hidden border border-white/10 bg-white/4 hover:border-violet-500/50 cursor-pointer"
            >
              <ProductImage src={p.imageUrl} alt={p.name} />
              <div className="p-4 space-y-1">
                <p className="font-semibold text-sm">{p.name}</p>
                <p className="text-xs text-white/40">{p.artist?.name || p.category}</p>
                <p className="font-bold text-violet-300">{money(p.price)}</p>
                {p.sizes.length > 0 && p.stock > 0 && (
                  <p className="flex flex-wrap gap-x-2 text-xs text-white/50">
                    {p.sizes.map((s) => (
                      <span key={s} className={stockForSize(p, s) < 1 ? "line-through text-white/20" : ""}>{s}</span>
                    ))}
                  </p>
                )}
                {p.stock < 1 && <p className="text-xs text-rose-400">Sold out</p>}
              </div>
            </button>
          ))}
        </div>
      )}

      {result.pages > 1 && (
        <div className="flex items-center justify-center gap-4 text-sm">
          <button disabled={filters.page <= 1} onClick={() => update({ page: filters.page - 1 })} className="disabled:opacity-30 cursor-pointer">Previous</button>
          <span className="text-white/40">Page {filters.page} of {result.pages}</span>
          <button disabled={filters.page >= result.pages} onClick={() => update({ page: filters.page + 1 })} className="disabled:opacity-30 cursor-pointer">Next</button>
        </div>
      )}

      {selected && (
        <ProductModal
          product={selected}
          cart={cart}
          canBuy={userRole !== "manager"}
          showToast={showToast}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}