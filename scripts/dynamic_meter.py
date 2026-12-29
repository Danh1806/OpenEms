import argparse
import random
import struct
import threading
import time
from pymodbus.server import StartTcpServer

try:
    from pymodbus.datastore import (
        ModbusDeviceContext as SlaveContext,
        ModbusServerContext,
        ModbusSequentialDataBlock,
    )
    CTX_KWARG = "devices"
except ImportError:
    from pymodbus.datastore import (
        ModbusSlaveContext as SlaveContext,
        ModbusServerContext,
        ModbusSequentialDataBlock,
    )
    CTX_KWARG = "slaves"


def float_to_regs(val: float):
    raw = struct.pack(">f", float(val))
    return list(struct.unpack(">HH", raw))


def run_profile(store: SlaveContext):
    t = 0
    while True:
        phase = t % 60
        if phase < 20:
            label = "LOW (Tai thap)"
            power = round(1000.0 + random.uniform(-50, 50), 1)
            voltage = 222.0
        elif phase < 40:
            label = "PEAK (Qua nguong 2500W)"
            power = round(3500.0 + random.uniform(-100, 100), 1)
            voltage = 218.0
        else:
            label = "EXPORT (Phat nguoc luoi)"
            power = round(-800.0 + random.uniform(-50, 50), 1)
            voltage = 226.0

        current = round(abs(power) / voltage, 2)
        freq = round(50.0 + random.uniform(-0.05, 0.05), 2)

        # Ghi thanh ghi Input Registers (FC4) theo hợp đồng thanh ghi
        store.setValues(4, 0, float_to_regs(voltage))   # 0x0000: Voltage (V)
        store.setValues(4, 2, float_to_regs(current))   # 0x0002: Current (A)
        store.setValues(4, 4, float_to_regs(power))     # 0x0004: ActivePower (W)
        store.setValues(4, 70, float_to_regs(freq))     # 0x0046: Frequency (Hz)

        if phase in (0, 20, 40) or t % 5 == 0:
            print(
                f"[DYNAMIC METER] t={phase:02d}s | {label:<25} | "
                f"P={power:7.1f} W | V={voltage} V | I={current:5.2f} A",
                flush=True,
            )

        t += 1
        time.sleep(1)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8502)
    args = parser.parse_args()

    store = SlaveContext(ir=ModbusSequentialDataBlock(0, [0] * 100))
    context = ModbusServerContext(**{CTX_KWARG: {1: store}, "single": False})

    worker = threading.Thread(target=run_profile, args=(store,), daemon=True)
    worker.start()

    print(f"[DYNAMIC METER] Listening on {args.host}:{args.port} (Unit-ID=1)", flush=True)
    StartTcpServer(context=context, address=(args.host, args.port))


if __name__ == "__main__":
    main()