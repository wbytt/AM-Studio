# Contributing

Thanks for taking an interest in AM Studio.

## Before opening an issue

Please include:
- Windows version and architecture.
- AM Studio version and whether it was installed from a GitHub Release or built from source.
- ESP32-C3 board/module variant.
- Arduino-ESP32 core version and relevant board-menu settings.
- USB-UART bridge name and the COM port shown in Device Manager.
- Exact steps to reproduce the issue.
- Relevant, redacted application log excerpts.

For serial problems, make sure AM Studio and Arduino Serial Monitor are not open at the same time. The COM port is normally exclusive.

## Privacy

Do not upload private audio, personal files, `config.json`, access tokens, passwords, or unredacted system information. Review logs before attaching them.

## Pull requests

- Keep changes focused.
- Preserve the timing-critical 10 kHz sample ISR. Do not add FFT, floating-point DSP, dynamic allocation, or LED I/O to that ISR.
- Add or update tests for Python-side behavior where practical.
- Document firmware changes and note the exact Arduino-ESP32 core version used for validation.
- Do not commit build outputs, installers, virtual environments, or stale firmware binaries.
