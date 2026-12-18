@echo off
setlocal EnableExtensions DisableDelayedExpansion
cd /d "%~dp0"
title Compile AM Studio Installer

echo ==============================================
echo       AM STUDIO INSTALLER COMPILATION
echo ==============================================
echo.

if not exist "%~dp0dist\AM_Studio\AM_Studio.exe" (
    echo [FAIL] The ONEDIR application was not found.
    echo Run build_release.bat first.
    goto fail
)

if not exist "%~dp0redist\WebView2Bootstrapper.exe" (
    echo [FAIL] WebView2 bootstrapper was not found in redist.
    echo Run build_release.bat first.
    goto fail
)

if not exist "%~dp0redist\VC_redist.x64.exe" (
    echo [FAIL] VC++ Redistributable was not found in redist.
    echo Run build_release.bat first.
    goto fail
)

echo [INFO] Searching for Inno Setup Compiler 7 or 6...
set "ISCC_FILE=%TEMP%\amstudio_iscc_path_%RANDOM%.txt"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\build\Find_Inno_Setup.ps1" > "%ISCC_FILE%"
if errorlevel 1 (
    del "%ISCC_FILE%" >nul 2>nul
    echo [FAIL] Inno Setup Compiler was not found.
    echo [INFO] This script supports Inno Setup 7.x and 6.x.
    echo [INFO] Check that Inno Setup Compiler is installed on this build PC.
    echo [INFO] Official download: https://jrsoftware.org/isinfo.php
    goto fail
)

set /p "ISCC="<"%ISCC_FILE%"
del "%ISCC_FILE%" >nul 2>nul

if not defined ISCC (
    echo [FAIL] Compiler path discovery returned an empty result.
    goto fail
)

if not exist "%ISCC%" (
    echo [FAIL] Compiler path does not exist:
    echo "%ISCC%"
    goto fail
)

echo [PASS] Found Inno Setup compiler:
echo        "%ISCC%"
echo.
echo [INFO] Compiling the installer...
"%ISCC%" "%~dp0packaging\AM_Studio_Setup.iss"
if errorlevel 1 goto fail

if not exist "%~dp0release\AM_Studio_Setup_x64.exe" (
    echo [FAIL] Installer output was not found after compilation.
    goto fail
)

echo.
echo ==============================================
echo [PASS] Installer created:
echo        "%~dp0release\AM_Studio_Setup_x64.exe"
echo ==============================================
pause
exit /b 0

:fail
echo.
echo [FAIL] Installer compilation stopped.
pause
exit /b 1
