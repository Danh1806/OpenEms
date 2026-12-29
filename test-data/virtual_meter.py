import argparse
import struct
import time
import threading
from pymodbus.server import StartTcpServer
from pymodbus.datastore import ModbusSequentialDataBlock, ModbusSlaveContext, ModbusServerContext

SCENARIOS = {
    "nominal":  {"voltage": 220.0, "current": 10.0, "power": 2200.0,  "freq": 50.0},
    "zero":     {"voltage": 220.0, "current": 0.0,  "power": 0.0,     "freq": 50.0},
    "negative": {"voltage": 225.0, "current": 6.67, "power": -1500.0, "freq": 50.0},
}

def float_to_registers(value: float) -> list[int]:
    packed = struct.pack(">f", value)
    high, low = struct.unpack(">HH", packed)
    return [high, low]
def int32_to_registers(value: int) -> list[int]:
    packed = struct.pack(">i", int(value))
    high, low = struct.unpack(">HH", packed)
    return [high, low]

def update_registers(store, mode: str):
    data = SCENARIOS[mode]
    while True:
        # 1. Input Registers (FC4 = 4) theo Register Map SV2 (0x0000 - 0x0046)
        store.setValues(4, 0x0000, float_to_registers(data["voltage"]))
        store.setValues(4, 0x0002, float_to_registers(data["current"]))
        store.setValues(4, 0x0004, float_to_registers(data["power"]))
        store.setValues(4, 0x0046, float_to_registers(data["freq"]))

        # 2. Holding Registers (FC3 = 3) khớp MeterJanitzaUmg604Impl.java (1317 - 1439)
        store.setValues(3, 1317, float_to_registers(data["voltage"]))  # VOLTAGE_L1 (V)
        store.setValues(3, 1325, float_to_registers(data["current"]))  # CURRENT_L1 (A)
        store.setValues(3, 1333, float_to_registers(data["power"]))    # ACTIVE_POWER_L1 (W)
        store.setValues(3, 1369, float_to_registers(data["power"]))    # ACTIVE_POWER (W)
        store.setValues(3, 1439, float_to_registers(data["freq"]))     # FREQUENCY (Hz)
        time.sleep(1)
        # 3. Holding Registers (FC3 = 3) khớp StudyCustomMeterImpl của SV1 (offset 0, INT32)        
        store.setValues(3, 0, int32_to_registers(int(data["power"])))


def main():
    parser = argparse.ArgumentParser(description="OpenEMS Virtual Modbus TCP Meter (SV2)")
    parser.add_argument("--host", default="0.0.0.0")
    parser.add_argument("--port", type=int, default=1502)
    parser.add_argument("--unit-id", type=int, default=1)
    parser.add_argument("--mode", choices=["nominal", "zero", "negative"], default="nominal")
    args = parser.parse_args()

    store = ModbusSlaveContext(
        ir=ModbusSequentialDataBlock(0, [0] * 100),
        hr=ModbusSequentialDataBlock(0, [0] * 10000),
    )
    context = ModbusServerContext(slaves={args.unit_id: store}, single=False)

    updater = threading.Thread(target=update_registers, args=(store, args.mode), daemon=True)
    updater.start()

    print(f"[VIRTUAL METER] Listening on {args.host}:{args.port} | Unit-ID={args.unit_id} | Mode={args.mode}")
    print(f"[DATA] {SCENARIOS[args.mode]}")
    print("[INFO] Nhấn Ctrl+C để mô phỏng kịch bản OFFLINE / TIMEOUT.")
    StartTcpServer(context=context, address=(args.host, args.port))

if __name__ == "__main__":
    main()
