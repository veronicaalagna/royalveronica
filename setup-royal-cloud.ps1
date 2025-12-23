[CmdletBinding()]
param(
  [ValidateSet("Postgres", "MySQL")]
  [string]$Provider = "Postgres",
  [Parameter(Mandatory=$true)]
  [string]$DatabaseUrl,
  [string]$ProjectRoot = (Get-Location).Path,
  [string]$StartUrl = "/admin",
  [switch]$InitGit,
  [switch]$SkipPWA
)
$ErrorActionPreference = "Stop"
function Info($m){ Write-Host "[INFO]  $m" -ForegroundColor Cyan }
function Ok($m){ Write-Host "[OK]    $m" -ForegroundColor Green }
function Warn($m){ Write-Host "[WARN]  $m" -ForegroundColor Yellow }
$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)
function W($path, $text){
  $dir = Split-Path $path -Parent
  if($dir -and -not (Test-Path $dir)){ New-Item -ItemType Directory -Force -Path $dir | Out-Null }
  [IO.File]::WriteAllText($path, $text, $Utf8NoBom)
  Info "Escrito: $path"
}

Info "Proyecto: $ProjectRoot"
Set-Location $ProjectRoot
try { node -v | Out-Null } catch { throw "Node no instalado" }
try { npm -v  | Out-Null } catch { throw "npm no instalado" }

if(!(Test-Path ".\prisma\schema.prisma")){ throw "No encontré prisma\schema.prisma" }

Info "npm install…"
npm install

# Ajustar provider a $Provider
$schemaPath = ".\prisma\schema.prisma"
$schema = Get-Content $schemaPath -Raw
$providerStr = if($Provider -eq "Postgres") {"postgresql"} else {"mysql"}

# Reemplazo correcto con Singleline
$schema = [regex]::Replace($schema,
  "datasource\s+db\s*\{[^}]*\}",
  "datasource db {`n  provider = ""$providerStr""`n  url      = env(""DATABASE_URL"")`n}",
  1, [System.Text.RegularExpressions.RegexOptions]::Singleline
)

# Arreglo robusto vatPct -> cierra modelo Invoice antes de InvoiceItem
$schema = [regex]::Replace(
  $schema,
  "vatPct[^\S\r\n]*Int\?.*?model\s+InvoiceItem",
  "vatPct  Int?`r`n}`r`n`r`nmodel InvoiceItem",
  1,
  [System.Text.RegularExpressions.RegexOptions]::Singleline
)

# Remover versión vieja duplicada (si existiera)
$patternDup = "(?s)enum\s+SupplierInvoiceType\s*\{.*?\}\s*model\s+SupplierInvoice\s*\{.*?\}\s*model\s+SupplierInvoiceItem\s*\{.*?\}"
if([regex]::IsMatch($schema, $patternDup)){ $schema = [regex]::Replace($schema, $patternDup, "", 1) }

W $schemaPath $schema
Ok "schema.prisma listo (provider=$providerStr)."

# Prisma client + migraciones
W ".\.env.local" "DATABASE_URL=""$DatabaseUrl""`r`nNODE_ENV=development`r`n"
if(!(Test-Path ".\.env.example")){ W ".\.env.example" "DATABASE_URL=`r`n" }

Info "prisma generate…"
npx prisma generate

if(Test-Path ".\prisma\migrations"){
  Info "migrate deploy…"
  npx prisma migrate deploy
} else {
  Info "migrate dev (init_cloud)…"
  npx prisma migrate dev --name init_cloud
}

# Test DB
if(!(Test-Path ".\scripts")){ New-Item -ItemType Directory -Path ".\scripts" | Out-Null }
if(!(Test-Path ".\lib")){ New-Item -ItemType Directory -Path ".\lib" | Out-Null }
if(!(Test-Path ".\lib\prisma.ts")){
  W ".\lib\prisma.ts" @"
import { PrismaClient } from "@prisma/client";
const g = globalThis as unknown as { prisma: PrismaClient };
export const prisma = g.prisma ?? new PrismaClient({ log: process.env.NODE_ENV === "development" ? ["query","error","warn"] : ["error"] });
if (process.env.NODE_ENV !== "production") g.prisma = prisma;
"@
}
if(!(Test-Path ".\scripts\test-db.ts")){
  W ".\scripts\test-db.ts" @"
import { prisma } from "../lib/prisma";
async function main(){ try { const r = await prisma.$queryRawUnsafe('SELECT 1 as ok'); console.log('DB OK:', r); } finally { await prisma.$disconnect(); } }
main().catch(e=>{ console.error(e); process.exit(1); });
"@
}

# PWA
if(-not $SkipPWA){
  Info "PWA (next-pwa + manifest)…"
  npm i next-pwa --save
  if(!(Test-Path ".\next.config.js")){
    W ".\next.config.js" @"
const withPWA = require('next-pwa')({ dest: 'public', register: true, skipWaiting: true });
module.exports = withPWA({});
"@
  } else {
    $cfg = Get-Content ".\next.config.js" -Raw
    if($cfg -notmatch "next-pwa"){
      $cfg = "const withPWA = require('next-pwa')({ dest: 'public', register: true, skipWaiting: true });`n" + $cfg + "`nmodule.exports = withPWA(module.exports||{});"
      W ".\next.config.js" $cfg
    }
  }
  if(!(Test-Path ".\public\manifest.json")){
    W ".\public\manifest.json" @"
{ "name": "DistribucionAdrian", "short_name": "Royal", "start_url": "$StartUrl", "display": "standalone", "background_color": "#ffffff", "theme_color": "#111111",
  "icons": [ { "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png" }, { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png" } ] }
"@
  }
  if(!(Test-Path ".\public\icons")){
    New-Item -ItemType Directory -Force -Path ".\public\icons" | Out-Null
    [IO.File]::WriteAllBytes(".\public\icons\icon-192.png", [byte[]]@())
    [IO.File]::WriteAllBytes(".\public\icons\icon-512.png", [byte[]]@())
  }
  $layoutPath = ".\app\layout.tsx"
  if(Test-Path $layoutPath){
    $layout = Get-Content $layoutPath -Raw
    if($layout -notmatch "manifest\.json"){
      $layout = $layout -replace "(</head>)",
      "<link rel=`"manifest`" href=`"/manifest.json`" />`n<meta name=`"theme-color`" content=`"#111111`" />`n<link rel=`"apple-touch-icon`" href=`"/icons/icon-192.png`" />`n</head>"
      W $layoutPath $layout
    }
  } else { Warn "No encontré app/layout.tsx; si usás pages/_document.tsx, agregalo ahí." }
}

# Git
if($InitGit -and -not (Test-Path ".\.git")){
  git init
  W ".\.gitignore" "node_modules`n.next`n.env`n.env.local`n.vercel`n"
  git add .
  git commit -m "Royal mobile listo (cloud + PWA)"
}

Ok "Terminado."
Write-Host "▶ Probar DB: npx tsx scripts/test-db.ts" -ForegroundColor Yellow
Write-Host "▶ Dev local: npm run dev" -ForegroundColor Yellow
Write-Host "▶ Build: npm run build" -ForegroundColor Yellow
