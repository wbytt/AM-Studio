@echo off
setlocal
chcp 65001 >nul
title AM Studio System Check

powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Check_PC.ps1" -NoPause
set "CHECK_EXIT=%ERRORLEVEL%"

if "%CHECK_EXIT%"=="0" (
    echo.
    echo [PASS] AM Studio is ready.
) else (
    echo.
    echo [FAIL] AM Studio check failed. See details above.
)

pause
exit /b %CHECK_EXIT%
