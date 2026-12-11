# Install the Todo plugin for OpenCode (Rune) from the latest GitHub release.
# Usage: irm https://raw.githubusercontent.com/BarbarianTarkus/todo-rune/main/install.ps1 | iex
$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"

$repo = "BarbarianTarkus/todo-rune"
$id = "todo-rune"
$base = $env:APPDATA

$channel = $env:RUNE_CHANNEL
if (-not $channel) {
    if (Test-Path (Join-Path $base "rune-opencode")) { $channel = "dev" }
    elseif (Test-Path (Join-Path $base "rune-opencode.stable")) { $channel = "stable" }
    elseif (Test-Path (Join-Path $base "rune-opencode.beta")) { $channel = "beta" }
    else { $channel = "dev" }
}
$root = switch ($channel) {
    "dev" { Join-Path $base "rune-opencode" }
    "stable" { Join-Path $base "rune-opencode.stable" }
    "beta" { Join-Path $base "rune-opencode.beta" }
    default { throw "Unknown RUNE_CHANNEL '$channel' (use dev, stable or beta)." }
}

$plugins = if ($env:RUNE_PLUGINS_DIR) { $env:RUNE_PLUGINS_DIR } else { Join-Path $root "plugins" }
$archive = if ($env:TODO_RUNE_ARCHIVE) { $env:TODO_RUNE_ARCHIVE } else { "https://github.com/$repo/releases/latest/download/todo-rune.zip" }

$tmp = Join-Path ([System.IO.Path]::GetTempPath()) ("todo-rune-" + [guid]::NewGuid().ToString("n"))
New-Item -ItemType Directory -Path $tmp -Force | Out-Null
try {
    Invoke-WebRequest -UseBasicParsing -Uri $archive -OutFile (Join-Path $tmp "plugin.zip")
    Expand-Archive -Path (Join-Path $tmp "plugin.zip") -DestinationPath $tmp -Force
    if (-not (Test-Path (Join-Path $tmp "$id\plugin.toml"))) {
        throw "The archive does not contain $id\plugin.toml."
    }
    New-Item -ItemType Directory -Path $plugins -Force | Out-Null
    Remove-Item (Join-Path $plugins $id) -Recurse -Force -ErrorAction SilentlyContinue
    Move-Item (Join-Path $tmp $id) (Join-Path $plugins $id)
} finally {
    Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue
}

Write-Host "Installed $id into $(Join-Path $plugins $id)"
Write-Host "Open OpenCode (Rune) and accept the trust prompt (or Settings > Extensions > Plugins > Reload)."
