# Environment & Baseline Inventory - SV2 (UI / Integration)

- **Task ID:** `S2-W01`
- **Thành viên:** Phan Nguyễn Đức Anh - SV2 (UI / Data / Integration)
- **Reviewer:** SV1 (Edge / Device)
- **Ngày ghi nhận:** 2026-11-26
- **Trạng thái:** `IN_PROGRESS` *(chuyển sang `DONE` sau khi SV1 xác nhận)*

## 1. OpenEMS Baseline
- **Repository:** `https://github.com/OpenEMS/openems`
- **Baseline Tag:** `2026.10.0`
- **Full Commit SHA:** `6ac330dbc6dd1dc404efa0b212c95cad462140d7`
- **Nhánh làm việc cục bộ:** `sv2/w01-baseline`

## 2. Thông số môi trường (WSL2 / Ubuntu)
| Thành phần | Yêu cầu chuẩn | Thực tế trên máy SV2 | Lệnh kiểm tra |
| :--- | :--- | :--- | :--- |
| Hệ điều hành | WSL2 + Ubuntu 24.04+ | Ubuntu 26.04.1 LTS (`resolute`) | `lsb_release -a` |
| Kernel | WSL2 | `6.18.54.1-microsoft-standard-WSL2` | `uname -a` |
| Java (JDK) | OpenJDK 21 LTS | `openjdk version "21.0.13.1" 2026-11-17` | `java -version` |
| `JAVA_HOME` | Trỏ tới JDK 21 | `/usr/lib/jvm/java-21-openjdk-amd64` | `echo $JAVA_HOME` |
| Node.js | Khớp `ui/package.json` | `v22.23.5` | `node -v` |
| npm | Khớp `ui/package.json` | `10.9.9` | `npm -v` |
| Python | Python 3.x (Modbus slave) | `Python 3.14.4` | `python3 --version` |

## 3. Ghi chú mạng & Cổng `localhost` (Network Notes)
- **Phân giải `localhost`:** `::1 localhost` (IPv6 loopback) và `127.0.0.1` (IPv4 loopback)
- **Trạng thái cổng khi dừng dịch vụ:** Các cổng `8080`, `8075`, `4200`, `8502` đều trống, không có tiến trình chiếm cổng
- **Quy hoạch cổng sử dụng trong lab:** Chỉ lắng nghe cục bộ, không mở ra mạng ngoài

| Dịch vụ / Thành phần | Host | Port | Giao thức | Ghi chú |
| :--- | :--- | :--- | :--- | :--- |
| OpenEMS Edge Web Console (Apache Felix) | `localhost` | `8080` | HTTP | Quản trị OSGi |
| OpenEMS Edge UI WebSocket | `localhost` | `8075` | WS / JSON-RPC | Kết nối trực tiếp UI - Edge |
| Angular UI Dev Server (`ng serve`) | `localhost` | `4200` | HTTP | Chạy UI chế độ Edge-direct |
| Virtual Modbus TCP Slave (`virtual_meter.py`) | `127.0.0.1` | `8502` | TCP (Modbus) | Giả lập đồng hồ đo |

## 4. Cấu trúc cây thư mục `openems-study`
- `README.md`
- `docs/`: `environment-sv2.md`, `ui-direct-setup.md`, `trace-ui.md`, `e2e-mapping.md`, `ui-api-trace.md`
- `evidence/`: `w01/` ... `w08/`
- `reports/`: `integration-tests.md`, `final-report.md`
- `test-data/`: `modbus-fixture.md`, `virtual_meter.py`

## 5. Xác minh (Expected vs Actual)
| Hạng mục kiểm tra | Expected | Actual | Trạng thái |
| :--- | :--- | :--- | :--- |
| Khóa đúng Baseline tag | Tag `2026.10.0`, SHA đầu `6ac330d` | `2026.10.0` (`6ac330dbc6dd1dc404efa0b212c95cad462140d7`) | PASS |
| Phiên bản JDK & Node/npm | JDK 21; Node/npm hiện đại khớp UI | OpenJDK `21.0.13.1`, Node `v22.23.5`, npm `10.9.9` | PASS |
| Cây thư mục & Git | Đủ `docs/`, `evidence/`, `reports/`, `test-data/` | Đã khởi tạo Git tại `/home/anhphan/openems-study` | PASS |
| Kiểm tra `localhost` | Phân giải loopback, không xung đột cổng | `::1 localhost`, không có tiến trình chiếm cổng | PASS |

## 6. Bằng chứng đính kèm
- Log kiểm kê đầy đủ: `evidence/w01/env-sv2.log`
