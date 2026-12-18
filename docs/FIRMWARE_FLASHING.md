# Flashing the ESP32-C3 firmware

The Windows installer does not flash the microcontroller. Firmware upload is a separate maintenance step performed with Arduino IDE.

## Before uploading

1. Close AM Studio completely, including its system-tray process. AM Studio opens and owns the selected COM port while connected.
2. Close Arduino Serial Monitor and any other serial terminal.
3. Connect the ESP32-C3 with a known-good USB data cable.
4. Confirm the board appears in Windows Device Manager and note its current COM port.

If Arduino IDE reports that the selected COM port does not exist or cannot be opened, re-check the current port number and make sure AM Studio is fully exited. A COM port may be visible in AM Studio's list but still be unavailable to Arduino IDE while AM Studio owns it.

## Arduino IDE settings

Open:

`firmware/esp32c3_am_tx/esp32c3_am_tx.ino`

Use the board configuration that matches the project hardware. The previously working setup was:

- Board: `ESP32C3 Dev Module`
- Flash size: `4MB`
- `USB CDC On Boot`: `Disabled`
- Arduino-ESP32 core: use the known working project environment and record the exact version for each release.

The sketch contains conditional code paths for Arduino-ESP32 2.x and 3.x APIs. However, the latest FFT LED visualizer update must be compiled and tested with the exact core version selected for a release; do not infer validation from an older prebuilt firmware image.

## Upload

1. Select the COM port that currently belongs to the ESP32-C3.
2. Click **Upload**.
3. If the board does not enter download mode automatically, use the board's BOOT/RESET procedure according to its hardware design.
4. Wait for Arduino IDE to report a successful upload.
5. Close Serial Monitor and exit Arduino IDE before starting AM Studio.

## Verify in AM Studio

1. Start AM Studio.
2. Scan for ports and select the current ESP32-C3 COM port if needed.
3. The application sends the `P` command and expects the firmware response `AM_STUDIO_READY`.
4. Once connected, test the built-in tone, then a local WAV/MP3 or another supported audio source.
5. Test the RGB indicator with streamed audio.

## Important note about old `.bin` files

An older merged firmware image existed in earlier project snapshots. It did not contain the current FFT LED visualizer update and has intentionally been removed from this repository. Do not flash an old `.merged.bin` and expect the new LED behavior.

If a merged binary is published in a future GitHub Release, it must be rebuilt from the exact source revision, tested on the target board, and accompanied by the correct flash address/instructions.

## Troubleshooting

- **COM port missing:** check USB data cable, board power, Device Manager, and the actual USB-UART driver.
- **COM port busy:** exit AM Studio and close Serial Monitor/other serial tools.
- **Upload says port does not exist:** unplug/replug and reselect the current COM number.
- **Upload stalls at connecting:** use the board's BOOT/RESET download-mode procedure.
- **AM Studio lists the port but remains disconnected:** check firmware version and whether the firmware responds to the `P` handshake.
