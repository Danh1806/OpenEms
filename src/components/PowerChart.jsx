import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ReferenceArea,
  Legend,
} from 'recharts';

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;
  const source = payload[0]?.payload?.source;

  return (
    <div className="bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-xs shadow-lg space-y-1">
      <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-1">
        <span className="font-mono text-slate-300">{label}</span>
        <span
          className={`px-1.5 py-0.5 rounded font-semibold text-[10px] ${
            source === 'BACKFILL'
              ? 'bg-amber-500/20 text-amber-300'
              : 'bg-emerald-500/20 text-emerald-300'
          }`}
        >
          {source === 'BACKFILL' ? 'BACKFILL (Đã kéo bù)' : 'LIVE'}
        </span>
      </div>
      {payload.map((entry) => (
        <div key={entry.dataKey} className="flex items-center justify-between gap-4 font-mono">
          <span style={{ color: entry.color }}>{entry.name}:</span>
          <span className="text-slate-100">{entry.value ?? '---'} W</span>
        </div>
      ))}
    </div>
  );
}

export function PowerChart({ history, offlineZones, summary, peakLimit, onPeakLimitChange }) {
  // Ánh xạ startMs/endMs sang nhãn time đang tồn tại trên trục X của Recharts
  const resolvedZones = offlineZones
    .map((zone) => {
      const startPt = history.find((p) => p.ts >= zone.startMs);
      const endPt = [...history].reverse().find((p) => p.ts <= zone.endMs);
      if (!startPt || !endPt || startPt.ts >= endPt.ts) return null;
      return { x1: startPt.time, x2: endPt.time };
    })
    .filter(Boolean);

  return (
    <section className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-200">
            Biểu đồ Công suất & Phục hồi Mất kết nối (120 giây gần nhất)
          </h2>
          <p className="text-xs text-slate-400">
            Vùng nền đỏ đánh dấu giai đoạn đứt kết nối WebSocket — dữ liệu bên trong được tự động kéo bù từ Edge.
          </p>
        </div>
        <label className="flex items-center gap-2 text-xs text-slate-300">
          Ngưỡng cắt đỉnh (W):
          <input
            type="number"
            value={peakLimit}
            onChange={(e) => onPeakLimitChange(Number(e.target.value))}
            className="w-24 bg-slate-950 border border-slate-700 rounded px-2 py-1 font-mono"
          />
        </label>
      </div>

      {/* Thanh tổng hợp dữ liệu sau khi ghép nối */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
        <div className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 flex justify-between">
          <span className="text-slate-400">Điện năng tích lũy (cửa sổ):</span>
          <span className="font-mono font-semibold text-cyan-400">
            {summary?.totalEnergyWh ?? 0} Wh
          </span>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 flex justify-between">
          <span className="text-slate-400">Đỉnh lưới ghi nhận:</span>
          <span className="font-mono font-semibold text-rose-400">
            {summary?.maxGridPower != null ? `${summary.maxGridPower} W` : '---'}
          </span>
        </div>
        <div className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 flex justify-between">
          <span className="text-slate-400">Điểm đã đồng bộ bù:</span>
          <span className="font-mono font-semibold text-amber-400">
            {summary?.backfilledCount ?? 0} / {summary?.sampleCount ?? 0} giây
          </span>
        </div>
      </div>

      <div className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={history}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey="time" stroke="#64748b" fontSize={11} />
            <YAxis stroke="#64748b" fontSize={11} unit=" W" />
            <Tooltip content={<CustomTooltip />} />
            <Legend wrapperStyle={{ fontSize: '12px' }} />
            <ReferenceLine
              y={peakLimit}
              stroke="#f43f5e"
              strokeDasharray="6 4"
              label={{ value: `Peak ${peakLimit}W`, fill: '#fb7185', fontSize: 11 }}
            />
            {resolvedZones.map((zone, idx) => (
              <ReferenceArea
                key={idx}
                x1={zone.x1}
                x2={zone.x2}
                fill="#f43f5e"
                fillOpacity={0.18}
              />
            ))}
            <Line
              type="monotone"
              dataKey="gridPower"
              name="GridActivePower"
              stroke="#22d3ee"
              strokeWidth={2}
              dot={false}
              connectNulls={false}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="consumptionPower"
              name="Consumption"
              stroke="#f59e0b"
              strokeWidth={2}
              dot={false}
              connectNulls={false}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="essPower"
              name="ESS Power"
              stroke="#34d399"
              strokeWidth={2}
              dot={false}
              connectNulls={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}