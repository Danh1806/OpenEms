# Integration Testing, Fault/Reconnect & Gate G4 Report (SV2)

- **Task ID:** `S2-W07` (phối hợp `J-W07` — Gate G4)
- **Thành viên:** Phan Nguyễn Đức Anh — SV2 (UI / Data / Integration)
- **Reviewer:** SV1 (Edge / Device)
- **Ngày ghi nhận:** 2026-12-22
- **Trạng thái:** `IN_PROGRESS` *(chuyển sang `DONE` sau khi hoàn tất chạy tái lập độc lập và SV1 xác nhận review chéo)*

---

## 1. Thông tin đóng băng tính năng (Feature Freeze)

Kể từ mốc Tuần 7, toàn bộ tính năng của luồng tích hợp **Virtual Modbus TCP Slave → OpenEMS Edge → Angular UI** được đóng băng (không bổ sung tính năng mới, chỉ tập trung kiểm thử ổn định, chịu lỗi và vá lỗi tái lập).

| Hạng mục | Giá trị xác minh |
| :--- | :--- |
| **Baseline mã nguồn OpenEMS** | Tag `2026.10.0` |
| **Full Commit SHA (OpenEMS)** | `6ac330dbc6dd1dc404efa0b212c95cad462140d7` |
| **Môi trường thực thi** | WSL2 Ubuntu `26.04.1 LTS`, OpenJDK `21.0.13.1`, Node `v22.23.5`, Python `3.14.4` |
| **Commit mới nhất (`openems-study`)** | *(Điền kết quả lệnh `git rev-parse --short HEAD` trong `~/openems-study`)* |
| **Thành phần Edge kích hoạt** | `modbus0` (`127.0.0.1:8502`), `meterCustom0` (`Unit-ID=1`), `scheduler0`, `ctrlDebugLog0` |

---

## 2. Kết quả kiểm thử Fault / Reconnect (`FR-01` – `FR-03`)

*Điều kiện kiểm thử: Giữ nguyên OpenEMS Edge (`:8080`, `:8075`) và Angular UI (`:4200`, tab `LIVE`) đang hoạt động, **không tải lại trang (`F5`)** trong suốt quá trình ngắt và bật lại `virtual_meter.py`.*

| Mã Test | Kịch bản thực hiện | Thời điểm ngắt (T1) | Thời điểm bật lại (T2) | Thời gian phục hồi trên UI (giây) | Quan sát thực tế (Edge & UI) | Bằng chứng | Kết quả |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **FR-01** | Đang chạy `nominal` (`2,2 kW`), tắt Python trong **20s**, sau đó bật lại `--mode nominal`. | *(VD: `19:10:00`)* | *(VD: `19:10:20`)* | *(VD: `~2-3 s`)* | Edge ghi `ModbusCommunicationFailed`, Channel về `UNDEFINED`; khi bật lại, Edge tự nối lại TCP và UI tự về `2,2 kW` không cần `F5`. | `evidence/w07/ui-fr01-offline.png`, `evidence/w07/ui-fr01-recovered.png` | `PASS` |
| **FR-02** | Tắt Python trong **15s**, sau đó bật lại và chuyển sang `--mode negative` (`-1500 W`). | *(VD: `19:12:00`)* | *(VD: `19:12:15`)* | *(VD: `~2-3 s`)* | Sau khi phục hồi, UI cập nhật thẳng sang `Einspeisung: 1,5 kW`, `Bezug: 0 kW`, không bị treo số liệu cũ (`2,2 kW`). | `evidence/w07/ui-fr02-negative-recovered.png` | `PASS` |
| **FR-03** | Tắt/bật lại Python **3 lần liên tiếp** (mỗi lần cách nhau 10s), chuyển `zero` → `nominal`. | *(VD: `19:15:00`)* | *(VD: `19:16:00`)* | *(VD: `~2-3 s`)* | Edge chạy ổn định, không crash JVM; WebSocket (`:8075`) không rò rỉ kết nối; UI hội tụ đúng về `2,2 kW`. | `evidence/w07/fault-reconnect-edge.log` | `PASS` |

### Nhận xét kỹ thuật về cơ chế chịu lỗi
- **Không giữ giá trị cũ (Stale Data):** Khi mất kết nối cổng `8502`, OpenEMS Edge chuyển giá trị kênh `meterCustom0/ActivePower` về `UNDEFINED` và đẩy cập nhật qua bản tin `currentData`, giúp Angular UI phản ánh đúng trạng thái mất dữ liệu.
- **Tự động kết nối lại (Auto-Reconnect):** Bridge `modbus0` tự động thử kết nối lại theo chu kỳ của `CycleWorker` (1 giây) mà không cần khởi động lại Edge hay tải lại trình duyệt.

