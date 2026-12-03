# Lanius installer for Windows.
#
#   irm https://lanius.app/install.ps1 | iex
#
# Nightly build:
#   $env:LANIUS_CHANNEL = 'nightly'; irm https://lanius.app/install.ps1 | iex
# Reinstall even when the installed version is current or newer:
#   $env:LANIUS_FORCE = '1'; irm https://lanius.app/install.ps1 | iex
#
# Installs the per-user NSIS setup silently. That is the same installer the
# in-app updater uses, so later updates happen inside Lanius. Run it again
# to update an existing install.
#
# Keep this file ASCII: Windows PowerShell 5.1 may decode a download
# without a charset as Latin-1, so the banner is built from code points.
#
# Everything runs from the call on the last line, so a download cut short
# never executes half a script.

function Install-Lanius {
    [CmdletBinding()]
    param(
        [ValidateSet('stable', 'nightly')]
        [string]$Channel = 'stable',
        [switch]$Force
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

    # Keep the half-block shrike and wordmark in sync with install.sh.
    function Write-Banner {
        $glyphs = @{
            '#' = [char]0x2588; '=' = [char]0x2550; '|' = [char]0x2551
            'F' = [char]0x2554; '7' = [char]0x2557; 'L' = [char]0x255A; 'J' = [char]0x255D
        }
        $rows = @(
            '##7      #####7 ###7   ##7##7##7   ##7#######7',
            '##|     ##F==##7####7  ##|##|##|   ##|##F====J',
            '##|     #######|##F##7 ##|##|##|   ##|#######7',
            '##|     ##F==##|##|L##7##|##|##|   ##|L====##|',
            '#######7##|  ##|##| L####|##|L######FJ#######|',
            'L======JL=J  L=JL=J  L===JL=J L=====J L======J'
        )
        $shades = 'Cyan', 'Cyan', 'DarkCyan', 'DarkCyan', 'Blue', 'Blue'
        $tagline = 'Local web security testing proxy - https://lanius.app'
        $width = 0
        if (-not [Console]::IsOutputRedirected) {
            try { $width = $Host.UI.RawUI.WindowSize.Width } catch { $width = 0 }
        }

        Write-Host ''
        if ($width -lt 60) {
            Write-Host '  Lanius - local web security testing proxy'
            Write-Host ''
            return
        }

        $wordmark = foreach ($row in $rows) {
            -join ($row.ToCharArray() | ForEach-Object {
                $key = [string]$_
                if ($glyphs.ContainsKey($key)) { $glyphs[$key] } else { $_ }
            })
        }
        $useColor = -not (Test-Path Env:NO_COLOR) -and $env:TERM -ne 'dumb'
        $drawBird = $useColor -and $width -ge (2 + 22 + 3 + $tagline.Length)
        $lineCount = $wordmark.Count + 2
        $offset = 0
        if ($drawBird) {
            $useAnsi = $Host.UI.SupportsVirtualTerminal
            $pixels = @(
                '......................'
                '.......nnnmnn.........'
                '.....mnmmgggggg.......'
                '...edccabbceeeeeg.....'
                '..bbbbbaaaaadfeee.....'
                '....ccddbaaaaceede....'
                '......nooncaaaeede....'
                '......noooomcddeege...'
                '......noooongeeeeee...'
                '......noonnmggeeeed...'
                '......nmmggmgggfeeef..'
                '.....nnmmggggggggee...'
                '.....nnngggggefgggnm..'
                '....hnmggeeeeefggggn..'
                '....hngggfeeeeeggggn..'
                '....dnggggeeeeegggnnf.'
                '...fhoggggeeeeeeggnnd.'
                '...dfonnmgggeegggnonc.'
                '...ddooongmgfgggnoodc.'
                '...fbmooooonmnnnoogad.'
                '...ncacnooonoooooeab..'
                '...ndaaaccccnnmdbaad..'
                '...ngbabbbabaaaaaaaf..'
                '...nndabbbccabbaabck..'
                '...nombabbbbbabaacd...'
                '...nondbaabcbbbabcf...'
                '...nooncenoeababcdf...'
                '...nooondnnddcbclmc...'
                '....oooomcdmolbdmd....'
                '....nooooccdcccld.....'
                '.....oooiccdcddd......'
                '.....noodcdhdcac......'
                '.....egmegnjccc.......'
                '.....bbbcdncd.........'
                '.....bbbaclc..........'
                '....cbbbaed...........'
                '....bbbbak............'
                '....bbbab.............'
                '...cbbbaf.............'
                '...bbbaco.............'
            )
            $rgb = @{
                a = '8;4;11'; b = '32;18;29'; c = '62;44;50'
                d = '93;80;90'; e = '102;105;135'; f = '116;113;134'
                g = '122;124;150'; h = '128;127;128'; i = '129;129;127'
                j = '129;129;129'; k = '129;129;137'; l = '130;131;143'
                m = '136;136;146'; n = '157;158;182'; o = '210;214;233'
            }
            $upper = [char]0x2580
            $lower = [char]0x2584
            $esc = [char]27
            $lineCount = $pixels.Count / 2
            $offset = [Math]::Floor(($lineCount - $wordmark.Count - 2) / 2)
        }

        for ($i = 0; $i -lt $lineCount; $i++) {
            $line = '  '
            if ($drawBird) {
                $top = $pixels[2 * $i]
                $bottom = $pixels[2 * $i + 1]
                for ($x = 0; $x -lt $top.Length; $x++) {
                    $a = [string]$top[$x]
                    $b = [string]$bottom[$x]
                    if ($a -eq '.' -and $b -eq '.') {
                        $line += ' '
                    } elseif (-not $useAnsi) {
                        # Classic consoles still show the silhouette without ANSI.
                        if ($a -eq '.') { $line += $lower }
                        elseif ($b -eq '.') { $line += $upper }
                        else { $line += [char]0x2588 }
                    } elseif ($a -eq '.') {
                        $line += "${esc}[38;2;$($rgb[$b])m${lower}${esc}[0m"
                    } elseif ($b -eq '.') {
                        $line += "${esc}[38;2;$($rgb[$a])m${upper}${esc}[0m"
                    } else {
                        $line += "${esc}[38;2;$($rgb[$a]);48;2;$($rgb[$b])m${upper}${esc}[0m"
                    }
                }
                $line += '   '
            }
            Write-Host $line -NoNewline
            $index = $i - $offset
            if ($index -ge 0 -and $index -lt $wordmark.Count) {
                if ($useColor) { Write-Host $wordmark[$index] -ForegroundColor $shades[$index] }
                else { Write-Host $wordmark[$index] }
            } elseif ($index -eq $wordmark.Count + 1) {
                if ($useColor) { Write-Host $tagline -ForegroundColor DarkGray }
                else { Write-Host $tagline }
            } else {
                Write-Host ''
            }
        }
        Write-Host ''
    }

    # The version the per-user (NSIS) or per-machine (MSI) install
    # registered, or $null when Lanius is not installed.
    function Get-InstalledVersion {
        $roots = @(
            'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall',
            'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall',
            'HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall'
        )
        foreach ($root in $roots) {
            $entry = Get-ChildItem -LiteralPath $root -ErrorAction SilentlyContinue |
                Get-ItemProperty -ErrorAction SilentlyContinue |
                Where-Object { $_.DisplayName -eq 'Lanius' -and $_.DisplayVersion } |
                Select-Object -First 1
            if ($entry) { return [string]$entry.DisplayVersion }
        }
        return $null
    }

    # -1, 0 or 1. Matches version_cmp in install.sh: a release outranks its
    # prereleases, and nightly prereleases compare as plain strings.
    function Compare-LaniusVersion([string]$A, [string]$B) {
        $A = $A.TrimStart('v'); $B = $B.TrimStart('v')
        if ($A -eq $B) { return 0 }
        $pa = $A.Split('-', 2); $pb = $B.Split('-', 2)
        $ca = $pa[0].Split('.'); $cb = $pb[0].Split('.')
        for ($i = 0; $i -lt 3; $i++) {
            $x = 0; $y = 0
            if ($i -lt $ca.Count) { [void][int]::TryParse($ca[$i], [ref]$x) }
            if ($i -lt $cb.Count) { [void][int]::TryParse($cb[$i], [ref]$y) }
            if ($x -ne $y) { if ($x -lt $y) { return -1 } else { return 1 } }
        }
        if ($pa.Count -lt 2) { return 1 }
        if ($pb.Count -lt 2) { return -1 }
        return [Math]::Sign([string]::CompareOrdinal($pa[1], $pb[1]))
    }

    if (-not [Environment]::Is64BitOperatingSystem) {
        throw 'Lanius needs 64-bit Windows.'
    }

    if ($Channel -eq 'nightly') {
        $release = "https://github.com/$repo/releases/download/nightly"
    } else {
        $release = "https://github.com/$repo/releases/latest/download"
    }

    Write-Banner
    Write-Host "  $platform - $Channel channel" -ForegroundColor DarkGray
    Write-Host ''

    $installed = Get-InstalledVersion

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

        $verb = 'Installing'
        if ($installed) {
            $verb = 'Updating'
            switch (Compare-LaniusVersion $installed ([string]$manifest.version)) {
                0 {
                    if (-not $Force) {
                        Write-Ok "Lanius $installed is already up to date"
                        Write-Host "     To reinstall it, run this again with `$env:LANIUS_FORCE = '1'" -ForegroundColor DarkGray
                        Write-Host ''
                        return
                    }
                    $verb = 'Reinstalling'
                }
                1 {
                    if (-not $Force) {
                        Write-Warn "The installed Lanius $installed is newer than the $Channel release $($manifest.version)"
                        if ($Channel -eq 'stable') {
                            Write-Host "     Update the nightly with `$env:LANIUS_CHANNEL = 'nightly', or switch to stable with `$env:LANIUS_FORCE = '1'"
                        } else {
                            Write-Host "     Replace it anyway with `$env:LANIUS_FORCE = '1'"
                        }
                        Write-Host ''
                        return
                    }
                    $verb = 'Downgrading'
                }
            }
            Write-Host "     $installed -> $($manifest.version)"
        }

        Write-Step 'Downloading'
        $setup = Join-Path $tmp $name
        Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $setup

        $sums = Join-Path $tmp 'SHA256SUMS'
        $sumsUrl = $url.Substring(0, $url.LastIndexOf('/')) + '/SHA256SUMS'
        # v0.8.0 predates SHA256SUMS. Use its published GitHub asset digest.
        if ($url -ceq "https://github.com/$repo/releases/download/v0.8.0/Lanius_0.8.0_x64-setup.exe") {
            $expected = '4aad7a8eea1ff09e784ad6d10f4586baac93cf0d73e982335022413232a3667e'
        } else {
            Invoke-WebRequest -UseBasicParsing -Uri $sumsUrl -OutFile $sums
            $expected = $null
            foreach ($line in Get-Content -LiteralPath $sums) {
                $parts = $line -split '\s+', 2
                if ($parts.Count -eq 2 -and $parts[1].TrimStart('*') -eq $name) {
                    $expected = $parts[0].ToLowerInvariant()
                    break
                }
            }
            if (-not $expected) { throw "SHA256SUMS does not list $name." }
        }
        $actual = (Get-FileHash -Algorithm SHA256 -LiteralPath $setup).Hash.ToLowerInvariant()
        if ($actual -ne $expected) {
            throw "Checksum mismatch for $name (expected $expected, got $actual)."
        }
        Write-Ok 'Checksum verified'

        if (Get-Process -Name 'lanius' -ErrorAction SilentlyContinue) {
            Write-Warn 'Lanius is running; the installer will ask it to close'
        }

        Write-Step $verb
        $process = Start-Process -FilePath $setup -ArgumentList '/S' -Wait -PassThru
        if ($process.ExitCode -ne 0) {
            throw "The installer exited with code $($process.ExitCode)."
        }
        Write-Ok 'Installed'

        Write-Host ''
        if ($verb -eq 'Installing') {
            Write-Host "  Lanius $($manifest.version) is ready." -ForegroundColor Green -NoNewline
            Write-Host ' Start it from the Start menu.'
        } else {
            Write-Host "  Lanius is now $($manifest.version)." -ForegroundColor Green
        }
        Write-Host '  Later updates install from inside the app, or run this again.' -ForegroundColor DarkGray
        Write-Host ''
    } finally {
        Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue
    }
}

$laniusChannel = if ($env:LANIUS_CHANNEL) { $env:LANIUS_CHANNEL } else { 'stable' }
Install-Lanius -Channel $laniusChannel -Force:($env:LANIUS_FORCE -eq '1')
