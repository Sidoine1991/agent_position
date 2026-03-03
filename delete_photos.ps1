# Script PowerShell pour faciliter la suppression des photos
# Usage: .\delete_photos.ps1 [options]

param(
    [switch]$DryRun,
    [int]$OlderThanDays = 0,
    [switch]$Help
)

function Show-Help {
    Write-Host "🗑️  Script de Suppression des Photos - Presence CCRB" -ForegroundColor Cyan
    Write-Host "============================================================" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "Usage:"
    Write-Host "    .\delete_photos.ps1 [options]"
    Write-Host ""
    Write-Host "Options:"
    Write-Host "    -DryRun              Mode previsualisation (aucune suppression reelle)"
    Write-Host "    -OlderThanDays <N>   Supprimer seulement les photos de plus de N jours"
    Write-Host "    -Help                Afficher cette aide"
    Write-Host ""
    Write-Host "Exemples:"
    Write-Host "    .\delete_photos.ps1 -DryRun"
    Write-Host "    .\delete_photos.ps1 -DryRun -OlderThanDays 30"
    Write-Host "    .\delete_photos.ps1 -OlderThanDays 60"
    Write-Host ""
    Write-Host "⚠️  ATTENTION: Pour vraiment supprimer, vous devez:"
    Write-Host "    1. Ouvrir delete_all_photos.js"
    Write-Host "    2. Changer CONFIRM_DELETE de false a true"
    Write-Host "    3. Relancer le script"
    Write-Host ""
}

if ($Help) {
    Show-Help
    exit 0
}

# Verifier que Node.js est installe
try {
    $nodeVersion = node --version
    Write-Host "✅ Node.js detecte: $nodeVersion" -ForegroundColor Green
} catch {
    Write-Host "❌ Node.js n'est pas installe ou non disponible dans le PATH" -ForegroundColor Red
    exit 1
}

# Verifier que le script Node.js existe
if (-not (Test-Path "delete_all_photos.js")) {
    Write-Host "❌ Le fichier delete_all_photos.js n'existe pas dans le repertoire actuel" -ForegroundColor Red
    exit 1
}

# Construire la commande
$command = "node delete_all_photos.js"

if ($DryRun) {
    $command += " --dry-run"
    Write-Host ""
    Write-Host "⚠️  MODE DRY-RUN active - Aucune suppression reelle" -ForegroundColor Yellow
    Write-Host ""
}

if ($OlderThanDays -gt 0) {
    $command += " --older-than-days $OlderThanDays"
    Write-Host "📅 Filtre: Photos de plus de $OlderThanDays jours" -ForegroundColor Cyan
    Write-Host ""
}

# Avertissement si pas en mode dry-run
if (-not $DryRun) {
    Write-Host ""
    Write-Host "⚠️  ATTENTION: Mode suppression reel active!" -ForegroundColor Red
    Write-Host "   Assurez-vous d'avoir mis CONFIRM_DELETE = true dans delete_all_photos.js" -ForegroundColor Yellow
    Write-Host ""
    
    $confirm = Read-Host "Continuer? (o/N)"
    if ($confirm -ne "o" -and $confirm -ne "O" -and $confirm -ne "oui") {
        Write-Host ""
        Write-Host "❌ Operation annulee" -ForegroundColor Yellow
        Write-Host ""
        exit 0
    }
}

# Executer la commande
Write-Host ""
Write-Host "🚀 Execution du script..." -ForegroundColor Green
Write-Host ""
Write-Host ("=" * 60) -ForegroundColor Gray
Write-Host ""

Invoke-Expression $command

$exitCode = $LASTEXITCODE

Write-Host ""
Write-Host ("=" * 60) -ForegroundColor Gray

if ($exitCode -eq 0) {
    Write-Host ""
    Write-Host "✅ Script termine avec succes" -ForegroundColor Green
    Write-Host ""
} else {
    Write-Host ""
    Write-Host "❌ Le script s'est termine avec des erreurs (code: $exitCode)" -ForegroundColor Red
    Write-Host ""
    
    # Verifier si c'est une erreur de quota
    if ($exitCode -ne 0) {
        Write-Host "💡 Si l'erreur concerne le quota Supabase:" -ForegroundColor Yellow
        Write-Host "   1. Contactez le support: https://supabase.help" -ForegroundColor White
        Write-Host "   2. Liberez de l'espace dans votre projet Supabase" -ForegroundColor White
        Write-Host "   3. Ou mettez a niveau votre plan" -ForegroundColor White
        Write-Host ""
    }
}

exit $exitCode
