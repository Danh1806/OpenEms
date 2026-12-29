import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { DEFAULT_WS_URL } from '../constants/openems';
import { generateId, createRpcFrame, createEdgeRpcFrame } from '../utils/rpc';

const MAX_HISTORY_POINTS = 120; // Giữ 2 phút gần nhất để thấy rõ pha 60s + vùng kéo bù 30s

function formatTimeLabel(tsMs) {
  return new Date(tsMs).toLocaleTimeString('vi-VN', { hour12: false });
}

// Gộp dữ liệu theo mốc giây (ts), khử trùng lặp và ưu tiên dữ liệu có giá trị thực
function mergeHistory(prev, incoming) {
  const map = new Map();
  for (const pt of prev) {
    map.set(pt.ts, pt);
  }
  for (const pt of incoming) {
    const existing = map.get(pt.ts);
    const normalized = { ...pt, time: formatTimeLabel(pt.ts) };
    // Nếu điểm cũ là mốc đứt nét (null) hoặc chưa có thì ghi đè bằng điểm mới (LIVE hoặc BACKFILL)
    if (!existing || existing.gridPower === null || normalized.source === 'LIVE') {
      map.set(pt.ts, normalized);
    }
  }
  return Array.from(map.values())
    .sort((a, b) => a.ts - b.ts)
    .slice(-MAX_HISTORY_POINTS);
}

