# OpenEMS UI Code Trace — WebSocket & JSON-RPC Data Flow (SV2)

- **Task ID:** `S2-W03` (Gate G2)
- **Thành viên:** Phan Nguyễn Đức Anh — SV2 (UI / Data / Integration)
- **Reviewer:** SV1 (Edge / Device)
- **Ngày ghi nhận:** 2026-12-01
- **Baseline:** Tag `2026.10.0` (`6ac330dbc6dd1dc404efa0b212c95cad462140d7`)
- **Trạng thái:** `IN_PROGRESS` *(chuyển sang `DONE` sau khi SV1 xác nhận)*

## 1. Tổng quan luồng dữ liệu UI ↔ Edge (Edge-Direct)
```text
[UI Component: AbstractModal / ModalValueLine / ModalPhases]
        │  1. Gọi edge.subscribeChannels(websocket, id, channelAddresses)
        ▼
[JSON-RPC Request: SubscribeChannelsRequest ("subscribeChannels")]
        │  2. Gửi khung JSON-RPC qua WebSocket (ws://localhost:8075)
        ▼
[OpenEMS Edge (cổng 8075)]
        │  3. Đẩy định kỳ mỗi chu kỳ (1s) qua WebSocket
        ▼
[JSON-RPC Notification: EdgeConfigNotification ("edgeConfig") & CurrentDataNotification ("currentData")]
        │  4. WebsocketService nhận và phát vào luồng RxJS edge.currentData
        ▼
[UI Component: edge.currentData.pipe(takeUntil(...)).subscribe(...)]
        │  5. Kích hoạt onCurrentData(currentData) → valueCallback() → cập nhật displayValue
        ▼
[Hiển thị trực tiếp trên Angular UI (http://localhost:4200)]
```

## 2. Bảng truy vết mã nguồn (`path:line` xác minh trên tag `2026.10.0`)

### 2.1. Tầng giao thức JSON-RPC & Dịch vụ WebSocket
| Thành phần / Bước | File Path (`ui/...`) | Dòng (`line`) | Vai trò trong luồng dữ liệu |
| :--- | :--- | :--- | :--- |
| Request đăng ký kênh | `src/app/shared/jsonrpc/request/subscribeChannelsRequest.ts` | `12`, `23` | Định nghĩa JSON-RPC method `"subscribeChannels"` để UI yêu cầu Edge gửi danh sách `ChannelAddress`. |
| Notification cấu hình Edge | `src/app/shared/jsonrpc/notification/edgeConfigNotification.ts` | `10`, `17` | Định nghĩa method `"edgeConfig"` nhận cấu trúc Component/Channel từ Edge. |
| Notification dữ liệu thực | `src/app/shared/jsonrpc/notification/currentDataNotification.ts` | `10`, `19` | Định nghĩa method `"currentData"` chứa cặp key-value (`channelAddress: value`) mỗi chu kỳ. |
| WebSocket Service | `src/app/shared/service/websocket.ts` | `20-21`, `29`, `158` | Import các lớp JSON-RPC notification/request; đánh dấu trạng thái `edge.subscribeChannelsSuccessful = true` sau khi đăng ký kênh thành công. |

### 2.2. Tầng Component đăng ký kênh & Render giao diện
| Thành phần / Bước | File Path (`ui/...`) | Dòng (`line`) | Vai trò trong luồng dữ liệu |
| :--- | :--- | :--- | :--- |
| Lớp nền Modal đăng ký kênh | `src/app/shared/components/modal/abstractModal.ts` | `89`, `93`, `97`, `122` | Gọi `this.edge.subscribeChannels(...)` (dòng 89), lắng nghe stream `edge.currentData` (dòng 93), ánh xạ `currentData.channel[ca]` (dòng 97) và gọi hook `onCurrentData()` (dòng 122). |
| Lớp nền từng dòng hiển thị | `src/app/shared/components/modal/abstract-modal-line.ts` | `144`, `152-158`, `169`, `206`, `211-219`, `234` | Đăng ký kênh (`subscribeChannels`), đọc giá trị từ `currentData.channel[channelAddress.toString()]` và hủy đăng ký (`unsubscribeChannels` dòng 169) khi hủy component. |
| Hiển thị giá trị ra màn hình | `src/app/shared/components/modal/modal-value-line/modal-value-line.ts` | `21`, `23`, `43-49` | Ghi đè `onCurrentData()` (dòng 43), gọi `this.valueCallback(currentData)` để gán chuỗi hiển thị `this.displayValue` (dòng 46). |
| Ví dụ đọc kênh công suất (`ActivePower`) | `src/app/shared/components/modal/modal-phases/modal-phases.ts` | `37-39` | Đọc trực tiếp kênh theo công thức `currentData.allComponents[this.component.id + "/ActivePower" + phase.key]`. |
| Đăng ký kênh qua `LiveDataService` | `src/app/shared/components/header/header-message/header-content.ts` | `74` | Gọi `this.liveDataService.subscribeChannels(...)` để cập nhật dữ liệu thời gian thực trên phần header. |

## 3. Mẫu khung tin JSON-RPC quan sát thực tế (DevTools → Network → WS)
- **UI → Edge (Đăng ký kênh):**
  ```json
  {
    "jsonrpc": "2.0",
    "id": "...",
    "method": "subscribeChannels",
    "params": {
      "count": 0,
      "channels": ["_sum/GridActivePower", "_sum/ConsumptionActivePower", "meter0/ActivePower"]
    }
  }
  ```
- **Edge → UI (Đẩy dữ liệu chu kỳ):**
  ```json
  {
    "jsonrpc": "2.0",
    "method": "currentData",
    "params": {
      "_sum/GridActivePower": 4500,
      "meter0/ActivePower": 4500
    }
  }
  ```

## 4. Xác minh Gate G2 (Expected vs Actual)
| Hạng mục | Expected | Actual | Bằng chứng | Trạng thái |
| :--- | :--- | :--- | :--- | :--- |
| Build production Angular UI | Build đúng cấu hình Edge của tag `2026.10.0`, `EXIT_CODE=0`, ghi Full SHA | `npx ng build -c openems-edge-prod` thành công, `EXIT_CODE=0`, Full SHA `6ac330dbc6dd1dc404efa0b212c95cad462140d7` | `evidence/w03/ui-build.log` | `PASS` |
| Trace WebSocket/JSON-RPC | Có `path:line` xác minh trong tag `2026.10.0` và bắt frame WS thật | Đã xác minh đủ 9 file trong `ui/src/app/` | `docs/trace-ui.md`, `evidence/w03/ws-jsonrpc-trace.png` | `PASS` |

## 5. Bằng chứng đính kèm
- Build log UI (exit code + Full SHA): `evidence/w03/ui-build.log`
- Ảnh chụp gói tin WebSocket (DevTools → WS → Messages): `evidence/w03/ws-jsonrpc-trace.png`