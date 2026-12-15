@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

where java >nul 2>nul
if errorlevel 1 (
  echo [错误] 未找到 java，请先安装 JDK 21 并配置 PATH。
  pause
  exit /b 1
)

if not exist "family-ledger.jar" (
  echo [1/3] 检查前端依赖与构建产物...
  if not exist "frontend\node_modules" (
    pushd frontend
    call npm install
    if errorlevel 1 (
      popd
      echo [错误] npm install 失败，请检查 Node.js 与网络。
      pause
      exit /b 1
    )
    popd
  )
  if not exist "frontend\dist\index.html" (
    pushd frontend
    call npm run build
    if errorlevel 1 (
      popd
      echo [错误] 前端构建失败，请检查上面的日志。
      pause
      exit /b 1
    )
    popd
  )

  echo [2/3] 打包后端（需要联网下载 Maven 依赖）...
  call mvn -f backend\pom.xml -DskipTests package
  if errorlevel 1 (
    echo [错误] 打包失败，请检查上面的日志。
    pause
    exit /b 1
  )
  copy /y backend\target\family-ledger.jar family-ledger.jar >nul
)

echo [3/3] 检查端口并启动家庭账本（Edge 应用窗口）...
if not exist "launcher.ps1" (
  echo [错误] 未找到 launcher.ps1。
  pause
  exit /b 1
)
start "" powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0launcher.ps1"
exit /b 0
