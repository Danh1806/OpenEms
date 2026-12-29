# BÁO CÁO TỔNG KẾT ĐỀ TÀI NGHIÊN CỨU HỆ THỐNG OPENEMS (SV2)

- **Task ID:** `S2-W08` (phối hợp `J-W08` — Gate G5)
- **Sinh viên thực hiện:** Phan Nguyễn Đức Anh — MSSV: `202413970` — Lớp: `Điện tử 10K69`
- **Vai trò:** SV2 — UI / Data / Integration
- **Phối hợp nhóm:** SV1 — Edge / Device
- **Baseline mã nguồn:** OpenEMS Tag `2026.10.0` (`6ac330dbc6dd1dc404efa0b212c95cad462140d7`)
- **Ngày hoàn thiện:** 2026-12-24
- **Trạng thái:** `DONE (Sẵn sàng nghiệm thu Gate G5)`

---

## 1. Tổng quan đề tài & Môi trường thực nghiệm

### 1.1. Mục tiêu và phạm vi công việc (SV2)
Đề tài tập trung nghiên cứu, triển khai và kiểm chứng luồng tích hợp hoàn chỉnh trên nền tảng quản lý năng lượng mã nguồn mở **OpenEMS** theo chế độ **Edge-Direct**. Trong đó, SV2 chịu trách nhiệm chính ở các tầng:
1. Chuẩn hóa môi trường phát triển, khóa baseline mã nguồn và quy hoạch cổng mạng cục bộ.
2. Biên dịch (build production), vận hành **Angular UI** kết nối trực tiếp tới **OpenEMS Edge** qua WebSocket/JSON-RPC và truy vết mã nguồn (`path:line`).
3. Xây dựng thiết bị giả lập **Modbus TCP Slave (`virtual_meter.py`)** và chốt bảng hợp đồng thanh ghi với SV1.
4. Kiểm thử tích hợp **End-to-End (Slave → Edge → UI)**, kiểm thử chịu lỗi/phục hồi (**Fault/Reconnect**), rà soát an toàn mạng cục bộ và viết tài liệu vận hành (**Runbook**).

### 1.2. Thông số môi trường & Baseline đã xác minh
| Thành phần | Thông số thực tế trên máy SV2 |
| :--- | :--- |
| **Mã nguồn OpenEMS** | Tag `2026.10.0` — SHA `6ac330dbc6dd1dc404efa0b212c95cad462140d7` |
| **Hệ điều hành** | WSL2 Ubuntu `26.04.1 LTS` (Kernel `6.18.54.1-microsoft-standard-WSL2`) |
| **Runtime & Công cụ** | OpenJDK `21.0.13.1`, Node.js `v22.23.5`, npm `10.9.9`, Python `3.14.4` (`pymodbus`) |
| **Quy hoạch cổng cục bộ** | `8080` (Edge Web Console), `8075` (Edge UI WebSocket), `4200` (Angular UI), `8502` (Modbus TCP Slave) |

---

## 2. Kiến trúc hệ thống & Luồng dữ liệu End-to-End

### 2.1. Sơ đồ kiến trúc 4 tầng
```text
[Tầng 1: Virtual Modbus TCP Slave — virtual_meter.py (127.0.0.1:8502, Unit-ID=1, FC4)]
        │  Đọc Input Registers (IEEE-754 Float32 Big-Endian, chu kỳ 1s)
        ▼
[Tầng 2: OpenEMS Edge — Bridge modbus0 → Custom Meter meterCustom0]
        │  Áp dụng Scale Factor (×1000 cho V/A/Hz; ×1 cho W) → tổng hợp _sum/GridActivePower
        │  Điều phối bởi scheduler0 và ghi log chu kỳ qua ctrlDebugLog0
        ▼
[Tầng 3: Edge WebSocket API — ws://localhost:8075 (JSON-RPC 2.0)]
        │  UI gửi "subscribeChannels" ←→ Edge đẩy "edgeConfig" & "currentData"
        ▼
[Tầng 4: OpenEMS Angular UI — http://localhost:4200 (LIVE / Energiemonitor)]
```

