# Hardware notes

## Target board

The firmware is written for an ESP32-C3 target, used in this project with an ESP32-C3-MINI-1 development board/module. The Arduino sketch has a compile-time guard for `CONFIG_IDF_TARGET_ESP32C3`.

## Pin map

| Function | GPIO | Notes |
|---|---:|---|
| AM carrier PWM output | GPIO4 | LEDC output configured by the firmware |
| Onboard WS2812 RGB indicator | GPIO8 | Updated by the main loop |

The firmware uses GPIO4 for the carrier-generation path and GPIO8 for the onboard addressable RGB LED. This repository does not include a complete RF output-stage schematic, matching network, antenna design, or certified power stage. GPIO4 is a logic-level MCU output; do not assume it can directly drive an antenna or arbitrary RF load.

## USB serial

- Serial baud rate: `921600`.
- Use a USB cable that supports data, not charge-only.
- The actual COM number can change after unplug/replug.
- The USB-UART bridge may require a driver appropriate to the board's chip (for example CH340/CH341, CH343, or CP210x). Identify the actual bridge before installing a driver.
- Only one application can normally own the COM port at a time. Exit AM Studio before flashing firmware; close Arduino Serial Monitor before opening AM Studio.

## Audio format

The PC sends mono unsigned 8-bit PCM at 10,000 samples per second. The midpoint is 127. The value `0xFF` is reserved as a serial command-frame marker, so the audio conversion path emits sample values in the `0..254` range.

## Carrier controls

The firmware accepts a nominal carrier tuning range of 550–1600 kHz. The default source values are 1000 kHz and 90% modulation depth, with a built-in 1 kHz test tone. The firmware reports the requested/actual LEDC frequency and selected resolution over serial. The reported LEDC configuration is not a substitute for RF measurement with suitable test equipment.

## RGB visualizer

The current sketch analyzes the incoming PCM stream in 512-sample frames at 10 kHz, with a Hann window and 50% overlap. It uses four broad voice-oriented bands, adaptive gain/noise-floor logic, spectral flux for short transients, and smoothing. The result is mapped to one RGB LED; it cannot show a full spectrum.

The LED spectrum path is best evaluated while PC audio is being streamed. The firmware's built-in test-tone mode uses a simpler warm activity indicator rather than the four-band spectrum mapping.

## Safety and regulatory constraints

The firmware can generate signals in the medium-wave range. Use only for controlled experiments where permitted by applicable local rules. Do not use the project for unauthorized broadcasting. No certified RF output stage, antenna system, output-power specification, or regulatory compliance claim is provided here.
