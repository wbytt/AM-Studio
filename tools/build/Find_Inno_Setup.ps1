$ErrorActionPreference = 'SilentlyContinue'

$candidates = New-Object System.Collections.Generic.List[string]

function Add-Candidate([string]$Path) {
    if (-not [string]::IsNullOrWhiteSpace($Path)) {
        $expanded = [Environment]::ExpandEnvironmentVariables($Path.Trim().Trim('"'))
        if (Test-Path -LiteralPath $expanded -PathType Leaf) {
            if (-not $candidates.Contains($expanded)) {
                $candidates.Add($expanded)
            }
        }
    }
}

# Standard install locations. Inno Setup 7 uses "Inno Setup 7", not "Inno Setup 6".
$programRoots = @(
    ${env:ProgramFiles(x86)},
    $env:ProgramFiles,
    $env:LOCALAPPDATA
) | Where-Object { -not [string]::IsNullOrWhiteSpace($_) }

foreach ($root in $programRoots) {
    Add-Candidate (Join-Path $root 'Inno Setup 7\ISCC.exe')
    Add-Candidate (Join-Path $root 'Inno Setup 6\ISCC.exe')
    Add-Candidate (Join-Path $root 'Programs\Inno Setup 7\ISCC.exe')
    Add-Candidate (Join-Path $root 'Programs\Inno Setup 6\ISCC.exe')
}

# App Paths registry entries, if the installer registered one.
$registryKeys = @(
    'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\ISCC.exe',
    'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\App Paths\ISCC.exe',
    'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\ISCC.exe'
)

foreach ($key in $registryKeys) {
    $item = Get-Item -LiteralPath $key
    if ($null -ne $item) {
        Add-Candidate $item.GetValue('')
        Add-Candidate $item.GetValue('Path')
    }
}

# Uninstall registry entries can expose the installation directory.
$uninstallRoots = @(
    'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall',
    'HKLM:\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall',
    'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall'
)

foreach ($root in $uninstallRoots) {
    if (Test-Path -LiteralPath $root) {
        Get-ChildItem -LiteralPath $root | ForEach-Object {
            $entry = Get-ItemProperty -LiteralPath $_.PSPath
            if ($entry.DisplayName -like 'Inno Setup*') {
                if ($entry.InstallLocation) {
                    Add-Candidate (Join-Path $entry.InstallLocation 'ISCC.exe')
                }
                if ($entry.DisplayIcon) {
                    $iconPath = ($entry.DisplayIcon -replace ',\s*-?\d+$', '').Trim('"')
                    Add-Candidate $iconPath
                }
            }
        }
    }
}

# Finally, honor an explicit PATH entry.
$command = Get-Command 'ISCC.exe' -CommandType Application
if ($null -ne $command) {
    Add-Candidate $command.Source
}

if ($candidates.Count -gt 0) {
    # Only emit the executable path, so the calling BAT file can capture it.
    [Console]::Out.WriteLine($candidates[0])
    exit 0
}

exit 1
