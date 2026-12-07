@echo off
chcp 65001 > nul
title Amazon Green - Deploy GitHub
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0deploy-github.ps1"
pause
