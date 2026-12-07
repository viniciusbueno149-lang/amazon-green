# ============================================================================
# Amazon Green - Script Seguro de Sincronizacao e Deploy no GitHub
# ============================================================================

$ErrorActionPreference = "Continue"

Write-Host ""
Write-Host "==========================================================" -ForegroundColor Green
Write-Host "   AMAZON GREEN - Atualizacao e Deploy no GitHub" -ForegroundColor Green
Write-Host "==========================================================" -ForegroundColor Green
Write-Host ""

# 1. Verificar Git
$gitVer = git --version 2>$null
if ($LASTEXITCODE -ne 0) {
    Write-Host "[ERRO] O Git nao esta instalado ou nao esta no PATH." -ForegroundColor Red
    exit 1
}
Write-Host "[OK] $gitVer" -ForegroundColor Cyan

# 2. Garantir repositorio inicializado no branch main
if (-not (Test-Path ".git")) {
    Write-Host "[INFO] Inicializando repositorio Git..." -ForegroundColor Yellow
    git init
    git branch -M main
}

# 3. Protecao contra vazamento de .env
git rm --cached .env 2>$null | Out-Null

# 4. Adicionar e commitar alteracoes locais pendentes
git add -A
$pending = git status --porcelain
if ($pending) {
    $msg = Read-Host "Mensagem do commit (Enter para usar mensagem padrao)"
    if ([string]::IsNullOrWhiteSpace($msg)) {
        $msg = "feat: update Amazon Green platform"
    }
    Write-Host "[INFO] Registrando commit..." -ForegroundColor Yellow
    git commit -m "$msg"
    if ($LASTEXITCODE -ne 0) {
        Write-Host "[ERRO] Falha ao criar o commit." -ForegroundColor Red
        exit 1
    }
} else {
    Write-Host "[OK] Working tree limpo (todos os arquivos ja estao commitados)." -ForegroundColor Cyan
}

# 5. Verificar ou configurar remote origin
$currentRemote = git remote get-url origin 2>$null
if (-not $currentRemote) {
    Write-Host ""
    $repoUrl = Read-Host "Informe a URL do repositorio no GitHub (ex: https://github.com/viniciusbueno149-lang/amazon-green.git)"
    if ([string]::IsNullOrWhiteSpace($repoUrl)) {
        Write-Host "[AVISO] Nenhuma URL informada. Operacao cancelada." -ForegroundColor Yellow
        exit 0
    }
    git remote add origin $repoUrl.Trim()
    $currentRemote = $repoUrl.Trim()
}

Write-Host "[OK] Repositorio remoto: $currentRemote" -ForegroundColor Cyan

# 6. Sincronizar com origin/main (evita erro non-fast-forward)
Write-Host "[INFO] Sincronizando com origin/main (git pull --rebase)..." -ForegroundColor Yellow
git pull --rebase --autostash origin main
if ($LASTEXITCODE -ne 0) {
    Write-Host "[AVISO] Conflito detectado durante o rebase. Resolva os conflitos ou use 'git rebase --abort'." -ForegroundColor Red
    exit 1
}

# 7. Enviar para o GitHub
Write-Host "[INFO] Enviando atualizacoes para o GitHub (git push -u origin main)..." -ForegroundColor Yellow
git push -u origin main

if ($LASTEXITCODE -eq 0) {
    Write-Host ""
    Write-Host "==========================================================" -ForegroundColor Green
    Write-Host "   SUCESSO! Amazon Green atualizado no GitHub!" -ForegroundColor Green
    Write-Host "==========================================================" -ForegroundColor Green
    Write-Host "Repositorio: $currentRemote" -ForegroundColor Cyan
    Write-Host ""
} else {
    Write-Host ""
    Write-Host "[ERRO] O envio (git push) falhou com codigo $LASTEXITCODE." -ForegroundColor Red
    Write-Host "Verifique sua autenticacao do GitHub no Windows Credential Manager ou Personal Access Token." -ForegroundColor Yellow
    exit 1
}
