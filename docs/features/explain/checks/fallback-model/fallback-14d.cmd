@echo off
rem READ-ONLY production count: Explain asks of the last 14 days, how many moved to the second provider (Fireworks), and of those how many delivered a card.
rem SELECT statements only against rabbit-hole-learn-prod; numbers only; nothing is written. Output: console and C:\s\spec\logs\fallback-14d.txt
"C:\Users\cyudhist\AppData\Local\Programs\Git\usr\bin\bash.exe" C:/s/spec/release-queue/fallback-14d.sh
echo Exit code %ERRORLEVEL%
pause
