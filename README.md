# OpenEMS Study — Runbook (Bản nháp W06)

> **Trạng thái:** Bản nháp (Draft) — sẽ kiểm thử trên máy sạch ở W07 và chốt hoàn chỉnh ở W08.

Tài liệu hướng dẫn thiết lập và khởi chạy hệ thống 3 tầng từ đầu gồm: **Virtual Modbus TCP Meter** (`virtual_meter.py`), **OpenEMS Edge** (`openems-edge.jar` tích hợp bundle `io.openems.edge.meter.custom`), và **OpenEMS Angular UI**.

---

## 1. Yêu cầu môi trường

Kiểm tra các công cụ sau trên máy trước khi bắt đầu:

| Thành phần | Phiên bản yêu cầu | Lệnh kiểm tra nhanh |
| :--- | :--- | :--- |
| Hệ điều hành | WSL2 Ubuntu (22.04 / 24.04) | `lsb_release -a` |
| Java (JDK) | JDK 21 | `java -version` |
| Node.js & npm | Node `v22.x` | `node -v && npm -v` |
| Python | Python 3 + `pymodbus` | `python3 --version && python3 -c "import pymodbus; print(pymodbus.__version__)"` |
| Git | Bất kỳ bản 2.x | `git --version` |

Cài đặt nhanh `pymodbus` trong môi trường ảo (nếu chưa có):

```bash
python3 -m venv ~/modbus_sim/.venv
source ~/modbus_sim/.venv/bin/activate
pip install pymodbus
```

---

## 2. Khóa mã nguồn & Build OpenEMS Edge

Clone kho mã nguồn chính thức của OpenEMS và chuyển về đúng tag baseline `2026.10.0`:

```bash
cd ~
git clone https://github.com/OpenEMS/openems.git
cd ~/openems
git checkout tags/2026.10.0
```

Xác nhận đã đứng đúng phiên bản:

```bash
git describe --tags
# Kỳ vọng: 2026.10.0
```

Nếu tích hợp bundle đồng hồ tùy chỉnh `io.openems.edge.meter.custom`:
1. Copy thư mục bundle `io.openems.edge.meter.custom` vào `~/openems/`.
2. Khai báo `io.openems.edge.meter.custom` trong cả hai khối `-runrequires` và `-runbundles` của file `~/openems/io.openems.edge.application/EdgeApp.bndrun`.
3. Build file chạy `openems-edge.jar` và kiểm tra bundle đã được đóng gói:

```bash
cd ~/openems
./gradlew buildEdge -x test
jar tf build/openems-edge.jar | grep -i "meter.custom"
```

---

## 3. Trình tự khởi chạy 3 Terminal

Mở song song 3 cửa sổ Terminal trên WSL2 Ubuntu và chạy đúng theo thứ tự từ 1 đến 3.

### Terminal 1 — Giả lập đồng hồ Modbus TCP (`virtual_meter.py`)

```bash
cd ~/openems-study
python3 test-data/virtual_meter.py --mode nominal
```

*(Nếu dùng virtualenv: `~/modbus_sim/.venv/bin/python -u ~/openems-study/test-data/virtual_meter.py --mode nominal --port 8502`)*

* **Kỳ vọng:** Terminal in `[VIRTUAL METER] Listening on 127.0.0.1:8502 | Unit-ID=1 | Mode=nominal` và công suất `2200.0 W`.

### Terminal 2 — Khởi chạy OpenEMS Edge & Cấu hình OSGi

```bash
cd ~/openems
java -Dfelix.cm.dir=$HOME/openems-config -Dopenems.data.dir=$HOME/openems-data -jar build/openems-edge.jar
```

*(Hoặc chạy nhanh với cấu hình mặc định: `java -jar build/openems-edge.jar`)*

Sau khi Edge khởi động xong, mở trình duyệt truy cập **Apache Felix Web Console** tại `http://localhost:8080/system/console/configMgr` (tài khoản mặc định: `admin` / `admin`) và tạo đủ các thành phần sau:

