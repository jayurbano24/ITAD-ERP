# Diagnóstico rápido de salida HTTPS hacia Supabase (ITAD ERP)
$project = if ($env:NEXT_PUBLIC_SUPABASE_URL) { $env:NEXT_PUBLIC_SUPABASE_URL.TrimEnd('/') } else { 'https://lgtpleuvpaohrrgdkkkx.supabase.co' }
$health = "$project/auth/v1/health"
Write-Host "Proyecto: $project"
Write-Host "Probando: $health"
try {
  $r = Invoke-WebRequest -Uri $health -UseBasicParsing -TimeoutSec 20
  Write-Host "OK HTTP $($r.StatusCode)" -ForegroundColor Green
} catch {
  Write-Host "FALLO: $($_.Exception.Message)" -ForegroundColor Red
  Write-Host "Si usa Tailscale/VPN: desconéctela y repita. Revise firewall/antivirus (inspección SSL)."
  exit 1
}