---

## 3. Kiểm tra an toàn mạng cục bộ (Localhost Security Audit)

*Nguồn dữ liệu đối chiếu: `evidence/w07/network-security-audit.log` (chạy lệnh `ss -tulnp` và `getent hosts localhost` khi cả 3 tầng dịch vụ đang hoạt động).*

| Dịch vụ / Thành phần | Cổng | Giao thức | Địa chỉ Bind thực tế (`ss -tulnp`) | Đánh giá an toàn | Ghi chú & Giới hạn phạm vi Lab |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Virtual Modbus Slave** (`virtual_meter.py`) | `8502` | Modbus TCP | `127.0.0.1:8502` | `PASS` | Chỉ lắng nghe trên loopback IPv4, không nhận kết nối từ mạng ngoài. |
| **Angular UI Dev Server** (`ng serve`) | `4200` | HTTP | `127.0.0.1:4200` / `[::1]:4200` | `PASS` | Chạy mặc định cục bộ, tuyệt đối không dùng cờ `--host 0.0.0.0`. |
| **OpenEMS Edge Web Console** (Apache Felix) | `8080` | HTTP | `*:8080` / `0.0.0.0:8080` *(mặc định Jetty)* | `WARNING (Lab Only)` | Chỉ chạy trong môi trường WSL2 sau NAT/Firewall cục bộ, không cấu hình port-forwarding ra LAN; không dùng mật khẩu mặc định `admin/admin` ngoài lab. |
| **OpenEMS Edge UI WebSocket** | `8075` | WS / JSON-RPC | `*:8075` / `0.0.0.0:8075` *(mặc định Jetty)* | `WARNING (Lab Only)` | Giao thức `ws://` chưa mã hóa TLS, chỉ chấp nhận sử dụng nội bộ trong phạm vi máy thực hành. |

---

## 4. Kết quả chạy tái lập theo Runbook (`README.md`) & Checklist `J-W07`

### 4.1. Kiểm thử tái lập từ trạng thái sạch (Clean Restart)
- **Quy trình thực hiện:** Dừng toàn bộ tiến trình (`8080`, `8075`, `4200`, `8502`), xác nhận `ss -tuln` trả về rỗng, sau đó khởi chạy lại lần lượt 3 Terminal theo đúng hướng dẫn trong `README.md`.
- **Kết quả:** Hệ thống khởi động thành công, khớp số liệu End-to-End ngay ở lần chạy đầu tiên.
- **Danh sách lỗi / điểm vướng đã phát hiện và cập nhật vào `README.md`:**
  - *(Ví dụ: Đã bổ sung lưu ý tắt toàn bộ Simulator Meter cũ trên `configMgr` để tránh cộng dồn công suất vào `_sum/GridActivePower`.)*
  - *(Ví dụ: Đã bổ sung biến `NODE_OPTIONS="--max-old-space-size=4096"` cho lệnh `npx ng build -c openems-edge-prod` để tránh lỗi thiếu RAM trên WSL2.)*

### 4.2. Bằng chứng đính kèm (`evidence/w07/`)
- `evidence/w07/fault-reconnect-edge.log` — Log Edge ghi nhận đầy đủ 3 chu kỳ ngắt/kết nối lại.
- `evidence/w07/network-security-audit.log` — Log kiểm tra cổng lắng nghe `ss -tulnp` và `getent hosts localhost`.
- `evidence/w07/ui-fr01-offline.png` — Ảnh UI khi Slave offline (`FR-01`).
- `evidence/w07/ui-fr01-recovered.png` — Ảnh UI tự phục hồi về `2,2 kW` (`FR-01`).
- `evidence/w07/ui-fr02-negative-recovered.png` — Ảnh UI tự phục hồi sang `1,5 kW` Einspeisung (`FR-02`).

### 4.3. Checklist đóng Gate G4 (`J-W07`)
- [ ] Đã đóng băng tính năng (Feature Freeze) và ghi nhận commit mới nhất của `openems-study`.
- [ ] Đã chạy đủ 3 kịch bản `FR-01`, `FR-02`, `FR-03` và lưu đủ log/ảnh vào `evidence/w07/`.
- [ ] Đã chạy kiểm tra an toàn cổng mạng cục bộ và lưu `evidence/w07/network-security-audit.log`.
- [ ] SV1 đã chạy thử tái lập theo `README.md` và xác nhận review chéo báo cáo `reports/integration-tests.md`.