<#
  install-patch.ps1 — 给 QQ 机器人插件打补丁（带备份与回滚）
  用法：
    .\install-patch.ps1                       # 打全部补丁（错位补丁 + 引用图补丁）
    .\install-patch.ps1 -Rollback             # 从最近一次备份回滚
    .\install-patch.ps1 -Dist <dir> -DryRun   # 对副本试跑，不碰线上
#>
param(
  [string]$Dist = '%LOCALAPPDATA%\scoop\persist\deepsek-harness-pre\profiles\desktop\node_modules\@zaofan\dsh-qqbot\dist',
  [switch]$Rollback,
  [switch]$DryRun
)
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$patches = @(
  (Join-Path $here '..\patch\patch.diff'),
  (Join-Path $here '..\quote-image\option-b-inject-rules.patch')
)

if ($Rollback) {
  $bak = Get-ChildItem (Split-Path -Parent $Dist) -Directory -Filter 'dist.bak-*' | Sort-Object Name | Select-Object -Last 1
  if (-not $bak) { throw '找不到备份目录 dist.bak-*' }
  if ($DryRun) { Write-Output ('将用 ' + $bak.FullName + ' 覆盖 ' + $Dist); return }
  Remove-Item $Dist -Recurse -Force
  Copy-Item $bak.FullName $Dist -Recurse
  Write-Output ('已回滚到 ' + $bak.Name)
  return
}

$stamp = Get-Date -Format 'yyyyMMddHHmmss'
$bakPath = (Split-Path -Parent $Dist) + '\dist.bak-' + $stamp
if ($DryRun) {
  Write-Output ('DryRun: 会备份到 ' + $bakPath)
} else {
  Copy-Item $Dist $bakPath -Recurse
  Write-Output ('已备份到 ' + $bakPath)
}

$failed = 0
foreach ($p in $patches) {
  if (-not (Test-Path $p)) { Write-Output ('缺补丁文件: ' + $p); $failed++; continue }
  git -C $Dist apply --check -p1 $p 2>&1 | Out-String | Write-Output
  if ($LASTEXITCODE -ne 0) { Write-Output ('检查失败，跳过: ' + (Split-Path -Leaf $p)); $failed++; continue }
  if ($DryRun) { Write-Output ('DryRun 通过: ' + (Split-Path -Leaf $p)); continue }
  git -C $Dist apply -p1 $p 2>&1 | Out-String | Write-Output
  if ($LASTEXITCODE -ne 0) { Write-Output ('应用失败: ' + (Split-Path -Leaf $p)); $failed++; continue }
  Write-Output ('已应用: ' + (Split-Path -Leaf $p))
}

if (-not $DryRun -and $failed -eq 0) {
  foreach ($f in @('transport\inbound.js','transport\outbound.js','transport\streaming-writer.js','transport\strip-artifacts.js','transport\inject-rules.js')) {
    $fp = Join-Path $Dist $f
    if (Test-Path $fp) { node --check $fp; if ($LASTEXITCODE -ne 0) { Write-Output ('语法检查不通过: ' + $f) } }
  }
  Write-Output '打完，记得重启 DSH 或 /tools-reload。'
}
Write-Output ('失败项: ' + $failed)