# Build the Windows installer

This document is for maintainers. End users should download `AM_Studio_Setup_x64.exe` from GitHub Releases and do not need Python, PyInstaller, or Inno Setup.

## Build machine

- Windows 10/11 x64.
- CPython 3.14 x64 available through the Python Launcher (`py -3.14`).
- Inno Setup 7.x or 6.x. The compiler-discovery helper checks both; the maintainer's successful installer compile used Inno Setup 7.1.1.
- Internet access for installing Python packages and downloading Microsoft redistributable installers during a full build.

Use a short ASCII-only project path, for example:

```text
C:\AMStudioBuild\AM_Studio_Source
```

This is recommended because this project previously encountered a Python.NET/.NET assembly-load failure from a non-ASCII path.

## Full build

From the project root, run:

```bat
build_release.bat
```

The root-level script uses the configuration in `packaging/` and helper scripts in `tools/`.

The script:
1. Checks the build path.
2. Creates or reuses `.amenv`.
3. Installs the pinned packages in `requirements.txt`.
4. Regenerates the demo audio and `packaging/studio.ico` assets.
5. Runs Python syntax compilation and unit tests.
6. Builds the PyInstaller ONEDIR application.
7. Runs the application self-test.
8. Downloads the WebView2 Bootstrapper and VC++ x64 Redistributable, validating Microsoft Authenticode signatures.
9. Calls Inno Setup to create the installer.

Expected output:

```text
release\AM_Studio_Setup_x64.exe
```

## Recompile only the installer

If `dist\AM_Studio\AM_Studio.exe` and the two installers in `redist\` already exist, run:

```bat
compile_installer_only.bat
```

This skips Python dependency installation and PyInstaller rebuild, and only invokes Inno Setup.

## Target-machine prerequisites

The installer includes the WebView2 Bootstrapper and VC++ x64 Redistributable installer. If WebView2 Runtime is missing, the Bootstrapper may need internet access to download the Evergreen Runtime. For offline deployment, install Microsoft's Evergreen Standalone Runtime (x64) first.

.NET Framework 4.8 or later is checked by the installer and must already be present. The installer does not bundle the .NET Framework installer.

USB-UART drivers are not blindly installed. Install the driver appropriate to the bridge chip on the target board if Windows does not enumerate a COM port.

## Build output and source control

The `.gitignore` excludes `.amenv`, `build`, `dist`, `redist`, `release`, generated installers, logs, and local runtime data. Keep these out of source commits. Upload the finished installer as a GitHub Release asset instead.
