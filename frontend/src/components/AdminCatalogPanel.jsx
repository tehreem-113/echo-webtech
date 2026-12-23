import React, { useState, useEffect, useCallback } from 'react';

const BASE_URL = 'http://localhost:5000';
const getHeaders = () => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${localStorage.getItem('echo_token')}`,
});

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
      const res = await fetch(`${BASE_URL}/api/admin/artists`, { headers: getHeaders() });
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
        headers: getHeaders(),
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
      headers: getHeaders(),
    });
    if (res.ok) {
      await loadArtists();
      onChanged?.();
    }
  };

  return (
    <div className="space-y-6 rounded-3xl border border-white/10 bg-white/4 p-8 text-white">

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