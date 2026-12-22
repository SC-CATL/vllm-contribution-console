@echo off
chcp 936 >nul
setlocal EnableExtensions
title vLLM Contribution Console - Center 控制

rem ============================================================
rem  vLLM Contribution Console - Center 控制脚本
rem  用法:
rem    center控制.bat              进入交互菜单
rem    center控制.bat start        启动服务
rem    center控制.bat stop         停止服务
rem    center控制.bat restart      重启服务
rem    center控制.bat status       查看状态
rem    center控制.bat open         在浏览器打开 http://127.0.0.1:8000
rem ============================================================

set "ROOT=%~dp0"
if "%ROOT:~-1%"=="\" set "ROOT=%ROOT:~0,-1%"
set "BACKEND=%ROOT%\backend"
set "FRONTEND=%ROOT%\frontend"
set "DATA=%BACKEND%\data"
set "PIDFILE=%DATA%\center.pid"
set "STATEFILE=%TEMP%\vc_center_state_%RANDOM%_%RANDOM%.tmp"
set "PORT=8000"
set "BASEURL=http://127.0.0.1:%PORT%"

if /i "%~1"=="start" goto :do_start
if /i "%~1"=="stop" goto :do_stop
if /i "%~1"=="restart" goto :do_restart
if /i "%~1"=="status" goto :do_status
if /i "%~1"=="open" goto :do_open
if not "%~1"=="" goto :usage
goto :menu

rem ============================================================
rem  Menu
rem ============================================================

:menu
cls
echo ============================================================
echo   vLLM Contribution Console - Center 控制台
echo ============================================================
call :do_status
echo.
echo   [1] 启动服务
echo   [2] 停止服务
echo   [3] 重启服务
echo   [4] 查看状态
echo   [5] 打开浏览器 %BASEURL%
echo   [0] 退出
echo.
set "CHOICE="
set /p "CHOICE=请输入编号并回车: "
if "%CHOICE%"=="1" goto :menu_start
if "%CHOICE%"=="2" goto :menu_stop
if "%CHOICE%"=="3" goto :menu_restart
if "%CHOICE%"=="4" goto :menu_status
if "%CHOICE%"=="5" goto :menu_open
if "%CHOICE%"=="0" goto :eof
goto :menu

:menu_start
call :do_start
echo.
pause
goto :menu

:menu_stop
call :do_stop
echo.
pause
goto :menu

:menu_restart
call :do_restart
echo.
pause
goto :menu

:menu_status
call :do_status
echo.
pause
goto :menu

:menu_open
call :do_open
echo.
pause
goto :menu

rem ============================================================
rem  Probe: sets STATE (RUNNING / OTHER / STALE / STOPPED) and STATE_PID
rem ============================================================

:probe
powershell -NoProfile -ExecutionPolicy Bypass -Command "$data='%DATA%'; $pidFile='%PIDFILE%'; $saved=$null; if(Test-Path -LiteralPath $pidFile){ $saved=(Get-Content -LiteralPath $pidFile -ErrorAction SilentlyContinue | Select-Object -First 1) }; $conn=Get-NetTCPConnection -LocalPort %PORT% -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1; $portPid=0; if($conn){ $portPid=[int]$conn.OwningProcess }; $savedAlive=$false; if($saved){ try { $savedAlive=[bool](Get-Process -Id ([int]$saved) -ErrorAction SilentlyContinue) } catch { $savedAlive=$false } }; if($portPid -gt 0){ if($savedAlive -and ([int]$saved -eq $portPid)){ Write-Output ('RUNNING ' + $portPid) } else { Write-Output ('OTHER ' + $portPid) } } elseif($savedAlive){ Write-Output ('STALE ' + $saved) } else { Write-Output 'STOPPED' }" > "%STATEFILE%" 2>nul
set "STATE=STOPPED"
set "STATE_PID="
for /f "tokens=1,2" %%A in ('type "%STATEFILE%"') do (
    set "STATE=%%A"
    set "STATE_PID=%%B"
)
del /q "%STATEFILE%" >nul 2>nul
exit /b 0

rem ============================================================
rem  Status
rem ============================================================

:do_status
call :probe
if "%STATE%"=="RUNNING" echo [状态] 运行中，PID=%STATE_PID%，地址 %BASEURL%
if "%STATE%"=="OTHER" echo [状态] 端口 %PORT% 被其他进程占用，PID=%STATE_PID%，不是由本脚本启动的服务。
if "%STATE%"=="STALE" echo [状态] 发现残留 PID 文件，进程 %STATE_PID% 已退出；可执行停止或启动来清理。
if "%STATE%"=="STOPPED" echo [状态] 未运行。
exit /b 0

rem ============================================================
rem  Start
rem ============================================================

:do_start
call :probe
if "%STATE%"=="RUNNING" goto :start_already
if "%STATE%"=="OTHER" goto :start_other
if "%STATE%"=="STALE" del /q "%PIDFILE%" >nul 2>nul
if not exist "%FRONTEND%\dist\index.html" goto :build_frontend
goto :start_launch

