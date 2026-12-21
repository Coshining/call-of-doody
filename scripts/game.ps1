param(
    [ValidateSet('Install', 'Check', 'Build', 'Start', 'Stop', 'Test')]
    [string]$Action = 'Start',
    [ValidateRange(1, 65535)]
    [int]$Port = 5173,
    [switch]$Lan,
    [switch]$Worker,
    [string]$HostAddress = '127.0.0.1'
)

$ErrorActionPreference = 'Stop'
$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$logsDirectory = Join-Path $projectRoot 'logs'
$logPath = Join-Path $logsDirectory "game-$PID.log"
New-Item -ItemType Directory -Path $logsDirectory -Force | Out-Null

function Write-Log {
    param([string]$Message)
    $line = '{0} {1}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss.fff'), $Message
    Add-Content -LiteralPath $logPath -Value $line -Encoding UTF8
    Write-Output $line
}

function Invoke-Npm {
    param([string[]]$Arguments)
    Push-Location $projectRoot
    try {
        & npm.cmd @Arguments 2>&1 | Tee-Object -FilePath $logPath -Append
        if ($LASTEXITCODE -ne 0) {
            throw "npm $($Arguments -join ' ') failed with exit code $LASTEXITCODE."
        }
    }
    finally {
        Pop-Location
    }
}

if ($Worker) {
    Write-Log "Vite worker starting on $HostAddress`:$Port."
    Push-Location $projectRoot
    try {
        & npm.cmd run dev -- --host $HostAddress --port $Port --strictPort 2>&1 |
            Tee-Object -FilePath $logPath -Append
        exit $LASTEXITCODE
    }
    finally {
        Pop-Location
    }
}

switch ($Action) {
    'Install' {
        Write-Log 'Installing locked project dependencies.'
        Invoke-Npm -Arguments @('install')
        Invoke-Npm -Arguments @('--version')
        Invoke-Npm -Arguments @('list', '--depth=0')
    }
    'Check' {
        Write-Log 'Running TypeScript check.'
        Invoke-Npm -Arguments @('run', 'check')
    }
    'Build' {
        Write-Log 'Building the standalone offline page.'
        Invoke-Npm -Arguments @('run', 'build')
    }
    'Test' {
        Write-Log 'Running Playwright tests.'
        Invoke-Npm -Arguments @('run', 'test')
    }
    'Start' {
        if ($Lan) { $HostAddress = '0.0.0.0' } else { $HostAddress = '127.0.0.1' }
        $pidPath = Join-Path $logsDirectory "vite-$Port.pid"
        if (Test-Path -LiteralPath $pidPath) {
            try {
                $record = Get-Content -LiteralPath $pidPath -Raw | ConvertFrom-Json
                $existing = Get-CimInstance Win32_Process -Filter "ProcessId = $($record.Pid)" -ErrorAction SilentlyContinue
                if ($existing -and $existing.CommandLine -like '*game.ps1*' -and $existing.CommandLine -like '*-Worker*') {
                    throw "The project server is already running with PID $($record.Pid)."
                }
            }
            catch {
                if ($_.Exception.Message -like 'The project server is already running*') { throw }
            }
            Remove-Item -LiteralPath $pidPath -Force -ErrorAction SilentlyContinue
        }
        $arguments = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$PSCommandPath`"", '-Worker', '-HostAddress', $HostAddress, '-Port', "$Port")
        $process = Start-Process -FilePath 'powershell.exe' -ArgumentList $arguments -WindowStyle Hidden -PassThru
        $record = [pscustomobject]@{ Pid = $process.Id; Root = $projectRoot; Port = $Port }
        $record | ConvertTo-Json | Set-Content -LiteralPath $pidPath -Encoding UTF8
        Write-Log "Started hidden Vite worker PID $($process.Id) at http://$(if ($Lan) { '0.0.0.0' } else { '127.0.0.1' }):$Port."
        Start-Sleep -Seconds 2
        $process.Refresh()
        if ($process.HasExited) {
            Remove-Item -LiteralPath $pidPath -Force -ErrorAction SilentlyContinue
            throw "Vite worker exited during startup. See $logPath."
        }
    }
    'Stop' {
        $pidPath = Join-Path $logsDirectory "vite-$Port.pid"
        if (-not (Test-Path -LiteralPath $pidPath)) {
            Write-Log "No recorded project server for port $Port."
            break
        }
        $record = Get-Content -LiteralPath $pidPath -Raw | ConvertFrom-Json
        if ($record.Root -ne $projectRoot) {
            throw 'PID record belongs to a different project root; refusing to stop it.'
        }
        $process = Get-CimInstance Win32_Process -Filter "ProcessId = $($record.Pid)" -ErrorAction SilentlyContinue
        if (-not $process) {
            Remove-Item -LiteralPath $pidPath -Force
            Write-Log "Recorded worker $($record.Pid) is already gone."
            break
        }
        if ($process.CommandLine -notlike '*game.ps1*' -or $process.CommandLine -notlike '*-Worker*') {
            throw "PID $($record.Pid) is not this project's verified worker; refusing to stop it."
        }
        & taskkill.exe /PID $record.Pid /T /F 2>&1 | Tee-Object -FilePath $logPath -Append
        if ($LASTEXITCODE -ne 0) { throw "Could not stop verified worker PID $($record.Pid)." }
        Remove-Item -LiteralPath $pidPath -Force
        Write-Log "Stopped project server worker PID $($record.Pid)."
    }
}
