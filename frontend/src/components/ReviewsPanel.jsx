import React, { useEffect, useState } from 'react';

const badgeColor = {
  Positive: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  Mixed: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  Negative: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  Unanalyzed: 'bg-slate-700/40 text-slate-300 border-slate-600'
};

export default function ReviewsPanel({ tourId, artistId }) {
  const [reviews, setReviews] = useState([]);
  const [pulse, setPulse] = useState(null);
  const [form, setForm] = useState({ authorName: '', rating: 5, comment: '' });
  const [loadingPulse, setLoadingPulse] = useState(false);

  const loadReviews = async () => {
    const res = await fetch(`http://localhost:5000/api/reviews/tour/${tourId}`);
    const data = await res.json();
    setReviews(data.reviews || []);
    setPulse(data.pulse || null);
  };

  useEffect(() => { if (tourId) loadReviews(); }, [tourId]);

    const handleSubmit = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem('echo_token');
    await fetch('http://localhost:5000/api/reviews', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ ...form, tour: tourId, artist: artistId })
    });
    setForm({ authorName: '', rating: 5, comment: '' });
    loadReviews();
  };

  const generatePulse = async () => {
    setLoadingPulse(true);
    const res = await fetch('http://localhost:5000/api/ai/reviews/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tourId, force: true })
    });
    const data = await res.json();
    setPulse(data.insight);
    setLoadingPulse(false);
  };

  return (
    <div className="space-y-6 text-slate-100">
      <div className="rounded-xl border border-purple-500/30 bg-[#121024] p-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-purple-300">ECHO AI Review Pulse</h3>
          <button onClick={generatePulse} disabled={loadingPulse || !reviews.length}
            className="rounded-lg bg-purple-600 px-3 py-1.5 text-xs font-medium hover:bg-purple-500 disabled:opacity-50">
            {loadingPulse ? 'Analyzing...' : 'Refresh Summary'}
          </button>
        </div>
        <p className="mt-2 text-sm text-slate-300">
          {pulse?.summary || 'Click Refresh Summary to generate a community takeaway from fan reviews.'}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3 rounded-xl border border-slate-800 bg-[#0f0e1c] p-4">
        <div className="flex gap-3">
          <input required placeholder="Your name" value={form.authorName}
            onChange={(e) => setForm({ ...form, authorName: e.target.value })}
            className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm" />
          <select value={form.rating} onChange={(e) => setForm({ ...form, rating: Number(e.target.value) })}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm">
            {[5, 4, 3, 2, 1].map(n => <option key={n} value={n}>{n} ★</option>)}
          </select>
        </div>
        <textarea required rows={3} placeholder="Share your concert experience..." value={form.comment}
          onChange={(e) => setForm({ ...form, comment: e.target.value })}
          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm" />
        <button type="submit" className="rounded-lg bg-purple-600 px-4 py-2 text-sm font-medium hover:bg-purple-500">
          Post Review
        </button>
      </form>

      <div className="space-y-3">
        {reviews.map(r => (
          <div key={r._id} className="rounded-xl border border-slate-800 bg-[#0f0e1c] p-4">
            <div className="flex items-center justify-between">
              <span className="font-medium">{r.authorName} · {r.rating}★</span>
              <span className={`rounded-full border px-2.5 py-0.5 text-xs ${badgeColor[r.sentiment] || badgeColor.Unanalyzed}`}>
                {r.sentiment}
              </span>
            </div>
            <p className="mt-2 text-sm text-slate-300">{r.comment}</p>
            {r.aiTags?.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {r.aiTags.map(t => (
                  <span key={t} className="rounded bg-slate-800 px-2 py-0.5 text-xs text-slate-400">#{t}</span>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}