param(
    [string]$AppDir = $PSScriptRoot,
    [switch]$NoPause
)

$ErrorActionPreference = 'Stop'
$AppDir = [System.IO.Path]::GetFullPath($AppDir)
$Exe = Join-Path $AppDir 'AM_Studio.exe'
$UserLog = Join-Path $env:LOCALAPPDATA 'AM_Studio\self-test.log'
$FallbackLog = Join-Path $AppDir 'AM_Studio_Data\self-test.log'
$StartTime = Get-Date

Write-Host ""
Write-Host "=============================================="
Write-Host "       AM STUDIO RELEASE SELF-TEST"
Write-Host "=============================================="
Write-Host ("[INFO] App directory: " + $AppDir)

if (-not (Test-Path -LiteralPath $Exe)) {
    Write-Host "[FAIL] AM_Studio.exe was not found."
    Write-Host ("       " + $Exe)
    if (-not $NoPause) { Read-Host 'Press Enter to close' }
    exit 2
}

foreach ($log in @($UserLog, $FallbackLog)) {
    if (Test-Path -LiteralPath $log) {
        try {
            Remove-Item -LiteralPath $log -Force -ErrorAction Stop
        } catch {
            Write-Host ("[FAIL] Could not remove old self-test log: " + $log)
            Write-Host $_.Exception.Message
            if (-not $NoPause) { Read-Host 'Press Enter to close' }
            exit 3
        }
    }
}

Write-Host "[INFO] Starting AM_Studio.exe --self-test..."
try {
    $process = Start-Process `
        -FilePath $Exe `
        -ArgumentList '--self-test' `
        -WorkingDirectory $AppDir `
        -WindowStyle Hidden `
        -Wait `
        -PassThru
    $ExitCode = $process.ExitCode
} catch {
    Write-Host "[FAIL] Could not start the application."
    Write-Host $_.Exception.Message
    if (-not $NoPause) { Read-Host 'Press Enter to close' }
    exit 4
}

Write-Host ("[INFO] Application exit code: " + $ExitCode)
Write-Host ""
Write-Host "================ SELF-TEST LOGS ================"

$logs = @()
foreach ($candidate in @($UserLog, $FallbackLog)) {
    if (Test-Path -LiteralPath $candidate) {
        $item = Get-Item -LiteralPath $candidate
        if ($item.LastWriteTime -ge $StartTime.AddSeconds(-2)) {
            $logs += $candidate
        } else {
            Write-Host ("[WARN] Log exists but is not fresh: " + $candidate)
        }
    }
}

if ($logs.Count -eq 0) {
    Write-Host "[FAIL] No fresh self-test log was found."
    Write-Host ("[INFO] Checked: " + $UserLog)
    Write-Host ("[INFO] Checked: " + $FallbackLog)
    Write-Host ("[INFO] Exit code: " + $ExitCode)
    if (-not $NoPause) { Read-Host 'Press Enter to close' }
    exit 5
}

$allText = ''
foreach ($log in $logs) {
    Write-Host ""
    Write-Host ("[INFO] Log: " + $log)
    $content = Get-Content -LiteralPath $log -Encoding UTF8
    $content | ForEach-Object { Write-Host $_ }
    $allText += "`n" + ($content -join "`n")
}

$hasPass = $allText -match '(?m)^.*\bAPP PASS\b.*$'
$hasFail = $allText -match '(?m)^.*\bAPP FAIL\b.*$'

Write-Host ""
Write-Host "=============================================="
if ($ExitCode -eq 0 -and $hasPass -and -not $hasFail) {
    Write-Host "[PASS] AM STUDIO SELF-TEST PASSED"
    $result = 0
} else {
    Write-Host "[FAIL] AM STUDIO SELF-TEST FAILED"
    Write-Host ("[INFO] Exit code: " + $ExitCode)
    Write-Host ("[INFO] APP PASS present: " + $hasPass)
    Write-Host ("[INFO] APP FAIL present: " + $hasFail)
    $result = 6
}
Write-Host "=============================================="

if (-not $NoPause) { Read-Host 'Press Enter to close' }
exit $result
