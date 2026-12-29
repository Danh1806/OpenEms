import { memo, useState } from 'react';
import { Zap, Wifi, WifiOff } from 'lucide-react';

export const HeaderBar = memo(function HeaderBar({ initialUrl, status, onConnect }) {
  const [inputUrl, setInputUrl] = useState(initialUrl);

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = inputUrl.trim();
    if (trimmed) onConnect(trimmed);
  };

  return (
    <header className="flex flex-wrap items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-xl p-4">
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-lg bg-cyan-500/15 text-cyan-400">
          <Zap className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-lg font-bold tracking-tight">OpenEMS Custom Monitor</h1>
          <p className="text-xs text-slate-400">
            React + Vite • JSON-RPC 2.0 Edge-Direct (Tag 2026.10.0)
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-wrap items-center gap-2">
        <input
          value={inputUrl}
          onChange={(e) => setInputUrl(e.target.value)}
          className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-sm font-mono w-56 focus:outline-none focus:border-cyan-500"
          placeholder="ws://localhost:8075"
        />
        <button
          type="submit"
          className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-sm font-medium transition cursor-pointer"
        >
          Kết nối
        </button>
        <div
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border ${
            status === 'ONLINE'
              ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
              : 'bg-rose-500/15 text-rose-400 border-rose-500/30'
          }`}
        >
          {status === 'ONLINE' ? (
            <Wifi className="w-3.5 h-3.5" />
          ) : (
            <WifiOff className="w-3.5 h-3.5" />
          )}
          {status}
        </div>
      </form>
    </header>
  );
});