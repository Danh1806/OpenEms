import { memo } from 'react';
import { Terminal } from 'lucide-react';

const DIR_COLORS = {
  OUT: 'text-cyan-400',
  IN: 'text-emerald-400',
  ERR: 'text-rose-400',
  SYS: 'text-amber-400',
};

export const RpcLogPanel = memo(function RpcLogPanel({ logs }) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col">
      <div className="flex items-center gap-2 text-sm font-semibold mb-2">
        <Terminal className="w-4 h-4 text-amber-400" />
        Nhật ký JSON-RPC gần nhất
      </div>
      <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 h-36 overflow-y-auto font-mono text-xs space-y-1">
        {logs.length === 0 && <div className="text-slate-600">Chưa có sự kiện nào...</div>}
        {logs.map((log) => (
          <div key={log.id} className="flex gap-2">
            <span className="text-slate-500">{log.time}</span>
            <span className={DIR_COLORS[log.dir] || 'text-slate-400'}>[{log.dir}]</span>
            <span className="text-slate-200">{log.method}</span>
            <span className="text-slate-400 truncate">{log.detail}</span>
          </div>
        ))}
      </div>
    </div>
  );
});