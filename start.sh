#!/bin/bash
# start.sh — Run both backend and frontend

echo "🚀 Starting ProjectFlow..."
echo ""

# Start backend
echo "📦 Starting backend on port 5000..."
cd backend && npm run dev &
BACKEND_PID=$!

sleep 2

# Start frontend
echo "🎨 Starting frontend on port 5173..."
cd ../frontend && npm run dev &
FRONTEND_PID=$!

echo ""
echo "✅ ProjectFlow is running!"
echo "   Frontend: http://localhost:5173"
echo "   Backend:  http://localhost:5000"
echo ""
echo "Press Ctrl+C to stop both servers."

# Wait for both
wait $BACKEND_PID $FRONTEND_PID
