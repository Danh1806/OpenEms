export const DEFAULT_WS_URL = 'ws://localhost:8075';

export const SUBSCRIBED_CHANNELS = [
  '_sum/GridActivePower',
  '_sum/ConsumptionActivePower',
  '_sum/State',
  'meter0/ActivePower',
  'ess0/ActivePower',
  'ess0/Soc',
];

export const STATE_LABELS = {
  0: { text: 'OK', color: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30' },
  1: { text: 'INFO', color: 'text-sky-400 bg-sky-500/15 border-sky-500/30' },
  2: { text: 'WARNING', color: 'text-amber-400 bg-amber-500/15 border-amber-500/30' },
  3: { text: 'FAULT', color: 'text-rose-400 bg-rose-500/15 border-rose-500/30' },
};