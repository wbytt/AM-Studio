@echo off
setlocal EnableExtensions DisableDelayedExpansion
cd /d "%~dp0"
title Build AM Studio Release Installer

echo ==============================================
echo       AM STUDIO RELEASE BUILD
echo ==============================================
echo.

echo [1/7] Checking build path...
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\build\Check_Build_Path.ps1" -Path "%CD%"
if errorlevel 1 goto fail

if not exist ".amenv\Scripts\python.exe" (
    echo.
    echo [2/7] Creating Python 3.14 x64 virtual environment...
    py -3.14 -m venv ".amenv"
    if errorlevel 1 goto fail
) else (
    echo [2/7] Using existing .amenv environment...
)

set "PY=%~dp0.amenv\Scripts\python.exe"
if not exist "%PY%" (
    echo [FAIL] Python environment was not found.
    goto fail
)

"%PY%" -c "import struct,sys; print('[INFO] Build Python:', sys.version); print('[INFO] Architecture:', struct.calcsize('P')*8, 'bit'); assert struct.calcsize('P') == 8"
if errorlevel 1 (
    echo [FAIL] A 64-bit Python 3.14 environment is required.
    goto fail
)

echo.
echo [3/7] Installing pinned dependencies...
"%PY%" -m pip install --no-cache-dir -r "%~dp0requirements.txt"
if errorlevel 1 goto fail

echo.
echo [4/7] Preparing generated assets...
"%PY%" "%~dp0tools\build\make_assets.py"
if errorlevel 1 goto fail

echo.
echo [5/7] Running syntax checks and unit tests...
"%PY%" -m compileall -q "%~dp0app" "%~dp0tests"
if errorlevel 1 goto fail
"%PY%" -m unittest discover -s "%~dp0tests"
if errorlevel 1 goto fail

echo.
echo [INFO] Removing only the previous AM_Studio release build folders...
if exist "%~dp0dist\AM_Studio" rmdir /s /q "%~dp0dist\AM_Studio"
if exist "%~dp0build\AM_Studio_Release" rmdir /s /q "%~dp0build\AM_Studio_Release"

echo.
echo [6/7] Building production ONEDIR application...
"%PY%" -m PyInstaller --noconfirm --clean "%~dp0packaging\AM_Studio_Release.spec"
if errorlevel 1 goto fail
if not exist "%~dp0dist\AM_Studio\AM_Studio.exe" (
    echo [FAIL] Expected ONEDIR executable was not generated.
    goto fail
)

echo.
echo [INFO] Running release self-test before installer creation...
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\diagnostics\Check_PC.ps1" -AppDir "%~dp0dist\AM_Studio" -NoPause
if errorlevel 1 (
    echo [FAIL] Release self-test did not pass. Installer will NOT be built.
    goto fail
)

echo.
echo [7/7] Preparing Microsoft prerequisites...
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\build\Prepare_Redist.ps1" -OutputDir "%~dp0redist"
if errorlevel 1 goto fail

echo.
echo [INFO] Compiling installer using Inno Setup 7.x or 6.x...
call "%~dp0compile_installer_only.bat"
if errorlevel 1 goto fail

echo.
echo ==============================================
echo [PASS] Release build and installer compilation completed.
echo ==============================================
pause
exit /b 0

:fail
echo.
echo ==============================================
echo [FAIL] Release build stopped.
echo Review the first error above.
echo ==============================================
pause
exit /b 1
