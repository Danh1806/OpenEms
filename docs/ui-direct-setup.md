# OpenEMS Angular UI - Edge-Direct Setup & G1 Evidence (SV2)

- **Task ID:** `S2-W02` (phối hợp `J-W02` - Gate G1)
- **Thành viên:** Phan Nguyễn Đức Anh - SV2 (UI / Data / Integration)
- **Reviewer:** SV1 (Edge / Device)
- **Ngày ghi nhận:** 2026-11-28
- **Baseline:** Tag `2026.10.0` (`6ac330dbc6dd1dc404efa0b212c95cad462140d7`)
- **Trạng thái:** `IN_PROGRESS` *(chuyển sang `DONE` sau khi SV1 xác nhận và hoàn tất Gate G1)*

## 1. Quy trình cài đặt & khởi chạy UI chế độ Edge-direct

1. Cài đặt dependency theo lockfile của tag `2026.10.0`:
```bash
cd ~/openems/ui
npm ci
```

2. Khởi chạy OpenEMS Edge (cổng Web Console `8080`, WebSocket UI `8075`) và ghi log bằng chứng:
```bash
cd ~/openems
java -jar build/openems-edge.jar 2>&1 | tee ~/openems-study/evidence/w02/edge-simulator.log
```

3. Khởi chạy Angular UI dev server (kết nối trực tiếp tới Edge qua `localhost:8075`):
```bash
cd ~/openems/ui
npx ng serve -c openems-edge-dev
```
- **Kết quả biên dịch dev:** `Application bundle generation complete. [9.978 seconds]`
- **URL truy cập:** `http://localhost:4200/` (hiển thị live dashboard tại `http://localhost:4200/device/0/live`).

## 2. Cấu hình Simulator trên Web Console (`configMgr`)
- `ctrlApiWebsocket0` (**Controller Api Websocket**): cổng `8075`, bật `Is enabled?`.
- `scheduler0` (**Scheduler All Alphabetically**): bật `Is enabled?`.
- `datasource0` (**Simulator Datasource: Single Direct**): giá trị đầu vào `2000` W (đổi sang `4500` W khi test).
- `meter0` (**Simulator GridMeter Acting**): `Datasource-ID = datasource0`.
- `ctrlDebugLog0` (**Controller Debug Log**): thêm `_sum/GridActivePower` và `meter0/ActivePower` vào `Additional Channels`.

## 3. Kết quả kiểm thử đổi Input (Gate G1)
| Bước | Cấu hình `datasource0` | Log `ctrlDebugLog0` (`edge-simulator.log`) | Hiển thị Angular UI (`Energiemonitor`) | Bằng chứng |
| :--- | :--- | :--- | :--- | :--- |
| Trước khi đổi | `2000` W | `_sum[State:Ok Grid:2000 W Consumption:2000 W]` | `2.0 kW` | `evidence/w02/ui-before.png` |
| Sau khi đổi | `4500` W | `_sum[State:Ok Grid:4500 W Consumption:4500 W]` | `4.5 kW` | `evidence/w02/ui-after.png` |

## 4. Bằng chứng đính kèm
- `evidence/w02/edge-simulator.log`
- `evidence/w02/ui-before.png`
- `evidence/w02/ui-after.png`
