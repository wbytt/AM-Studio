# AM Studio

**AM Studio** is a Windows desktop application and ESP32-C3 firmware project for experimenting with audio-driven amplitude-modulated (AM) signals. The desktop app sends audio and control commands to an ESP32-C3 over USB serial; the firmware generates the carrier and provides an onboard RGB status/visualization indicator.

[English](README_EN.md) · [Hardware](docs/HARDWARE.md) · [Firmware flashing](docs/FIRMWARE_FLASHING.md) · [Serial protocol](docs/SERIAL_PROTOCOL.md) · [Building](docs/BUILDING.md)

> **Project status:** experimental / personal engineering project. The Windows installer has been built and the app has been exercised on the maintainer's computer. The current FFT-based LED visualizer source is a recent update and should be treated as experimental until it has been compiled, flashed, and tested on the target board. See the release checklist before publishing a stable release.

> **License status:** no open-source license has been selected yet. See [LICENSE_OPTIONS.md](docs/maintainers/LICENSE_OPTIONS.md). Until a license is added, do not assume that the code may be reused, modified, or redistributed.

## Features

### Windows application
- Windows 10/11 x64 desktop application.
- WebView-based interface with tray controls, F9 hide/show hotkey, and picture-in-picture window behavior.
- Local WAV/MP3 playback.
- Windows audio loopback and microphone capture, subject to Windows permissions and selected devices.
- USB serial connection to the ESP32-C3 at 921600 baud.
- Frequency, modulation-depth, source, and mute controls.
- Runtime diagnostics and logs under `%LOCALAPPDATA%\AM_Studio`.

### ESP32-C3 firmware
- Target board: ESP32-C3 / ESP32-C3-MINI-1 class hardware.
- LEDC-based carrier generation on GPIO4.
- Nominal carrier tuning range: 550–1600 kHz.
- 10 kHz mono audio sample path.
- USB-UART serial control and audio stream.
- Onboard WS2812 RGB indicator on GPIO8.
- Current firmware source includes a self-contained 512-point FFT visualizer, AGC, adaptive noise floor, spectral-flux transient indication, and EMA smoothing. It maps broad voice-oriented frequency bands to a single RGB LED; it is not a multi-band LED strip display.

## Architecture at a glance

```text
Windows audio source
  ├─ Local WAV / MP3
  ├─ Windows audio loopback
  └─ Microphone
        │
        ▼
Audio processing / resampling
10 kHz mono, unsigned 8-bit PCM
        │
        ▼
USB serial (921600 baud)
        │
        ▼
ESP32-C3 firmware
  ├─ GPIO4: LEDC AM carrier path
  └─ GPIO8: WS2812 status / audio visualizer
```

The LED analyzer taps the same incoming PCM stream used by the firmware. FFT processing runs in the main loop, not inside the 10 kHz timing-critical sample ISR. A single RGB LED can only provide a compact timbre/activity cue, not a literal spectrum plot.

## Quick start

### 1. Install the Windows application

1. Open the repository's **Releases** page.
2. Download the latest `AM_Studio_Setup_x64.exe`.
3. Run the installer on Windows 10/11 x64.
4. If WebView2 Runtime is missing, the installer uses Microsoft's Evergreen Bootstrapper and therefore may need internet access. For offline computers, install the WebView2 Evergreen Standalone Runtime (x64) first.
5. .NET Framework 4.8 or later is required. The installer also checks/installs the Microsoft Visual C++ x64 runtime.

End users do **not** need Python, PyInstaller, or Inno Setup.

### 2. Flash the ESP32-C3 firmware

The firmware is separate from the Windows installer. Follow [docs/FIRMWARE_FLASHING.md](docs/FIRMWARE_FLASHING.md).

Important:
- Close AM Studio completely before uploading firmware because the app owns the COM port while connected.
- Select the COM port that currently appears in Windows Device Manager / Arduino IDE. Do not assume the port number remains the same after reconnecting.
- Close Arduino Serial Monitor and exit Arduino IDE before launching AM Studio again.

### 3. Connect and use

1. Connect the board using a USB data cable.
2. Make sure the USB-UART device appears as a COM port in Windows.
3. Close other serial-terminal applications.
4. Launch AM Studio and select/scan the board's COM port.
5. The current app/firmware protocol uses a `P` handshake and expects `AM_STUDIO_READY`.
6. Choose a local audio file, Windows loopback, or microphone source.

