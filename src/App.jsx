import { useState } from 'react';
import { DEFAULT_WS_URL, SUBSCRIBED_CHANNELS } from './constants/openems';
import { useOpenEms } from './hooks/useOpenEms';
import { HeaderBar } from './components/HeaderBar';
import { KpiGrid } from './components/KpiGrid';
import { PowerChart } from './components/PowerChart';
import { ConfigForm } from './components/ConfigForm';
import { RpcLogPanel } from './components/RpcLogPanel';

export default function App() {
  const [activeUrl, setActiveUrl] = useState(DEFAULT_WS_URL);
  const [peakLimit, setPeakLimit] = useState(2500);

const { status, currentData, history, offlineZones, summary, rpcLogs, updateComponentConfig } =
    useOpenEms({
      url: activeUrl,
      channels: SUBSCRIBED_CHANNELS,
    });

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-5 font-sans">
      <div className="max-w-7xl mx-auto space-y-5">
        <HeaderBar initialUrl={activeUrl} status={status} onConnect={setActiveUrl} />

        <KpiGrid currentData={currentData} peakLimit={peakLimit} />

    <PowerChart
          history={history}
          offlineZones={offlineZones}
          summary={summary}
          peakLimit={peakLimit}
          onPeakLimitChange={setPeakLimit}
        />

        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <ConfigForm
            isOnline={status === 'ONLINE'}
            onUpdateConfig={updateComponentConfig}
          />
          <RpcLogPanel logs={rpcLogs} />
        </section>
      </div>
    </div>
  );
}