import React, { useState, useEffect, useCallback } from 'react';

const BASE_URL = 'http://localhost:5000';
const HEADERS = {
  'Content-Type': 'application/json',
  'x-user-role': 'manager',
};

export default function AdminCatalogPanel({ onChanged }) {
  const [artists, setArtists] = useState([]);
  const [form, setForm] = useState({
    name: '',
    type: 'group',
    agency: '',
    debutYear: new Date().getFullYear(),
    description: '',
  });
  const [busy, setBusy] = useState(false);

  const loadArtists = useCallback(async () => {
    try {
      const res = await fetch(`${BASE_URL}/api/admin/artists`, { headers: HEADERS });
      if (res.ok) setArtists(await res.json());
    } catch (err) {
      console.error('Failed to load artists:', err);
    }
  }, []);

  useEffect(() => {
    loadArtists();
  }, [loadArtists]);

  const handleAddArtist = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setBusy(true);
    try {
      const res = await fetch(`${BASE_URL}/api/admin/artists`, {
        method: 'POST',
        headers: HEADERS,
        body: JSON.stringify(form),
      });
      if (res.ok) {
        setForm({ name: '', type: 'group', agency: '', debutYear: new Date().getFullYear(), description: '' });
        await loadArtists();
        onChanged?.();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteArtist = async (id) => {
    const res = await fetch(`${BASE_URL}/api/admin/artists/${id}`, {
      method: 'DELETE',
      headers: HEADERS,
    });
    if (res.ok) {
      await loadArtists();
      onChanged?.();
    }
  };

  return (
    <div className="space-y-6 rounded-3xl border border-white/10 bg-white/4 p-8 text-white">
      <div>
        <h3 className="text-lg font-bold">Manage Artists</h3>
        <p className="text-xs text-white/40 mt-0.5">
          Add or remove artists and copy their ID when creating a new tour below.
        </p>
      </div>

      {/* Add Artist Form */}
      <form onSubmit={handleAddArtist} className="space-y-3">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <input
            required
            placeholder="Artist / Group name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm outline-none focus:border-violet-500/50"
          />
          <select
            value={form.type}
            onChange={(e) => setForm({ ...form, type: e.target.value })}
            className="rounded-xl border border-white/10 bg-zinc-900 px-4 py-2.5 text-sm outline-none focus:border-violet-500/50"
          >
            <option value="group">Group</option>
            <option value="solo">Soloist</option>
          </select>
          <input
            placeholder="Agency (e.g. SM Entertainment)"
            value={form.agency}
            onChange={(e) => setForm({ ...form, agency: e.target.value })}
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm outline-none focus:border-violet-500/50"
          />
          <input
            type="number"
            placeholder="Debut Year"
            value={form.debutYear}
            onChange={(e) => setForm({ ...form, debutYear: Number(e.target.value) })}
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm outline-none focus:border-violet-500/50"
          />
        </div>
        <textarea
          rows={2}
          placeholder="Short artist bio..."
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm outline-none focus:border-violet-500/50"
        />
        <button
          type="submit"
          disabled={busy}
          className="rounded-full bg-violet-600 px-6 py-2.5 text-sm font-bold hover:bg-violet-500 disabled:opacity-50"
        >
          {busy ? 'Saving...' : '+ Add Artist'}
        </button>
      </form>

      {/* Existing Artists List */}
      <div className="space-y-2 border-t border-white/8 pt-4">
        {artists.length === 0 ? (
          <p className="text-xs text-white/30">No artists found.</p>
        ) : (
          artists.map((a) => (
            <div
              key={a._id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/8 bg-white/4 px-4 py-3"
            >
              <div>
                <p className="text-sm font-bold text-white">
                  {a.name}{' '}
                  <span className="text-xs font-normal capitalize text-rose-400">
                    · {a.type}
                  </span>
                </p>
                <p className="font-mono text-[11px] text-white/30">ID: {a._id}</p>
              </div>
              <button
                type="button"
                onClick={() => handleDeleteArtist(a._id)}
                className="rounded-full border border-rose-500/40 px-3 py-1 text-xs text-rose-400 hover:bg-rose-500/10"
              >
                Delete
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}