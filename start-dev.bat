@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

echo 启动开发模式：
echo   后端 http://localhost:8080
echo   前端 http://localhost:5173（支持热更新）
echo 首次运行会先安装前端依赖。

start "family-ledger-backend" cmd /k "cd /d %~dp0 && mvn -f backend\pom.xml spring-boot:run"
start "family-ledger-frontend" cmd /k "cd /d %~dp0frontend && if not exist node_modules call npm install && npm run dev"

timeout /t 8 /nobreak >nul
start http://localhost:5173
