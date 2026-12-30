# Starts a private MySQL 8 server for this project on 127.0.0.1:3307.
# It does not touch the MySQL80 Windows service on port 3306.
# Keep this window open while you work; Ctrl+C stops the server.
$mysqld = "C:\Program Files\MySQL\MySQL Server 8.0\bin\mysqld.exe"
$data = Join-Path $env:USERPROFILE "hostel-mysql-data"

if (Get-NetTCPConnection -LocalPort 3307 -State Listen -ErrorAction SilentlyContinue) {
    Write-Host "The project database is already running on port 3307. Nothing to do."
    exit 0
}

function Invoke-Mysqld([string[]]$Options) {
    # -Wait is needed: PowerShell does not wait for mysqld.exe when it is called directly.
    $all = @("--no-defaults", "--datadir=`"$data`"", "--console") + $Options
    (Start-Process -FilePath $mysqld -ArgumentList $all -Wait -PassThru -NoNewWindow).ExitCode
}

if (-not (Test-Path (Join-Path $data "mysql"))) {
    if ((Invoke-Mysqld "--initialize-insecure") -ne 0) { throw "Could not create the database folder $data" }
}

$null = Invoke-Mysqld "--port=3307", "--bind-address=127.0.0.1", "--mysqlx=0"
