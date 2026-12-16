@echo off
chcp 65001 >nul
echo ===================================================
echo   ساخت خودکار هر ۳ نسخه: وب + اکستنشن کروم + پرتابل
echo ===================================================
call npm install
call npm run build:all
echo.
echo ✅ همه نسخه‌ها با موفقیت ساخته شدند:
echo   1) نسخه وب:          dist\
echo   2) اکستنشن کروم:     dist-extension\
echo   3) نسخه پرتابل تک‌فایل: dist-portable\index.html
pause
