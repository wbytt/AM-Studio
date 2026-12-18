param(
    [Parameter(Mandatory = $true)]
    [string]$Path
)

$ErrorActionPreference = 'Stop'

try {
    $candidate = $Path.Trim().Trim('"')
    if ([string]::IsNullOrWhiteSpace($candidate)) {
        throw 'The build path argument is empty.'
    }

    $full = [System.IO.Path]::GetFullPath($candidate)
}
catch {
    Write-Host '[FAIL] Could not parse the build path.'
    Write-Host ("[INFO] Received value: <{0}>" -f $Path)
    Write-Host ("[INFO] Reason: {0}" -f $_.Exception.Message)
    exit 2
}

Write-Host ("[INFO] Build root: " + $full)

if ($full -match '[^\x00-\x7F]') {
    Write-Host '[FAIL] The build path contains non-ASCII characters.'
    Write-Host 'Use a path such as C:\AMStudioBuild\AM_Studio_Source'
    exit 3
}

Write-Host '[PASS] Build path is ASCII-only.'
exit 0
