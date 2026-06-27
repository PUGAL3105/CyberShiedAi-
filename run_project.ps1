Write-Host "🛡️ Starting CyberShield AI Suite..." -ForegroundColor Cyan

# 1. Start ML Service (Port 8000)
Write-Host "🤖 Launching Python ML Inference Service on http://localhost:8000..." -ForegroundColor Yellow
Start-Process powershell -WindowStyle Normal -ArgumentList "-NoExit", "-Command", "cd ml_service; python main.py"

# 2. Start Backend API (Port 3001)
Write-Host "🔌 Launching Node.js Backend API on http://localhost:3001..." -ForegroundColor Yellow
Start-Process powershell -WindowStyle Normal -ArgumentList "-NoExit", "-Command", "cd backend; npm start"

# 3. Start Frontend Dashboard (Port 5173)
Write-Host "📊 Launching React.js Frontend on http://localhost:5173..." -ForegroundColor Yellow
Start-Process powershell -WindowStyle Normal -ArgumentList "-NoExit", "-Command", "cd frontend; npm run dev"

Write-Host "🚀 All services triggered! Please check the opened windows." -ForegroundColor Green
Write-Host "Open http://localhost:5173 in your web browser to access the dashboard." -ForegroundColor Green
