import { memo, useState } from 'react';
import { Settings, Send } from 'lucide-react';

export const ConfigForm = memo(function ConfigForm({ isOnline, onUpdateConfig }) {
  const [componentId, setComponentId] = useState('meter0');
  const [propName, setPropName] = useState('alias');
  const [propValue, setPropValue] = useState('Dong ho Luoi');
  const [feedback, setFeedback] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback({ type: 'pending', text: 'Đang gửi JSON-RPC...' });
    try {
      await onUpdateConfig(componentId.trim(), [
        { name: propName.trim(), value: propValue },
      ]);
      setFeedback({
        type: 'ok',
        text: `Đã cập nhật ${componentId}.${propName} = "${propValue}"`,
      });
    } catch (err) {
      setFeedback({ type: 'err', text: `Lỗi: ${err.message}` });
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3"
    >
      <div className="flex items-center gap-2 text-sm font-semibold">
        <Settings className="w-4 h-4 text-cyan-400" />
        Gửi lệnh cấu hình trực tiếp (updateComponentConfig)
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div>
          <label className="block text-xs text-slate-400 mb-1">Component-ID</label>
          <input
            value={componentId}
            onChange={(e) => setComponentId(e.target.value)}
            className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-sm font-mono"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Property</label>
          <input
            value={propName}
            onChange={(e) => setPropName(e.target.value)}
            className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-sm font-mono"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Giá trị mới</label>
          <input
            value={propValue}
            onChange={(e) => setPropValue(e.target.value)}
            className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-sm font-mono"
          />
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 pt-1">
        <button
          type="submit"
          disabled={!isOnline}
          className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-sm font-medium transition cursor-pointer"
        >
          <Send className="w-4 h-4" /> Lưu lên Edge
        </button>
        {feedback && (
          <span
            className={`text-xs font-mono ${
              feedback.type === 'ok'
                ? 'text-emerald-400'
                : feedback.type === 'err'
                ? 'text-rose-400'
                : 'text-slate-400'
            }`}
          >
            {feedback.text}
          </span>
        )}
      </div>
    </form>
  );
});