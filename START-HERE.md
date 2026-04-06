# 🚀 MusingaFilm Cinema - Quick Start Guide

## 📋 Prerequisites Check

### ✅ Required Software
- [ ] Node.js installed
- [ ] MySQL/MariaDB running
- [ ] Git (optional)

### 🔧 Verify Installation
```cmd
node --version
npm --version
```

## 🎬 Start the Application

### Method 1: Use Automated Script (Recommended)
Double-click: `start-all.bat`

This will start:
- ✅ Backend server on http://localhost:4001
- ✅ Frontend dev server on http://localhost:5173

### Method 2: Manual Start

#### Step 1: Start Backend
```cmd
cd "c:\Users\rwema thiery\Desktop\MY CINEMA\server"
npm start
```
You should see: `🟢 MySQL connected successfully`

#### Step 2: Start Frontend (New Terminal)
```cmd
cd "c:\Users\rwema thiery\Desktop\MY CINEMA"
npm run dev
```

### Method 3: Use Individual Scripts
- `start-backend.bat` - Start backend only
- `start-backend.ps1` - PowerShell version

## 🔍 Troubleshooting

### Database Issues
If you see `🔴 MySQL connection failed`:
1. Start MySQL/MariaDB service
2. Check credentials in `server/.env`:
   - DB_HOST=localhost
   - DB_USER=root
   - DB_PASSWORD=
   - DB_NAME=musingafilm

### Port Issues
If port 4001 is in use:
```cmd
netstat -ano | findstr :4001
```

### Common Errors
- `ECONNREFUSED` → Backend not running
- `EADDRINUSE` → Port already in use
- `ENOTFOUND` → Database connection issue

## 🎯 Access Points

Once running:
- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:4001
- **Admin Dashboard**: http://localhost:5173/admin/dashboard
- **Health Check**: http://localhost:4001/health

## 📬 Upload Movies

1. Go to Admin Dashboard
2. Click "Add Movie"
3. Use "Upload via URL" section
4. Enter your movie links
5. Click "Add Movie"

## 🆘 Stop Servers

Press `Ctrl+C` in each terminal window
Or close the command windows

---
🎬 **Your cinema platform is ready to use!**
