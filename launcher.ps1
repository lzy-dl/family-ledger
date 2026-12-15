#requires -Version 5.1
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$root = $PSScriptRoot
$logDir = Join-Path $root 'logs'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$logFile = Join-Path $logDir 'launcher.log'
$backendOut = Join-Path $logDir 'backend.out.log'
$backendErr = Join-Path $logDir 'backend.err.log'
$edgeProfile = Join-Path $env:LOCALAPPDATA ("FamilyLedger\EdgeProfile-" + $PID)
$edgeProcess = $null
$javaProcess = $null

function Write-Log {
    param([string]$Message)
    try {
        $line = '[{0}] {1}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $Message
        Add-Content -Path $logFile -Value $line -Encoding UTF8
    } catch {
        # 日志失败不能影响启动
    }
}

function Show-Error {
    param([string]$Message)
    Write-Log "ERROR: $Message"
    try {
        Add-Type -AssemblyName System.Windows.Forms
        [System.Windows.Forms.MessageBox]::Show(
            $Message,
            '家庭账本',
            [System.Windows.Forms.MessageBoxButtons]::OK,
            [System.Windows.Forms.MessageBoxIcon]::Error
        ) | Out-Null
    } catch {
        # 无交互桌面时只写日志
    }
}

function Find-EdgeWindow {
    param([datetime]$Since)
    Get-Process -Name msedge -ErrorAction SilentlyContinue |
        Where-Object { $_.MainWindowHandle -ne 0 -and $_.StartTime -ge $Since.AddSeconds(-3) -and $_.MainWindowTitle -like '*家庭账本*' } |
        Sort-Object StartTime -Descending |
        Select-Object -First 1
}

function Stop-EdgeInstance {
    Write-Log '正在关闭 Edge 应用窗口'
    if ($edgeProcess -and -not $edgeProcess.HasExited) {
        & taskkill.exe /PID $edgeProcess.Id /T /F 2>$null | Out-Null
    }
    $remaining = Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" -ErrorAction SilentlyContinue |
        Where-Object { $_.CommandLine -like "*$edgeProfile*" }
    foreach ($p in $remaining) {
        Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue
    }
}

function Clear-Ports {
    $ports = @(8080, 5173)
    $occupied = $false
    foreach ($port in $ports) {
        $connections = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
        if (-not $connections) { continue }
        $occupied = $true
        $pids = $connections | Select-Object -ExpandProperty OwningProcess -Unique
        foreach ($procId in $pids) {
            if (-not $procId -or $procId -eq $PID) { continue }
            Write-Log "端口 $port 被 PID $procId 占用，强制结束"
            try {
                Stop-Process -Id $procId -Force -ErrorAction Stop
            } catch {
                & taskkill.exe /PID $procId /T /F 2>$null | Out-Null
            }
        }
    }

    if (-not $occupied) {
        Write-Log '端口 8080/5173 空闲'
        return
    }

    $deadline = (Get-Date).AddSeconds(6)
    while ((Get-Date) -lt $deadline) {
        $still = @()
        foreach ($port in $ports) {
            $still += @(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue)
        }
        if ($still.Count -eq 0) {
            Write-Log '端口 8080/5173 已释放'
            return
        }
        foreach ($conn in $still) {
            if ($conn -and $conn.OwningProcess -ne $PID) {
                & taskkill.exe /PID $conn.OwningProcess /T /F 2>$null | Out-Null
            }
        }
        Start-Sleep -Milliseconds 400
    }

    $details = ($still | ForEach-Object { "端口 $($_.LocalPort) / PID $($_.OwningProcess)" }) -join '；'
    Show-Error "端口 8080/5173 仍被占用：$details。请手动结束这些进程后重试。"
    exit 1
}

