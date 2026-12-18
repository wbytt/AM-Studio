# AM Studio

Demonstrate amplitude modulation with a Windows PC, an ESP32-C3 and a crystal radio. Watch the carrier envelope change as you adjust the modulation depth, then compare the recovered waveform with the original audio.

**[Windows x64 beta](https://github.com/wbytt/AM-Studio/releases/tag/v0.1.0)** · [Hardware](HARDWARE.md) · [Firmware guide](FIRMWARE_FLASHING.md) · [简体中文](../README.md)

![AM Studio showing a 1000 kHz carrier, its envelope and the audio spectrum](media/studio.png)

*Preview with simulated audio. The carrier is compressed for visibility. The envelope illustrates detection and is not a measurement from the receiver.*

## First demonstration

1. **Install the desktop app.** Run [AM_Studio_Setup_x64.exe](https://github.com/wbytt/AM-Studio/releases/download/v0.1.0/AM_Studio_Setup_x64.exe) on Windows 10 or 11 x64. Python is unnecessary. For offline use, prepare .NET Framework 4.8 and the [WebView2 Evergreen x64 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/) in advance.
2. **Flash the board separately.** Exit AM Studio, including its tray process. Open [the sketch](../firmware/esp32c3_am_tx/esp32c3_am_tx.ino) in Arduino IDE and follow the [flashing guide](FIRMWARE_FLASHING.md). Use the USB-UART port with USB CDC On Boot disabled.
3. **Tune the receiver.** Close Serial Monitor, start AM Studio and confirm the COM connection. Start with the 1 kHz test tone at 1000 kHz. “未连接 · 预览” means the board is disconnected.
4. **Show the envelope.** Switch to local music. Sweep the depth from 0% to 90% and click “提取声音” to compare the recovered trace with the baseband waveform.

Use only for controlled near-field experiments where permitted. Stop transmission and disconnect board power after use. The board starts in test-tone mode.

## Presenting

- Drag a WAV or MP3 into the window to send audio directly to the board without playing desktop notifications. System loopback and microphone input are separate sources.
- Move and resize the floating window on the presentation display, then lock its position. **F9** toggles visibility. Hiding mutes by default.
- The top pause button freezes the graph. The player pauses the track. Use “停止发射” to mute the carrier.
- If connection fails, close other serial clients and rescan. Run `Check_PC.bat` in the installation directory. Logs are under `%LOCALAPPDATA%\AM_Studio`.

## Inside the system

The PC sends 10 kHz mono PCM over USB serial at 921600 baud. The ESP32-C3 generates a 550–1600 kHz carrier on GPIO4. The onboard test tone works independently of PCM streaming. The [experimental 512-point FFT visualizer](../firmware/esp32c3_am_tx/LED_VISUALIZER_UPDATE.md) drives one WS2812 on GPIO8 and still needs target-board validation.

[Build the installer](BUILDING.md) · [Protocol](SERIAL_PROTOCOL.md) · [Changelog](../CHANGELOG.md) · [Contributing](../.github/CONTRIBUTING.md) · [Release checks](RELEASE_CHECKLIST.md)

[MIT License](../LICENSE). Third-party components retain their own licenses.
