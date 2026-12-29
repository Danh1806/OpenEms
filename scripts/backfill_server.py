import json
import os
import re
from datetime import datetime
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import parse_qs, urlparse

LOG_PATH = os.path.expanduser("~/openems-data/edge_cycle.log")

TS_RE = re.compile(r"^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}),(\d{3})")
GRID_RE = re.compile(r"Grid:(-?\d+)\s*W")
CONS_RE = re.compile(r"Consumption:(-?\d+)\s*W")
ESS_RE = re.compile(r"(?:Ess:|ess0\[[^\]]*L:)(-?\d+)\s*W")
SOC_RE = re.compile(r"(?:EssSoC:|SoC:)(\d+)\s*%")


def read_backfill(from_ms: int, to_ms: int):
    if not os.path.exists(LOG_PATH):
        return []

    by_sec = {}
    with open(LOG_PATH, "r", encoding="utf-8", errors="ignore") as f:
        for line in f:
            if "[ctrlDebugLog0]" not in line:
                continue
            m_ts = TS_RE.match(line)
            if not m_ts:
                continue

            # Quy đổi về Unix epoch (ms) làm tròn theo giây để khớp 100% với Date.now() trên trình duyệt
            dt = datetime.strptime(m_ts.group(1), "%Y-%m-%dT%H:%M:%S")
            ts_ms = int(dt.timestamp()) * 1000

            if ts_ms < from_ms or ts_ms > to_ms:
                continue

            m_grid = GRID_RE.search(line)
            m_cons = CONS_RE.search(line)
            m_ess = ESS_RE.search(line)
            m_soc = SOC_RE.search(line)

            by_sec[ts_ms] = {
                "ts": ts_ms,
                "gridPower": int(m_grid.group(1)) if m_grid else None,
                "consumptionPower": int(m_cons.group(1)) if m_cons else None,
                "essPower": int(m_ess.group(1)) if m_ess else None,
                "essSoc": int(m_soc.group(1)) if m_soc else None,
                "source": "BACKFILL",
            }

    return [by_sec[k] for k in sorted(by_sec.keys())]


class BackfillHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path != "/backfill":
            self.send_response(404)
            self.end_headers()
            return

        qs = parse_qs(parsed.query)
        try:
            from_ms = int(qs.get("from", ["0"])[0])
            to_ms = int(qs.get("to", [str(int(datetime.now().timestamp() * 1000))])[0])
        except ValueError:
            self.send_response(400)
            self.end_headers()
            return

        points = read_backfill(from_ms, to_ms)
        payload = json.dumps({"count": len(points), "points": points}).encode("utf-8")

        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def log_message(self, format, *args):
        print(f"[BACKFILL API] {args[0]} -> {args[1]}", flush=True)


if __name__ == "__main__":
    server = HTTPServer(("127.0.0.1", 8090), BackfillHandler)
    print(f"[BACKFILL API] Listening on http://127.0.0.1:8090/backfill | Log={LOG_PATH}", flush=True)
    server.serve_forever()