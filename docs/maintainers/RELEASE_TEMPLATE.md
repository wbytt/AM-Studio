# AM Studio vX.Y.Z — draft release notes

> Draft only. Review the release checklist and replace this draft with verified results before publishing.

## Included

- Windows 10/11 x64 desktop application installer.
- WebView-based UI with tray controls and F9 hide/show.
- WAV/MP3 playback and Windows audio capture sources.
- ESP32-C3 USB serial control and 10 kHz mono audio streaming.
- Firmware carrier control and onboard RGB indicator.
- Current firmware source includes a 512-point FFT-based RGB visualizer update.

## Requirements

- Windows 10/11 x64.
- .NET Framework 4.8 or later.
- Microsoft Edge WebView2 Runtime.
- ESP32-C3 firmware flashed separately.
- Appropriate USB-UART driver for the board's bridge chip, if required.

If WebView2 Runtime is missing, the installer uses Microsoft's Evergreen Bootstrapper and may need internet access. Offline users should install the Evergreen Standalone Runtime (x64) first.

## Before calling this stable

The latest FFT visualizer source must be compiled and verified on the target ESP32-C3. Complete the clean-machine installation, serial, audio, RF, and LED checks in `docs/RELEASE_CHECKLIST.md`.

## Known limitations

- The RGB visualizer drives a single onboard RGB LED; it is a compact timbre/activity cue, not a multi-band strip display.
- The application does not flash firmware automatically.
- The installer is not code-signed.
- The WebView2 Bootstrapper requires network access if the Evergreen Runtime is not already installed.
- No certified RF output stage, antenna design, output-power rating, or regulatory compliance certification is included.
