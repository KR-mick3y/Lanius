# Lanius installer for Windows.
#
#   irm https://lanius.app/install.ps1 | iex
#
# Nightly build:
#   $env:LANIUS_CHANNEL = 'nightly'; irm https://lanius.app/install.ps1 | iex
#
# Installs the per-user NSIS setup silently. That is the same installer the
# in-app updater uses, so later updates happen inside Lanius.
#
# Everything runs from the call on the last line, so a download cut short
# never executes half a script.

function Install-Lanius {
    [CmdletBinding()]
    param(
        [ValidateSet('stable', 'nightly')]
        [string]$Channel = 'stable'
    )

    $ErrorActionPreference = 'Stop'
    # Windows PowerShell 5.1 renders progress so slowly that it dominates
    # the download time, and may default to TLS 1.0.
    $ProgressPreference = 'SilentlyContinue'
    [Net.ServicePointManager]::SecurityProtocol =
        [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

    $repo = 'mirusu400/Lanius'
    $platform = 'windows-x86_64-nsis'

    function Write-Step($Text) { Write-Host '==> ' -ForegroundColor Cyan -NoNewline; Write-Host $Text }
    function Write-Ok($Text) { Write-Host ' OK ' -ForegroundColor Green -NoNewline; Write-Host $Text }
    function Write-Warn($Text) { Write-Host ' !  ' -ForegroundColor Yellow -NoNewline; Write-Host $Text }

    if (-not [Environment]::Is64BitOperatingSystem) {
        throw 'Lanius needs 64-bit Windows.'
    }

    if ($Channel -eq 'nightly') {
        $release = "https://github.com/$repo/releases/download/nightly"
    } else {
        $release = "https://github.com/$repo/releases/latest/download"
    }

    Write-Host ''
    Write-Host '  Lanius' -NoNewline
    Write-Host " installer - $platform - $Channel" -ForegroundColor DarkGray
    Write-Host ''

    $tmp = Join-Path ([IO.Path]::GetTempPath()) ("lanius-" + [Guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $tmp | Out-Null
    try {
        Write-Step "Looking up the latest $Channel release"
        # Release assets come back as application/octet-stream, which
        # Invoke-RestMethod would not parse, so read the file as JSON.
        $manifestPath = Join-Path $tmp 'latest.json'
        Invoke-WebRequest -UseBasicParsing -Uri "$release/latest.json" -OutFile $manifestPath
        $manifest = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
        $entry = $manifest.platforms.$platform
        if (-not $entry -or -not $entry.url) {
            throw "The $Channel release has no build for $platform."
        }
        $url = [string]$entry.url
        $name = $url.Substring($url.LastIndexOf('/') + 1)
        Write-Ok "Lanius $($manifest.version) ($name)"

        Write-Step 'Downloading'
        $setup = Join-Path $tmp $name
        Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $setup

        $sums = Join-Path $tmp 'SHA256SUMS'
        $sumsUrl = $url.Substring(0, $url.LastIndexOf('/')) + '/SHA256SUMS'
        $haveSums = $true
        try {
            Invoke-WebRequest -UseBasicParsing -Uri $sumsUrl -OutFile $sums
        } catch {
            $haveSums = $false
            Write-Warn 'This release publishes no SHA256SUMS; skipping the checksum check'
        }
        if ($haveSums) {
            $expected = $null
            foreach ($line in Get-Content -LiteralPath $sums) {
                $parts = $line -split '\s+', 2
                if ($parts.Count -eq 2 -and $parts[1].TrimStart('*') -eq $name) {
                    $expected = $parts[0].ToLowerInvariant()
                    break
                }
            }
            if (-not $expected) { throw "SHA256SUMS does not list $name." }
            $actual = (Get-FileHash -Algorithm SHA256 -LiteralPath $setup).Hash.ToLowerInvariant()
            if ($actual -ne $expected) {
                throw "Checksum mismatch for $name (expected $expected, got $actual)."
            }
            Write-Ok 'Checksum verified'
        }

        if (Get-Process -Name 'lanius' -ErrorAction SilentlyContinue) {
            Write-Warn 'Lanius is running; the installer will ask it to close'
        }

        Write-Step 'Installing'
        $process = Start-Process -FilePath $setup -ArgumentList '/S' -Wait -PassThru
        if ($process.ExitCode -ne 0) {
            throw "The installer exited with code $($process.ExitCode)."
        }
        Write-Ok 'Installed'

        Write-Host ''
        Write-Host "  Lanius $($manifest.version) is ready." -ForegroundColor Green -NoNewline
        Write-Host ' Start it from the Start menu.'
        Write-Host '  Updates install from inside the app.' -ForegroundColor DarkGray
        Write-Host ''
    } finally {
        Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue
    }
}

$laniusChannel = if ($env:LANIUS_CHANNEL) { $env:LANIUS_CHANNEL } else { 'stable' }
Install-Lanius -Channel $laniusChannel
