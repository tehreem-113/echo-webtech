import { useState, useEffect, useCallback } from "react";
import axios from "axios";
import { API_BASE, inputClass, Skeleton } from "../showcase/ui";
import useArtists from "../showcase/useArtists";
import { CATEGORIES, money, authHeader, errorText } from "./shared";

const EMPTY = {
  name: "", artist: "", category: "Apparel", price: "", stock: "0",
  sizes: "", imageUrl: "", description: "", active: true,
};

const selectClass = `${inputClass} [&>option]:bg-zinc-900`;

export default function AdminMerch({ token, showToast }) {
  const { artists, error: artistError } = useArtists();
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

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
    setEditing(null);
  };

  const startEdit = (item) => {
    setEditing(item);
    setForm({
      name: item.name,
      artist: item.artist?._id || "",
      category: item.category,
      price: String(item.price),
      stock: String(item.stock),
      sizes: item.sizes.join(", "),
      imageUrl: item.imageUrl || "",
      description: item.description || "",
      active: item.active,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    const body = {
      ...form,
      price: Number(form.price),
      stock: Number(form.stock),
      sizes: form.sizes.split(",").map((s) => s.trim()).filter(Boolean),
    };
    // Leave stock alone on edit unless changed, so recent sales are not overwritten.
    if (editing && form.stock === String(editing.stock)) delete body.stock;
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
          <input {...field("stock")} required type="number" min="0" max="1000000" step="1" placeholder="Stock" className={inputClass} />
          <input {...field("sizes")} placeholder="Sizes, e.g. S, M, L (blank if none)" className={inputClass} />
        </div>
        <input {...field("imageUrl")} type="url" maxLength={500} placeholder="Image URL (https://...)" className={inputClass} />
        <textarea {...field("description")} rows={3} maxLength={1000} placeholder="Description" className={inputClass} />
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