### 2.2. Hợp đồng thanh ghi Modbus (`FC4` — Input Registers)
| Địa chỉ (Hex / Dec) | Số thanh ghi | Kiểu dữ liệu | Đại lượng | Raw Unit | Scale áp dụng | OpenEMS Channel | Edge Unit |
| :--- | :---: | :--- | :--- | :---: | :--- | :--- | :---: |
| `0x0000` (`0`) | 2 | `Float32` (ABCD) | Điện áp | `V` | `× 1000` (`SCALE_FACTOR_3`) | `VOLTAGE` | `mV` |
| `0x0002` (`2`) | 2 | `Float32` (ABCD) | Dòng điện | `A` | `× 1000` (`SCALE_FACTOR_3`) | `CURRENT` | `mA` |
| `0x0004` (`4`) | 2 | `Float32` (ABCD) | Công suất tác dụng | `W` | `× 1` (`DIRECT_1_TO_1`) | `ACTIVE_POWER` | `W` |
| `0x0046` (`70`) | 2 | `Float32` (ABCD) | Tần số | `Hz` | `× 1000` (`SCALE_FACTOR_3`) | `FREQUENCY` | `mHz` |

### 2.3. Tóm tắt truy vết mã nguồn Angular UI (`tag 2026.10.0`)
- **Tầng giao thức JSON-RPC:** `subscribeChannelsRequest.ts` (`12, 23`), `edgeConfigNotification.ts` (`10, 17`), `currentDataNotification.ts` (`10, 19`).
- **Tầng dịch vụ WebSocket:** `websocket.ts` (`20-21, 29, 158`) quản lý kết nối và trạng thái `subscribeChannelsSuccessful`.
- **Tầng Component & RxJS Render:** `abstractModal.ts` (`89-122`), `abstract-modal-line.ts` (`144-234`, bao gồm `unsubscribeChannels` tại dòng `169` chống rò rỉ kênh), `modal-value-line.ts` (`21-49`), `modal-phases.ts` (`37-39`), `header-content.ts` (`74`).
- **Chiều ghi cấu hình (W06):** Truy vết các yêu cầu cấu hình thành phần (`updateComponentConfig`, `createComponentConfig`) trong `docs/ui-api-trace.md`.

---

## 3. Tổng hợp kết quả kiểm thử (Test Matrix W01 – W07)

| Mốc Gate / Tuần | Mã kiểm thử | Hạng mục kiểm chứng | Kết quả thực tế | Tài liệu & Bằng chứng | Trạng thái |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **W01 (`S2-W01`)** | `ENV-01` | Khóa Baseline `2026.10.0` & kiểm tra cổng `localhost` | Khớp SHA `6ac330d...`, 4 cổng sạch không xung đột | `docs/environment-sv2.md`, `evidence/w01/env-sv2.log` | `PASS` |
| **Gate G1 (`S2-W02`)** | `UI-01` | Chạy Angular UI Edge-Direct & đổi Input Simulator (`2000 W → 4500 W`) | Dev server khởi chạy `8,678 s`; UI hiển thị khớp `2 kW → 4,5 kW` (`Bezug` & `Verbrauch`) | `docs/ui-direct-setup.md`, `evidence/w02/` | `PASS` |
| **Gate G2 (`S2-W03`)** | `BLD-01`, `TRC-01` | Build Production UI & Code Trace WebSocket/JSON-RPC | `npx ng build -c openems-edge-prod` trả về **`EXIT_CODE=0`**; xác minh đủ 9 file `path:line` | `docs/trace-ui.md`, `evidence/w03/ui-build.log`, `ws-jsonrpc-trace.png` | `PASS` |
| **W04 (`S2-W04`)** | `MOD-01` | Smoke test `virtual_meter.py` trên `127.0.0.1:8502` | Lắng nghe ổn định, hỗ trợ 4 chế độ (`nominal`, `zero`, `negative`, `offline`) | `test-data/virtual_meter.py`, `modbus-fixture.md`, `evidence/w04/` | `PASS` |
| **Gate G3 (`S2-W05`)** | `E2E-01` – `E2E-04` | Tích hợp End-to-End 4 kịch bản (`+2200 W`, `0 W`, `-1500 W`, Offline) | Khớp 100% giá trị và chiều công suất (`Bezug 2,2 kW`, `0 kW`, `Einspeisung 1,5 kW`, `UNDEFINED`) | `docs/e2e-mapping.md`, `evidence/w05/` | `PASS` |
| **W06 (`S2-W06`)** | `API-01` | Truy vết API ghi cấu hình UI & quan sát thí nghiệm Controller/Scheduler | Ghi nhận gói tin cấu hình và đối chiếu trạng thái UI trước/sau | `docs/ui-api-trace.md`, `README.md` (draft), `evidence/w06/` | `PASS` |
| **Gate G4 (`S2-W07`)** | `FR-01` – `FR-03`, `SEC-01` | Kiểm thử Fault/Reconnect 3 chu kỳ, kiểm tra 4 cổng mạng & Clean Restart | Edge tự nối lại sau ngắt, UI tự phục hồi không cần `F5`, không giữ stale data; tái lập thành công theo Runbook | `reports/integration-tests.md`, `evidence/w07/` | `PASS` |