try {
    Write-Log 'launcher start'

    $javaCommand = Get-Command java -ErrorAction SilentlyContinue
    if (-not $javaCommand) {
        Show-Error '未找到 Java。请安装 JDK 21 并配置 PATH。'
        exit 1
    }
    $jar = Join-Path $root 'family-ledger.jar'
    if (-not (Test-Path -LiteralPath $jar)) {
        Show-Error '未找到 family-ledger.jar，请先运行 start.bat 完成打包。'
        exit 1
    }

    Clear-Ports

    $dataDir = Join-Path $root 'data'
    $javaProcess = Start-Process -FilePath $javaCommand.Source `
        -ArgumentList @('-jar', $jar, "--ledger.data-dir=$dataDir") `
        -WorkingDirectory $root `
        -WindowStyle Hidden `
        -RedirectStandardOutput $backendOut `
        -RedirectStandardError $backendErr `
        -PassThru
    Write-Log "backend pid=$($javaProcess.Id)"

    $ready = $false
    $deadline = (Get-Date).AddSeconds(25)
    while ((Get-Date) -lt $deadline) {
        if ($javaProcess.HasExited) { break }
        try {
            # 就绪探测必须用公开接口：/api/home/summary 等业务接口现在需要登录令牌
            $response = Invoke-WebRequest -Uri 'http://127.0.0.1:8080/api/auth/status' -UseBasicParsing -TimeoutSec 2
            if ($response.StatusCode -eq 200) {
                $ready = $true
                break
            }
        } catch {
            Start-Sleep -Milliseconds 300
        }
    }
    if (-not $ready) {
        Show-Error "后端启动失败。请查看：$backendErr"
        exit 1
    }

    $edgeCandidates = @()
    if (${env:ProgramFiles(x86)}) {
        $edgeCandidates += Join-Path ${env:ProgramFiles(x86)} 'Microsoft\Edge\Application\msedge.exe'
    }
    if ($env:ProgramFiles) {
        $edgeCandidates += Join-Path $env:ProgramFiles 'Microsoft\Edge\Application\msedge.exe'
    }
    if ($env:LOCALAPPDATA) {
        $edgeCandidates += Join-Path $env:LOCALAPPDATA 'Microsoft\Edge\Application\msedge.exe'
    }
    $edge = $edgeCandidates | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
    if (-not $edge) {
        $edgeCommand = Get-Command msedge.exe -ErrorAction SilentlyContinue
        if ($edgeCommand) { $edge = $edgeCommand.Source }
    }

    if ($edge) {
        $launchAt = Get-Date
        $edgeProcess = Start-Process -FilePath $edge -ArgumentList @(
            '--app=http://127.0.0.1:8080/',
            "--user-data-dir=$edgeProfile",
            '--no-first-run',
            '--no-default-browser-check',
            '--disable-sync',
            '--disable-features=msEdgeSigninEnabled,msEdgeSyncPromo',
            '--disable-background-mode',
            '--window-size=1440,900',
            '--window-position=80,60'
        ) -PassThru
        Write-Log "edge pid=$($edgeProcess.Id)"

        $windowProcess = $null
        for ($i = 0; $i -lt 60 -and -not $windowProcess; $i++) {
            Start-Sleep -Milliseconds 500
            $windowProcess = Find-EdgeWindow -Since $launchAt
        }
        if ($windowProcess) {
            $edgeProcess = $windowProcess
            Write-Log "edge window pid=$($edgeProcess.Id) title=$($edgeProcess.MainWindowTitle)"
        } else {
            Write-Log '未检测到 Edge 窗口，继续等待进程退出'
        }

        while (-not $edgeProcess.HasExited -and -not $javaProcess.HasExited) {
            Start-Sleep -Milliseconds 400
            $edgeProcess.Refresh()
            $javaProcess.Refresh()
        }

        if ($javaProcess.HasExited) {
            Write-Log '后端先退出，关闭 Edge'
            Stop-EdgeInstance
        } else {
            Write-Log 'Edge 已退出，停止后端'
            try {
                Invoke-RestMethod -Uri 'http://127.0.0.1:8080/api/system/exit' -Method Post `
                    -ContentType 'application/json' -Body '{}' -TimeoutSec 5 | Out-Null
            } catch {
                Write-Log "退出接口调用失败：$($_.Exception.Message)"
            }
            if (-not $javaProcess.WaitForExit(12000)) {
                Write-Log '后端未在 12 秒内退出，强制结束'
                Stop-Process -Id $javaProcess.Id -Force -ErrorAction SilentlyContinue
            }
        }
    } else {
        Write-Log '未找到 Edge，回退默认浏览器'
        Start-Process 'http://127.0.0.1:8080/'
        $javaProcess.WaitForExit()
    }
} catch {
    Show-Error "启动失败：$($_.Exception.Message)"
} finally {
    if ($edgeProcess -and -not $edgeProcess.HasExited) {
        Stop-EdgeInstance
    }
    if ($javaProcess -and -not $javaProcess.HasExited) {
        try {
            if (-not $javaProcess.WaitForExit(5000)) {
                Stop-Process -Id $javaProcess.Id -Force -ErrorAction SilentlyContinue
            }
        } catch {
            Stop-Process -Id $javaProcess.Id -Force -ErrorAction SilentlyContinue
        }
    }
    try {
        if (Test-Path -LiteralPath $edgeProfile) {
            Remove-Item -LiteralPath $edgeProfile -Recurse -Force -ErrorAction SilentlyContinue
        }
    } catch {
        # Edge 可能仍在释放文件，忽略清理失败
    }
    Write-Log 'launcher end'
}