| Loại thành phần (Factory) | Component-ID | Tham số chính |
| :--- | :--- | :--- |
| **Bridge Modbus/TCP** | `modbus0` | IP: `127.0.0.1`, Port: `8502` |
| **Meter Custom Modbus TCP** | `meterCustom0` | Enabled: `true`, Meter-Type: `GRID`, Modbus-ID: `modbus0`, Unit-ID: `1` |
| **Scheduler All Alphabetically** | `scheduler0` | Enabled: `true` |
| **Controller Debug Log** | `ctrlDebugLog0` | Enabled: `true` |
| **Controller Api Websocket** | `ctrlApiWebsocket0` | Enabled: `true`, Port: `8075` *(bắt buộc để Angular UI kết nối)* |

* **Kỳ vọng:** Log của `ctrlDebugLog0` trên Terminal 2 in đều mỗi giây: `meterCustom0[L:2200 W]` và `_sum[State:Ok Grid:2200 W Consumption:2200 W]`.

### Terminal 3 — Khởi chạy OpenEMS Angular UI

```bash
cd ~/openems/ui
npm ci && npm start
```

* **Kỳ vọng:** Biên dịch hoàn tất (`Compiled successfully`), truy cập `http://localhost:4200` (đăng nhập `admin` / `admin`) thấy màn hình **LIVE** hiển thị công suất lưới **`2,2 kW`**.

---

## 4. Bảng kiểm tra nhanh (Smoke Check)

### 4.1. Kiểm tra 4 cổng dịch vụ

Chạy lệnh `ss -tlnp | grep -E '8502|8080|8075|4200'` (hoặc `nc -zv 127.0.0.1 <port>`) để xác nhận tất cả cổng đang mở:

| Cổng | Dịch vụ | Tầng | Cách kiểm tra & Dấu hiệu đạt |
| :---: | :--- | :--- | :--- |
| `8502` | Virtual Modbus TCP Meter | Giả lập thiết bị | `nc -zv 127.0.0.1 8502` báo `succeeded`, Terminal 1 không báo lỗi |
| `8080` | Apache Felix Web Console | OpenEMS Edge | Mở `http://localhost:8080/system/console/configMgr` vào được trang cấu hình |
| `8075` | Controller Api Websocket | Edge ↔ UI | Chrome DevTools (`Network → WS`) thấy kết nối `101 Switching Protocols`, gói `currentData` đẩy về mỗi giây |
| `4200` | Angular UI Dev Server | Giao diện Web | Mở `http://localhost:4200/device/0/live` hiển thị giao diện Energiemonitor |

### 4.2. Kiểm tra 4 chế độ hoạt động

Giữ nguyên Terminal 2 và Terminal 3, chỉ thao tác đổi chế độ tại **Terminal 1** (nhấn `Ctrl + C` để dừng chế độ cũ trước khi chạy chế độ mới):

| Chế độ | Lệnh thực thi tại Terminal 1 | Kết quả kỳ vọng trên Edge (`ctrlDebugLog0`) | Kết quả kỳ vọng trên Angular UI (`:4200`) |
| :--- | :--- | :--- | :--- |
| **1. Nominal** (Tải định mức) | `python3 test-data/virtual_meter.py --mode nominal` | `State:Ok`, `ActivePower: 2200 W` | **Netz → Bezug:** `2,2 kW` (lấy điện từ lưới) |
| **2. Zero** (Không tải) | `python3 test-data/virtual_meter.py --mode zero` | `State:Ok`, `ActivePower: 0 W` | **Netz → Bezug / Einspeisung:** `0 kW` |
| **3. Negative** (Phát ngược lưới) | `python3 test-data/virtual_meter.py --mode negative` | `State:Ok`, `ActivePower: -1500 W` | **Netz → Einspeisung:** `1,5 kW` (phát điện lên lưới) |
| **4. Offline** (Mất kết nối) | Nhấn **`Ctrl + C`** tại Terminal 1 | Báo lỗi `Modbus Communication Failed`, giá trị chuyển `UNDEFINED` | Xuất hiện cảnh báo lỗi kết nối/trạng thái thiết bị, công suất không còn cập nhật |