If the UI shows **“未连接 · 预览”**, the interface preview is available but the ESP32 is not connected. Check the COM port, serial-port ownership, firmware version, and `studio.log`.

## Hardware

See [docs/HARDWARE.md](docs/HARDWARE.md) for the pin map and limitations.

| Function | Pin / setting |
|---|---|
| RF carrier output | GPIO4 |
| Onboard WS2812 RGB LED | GPIO8 |
| Serial baud rate | 921600 |
| Audio sample rate | 10,000 samples/s |
| Audio format | Mono unsigned 8-bit PCM, centered at 127 |
| Carrier tuning range | 550–1600 kHz |

The repository does not provide a complete RF output-stage, matching-network, antenna, or enclosure design. Do not assume GPIO4 can directly drive an antenna or arbitrary external load.

## Build from source

Build instructions are in [docs/BUILDING.md](docs/BUILDING.md).

In short, the current Windows release build expects:
- Windows x64 build machine.
- CPython 3.14 x64 and the Python Launcher (`py -3.14`).
- Inno Setup 7.x or 6.x.
- A short ASCII-only project path is strongly recommended, for example `C:\AMStudioBuild\AM_Studio_Source`.

Run `build_release.bat` from the project root. The output installer is written to `release\AM_Studio_Setup_x64.exe`. Build outputs, local environments, and redistributable installers are intentionally excluded from Git.

## Documentation

- [Hardware and pin mapping](docs/HARDWARE.md)
- [Firmware flashing](docs/FIRMWARE_FLASHING.md)
- [Serial protocol](docs/SERIAL_PROTOCOL.md)
- [Windows release build](docs/BUILDING.md)
- [Release acceptance checklist](docs/RELEASE_CHECKLIST.md)
- [Draft v1.0.0 release notes](docs/RELEASE_NOTES_v1.0.0_DRAFT.md)
- [Contributing and bug reports](CONTRIBUTING.md)
- [License choices](docs/maintainers/LICENSE_OPTIONS.md)

## Logs and troubleshooting

The application normally stores logs and configuration under:

```text
%LOCALAPPDATA%\AM_Studio
```

Useful files:
- `studio.log` — normal application log.
- `self-test.log` — startup self-test log.
- `config.json` — user settings and window position.

If the app cannot write to the user data directory, it may fall back to an `AM_Studio_Data` directory beside the application.

Common serial issue: only one process can own the COM port at a time. Exit AM Studio before flashing firmware; close Arduino Serial Monitor before starting AM Studio.

## Safety and regulatory note

This project can generate signals in the medium-wave frequency range. It is intended for controlled educational/bench experiments only. Use it only where permitted and in compliance with applicable radio regulations. Do not use it for unauthorized broadcasting. The repository does not specify a certified transmitter, antenna system, output power, or compliance-tested RF design. Obtain qualified review before connecting external RF hardware.

## Project structure

```text
AM-Studio/
├── app/                    # Python application and WebView UI
├── audio/                  # Bundled demo audio asset
├── design/
│   └── prototypes/         # Early UI explorations
├── docs/                   # User and maintainer documentation
├── firmware/
│   └── esp32c3_am_tx/      # ESP32-C3 Arduino firmware
├── packaging/              # PyInstaller spec, Inno Setup script, installer assets
├── tests/                  # Python unit tests
├── tools/
│   ├── build/              # Build helpers and prerequisite preparation
│   └── diagnostics/        # Application self-test scripts
├── requirements.txt        # Pinned Python dependencies
├── build_release.bat       # Full Windows release build
└── compile_installer_only.bat
```

The repository root keeps only the project entry points and standard project metadata. Build helpers, packaging definitions, diagnostics, and design experiments are grouped by purpose.

## Current validation notes

- The Windows installer was successfully compiled with Inno Setup Compiler 7.1.1 in the maintainer's environment.
- The installed desktop application and serial connection were exercised on the maintainer's hardware.
- The current FFT LED visualizer update is included in the firmware source, but should not be called a stable feature until it has been compiled and tested on the target ESP32-C3 board.
- The bundled `.merged.bin` from earlier project snapshots was intentionally removed because it predates the current LED visualizer source. Publish a matching binary only after rebuilding and verifying it.

See [docs/RELEASE_CHECKLIST.md](docs/RELEASE_CHECKLIST.md) before tagging a release.
