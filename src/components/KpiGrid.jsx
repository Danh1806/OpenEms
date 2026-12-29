import { Activity, Zap, BatteryCharging } from 'lucide-react';
import { STATE_LABELS } from '../constants/openems';

function KpiCard({ title, value, sub, accent, icon }) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between">
      <div className="flex items-center justify-between text-slate-400">
        <span className="text-xs font-medium">{title}</span>
        {icon}
      </div>
      <div className={`text-2xl font-bold font-mono mt-2 ${accent}`}>{value}</div>
      <div className="text-xs text-slate-400 mt-1">{sub}</div>
    </div>
  );
}

export function KpiGrid({ currentData, peakLimit }) {
  const gridW = currentData['_sum/GridActivePower'];
  const consumptionW = currentData['_sum/ConsumptionActivePower'];
  const essW = currentData['ess0/ActivePower'];
  const essSoc = currentData['ess0/Soc'];
  const stateCode = currentData['_sum/State'];

  const stateInfo = STATE_LABELS[stateCode] ?? {
    text: 'N/A',
    color: 'text-slate-400 bg-slate-700/40 border-slate-600',
  };

  const gridSub =
    gridW == null
      ? 'Chờ dữ liệu'
      : gridW > 0
      ? 'Đang lấy điện từ lưới (Bezug)'
      : gridW < 0
      ? 'Đang phát ngược lưới (Einspeisung)'
      : 'Cân bằng 0 W';

  return (
    <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <KpiCard
        title="Công suất Lưới (_sum/Grid)"
        value={gridW != null ? `${gridW} W` : '---'}
        sub={gridSub}
        accent={gridW > peakLimit ? 'text-rose-400' : 'text-cyan-400'}
        icon={<Zap className="w-5 h-5" />}
      />
      <KpiCard
        title="Tiêu thụ (_sum/Consumption)"
        value={consumptionW != null ? `${consumptionW} W` : '---'}
        sub={consumptionW != null ? `${(consumptionW / 1000).toFixed(2)} kW` : 'Chờ dữ liệu'}
        accent="text-amber-400"
        icon={<Activity className="w-5 h-5" />}
      />
      <KpiCard
        title="Pin lưu trữ (ess0)"
        value={essW != null ? `${essW} W` : 'Chưa cấu hình'}
        sub={essSoc != null ? `SoC hiện tại: ${essSoc}%` : 'Bật Simulator Ess nếu cần'}
        accent="text-emerald-400"
        icon={<BatteryCharging className="w-5 h-5" />}
      />
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between">
        <span className="text-xs font-medium text-slate-400">Trạng thái Edge (_sum/State)</span>
        <div className="mt-2 flex items-center justify-between">
          <span className={`px-3 py-1 rounded-md text-sm font-bold border ${stateInfo.color}`}>
            {stateInfo.text}
          </span>
          <span className="text-xs font-mono text-slate-500">Code: {stateCode ?? '-'}</span>
        </div>
        <span className="text-xs text-slate-500 mt-2">
          meter0/ActivePower: {currentData['meter0/ActivePower'] ?? '---'} W
        </span>
      </div>
    </section>
  );
}