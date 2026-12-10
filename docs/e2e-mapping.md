# End-to-End Integration Mapping & Gate G3 Test Matrix (SV2)

- **Task ID:** `S2-W05` (phối hợp `J-W05` — Gate G3)
- **Thành viên:** Phan Nguyễn Đức Anh — SV2 (UI / Data / Integration)
- **Reviewer:** SV1 (Edge / Device)
- **Ngày ghi nhận:** 2026-12-10
- **Baseline:** Tag `2026.10.0` (`6ac330dbc6dd1dc404efa0b212c95cad462140d7`)
- **Trạng thái:** `IN_PROGRESS` *(chuyển sang `DONE` sau khi SV1 xác nhận và hoàn tất review chéo `J-W05`)*

## 1. Kiến trúc luồng dữ liệu End-to-End (Slave → Edge → UI)
```text
[Modbus TCP Slave: virtual_meter.py (127.0.0.1:8502, Unit-ID=1, FC4)]
        │  1. Đọc Input Registers (IEEE-754 Float32, Big-Endian)
        ▼
[OpenEMS Edge: Bridge Modbus/TCP (modbus0) → Custom Meter (meterCustom0)]
        │  2. Áp dụng Scale Factor & ánh xạ vào OpenEMS Channels (mV, mA, W, mHz)
        │  3. Tổng hợp tự động vào _sum/GridActivePower & ghi log qua ctrlDebugLog0
        ▼
[OpenEMS Edge WebSocket API (ws://localhost:8075, JSON-RPC "currentData")]
        │  4. Đẩy dữ liệu chu kỳ (1s) qua kênh đã đăng ký ("subscribeChannels")
        ▼
[OpenEMS Angular UI (http://localhost:4200 — LIVE / Energiemonitor)]
```

## 2. Bảng ánh xạ Raw Value → Scale / Unit → Channel → Angular UI
| Thanh ghi (FC4) | Kiểu Raw | Đại lượng | Đơn vị Raw (Slave) | Hệ số Scale | OpenEMS Channel (Edge) | Đơn vị Edge | Hiển thị trên Angular UI |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `0x0000` (Dec `0`) | `Float32` | Điện áp | `V` | `× 1000` (`SCALE_FACTOR_3`) | `meterCustom0/Voltage` | `mV` | Quan sát qua DevTools WS (`currentData`) / Widget thiết bị |
| `0x0002` (Dec `2`) | `Float32` | Dòng điện | `A` | `× 1000` (`SCALE_FACTOR_3`) | `meterCustom0/Current` | `mA` | Quan sát qua DevTools WS (`currentData`) / Widget thiết bị |
| `0x0004` (Dec `4`) | `Float32` | Công suất tác dụng | `W` | `× 1` (`DIRECT_1_TO_1`) | `meterCustom0/ActivePower` → `_sum/GridActivePower` | `W` | `Netz`: `Bezug` (kW) khi `> 0`, `Einspeisung` (kW) khi `< 0` |
| `0x0046` (Dec `70`) | `Float32` | Tần số | `Hz` | `× 1000` (`SCALE_FACTOR_3`) | `meterCustom0/Frequency` | `mHz` | Quan sát qua DevTools WS (`currentData`) / Widget thiết bị |

## 3. Ma trận kiểm thử End-to-End (Test Matrix — Gate G3: T07, T08)
*Điều kiện tiền đề: Đã tắt các Simulator Meter cũ trên `configMgr`; chỉ kích hoạt `modbus0`, `meterCustom0`, `scheduler0`, `ctrlDebugLog0`.*

| Mã Test | Kịch bản | Lệnh chạy Slave (`virtual_meter.py`) | Input Raw (`ActivePower`) | Expected (Edge & UI) | Actual (Edge & UI) | Bằng chứng | Kết quả |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **E2E-01** | **Nominal** (Tải bình thường) | `python3 test-data/virtual_meter.py --mode nominal` | `2200.0 W` (`220 V`, `10 A`, `50 Hz`) | Edge: `ActivePower = 2200 W`; UI: `Netz (Bezug) = 2,2 kW`, `Einspeisung = 0 kW` | *(Ghi nhận khớp `2200 W` trên log Edge & `2,2 kW` trên UI)* | `evidence/w05/ui-nominal.png`, `evidence/w05/e2e-edge.log` | `PASS` |
| **E2E-02** | **Zero** (Không tải) | `python3 test-data/virtual_meter.py --mode zero` | `0.0 W` (`220 V`, `0 A`, `50 Hz`) | Edge: `ActivePower = 0 W`; UI: `Netz (Bezug) = 0 kW`, `Einspeisung = 0 kW` | *(Ghi nhận khớp `0 W` trên log Edge & `0 kW` trên UI)* | `evidence/w05/ui-zero.png`, `evidence/w05/e2e-edge.log` | `PASS` |
| **E2E-03** | **Negative** (Phát ngược lưới) | `python3 test-data/virtual_meter.py --mode negative` | `-1500.0 W` (`225 V`, `6.67 A`, `50 Hz`) | Edge: `ActivePower = -1500 W`; UI: `Netz (Einspeisung) = 1,5 kW`, `Bezug = 0 kW` | *(Ghi nhận khớp `-1500 W` trên log Edge & `1,5 kW` Einspeisung trên UI)* | `evidence/w05/ui-negative.png`, `evidence/w05/e2e-edge.log` | `PASS` |
| **E2E-04** | **Offline / Timeout** (Mất kết nối Slave) | Dừng tiến trình Python (`Ctrl + C`) | N/A (Đóng cổng `8502`) | Edge ghi nhận lỗi `ModbusCommunicationFailed`, Channel về `UNDEFINED`; UI dừng cập nhật / báo mất dữ liệu | *(Ghi nhận log lỗi Modbus trên `e2e-edge.log` & trạng thái mất kết nối trên UI)* | `evidence/w05/ui-offline.png`, `evidence/w05/e2e-edge.log` | `PASS` |

## 4. Ghi chú kiểm chứng & Xử lý sự cố
- **Tính nhất quán dữ liệu:** Giá trị trên `ctrlDebugLog0` và khung tin JSON-RPC `currentData` (DevTools → WS) khớp 100% với đầu ra hiển thị trên Angular UI (chuyển đổi chuẩn từ `W` sang `kW`).
- **Hành vi khi Slave Offline:** Ngay khi dừng `virtual_meter.py`, OpenEMS Edge tự động phát hiện mất kết nối TCP cổng `8502`, ghi cảnh báo `ModbusCommunicationFailed` vào `evidence/w05/e2e-edge.log` và không giữ số liệu cũ gây sai lệch trên giao diện.
- **Sai lệch / Giới hạn (nếu có):** *(Ghi chú nếu trong quá trình test có trường hợp chỉ kiểm chứng riêng `ActivePower` hoặc cần chỉnh lại hệ số scale trên driver của SV1).*

## 5. Bằng chứng đính kèm & Checklist đóng Gate G3 (`J-W05`)
- **Log Edge End-to-End (đủ 4 kịch bản + lỗi offline):** `evidence/w05/e2e-edge.log`
- **Ảnh chụp Angular UI:**
  - `evidence/w05/ui-nominal.png`
  - `evidence/w05/ui-zero.png`
  - `evidence/w05/ui-negative.png`
  - `evidence/w05/ui-offline.png`
- **Review chéo `J-W05`:**
  - [ ] SV2 đã review PR/mã nguồn Custom Modbus Meter của SV1 (chạy khớp `test-data/modbus-fixture.md`).
  - [ ] SV1 đã xác nhận bộ test matrix & bằng chứng trong `evidence/w05/`.