[CmdletBinding()]
param(
    [string]$Python = '3.12',
    [string]$Workspace,
    [switch]$SmokeRender
)
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$executionRoot = if ($Workspace) { [System.IO.Path]::GetFullPath($Workspace) } else { $projectRoot }
$runtimeRoot = Join-Path $executionRoot '.runtime'
$venvRoot = Join-Path $executionRoot '.venv'
New-Item -ItemType Directory -Path $runtimeRoot -Force | Out-Null

# Keep downloads and caches local. No machine PATH or global configuration changes.
$savedCache = $env:UV_CACHE_DIR
$savedPythonDir = $env:UV_PYTHON_INSTALL_DIR
try {
    $env:UV_CACHE_DIR = Join-Path $runtimeRoot 'uv-cache'
    $env:UV_PYTHON_INSTALL_DIR = Join-Path $runtimeRoot 'python'
    $uv = Get-Command uv -ErrorAction SilentlyContinue
    if (-not $uv) {
        throw 'uv is required. Install it using https://docs.astral.sh/uv/getting-started/installation/ and rerun this script.'
    }
    $pythonExe = Join-Path $venvRoot 'Scripts/python.exe'
    if (-not (Test-Path -LiteralPath $pythonExe)) {
        & $uv.Source venv --python $Python $venvRoot
        if ($LASTEXITCODE -ne 0) { throw 'Creating the local Python environment failed.' }
    }
    $requirements = Join-Path $projectRoot 'requirements-lock.txt'
    if (-not (Test-Path -LiteralPath $requirements)) {
        $requirements = Join-Path $projectRoot 'requirements.txt'
    }
    & $uv.Source pip sync --python $pythonExe $requirements
    if ($LASTEXITCODE -ne 0) { throw 'Dependency installation failed. Check network access and the error above.' }
    $doctorArgs = @((Join-Path $PSScriptRoot 'doctor.py'), '--workdir', $runtimeRoot)
    if ($SmokeRender) { $doctorArgs += '--render' }
    & $pythonExe @doctorArgs
    if ($LASTEXITCODE -ne 0) { throw 'Runtime verification failed. See the doctor report above.' }
    Write-Output "Ready: $pythonExe"
} finally {
    $env:UV_CACHE_DIR = $savedCache
    $env:UV_PYTHON_INSTALL_DIR = $savedPythonDir
}
