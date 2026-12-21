import React, { useState } from 'react';
import baymaxIcon from "../assets/baymax_icon.png";

export default function AiConciergeDrawer({ routeContext = 'Home', role = 'fan' }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([
    { sender: 'assistant', text: 'Ask me about upcoming K-pop tours, ticket availability, or official merch.' }
  ]);
  const [busy, setBusy] = useState(false);

  const send = async (e) => {
    e.preventDefault();
    if (!input.trim() || busy) return;
    const text = input.trim();
    setMessages(m => [...m, { sender: 'user', text }]);
    setInput('');
    setBusy(true);
    try {
      const res = await fetch('http://localhost:5000/api/ai/concierge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, role, routeContext, sessionId: 'echo-demo' })
      });
      const data = await res.json();
      setMessages(m => [...m, { sender: 'assistant', text: data.reply || 'No response received.' }]);
    } catch {
      setMessages(m => [...m, { sender: 'assistant', text: 'Connection error — please try again.' }]);
    } finally { setBusy(false); }
  };

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {open && (
        <div className="mb-3 flex h-96 w-80 flex-col rounded-2xl border border-purple-500/30 bg-[#0f0e1c] shadow-2xl">
          <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
            <span className="text-sm font-semibold text-purple-300">ECHO-Ai Assistant</span>
            <button onClick={() => setOpen(false)} className="text-xs text-slate-400 hover:text-white">Close</button>
          </div>
          <div className="flex-1 space-y-2 overflow-y-auto p-3 text-sm">
            {messages.map((m, i) => (
              <div key={i} className={`rounded-xl px-3 py-2 ${m.sender === 'user' ? 'ml-8 bg-purple-600 text-white' : 'mr-6 bg-slate-800/80 text-slate-200'}`}>
                {m.text}
              </div>
            ))}
          </div>
          <form onSubmit={send} className="flex gap-2 border-t border-slate-800 p-2">
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask about tours, tickets or reviews..."
              className="flex-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs text-white outline-none" />
            <button disabled={busy} className="rounded-lg bg-purple-600 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50">
              Send
            </button>
          </form>
        </div>
      )}
      <div className="group fixed bottom-6 right-6 z-50 flex items-center gap-3">
        {!open && (
  <div className="group fixed bottom-6 right-6 z-50 flex items-center gap-3">
    <span className="pointer-events-none translate-x-2 whitespace-nowrap rounded-full border border-purple-400/30 bg-[#1a1025]/95 px-4 py-2 text-sm font-medium text-white opacity-0 shadow-lg shadow-purple-900/40 backdrop-blur-md transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100">
      Ask ECHO Ai
    </span>

    <button
      type="button"
      onClick={() => setOpen(true)}
      aria-label="Ask ECHO"
      className="relative flex h-16 w-16 items-center justify-center rounded-full bg-purple-600 p-0 shadow-[0_0_25px_rgba(168,85,247,0.6)] ring-2 ring-purple-400/50 transition-all duration-300 hover:scale-110 hover:shadow-[0_0_38px_rgba(192,132,252,0.85)] active:scale-95 cursor-pointer"
    >
      <span className="absolute -inset-1 -z-10 animate-ping rounded-full bg-purple-500/35" />
      <img
        src={baymaxIcon}
        alt="Ask ECHO"
        className="h-full w-full rounded-full object-cover"
      />
    </button>
  </div>
)}
</div>
    </div>
  );
}