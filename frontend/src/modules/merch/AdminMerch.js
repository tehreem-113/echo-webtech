import { useState, useEffect, useCallback } from "react";
import axios from "axios";
import { API_BASE, inputClass, Skeleton } from "../showcase/ui";
import useArtists from "../showcase/useArtists";
import { CATEGORIES, money, authHeader, errorText } from "./shared";

const SIZE_PRESETS = ["XS", "S", "M", "L", "XL", "XXL"];
const MAX_SIZES = 20;
const MAX_STOCK = 1000000;

const EMPTY = {
  name: "", artist: "", category: "Apparel", price: "", stock: "0",
  sizeRows: [], imageUrl: "", description: "", active: true,
};

const selectClass = `${inputClass} [&>option]:bg-zinc-900`;

export default function AdminMerch({ token, showToast }) {
  const { artists, error: artistError } = useArtists();
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [form, setForm] = useState(EMPTY);
  const [sizeInput, setSizeInput] = useState("");
  const [editing, setEditing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [drafting, setDrafting] = useState(false);
  const [aiDescription, setAiDescription] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await axios.get(`${API_BASE}/api/admin/merch`, {
        ...authHeader(token),
        params: { status },
      });
      setItems(res.data.data);
      setError("");
    } catch (err) {
      setError(errorText(err, "Could not load merchandise."));
    } finally {
      setLoading(false);
    }
  }, [token, status]);

  useEffect(() => {
    load();
  }, [load]);

  const field = (key) => ({
    "aria-label": key,
    value: form[key],
    onChange: (e) => setForm({ ...form, [key]: e.target.value }),
  });

  const reset = () => {
    setForm(EMPTY);
    setSizeInput("");
    setEditing(null);
    setAiDescription(false);
  };

  const startEdit = (item) => {
    setEditing(item);
    setSizeInput("");
    setForm({
      name: item.name,
      artist: item.artist?._id || "",
      category: item.category,
      price: String(item.price),
      stock: String(item.stock),
      sizeRows: item.sizeStock.map((r) => ({ size: r.size, stock: String(r.stock) })),
      imageUrl: item.imageUrl || "",
      description: item.description || "",
      active: item.active,
    });
    setAiDescription(!!item.aiGenerated);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  // ---draft with Ai---
  const draftWithAI = async () => {
  if (!form.name.trim()) {
    return showToast("Enter a product name first.", "error");
  }
  setDrafting(true);
  try {
    const artistName = artists.find((a) => a._id === form.artist)?.name || "";
    const res = await axios.post(
      `${API_BASE}/api/ai/catalog/draft`,
      {
        type: "merch",
        name: form.name.trim(),
        artist: artistName,
        category: form.category,
      },
      authHeader(token)
    );
    setForm((prev) => ({ ...prev, description: res.data.draft || "" }));
    setAiDescription(true);
    showToast("AI description drafted!");
  } catch (err) {
    showToast(errorText(err, "Could not draft description."), "error");
  } finally {
    setDrafting(false);
  }
};

  // ── per-size rows ──
  const addSize = (raw) => {
    const size = raw.trim();
    if (!size) return;
    if (size.length > 20) return showToast("A size can be at most 20 characters.", "error");
    if (form.sizeRows.some((r) => r.size.toLowerCase() === size.toLowerCase())) {
      return showToast(`Size ${size} is already added.`, "error");
    }
    if (form.sizeRows.length >= MAX_SIZES) return showToast(`A maximum of ${MAX_SIZES} sizes is allowed.`, "error");
    setForm({ ...form, sizeRows: [...form.sizeRows, { size, stock: "0" }] });
    setSizeInput("");
  };

  const setRowStock = (index, value) =>
    setForm({
      ...form,
      sizeRows: form.sizeRows.map((r, i) => (i === index ? { ...r, stock: value } : r)),
    });

  const removeRow = (index) =>
    setForm({ ...form, sizeRows: form.sizeRows.filter((_, i) => i !== index) });

  const sizedTotal = form.sizeRows.reduce((sum, r) => sum + (Number(r.stock) || 0), 0);

  const save = async (e) => {
    e.preventDefault();
    const { sizeRows, ...rest } = form;
    const hasSizes = sizeRows.length > 0;

    if (hasSizes) {
      const bad = sizeRows.find((r) => !/^\d+$/.test(String(r.stock).trim()) || Number(r.stock) > MAX_STOCK);
      if (bad) return showToast(`Stock for size ${bad.size} must be a whole number of 0 or more.`, "error");
    }

    setSaving(true);
    const body = { ...rest, price: Number(rest.price) };
    if (aiDescription) body.aiDescription = true;
    const rows = sizeRows.map((r) => ({ size: r.size, stock: Number(r.stock) }));

    if (hasSizes) {
      delete body.stock;
      // Only send the per-size stock when it was changed, so sales made while the form
      // was open are not overwritten by stale numbers.
      const unchanged =
        editing &&
        editing.sizeStock.length === rows.length &&
        editing.sizeStock.every((r, i) => r.size === rows[i].size && r.stock === rows[i].stock);
      if (!unchanged) body.sizeStock = rows;
    } else {
      body.stock = Number(rest.stock);
      if (editing && editing.sizes.length > 0) {
        // All sizes were removed: the product becomes a one-size product.
        body.sizes = [];
        body.sizeStock = [];
      } else if (editing && rest.stock === String(editing.stock)) {
        delete body.stock;
      }
    }

    try {
      if (editing) {
        await axios.patch(`${API_BASE}/api/admin/merch/${editing._id}`, body, authHeader(token));
      } else {
        await axios.post(`${API_BASE}/api/admin/merch`, body, authHeader(token));
      }
      showToast(editing ? "Product updated." : "Product added.");
      reset();
      load();
    } catch (err) {
      showToast(errorText(err, "Could not save the product."), "error");
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (item) => {
    try {
      await axios.patch(`${API_BASE}/api/admin/merch/${item._id}`, { active: !item.active }, authHeader(token));
      showToast(item.active ? "Product deactivated." : "Product activated.");
      if (editing?._id === item._id) reset();
      load();
    } catch (err) {
      showToast(errorText(err, "Could not change the product."), "error");
    }
  };

  const shown = items.filter((i) => i.name.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <div className="max-w-4xl mx-auto px-6 py-10 space-y-6">
      <h2 className="text-3xl font-bold">Manage merchandise</h2>

      <form onSubmit={save} className="rounded-3xl border border-white/10 bg-white/4 p-6 space-y-3">
        <h3 className="text-lg font-bold">{editing ? `Edit ${editing.name}` : "Add product"}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input {...field("name")} required maxLength={120} placeholder="Product name" className={inputClass} />
          <select {...field("artist")} className={selectClass}>
            <option value="">No artist</option>
            {artists.map((a) => <option key={a._id} value={a._id}>{a.name}</option>)}
          </select>
          <select {...field("category")} className={selectClass}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <input {...field("price")} required type="number" min="0" max="100000" step="0.01" placeholder="Price (USD)" className={inputClass} />
          {form.sizeRows.length === 0 && (
            <input {...field("stock")} required type="number" min="0" max={MAX_STOCK} step="1" placeholder="Stock (one-size product)" className={inputClass} />
          )}
        </div>

        <div className="rounded-2xl border border-white/10 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold">Sizes and stock</p>
            {form.sizeRows.length > 0 && <p className="text-xs text-white/40">Total in stock: {sizedTotal}</p>}
          </div>

          <div className="flex flex-wrap gap-2">
            {SIZE_PRESETS.filter((p) => !form.sizeRows.some((r) => r.size.toLowerCase() === p.toLowerCase())).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => addSize(p)}
                className="px-3 py-1 rounded-lg border border-white/10 text-xs text-white/60 hover:border-violet-500/50 cursor-pointer"
              >
                + {p}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              aria-label="New size name"
              value={sizeInput}
              maxLength={20}
              placeholder="Custom size, e.g. 3XL"
              onChange={(e) => setSizeInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addSize(sizeInput);
                }
              }}
              className={inputClass}
            />
            <button
              type="button"
              onClick={() => addSize(sizeInput)}
              className="rounded-xl bg-white/10 hover:bg-white/15 px-4 text-sm font-semibold cursor-pointer"
            >
              Add
            </button>
          </div>

          {form.sizeRows.length === 0 ? (
            <p className="text-xs text-white/40">No sizes added: this is a one-size product and uses the Stock field above.</p>
          ) : (
            <div className="space-y-2">
              {form.sizeRows.map((r, i) => (
                <div key={r.size} className="flex items-center gap-3">
                  <span className="w-16 text-sm font-semibold">{r.size}</span>
                  <input
                    aria-label={`Stock for size ${r.size}`}
                    type="number"
                    min="0"
                    max={MAX_STOCK}
                    step="1"
                    required
                    value={r.stock}
                    onChange={(e) => setRowStock(i, e.target.value)}
                    className={`${inputClass} !w-32`}
                  />
                  <button
                    type="button"
                    onClick={() => removeRow(i)}
                    aria-label={`Remove size ${r.size}`}
                    className="text-xs text-rose-400 cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <input {...field("imageUrl")} type="url" maxLength={500} placeholder="Image URL (https://...)" className={inputClass} />
        <div className="space-y-1.5">
  <div className="flex items-center justify-between">
    <label className="text-xs text-white/50 uppercase tracking-wider font-semibold">
      Description
    </label>
    <button
      type="button"
      onClick={draftWithAI}
      disabled={drafting}
      className="text-xs font-semibold px-3 py-1 rounded-full bg-violet-600/20 border border-violet-500/40 text-violet-300 hover:bg-violet-600/30 disabled:opacity-50 transition-all cursor-pointer"
    >
      {drafting ? "Drafting..." : "Draft with AI"}
    </button>
  </div>
  <textarea
    {...field("description")}
    onChange={(e) => {
      setForm({ ...form, description: e.target.value });
      setAiDescription(false);
    }}
    rows={3}
    maxLength={1000}
    placeholder="Description"
    className={inputClass}
  />
</div>
        {artistError && <p className="text-sm text-red-400">{artistError}</p>}
        <div className="flex gap-4">
          <button type="submit" disabled={saving} className="rounded-xl bg-violet-600 hover:bg-violet-500 px-6 py-3 text-sm font-bold cursor-pointer disabled:opacity-50">
            {saving ? "Saving..." : editing ? "Save changes" : "Add product"}
          </button>
          {editing && (
            <button type="button" onClick={reset} className="text-sm text-white/60 cursor-pointer">Cancel edit</button>
          )}
        </div>
      </form>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <input aria-label="Search products" placeholder="Search by name" value={search} onChange={(e) => setSearch(e.target.value)} className={inputClass} />
        <select aria-label="Visibility" value={status} onChange={(e) => setStatus(e.target.value)} className={selectClass}>
          <option value="all">All products</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      {error && <p className="text-sm text-red-400">{error}</p>}
      {loading && <Skeleton className="h-24" />}
      {!loading && !error && !shown.length && <p className="text-sm text-white/40">No products found.</p>}

      {shown.map((item) => (
        <div key={item._id} className="flex flex-wrap items-center gap-4 rounded-2xl border border-white/10 bg-white/4 p-4">
          <div className="flex-1 min-w-[160px]">
            <p className="font-semibold">{item.name}</p>
            <p className="text-xs text-white/40">
              {[item.artist?.name, item.category, `${item.stock} in stock`].filter(Boolean).join(", ")}
            </p>
            {item.sizeStock.length > 0 && (
              <p className="flex flex-wrap gap-x-3 text-xs text-white/50 mt-1">
                {item.sizeStock.map((r) => (
                  <span key={r.size} className={r.stock < 1 ? "text-rose-400" : r.stock <= 3 ? "text-amber-300" : ""}>
                    {r.size}: {r.stock}
                  </span>
                ))}
              </p>
            )}
          </div>
          <span className="font-bold">{money(item.price)}</span>
          <span className={`text-xs ${item.active ? "text-emerald-400" : "text-rose-400"}`}>
            {item.active ? "Active" : "Inactive"}
          </span>
          <button onClick={() => startEdit(item)} className="text-sm text-violet-300 cursor-pointer">Edit</button>
          <button onClick={() => toggleActive(item)} className="text-sm text-white/60 cursor-pointer">
            {item.active ? "Deactivate" : "Activate"}
          </button>
        </div>
      ))}
    </div>
  );
}