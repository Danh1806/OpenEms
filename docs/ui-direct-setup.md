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

2. Khởi chạy OpenEMS Edge (cổng Web Console `8080`, WebSocket UI `8075`):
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
- **URL truy cập:** `http://localhost:4200/` (hiển thị footer `OpenEMS | Version 2026.10.0`).

## 2. Cấu hình Simulator mẫu & Luồng dữ liệu quan sát
- **Luồng dữ liệu:** `Simulator GridMeter` (`meter0/ActivePower`) → `_sum/GridActivePower` & `_sum/ConsumptionActivePower` → OpenEMS Edge WebSocket (`:8075`, JSON-RPC) → Angular UI (`LIVE / Energiemonitor`).
- **Thành phần Edge kích hoạt:** Simulator Meter (`meter0`), `Simulator Datasource: Single Direct` (`datasource0`), `Scheduler All Alphabetically` (`scheduler0`), `Controller Debug Log` (`ctrlDebugLog0`).

## 3. Đối chiếu Expected vs Actual (Đổi Input Simulator → UI)
| Kịch bản | Input trên Edge (`configMgr`) | Expected trên UI (`LIVE`) | Actual trên UI (`LIVE`) | Bằng chứng | Trạng thái |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Trạng thái ban đầu (Before) | `ActivePower = 2000 W` | `Netz (Bezug): 2 kW`, `Verbrauch: 2 kW`, `Einspeisung: 0 kW` | `Bezug: 2 kW`, `Verbrauch: 2 kW`, `Einspeisung: 0 kW`, `Autarkie: 0 %` | `evidence/w02/ui-before-2kw.png` | PASS |
| Sau khi đổi Input (After) | `ActivePower = 4500 W` | `Netz (Bezug): 4,5 kW`, `Verbrauch: 4,5 kW`, `Einspeisung: 0 kW` | `Bezug: 4,5 kW`, `Verbrauch: 4,5 kW`, `Einspeisung: 0 kW`, `Autarkie: 0 %` | `evidence/w02/ui-after-4.5kw.png` | PASS |

## 4. Ghi chú sự cố đã phát hiện & xử lý
- Ban đầu Terminal Edge ghi nhận cảnh báo `[_cycle] WARN There are no Schedulers configured` do chưa tạo `Scheduler All Alphabetically`. Đã bổ sung `scheduler0` và `ctrlDebugLog0` để log Edge ghi nhận đầy đủ giá trị chu kỳ đối chiếu với UI.

## 5. Bằng chứng đính kèm
- `evidence/w02/ui-serve.png`
- `evidence/w02/ui-before-2kw.png`
- `evidence/w02/ui-after-4.5kw.png`
- `evidence/w02/edge-simulator.log`
