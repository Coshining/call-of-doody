param(
    [ValidateSet('Install', 'Check', 'Build', 'Start', 'Stop', 'Test')]
    [string]$Action = 'Start',
    [ValidateRange(1, 65535)]
    [int]$Port = 5173,
    [switch]$Lan,
    [switch]$Worker,
    [string]$HostAddress = '127.0.0.1',
    [string]$Filter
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

function Get-PortListeners {
    param([int]$ListenerPort)
    @(Get-NetTCPConnection -State Listen -LocalPort $ListenerPort -ErrorAction SilentlyContinue)
}

function Test-WorkerProcess {
    param($Process, [string]$ScriptPath, [int]$WorkerPort)
    $scriptArgument = '(?:^|\s)-File\s+"?' + [regex]::Escape($ScriptPath) + '"?(?:\s|$)'
    return $Process.CommandLine -match $scriptArgument -and
        $Process.CommandLine -match '(?:^|\s)-Worker(?:\s|$)' -and
        $Process.CommandLine -match ('(?:^|\s)-Port\s+"?' + $WorkerPort + '"?(?:\s|$)')
}

function Test-ProcessDescendant {
    param([int]$ProcessId, [int]$AncestorId)
    $currentId = $ProcessId
    while ($currentId -gt 0) {
        if ($currentId -eq $AncestorId) { return $true }
        $current = Get-CimInstance Win32_Process -Filter "ProcessId = $currentId" -ErrorAction SilentlyContinue
        if (-not $current) { return $false }
        $currentId = [int]$current.ParentProcessId
    }
    return $false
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
        $simulationOnly = $Filter -eq 'simulation.spec.ts'
        if ($Filter -and $Filter -ne 'simulation.spec.ts') {
            Write-Log "Checking project before filtered Playwright tests: $Filter."
            Invoke-Npm -Arguments @('run', 'check')
            Invoke-Npm -Arguments @('run', 'build')
            Invoke-Npm -Arguments @('run', 'test', '--', $Filter)
            break
        }
        Write-Log 'Checking project before Playwright tests.'
        Invoke-Npm -Arguments @('run', 'check')
        if (-not $simulationOnly) { Invoke-Npm -Arguments @('run', 'build') }
        if ($simulationOnly) {
            Invoke-Npm -Arguments @('run', 'test', '--', $Filter, '--output=logs/playwright-simulation')
        } else {
            Invoke-Npm -Arguments @('run', 'test')
        }
    }
    'Start' {
        if ($Lan) { $HostAddress = '0.0.0.0' } else { $HostAddress = '127.0.0.1' }
        $pidPath = Join-Path $logsDirectory "vite-$Port.pid"
        $scriptPath = (Resolve-Path $PSCommandPath).Path
        $listeners = Get-PortListeners -ListenerPort $Port
        if ($listeners.Count -gt 0) { throw "Port $Port is already in use; refusing to start another server." }
        if (Test-Path -LiteralPath $pidPath) {
            try {
                $record = Get-Content -LiteralPath $pidPath -Raw | ConvertFrom-Json
                $existing = Get-CimInstance Win32_Process -Filter "ProcessId = $($record.Pid)" -ErrorAction SilentlyContinue
                if ($existing -and $record.Root -eq $projectRoot -and $record.Script -eq $scriptPath -and (Test-WorkerProcess $existing $scriptPath $Port)) {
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
        $record = [pscustomobject]@{ Pid = $process.Id; Root = $projectRoot; Script = $scriptPath; Port = $Port }
        $record | ConvertTo-Json | Set-Content -LiteralPath $pidPath -Encoding UTF8
        $ready = $false
        for ($attempt = 0; $attempt -lt 20; $attempt++) {
            Start-Sleep -Milliseconds 500
            $process.Refresh()
            if ($process.HasExited) { break }
            foreach ($listener in (Get-PortListeners -ListenerPort $Port)) {
                if (Test-ProcessDescendant ([int]$listener.OwningProcess) ([int]$process.Id)) {
                    $ready = $true
                    break
                }
            }
            if ($ready) { break }
        }
        if (-not $ready) {
            if (-not $process.HasExited) { & taskkill.exe /PID $process.Id /T /F | Out-Null }
            Remove-Item -LiteralPath $pidPath -Force -ErrorAction SilentlyContinue
            throw "Vite did not start listening on port $Port. See $logPath."
        }
        Write-Log "Started hidden Vite worker PID $($process.Id) at http://$HostAddress`:$Port."
    }
    'Stop' {
        $pidPath = Join-Path $logsDirectory "vite-$Port.pid"
        if (-not (Test-Path -LiteralPath $pidPath)) {
            Write-Log "No recorded project server for port $Port."
            break
        }
        $record = Get-Content -LiteralPath $pidPath -Raw | ConvertFrom-Json
        $scriptPath = (Resolve-Path $PSCommandPath).Path
        if ($record.Root -ne $projectRoot -or $record.Script -ne $scriptPath -or $record.Port -ne $Port) {
            throw 'PID record belongs to a different project script, root, or port; refusing to stop it.'
        }
        $process = Get-CimInstance Win32_Process -Filter "ProcessId = $($record.Pid)" -ErrorAction SilentlyContinue
        if (-not $process) {
            Remove-Item -LiteralPath $pidPath -Force
            Write-Log "Recorded worker $($record.Pid) is already gone."
            break
        }
        if (-not (Test-WorkerProcess $process $scriptPath $Port)) {
            throw "PID $($record.Pid) is not this project's verified worker; refusing to stop it."
        }
        foreach ($listener in (Get-PortListeners -ListenerPort $Port)) {
            if (-not (Test-ProcessDescendant ([int]$listener.OwningProcess) ([int]$record.Pid))) {
                throw "Port $Port is owned by an unrelated process; refusing to stop the worker."
            }
        }
        & taskkill.exe /PID $record.Pid /T /F 2>&1 | Tee-Object -FilePath $logPath -Append
        if ($LASTEXITCODE -ne 0) { throw "Could not stop verified worker PID $($record.Pid)." }
        Remove-Item -LiteralPath $pidPath -Force
        Write-Log "Stopped project server worker PID $($record.Pid)."
    }
}
