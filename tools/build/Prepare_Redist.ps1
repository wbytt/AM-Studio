param(
    [string]$OutputDir = (Join-Path $PSScriptRoot 'redist')
)

$ErrorActionPreference = 'Stop'
Import-Module Microsoft.PowerShell.Security -ErrorAction Stop
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

New-Item -ItemType Directory -Force -Path $OutputDir | Out-Null

$downloads = @(
    @{
        Name = 'WebView2Bootstrapper.exe'
        Url  = 'https://go.microsoft.com/fwlink/p/?LinkId=2124703'
    },
    @{
        Name = 'VC_redist.x64.exe'
        Url  = 'https://aka.ms/vc14/vc_redist.x64.exe'
    }
)

foreach ($item in $downloads) {
    $destination = Join-Path $OutputDir $item.Name
    Write-Host ""
    Write-Host ("[INFO] Downloading {0}" -f $item.Name)
    Write-Host ("       {0}" -f $item.Url)

    Invoke-WebRequest -Uri $item.Url -OutFile $destination -UseBasicParsing

    if (-not (Test-Path -LiteralPath $destination)) {
        throw ("Download did not create: " + $destination)
    }

    $signature = Get-AuthenticodeSignature -LiteralPath $destination
    if ($signature.Status -ne 'Valid') {
        throw ("Authenticode signature is not valid for {0}: {1}" -f $item.Name, $signature.Status)
    }

    if ($null -eq $signature.SignerCertificate -or
        $signature.SignerCertificate.Subject -notmatch 'CN=Microsoft Corporation') {
        throw ("The downloaded file is not signed by Microsoft Corporation: " + $item.Name)
    }

    Write-Host ("[PASS] Authenticode signature valid: {0}" -f $signature.SignerCertificate.Subject)
    Write-Host ("[PASS] Saved: {0}" -f $destination)
}

Write-Host ""
Write-Host "[PASS] Microsoft prerequisite installers are ready."
exit 0
