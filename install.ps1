$ErrorActionPreference = 'Stop'
$pluginSource = $PSScriptRoot
$marketplaceRoot = Join-Path (Split-Path $pluginSource -Parent) 'desmos-marketplace'
$pluginTarget = Join-Path $marketplaceRoot 'plugins\desmos-studio'
New-Item -ItemType Directory -Force -Path $pluginTarget, (Join-Path $marketplaceRoot '.agents\plugins') | Out-Null
Get-ChildItem -LiteralPath $pluginSource -Force | Where-Object { $_.Name -notin @('.git', 'work', 'node_modules') } | Copy-Item -Destination $pluginTarget -Recurse -Force
$catalog = @{
    name = 'desmos-local'
    interface = @{ displayName = 'Desmos Local Plugins' }
    plugins = @(@{
        name = 'desmos-studio'
        source = @{ source = 'local'; path = './plugins/desmos-studio' }
        policy = @{ installation = 'AVAILABLE'; authentication = 'ON_INSTALL' }
        category = 'Productivity'
    })
} | ConvertTo-Json -Depth 8
Set-Content -LiteralPath (Join-Path $marketplaceRoot '.agents\plugins\marketplace.json') -Value $catalog -Encoding utf8
& codex plugin marketplace add $marketplaceRoot --json
if ($LASTEXITCODE -ne 0) { throw 'Marketplace registration failed.' }
& codex plugin add 'desmos-studio@desmos-local' --json
if ($LASTEXITCODE -ne 0) { throw 'Plugin installation failed.' }
Write-Host 'Desmos Studio installed. Start a fresh chat if tools are not yet visible. Create a graph to enter your Desmos API key.'