---

## 4. Các sự cố kỹ thuật đã phát hiện và khắc phục

1. **Cảnh báo thiếu Scheduler trên Edge (`CycleWorker`):**
   - *Hiện tượng:* Log Edge liên tục báo `WARN [CycleWorker] There are no Schedulers configured`, khiến `Controller Debug Log` không chạy chu kỳ.
   - *Khắc phục:* Cấu hình bổ sung `scheduler0` (*Scheduler All Alphabetically*) và `ctrlDebugLog0` trên `configMgr` (`:8080`), giúp hệ thống vận hành đúng chu kỳ 1 giây và ghi đầy đủ log đối chiếu.
2. **Lỗi thiếu script build trong `package.json` (Tag `2026.10.0`):**
   - *Hiện tượng:* Chạy `npm run build-openems-edge` trả về `EXIT_CODE=1` (`Missing script`).
   - *Khắc phục:* Tra cứu `angular.json` và biên dịch trực tiếp bằng Angular CLI kèm mở rộng bộ nhớ heap Node.js: `NODE_OPTIONS="--max-old-space-size=4096" npx ng build -c openems-edge-prod`, đạt `EXIT_CODE=0`.
3. **Xung đột tổng công suất `_sum/GridActivePower` khi ghép Modbus:**
   - *Hiện tượng:* Nếu vẫn giữ Simulator GridMeter cũ đang `Active`, công suất hiển thị trên UI bị cộng dồn với `meterCustom0`.
   - *Khắc phục:* Chuẩn hóa bước tắt toàn bộ Simulator cũ trong `README.md` trước khi chạy kiểm thử End-to-End.

---

## 5. Hạn chế, Phạm vi loại trừ & Hướng phát triển

- **Hạng mục P1 tùy chọn (`X-W06` — OpenEMS Backend):** Ghi nhận trạng thái **`NOT_RUN (Out of P0 scope)`** để ưu tiên nguồn lực đảm bảo chất lượng và độ ổn định cho toàn bộ chuỗi P0 (Gates G1–G5).
- **Giới hạn an toàn mạng cục bộ:** Trong môi trường lab WSL2, `virtual_meter.py` (`127.0.0.1:8502`) và `ng serve` (`localhost:4200`) chỉ lắng nghe loopback; tuy nhiên Jetty của OpenEMS Edge (`:8080`, `:8075`) mặc định bind `0.0.0.0` và dùng giao thức không mã hóa (`http://`, `ws://`). Hệ thống hiện chỉ phù hợp chạy cô lập trong máy cá nhân/lab, chưa sẵn sàng triển khai ra mạng sản xuất.
- **Hướng phát triển tiếp theo:**
  1. Kết nối trực tiếp OpenEMS Edge với đồng hồ năng lượng vật lý qua cổng RS485 (Modbus RTU) hoặc bộ chuyển đổi RS485-to-Ethernet.
  2. Triển khai bổ sung **OpenEMS Backend** kết hợp cơ sở dữ liệu chuỗi thời gian (**InfluxDB / TimescaleDB**) để lưu trữ dữ liệu lịch sử dài hạn và giám sát đa điểm.
  3. Cấu hình Reverse Proxy (Nginx/Caddy) với TLS (`https://`, `wss://`) và thay đổi toàn bộ thông tin xác thực mặc định trước khi đưa vào mạng nội bộ.

---

## 6. Danh mục hồ sơ bàn giao (`~/openems-study/`)

- **Hướng dẫn vận hành (Runbook):** `README.md`
- **Tài liệu kỹ thuật (`docs/`):** `environment-sv2.md`, `ui-direct-setup.md`, `trace-ui.md`, `e2e-mapping.md`, `ui-api-trace.md`
- **Dữ liệu & Công cụ kiểm thử (`test-data/`):** `virtual_meter.py`, `modbus-fixture.md`
- **Báo cáo (`reports/`):** `integration-tests.md`, `final-report.md`
- **Kho bằng chứng thực nghiệm (`evidence/`):** Đầy đủ log (`.log`) và ảnh chụp màn hình (`.png`) từ `evidence/w01/` đến `evidence/w08/`.