export function useOpenEms({
  url = DEFAULT_WS_URL,
  backfillUrl = 'http://127.0.0.1:8090/backfill',
  username = 'admin',
  password = 'admin',
  edgeId = '0',
  channels = [],
}) {
  const [status, setStatus] = useState('DISCONNECTED');
  const [currentData, setCurrentData] = useState({});
  const [history, setHistory] = useState([]);
  const [offlineZones, setOfflineZones] = useState([]);
  const [rpcLogs, setRpcLogs] = useState([]);

  const wsRef = useRef(null);
  const pendingRef = useRef(new Map());
  const subCountRef = useRef(0);
  const reconnectTimerRef = useRef(null);
  const offlineStartMsRef = useRef(null);
  const channelsKey = JSON.stringify(channels);

  const pushLog = useCallback((dir, method, detail) => {
    const time = formatTimeLabel(Date.now());
    setRpcLogs((prev) => [{ id: generateId(), time, dir, method, detail }, ...prev].slice(0, 30));
  }, []);

  const sendRpc = useCallback(
    (method, params = {}) => {
      return new Promise((resolve, reject) => {
        const ws = wsRef.current;
        if (!ws || ws.readyState !== WebSocket.OPEN) {
          return reject(new Error('WebSocket chưa sẵn sàng'));
        }
        const frame = createRpcFrame(method, params);
        pendingRef.current.set(frame.id, { resolve, reject });
        ws.send(JSON.stringify(frame));
        pushLog('OUT', method, params?.payload?.method || '');
      });
    },
    [pushLog]
  );

  const sendEdgeRpc = useCallback(
    (innerMethod, innerParams = {}) => {
      return sendRpc('edgeRpc', {
        edgeId,
        payload: createRpcFrame(innerMethod, innerParams),
      });
    },
    [edgeId, sendRpc]
  );

  const updateComponentConfig = useCallback(
    async (componentId, properties) => {
      return sendEdgeRpc('updateComponentConfig', { componentId, properties });
    },
    [sendEdgeRpc]
  );

  // Kéo bù dữ liệu bị mất từ Backfill API (cổng 8090) khi kết nối phục hồi
  const syncBackfill = useCallback(
    async (startMs, endMs) => {
      try {
        const query = `${backfillUrl}?from=${startMs - 2000}&to=${endMs}`;
        const res = await fetch(query);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const points = data.points || [];

        if (points.length > 0) {
          setHistory((prev) => mergeHistory(prev, points));
          pushLog('SYS', 'BACKFILL_OK', `Đã đồng bộ bù ${points.length} giây dữ liệu`);
        } else {
          pushLog('SYS', 'BACKFILL_EMPTY', 'Không tìm thấy bản ghi bù trong khoảng rớt mạng');
        }
      } catch (err) {
        pushLog('ERR', 'BACKFILL_FAIL', err.message);
      }
    },
    [backfillUrl, pushLog]
  );

  useEffect(() => {
    let isUnmounted = false;
    const channelList = JSON.parse(channelsKey);

    const connect = () => {
      if (isUnmounted) return;
      setStatus((prev) => (prev === 'RECONNECTING' ? 'RECONNECTING' : 'CONNECTING'));

      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = async () => {
        if (isUnmounted) return;
        setStatus('AUTHENTICATING');
        pushLog('SYS', 'WS_OPEN', url);

        try {
          await sendRpc('authenticateWithPassword', { username, password });
          await sendRpc('subscribeEdges', { edges: [edgeId] });

          subCountRef.current += 1;
          await sendEdgeRpc('subscribeChannels', {
            count: subCountRef.current,
            channels: channelList,
          });

          if (!isUnmounted) {
            setStatus('ONLINE');
            if (offlineStartMsRef.current) {
              const startMs = offlineStartMsRef.current;
              const endMs = Math.floor(Date.now() / 1000) * 1000;
              offlineStartMsRef.current = null;

              setOfflineZones((prev) => [...prev.slice(-5), { startMs, endMs }]);
              syncBackfill(startMs, endMs);
            }
          }
        } catch (err) {
          pushLog('ERR', 'INIT_FAIL', err.message);
          ws.close();
        }
      };

      ws.onmessage = (event) => {
        let msg;
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }

        if (msg.id && pendingRef.current.has(msg.id)) {
          const { resolve, reject } = pendingRef.current.get(msg.id);
          pendingRef.current.delete(msg.id);
          if (msg.error) {
            pushLog('ERR', 'RPC_ERROR', msg.error.message || JSON.stringify(msg.error));
            reject(new Error(msg.error.message || 'JSON-RPC Error'));
          } else {
            pushLog('IN', 'RPC_OK', msg.id.slice(0, 8));
            resolve(msg.result);
          }
          return;
        }

        if (msg.method === 'edgeRpc' && msg.params?.payload) {
          const { method, params } = msg.params.payload;

          if (method === 'currentData' && params) {
            setCurrentData((prev) => ({ ...prev, ...params }));
            const ts = Math.floor(Date.now() / 1000) * 1000;
            setHistory((prev) =>
              mergeHistory(prev, [
                {
                  ts,
                  gridPower: params['_sum/GridActivePower'] ?? null,
                  consumptionPower: params['_sum/ConsumptionActivePower'] ?? null,
                  essPower: params['ess0/ActivePower'] ?? null,
                  source: 'LIVE',
                },
              ])
            );
          } else if (method === 'edgeConfig') {
            pushLog('IN', 'edgeConfig', 'Cấu hình Edge vừa cập nhật');
          }
        }
      };

      ws.onclose = () => {
        pendingRef.current.forEach(({ reject }) => reject(new Error('Mất kết nối WebSocket')));
        pendingRef.current.clear();

        if (isUnmounted) return;

        const nowMs = Math.floor(Date.now() / 1000) * 1000;
        if (!offlineStartMsRef.current) {
          offlineStartMsRef.current = nowMs;
          // Ghi 1 mốc null lúc bắt đầu rớt mạng để đồ thị ngắt nét rõ ràng trước khi kéo bù
          setHistory((prev) =>
            mergeHistory(prev, [
              {
                ts: nowMs,
                gridPower: null,
                consumptionPower: null,
                essPower: null,
                source: 'GAP',
              },
            ])
          );
        }

        setStatus('RECONNECTING');
        pushLog('SYS', 'WS_CLOSED', 'Thử kết nối lại sau 3s...');
        reconnectTimerRef.current = setTimeout(connect, 3000);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    return () => {
      isUnmounted = true;
      clearTimeout(reconnectTimerRef.current);
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        subCountRef.current += 1;
        ws.send(
          JSON.stringify(
            createEdgeRpcFrame(edgeId, 'subscribeChannels', {
              count: subCountRef.current,
              channels: [],
            })
          )
        );
        ws.close();
      }
    };
  }, [url, username, password, edgeId, channelsKey, sendRpc, sendEdgeRpc, syncBackfill, pushLog]);

  // Tổng hợp điện năng (Wh), đỉnh công suất và số điểm đã đồng bộ bù
  const summary = useMemo(() => {
    let totalEnergyWh = 0;
    let maxGridPower = null;
    let backfilledCount = 0;

    for (let i = 0; i < history.length; i++) {
      const pt = history[i];
      if (pt.source === 'BACKFILL') backfilledCount += 1;
      if (pt.gridPower != null) {
        if (maxGridPower === null || pt.gridPower > maxGridPower) {
          maxGridPower = pt.gridPower;
        }
        if (i > 0 && history[i - 1].gridPower != null) {
          const dtSec = (pt.ts - history[i - 1].ts) / 1000;
          if (dtSec > 0 && dtSec <= 5) {
            totalEnergyWh += (pt.gridPower * dtSec) / 3600;
          }
        }
      }
    }

    return {
      totalEnergyWh: Number(totalEnergyWh.toFixed(2)),
      maxGridPower,
      backfilledCount,
      sampleCount: history.length,
    };
  }, [history]);

  return {
    status,
    currentData,
    history,
    offlineZones,
    summary,
    rpcLogs,
    updateComponentConfig,
  };
}