:start_already
echo [信息] 服务已在运行：%BASEURL%，PID=%STATE_PID%
exit /b 0

:start_other
echo [错误] 端口 %PORT% 已被进程 %STATE_PID% 占用，且不是由本脚本启动的服务。
echo        请先停止占用该端口的程序，或确认后手动结束进程 %STATE_PID%。
exit /b 1

:build_frontend
echo [信息] 未找到前端构建产物 frontend\dist\index.html，正在执行 npm run build ...
pushd "%FRONTEND%"
call npm run build
if errorlevel 1 goto :build_failed
popd
goto :start_launch

:build_failed
popd
echo [错误] 前端构建失败。请确认已安装 Node.js，并在 frontend 目录执行 npm install 后重试。
exit /b 1

:start_launch
if not exist "%DATA%" mkdir "%DATA%"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='Stop'; $out='%DATA%\server.out.log'; $err='%DATA%\server.err.log'; $p = Start-Process -FilePath 'python' -ArgumentList '-m','uvicorn','app.main:app','--host','127.0.0.1','--port','%PORT%' -WorkingDirectory '%BACKEND%' -WindowStyle Hidden -RedirectStandardOutput $out -RedirectStandardError $err -PassThru; Set-Content -LiteralPath '%PIDFILE%' -Value $p.Id -Encoding ascii; Write-Output $p.Id" > "%STATEFILE%" 2>nul
if errorlevel 1 goto :start_failed
echo [信息] 正在等待服务就绪 ...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ok=$false; for($i=0; $i -lt 40; $i++){ try { $r = Invoke-WebRequest -UseBasicParsing -Uri '%BASEURL%/api/health' -TimeoutSec 2; if($r.StatusCode -eq 200){ $ok=$true; break } } catch { }; Start-Sleep -Milliseconds 500 }; if($ok){ exit 0 } else { exit 1 }"
if errorlevel 1 goto :start_health_failed
echo [成功] 服务已启动：%BASEURL%
echo        日志：%DATA%\server.out.log 与 %DATA%\server.err.log
echo        浏览器打开：%BASEURL% ，或运行 "center控制.bat open"
exit /b 0

:start_health_failed
echo [警告] 进程已启动，但健康检查未在 20 秒内通过。
echo        请查看日志 %DATA%\server.err.log，或运行 "center控制.bat stop" 后重试。
exit /b 1

:start_failed
echo [错误] 无法启动服务。请确认 Python 已安装，且已安装 fastapi、uvicorn、pydantic 依赖。
exit /b 1

rem ============================================================
rem  Stop
rem ============================================================

:do_stop
call :probe
if "%STATE%"=="STOPPED" goto :stop_noop
if "%STATE%"=="OTHER" goto :stop_other
if "%STATE%"=="STALE" goto :stop_stale

echo [信息] 正在停止服务，PID=%STATE_PID% ...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$saved='%STATE_PID%'; if($saved){ $p = Get-Process -Id ([int]$saved) -ErrorAction SilentlyContinue; if($p){ Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue } }; $c = Get-NetTCPConnection -LocalPort %PORT% -State Listen -ErrorAction SilentlyContinue; if($c){ $c | ForEach-Object { $proc = Get-Process -Id $_.OwningProcess -ErrorAction SilentlyContinue; if($proc -and ($proc.ProcessName -like 'python*')){ Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue } } }" >nul 2>nul
del /q "%PIDFILE%" >nul 2>nul
powershell -NoProfile -Command "Start-Sleep -Milliseconds 800" >nul 2>nul
call :probe
if "%STATE%"=="STOPPED" goto :stop_ok
echo [警告] 已发送停止信号，但端口 %PORT% 仍被进程 %STATE_PID% 占用，请手动检查。
exit /b 1

:stop_ok
echo [成功] 服务已停止。
exit /b 0

:stop_noop
del /q "%PIDFILE%" >nul 2>nul
echo [信息] 服务当前未运行。
exit /b 0

:stop_stale
del /q "%PIDFILE%" >nul 2>nul
echo [信息] 已清理残留 PID 文件，进程 %STATE_PID% 已不存在，服务未在运行。
exit /b 0

:stop_other
echo [警告] 端口 %PORT% 被非本应用管理的进程 %STATE_PID% 占用，未自动停止。
echo        请确认该进程用途后手动处理。
exit /b 1

rem ============================================================
rem  Restart / Open / Usage
rem ============================================================

:do_restart
call :do_stop
if errorlevel 1 exit /b 1
call :do_start
exit /b %errorlevel%

:do_open
echo [信息] 正在打开 %BASEURL% ...
start "" "%BASEURL%"
exit /b 0

:usage
echo 用法: center控制.bat [start / stop / restart / status / open]
echo       不带参数时进入交互菜单。
exit /b 0
