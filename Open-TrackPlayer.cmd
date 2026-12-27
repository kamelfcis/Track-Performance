@echo off
setlocal
set "domain=trackplayer.abdelrhmanabdelkhalek.com"
set "site=https://%domain%/"
set "browser=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%browser%" set "browser=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not exist "%browser%" goto normal
curl.exe -fsS --max-time 4 "%site%" -o NUL 2>NUL && goto normal
for %%I in (104.21.25.140 172.67.134.74) do (
  curl.exe -fsS --resolve "%domain%:443:%%I" --max-time 7 "%site%" -o NUL 2>NUL && (
    start "" "%browser%" "--user-data-dir=%LOCALAPPDATA%\TrackPlayer\Browser-%%I" "--host-resolver-rules=MAP %domain% %%I" --no-first-run --no-default-browser-check "--app=%site%"
    exit /b 0
  )
)
:normal
start "" "%site%"
