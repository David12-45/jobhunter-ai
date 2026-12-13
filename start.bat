@echo off
chcp 65001 > nul
echo ====================================================
echo      Запуск JobHunter AI (hh.kz + Gemini AI)
echo ====================================================
echo.

if not exist "backend\venv\Scripts\python.exe" (
    echo [1/3] Создание виртуального окружения Python...
    py -3.10 -m venv backend\venv
    call backend\venv\Scripts\pip.exe install -r backend\requirements.txt
)

echo [2/3] Запуск FastAPI Backend сервера на http://127.0.0.1:8000...
start "JobHunter-Backend" cmd /k "cd backend && .\venv\Scripts\python.exe main.py"

echo [3/3] Запуск Vite React Frontend на http://localhost:5173...
start "JobHunter-Frontend" cmd /k "cd frontend && npm.cmd run dev"

echo.
echo ====================================================
echo Готово! Приложение запущено:
echo  - Frontend: http://localhost:5173
echo  - Backend API: http://127.0.0.1:8000/docs
echo ====================================================
echo.
timeout /t 3 > nul
start http://localhost:5173
