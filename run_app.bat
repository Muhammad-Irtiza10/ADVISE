@echo off
REM Streamlit App Runner for Windows
REM This script activates the virtual environment and runs the app

echo ==========================================
echo   Transcript Map - Streamlit App Runner
echo ==========================================
echo.

REM Check if .venv exists
if not exist ".venv" (
    echo ERROR: Virtual environment not found!
    echo Please create a virtual environment first:
    echo    python -m venv .venv
    echo    .venv\Scripts\activate
    echo    pip install streamlit pandas python-docx networkx pyvis
    echo.
    pause
    exit /b 1
)

echo Activating virtual environment...
call .venv\Scripts\activate.bat

echo.
echo Starting Streamlit app...
echo.
echo ==========================================
echo   App will open in your browser
echo   Press Ctrl+C to stop the server
echo ==========================================
echo.

streamlit run app.py

pause
