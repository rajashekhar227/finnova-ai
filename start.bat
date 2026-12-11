@echo off
echo Starting FinNova AI...

echo Starting Backend Server...
start "FinNova Backend" cmd /k "cd /d c:\Users\RAJASHEKHAR\OneDrive\Desktop\finnova-ai\backend && node src/server.js"

timeout /t 3 /nobreak >nul

echo Starting Frontend Server...
start "FinNova Frontend" cmd /k "cd /d c:\Users\RAJASHEKHAR\OneDrive\Desktop\finnova-ai\frontend && npm run dev"

timeout /t 5 /nobreak >nul

echo Opening Browser...
start chrome http://localhost:5173

echo Done! Both servers are starting...
pause
