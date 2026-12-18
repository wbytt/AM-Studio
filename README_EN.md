# AM Studio

AM Studio is a Windows desktop application plus ESP32-C3 firmware for controlled audio-driven AM experiments. The desktop application sends 10 kHz mono PCM audio and control frames to an ESP32-C3 over USB serial. The firmware generates the carrier and drives an onboard WS2812 RGB indicator.

- Windows 10/11 x64 application
- Local WAV/MP3, Windows loopback, and microphone sources
- ESP32-C3 serial link at 921600 baud
- GPIO4 carrier output; GPIO8 onboard RGB LED
- 550–1600 kHz nominal carrier tuning range
- Current firmware source includes an experimental 512-point FFT-based single-pixel visualizer

**Status:** experimental. The Windows installer has been built and the application has been exercised on the maintainer's machine. The latest FFT LED visualizer still requires target-board compile/flash validation before it should be described as stable.

**License:** no license has been selected yet. See [LICENSE_OPTIONS.md](docs/maintainers/LICENSE_OPTIONS.md). Until a license is added, reuse and redistribution are not granted.

## Quick start

1. Download `AM_Studio_Setup_x64.exe` from the latest GitHub Release.
2. Install on Windows 10/11 x64. .NET Framework 4.8+ is required. If WebView2 Runtime is absent, the bundled Microsoft Evergreen Bootstrapper may need internet access. The installer checks/installs the Microsoft Visual C++ x64 runtime.
3. Flash the ESP32-C3 firmware separately using [the firmware guide](docs/FIRMWARE_FLASHING.md).
4. Close Arduino Serial Monitor and other serial tools, connect the board, and launch AM Studio.
5. Select the current COM port. The app expects the `P` handshake response `AM_STUDIO_READY`.
6. Choose an audio source.

End users do not need Python, PyInstaller, or Inno Setup.

## Documentation

- [Hardware](docs/HARDWARE.md)
- [Firmware flashing](docs/FIRMWARE_FLASHING.md)
- [Serial protocol](docs/SERIAL_PROTOCOL.md)
- [Windows build](docs/BUILDING.md)
- [Release checklist](docs/RELEASE_CHECKLIST.md)
- [Contributing](CONTRIBUTING.md)
- [License choices](docs/maintainers/LICENSE_OPTIONS.md)

## Safety

The firmware can generate signals in the medium-wave frequency range. Use only for controlled experiments where permitted by local regulations. This repository does not provide a certified RF output stage, antenna design, or compliance-tested transmitter.

## Build

Use Windows x64, CPython 3.14 x64, and Inno Setup 7.x or 6.x. Keep the project in a short ASCII-only path such as `C:\AMStudioBuild\AM_Studio_Source`, then run `build_release.bat`. See [docs/BUILDING.md](docs/BUILDING.md).

## Repository layout

- `app/`: desktop application and WebView UI
- `firmware/`: ESP32-C3 Arduino firmware
- `audio/`: bundled demo audio
- `packaging/`: PyInstaller and Inno Setup definitions/assets
- `tools/`: build helpers and diagnostics
- `docs/`: hardware, flashing, build, and release documentation
- `tests/`: Python tests
