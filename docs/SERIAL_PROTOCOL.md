# Serial protocol (current source)

This document summarizes the protocol implemented by `app/engine.py` and `firmware/esp32c3_am_tx/esp32c3_am_tx.ino`.

## Link

- USB serial.
- `921600` baud.
- Audio stream: 10,000 mono samples/s.
- Audio samples: unsigned 8-bit PCM, centered at 127.
- Sample values are `0..254`; `0xFF` is reserved as the command-frame marker.

## Four-byte command frame

Every command frame is:

```text
0xFF | ASCII command | argument byte 1 | argument byte 2
```

| Command | Arguments | Meaning |
|---|---|---|
| `P` | `0, 0` | Probe/heartbeat. Firmware replies `AM_STUDIO_READY` followed by newline. |
| `F` | 16-bit big-endian kHz value | Set carrier frequency, accepted range 550–1600 kHz. |
| `D` | depth byte, `0` | Set modulation depth, accepted range 0–100. |
| `M` | mode byte, `0` | Set operating mode: `0` audio stream, `1` built-in 1 kHz test tone, `2` RF output off. |

Examples:

```text
P: FF 50 00 00
F 1000 kHz: FF 46 03 E8
D 90: FF 44 5A 00
M audio: FF 4D 00 00
M test tone: FF 4D 01 00
M off: FF 4D 02 00
```

The app periodically sends `P` while connected. The current engine expects `AM_STUDIO_READY` and/or firmware `BUF` status lines to keep the link alive.

## Firmware status lines

The firmware emits lines including:

- `RF READY: target=..., actual=..., res=...`
- `BUF <queued_samples> <underruns> <overruns>`
- `RF ERROR` if the carrier output could not be configured.

## Parser note

Because `0xFF` marks a command frame, the PC audio conversion intentionally does not emit `0xFF` as an audio sample. If the protocol changes, update both the Python engine and firmware parser together, then add regression tests.
