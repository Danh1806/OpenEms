# Modbus TCP Test Fixture & Register Map (SV2)

- **Task ID:** `S2-W04`
- **Thành viên:** Phan Nguyễn Đức Anh — SV2 (UI / Data / Integration)
- **Reviewer:** SV1 (Edge / Device)
- **Ngày ghi nhận:** 2026-12-01
- **Baseline:** Tag `2026.10.0` (`6ac330dbc6dd1dc404efa0b212c95cad462140d7`)
- **Trạng thái:** `IN_PROGRESS`

## 1. Thông số kết nối Modbus TCP Slave
- **Script:** `~/openems-study/test-data/virtual_meter.py` (đồng bộ từ `~/modbus_sim/virtual_meter.py`)
- **Môi trường Python:** `~/modbus_sim/.venv/bin/python` (`pymodbus==3.7.4`)
- **Host / Port:** `127.0.0.1:8502` (chỉ lắng nghe cục bộ trong lab)
- **Unit-ID (Slave ID):** `1`
- **Function Code:** `FC4` (Read Input Registers)
- **Byte Order:** Big-Endian (`ABCD` — `FloatDoublewordElement` trong OpenEMS)

## 2. Bảng địa chỉ thanh ghi (Register Map — Hợp đồng SV1 ↔ SV2)
| Địa chỉ (Hex) | Địa chỉ (Dec) | Số thanh ghi | Kiểu dữ liệu | Đại lượng | Đơn vị Raw (Slave) | OpenEMS Channel | Đơn vị OpenEMS | Scale cần áp dụng |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `0x0000` | `0` | 2 | `Float32` | Điện áp | `V` | `VOLTAGE` | `mV` | `× 1000` (`SCALE_FACTOR_3`) |
| `0x0002` | `2` | 2 | `Float32` | Dòng điện | `A` | `CURRENT` | `mA` | `× 1000` (`SCALE_FACTOR_3`) |
| `0x0004` | `4` | 2 | `Float32` | Công suất tác dụng | `W` | `ACTIVE_POWER` | `W` | `× 1` (`DIRECT_1_TO_1`) |
| `0x0046` | `70` | 2 | `Float32` | Tần số | `Hz` | `FREQUENCY` | `mHz` | `× 1000` (`SCALE_FACTOR_3`) |

## 3. Bộ kịch bản dữ liệu kiểm thử (Test Scenarios)
| Kịch bản | Lệnh chạy | Voltage (V) | Current (A) | ActivePower (W) | Frequency (Hz) | Kỳ vọng trên Edge / UI |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Nominal** (Bình thường) | `~/modbus_sim/.venv/bin/python -u ~/openems-study/test-data/virtual_meter.py --mode nominal` | `220.0` | `10.0` | `2200.0` | `50.0` | `ActivePower = 2200 W` (`2,2 kW` Bezug trên UI) |
| **Zero** (Không tải) | `~/modbus_sim/.venv/bin/python -u ~/openems-study/test-data/virtual_meter.py --mode zero` | `220.0` | `0.0` | `0.0` | `50.0` | `ActivePower = 0 W` (`0 kW` trên UI) |
| **Negative** (Phát ngược lưới) | `~/modbus_sim/.venv/bin/python -u ~/openems-study/test-data/virtual_meter.py --mode negative` | `225.0` | `6.67` | `-1500.0` | `50.0` | `ActivePower = -1500 W` (`1,5 kW` Einspeisung trên UI) |
| **Offline / Timeout** | Dừng tiến trình Python (`Ctrl + C`) | N/A | N/A | N/A | N/A | Edge báo lỗi `ModbusCommunicationFailed`, Channel chuyển `UNDEFINED` |

## 4. Bằng chứng Smoke Test
- Log khởi chạy slave: `~/openems-study/evidence/w04/slave-smoke.log`