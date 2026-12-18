# Release acceptance checklist

Complete this checklist before publishing a stable tag or calling a build production-ready.

## Source and versioning
- [ ] Review `git diff` and confirm no secrets, private audio, logs, or local configuration are included.
- [ ] Confirm the current firmware `.ino` matches the intended release.
- [ ] Confirm `packaging/AM_Studio_Setup.iss` version and release tag agree.
- [ ] Verify that the MIT notice is included in the source and installer.
- [ ] Confirm third-party assets and dependencies have compatible terms.

## Build
- [ ] Build from a clean ASCII-only path on Windows x64.
- [ ] Confirm `requirements.txt` installs successfully.
- [ ] Confirm unit tests pass.
- [ ] Confirm PyInstaller ONEDIR build completes.
- [ ] Confirm `tools/diagnostics/Check_PC.ps1` reports `APP PASS`.
- [ ] Confirm Inno Setup produces `release\AM_Studio_Setup_x64.exe`.
- [ ] Record the Python, PyInstaller, Inno Setup, and Arduino-ESP32 versions used.

## Clean-machine installation
- [ ] Install on a separate Windows 10/11 x64 machine.
- [ ] Verify installation without Python or Inno Setup installed.
- [ ] Verify WebView2 present and missing-runtime paths.
- [ ] Verify .NET Framework 4.8+ and VC++ runtime handling.
- [ ] Verify launch, tray, F9, and user-data/log paths.
- [ ] Verify uninstall behavior, including user-added audio files.

## Hardware and runtime
- [ ] Flash the exact firmware source included in the release.
- [ ] Verify the `P` handshake and COM reconnection after unplug/replug.
- [ ] Verify local WAV/MP3 playback.
- [ ] Verify Windows loopback and microphone capture with permissions enabled.
- [ ] Verify RF tuning and modulation-depth controls using suitable test equipment.
- [ ] Verify buffer underrun/overrun counters under sustained audio.
- [ ] Verify the RGB visualizer with silence, speech, music, and transients.
- [ ] Confirm the LED update does not disturb the 10 kHz RF sample timing.
- [ ] Confirm stop/mute behavior and safe power-down procedure.

## Release publication
- [ ] Create a tag matching the installer version. Use the [release template](maintainers/RELEASE_TEMPLATE.md).
- [ ] Upload `AM_Studio_Setup_x64.exe` to GitHub Releases.
- [ ] Attach a firmware binary only if it was rebuilt from the same source revision and tested.
- [ ] Include known limitations and installation prerequisites in the release notes.
