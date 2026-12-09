# Amazon Green' — Monitoramento Ambiental & Silvicultura de Manaus

> **Plataforma de vigilância atmosférica (US EPA AQI), microclima equatorial e silvicultura urbana corretiva para os 63 bairros oficiais de Manaus, Amazonas.**

Com interface cartográfica de precisão inspirada no **Spade** e motor 3D próprio de **Árvore Digital Fatiada**, o **Amazon Green** cruza dados meteorológicos e de poluição em tempo real com modelos de recomposição florestal usando espécies nativas da Amazônia.

---

## Principais Funcionalidades

- **63 Bairros Oficiais de Manaus Georreferenciados**: Coordenadas exatas (`lat`, `lon`) distribuídas nas 6 zonas oficiais (Norte, Leste, Sul, Centro-Sul, Centro-Oeste e Oeste) com sincronização em lote em tempo real.
- **Árvore Digital 3D Fatiada (`tree3d.js`)**: Renderização topográfica/CAD 3D interativa de uma Sumaúma amazônica em 60fps reagindo ao cursor e à rolagem.
- **Extração Profunda US EPA AQI (Padrão 2024)**:
  - Fusão da **Open-Meteo CAMS Air Quality API** + **OpenWeatherMap** (via proxy seguro `.env` em `server.js` ou consulta direta no navegador em hospedagens estáticas como GitHub Pages e Cloudflare).
  - Cálculo oficial de sub-índices individuais (`PM2.5`, `PM10`, `O₃`, `NO₂`, `SO₂`, `CO`), `EAQI Europeu`, gases traço (`NO`, `NH₃`), Profundidade Óptica de Aerossóis/Fumaça (`AOD`), `Índice UV`, detecção do **Principal Poluente** e múltiplo da diretriz anual da **OMS**.
- **Cartografia 100% Gratuita (Sem API Key)**: Mapa interativo com **Leaflet.js** e camadas **Esri ArcGIS** (*Mapa Escuro*, *Ruas* e *Satélite*).
- **Cálculo Silvicultural**: Estimativa de mudas necessárias por bairro (absorção média de 22 kg CO₂/ano por árvore adulta) e recomendação de 8 espécies nativas amazônicas.

---

## Estrutura do Projeto

```text
amazon-green/
├── index.html           # Interface principal, Hero 3D, Scanner, Mapa e Modais
├── privacidade.html     # Política de Privacidade (LGPD), Segurança HTTP e Termos de Uso
├── styles.css           # Design system cartográfico, transições e responsividade
├── app.js               # Controlador da aplicação, gráficos 7D, mapa e telemetria
├── tree3d.js            # Motor 3D da Árvore Digital fatiada e animações de scroll
├── data.js              # Base dos 63 bairros oficiais, motor US EPA AQI e APIs
├── server.js            # Servidor HTTP local (porta 8080) e proxy seguro (.env)
├── _headers             # Política de Segurança HTTP do Cloudflare Pages (CSP, HSTS, etc.)
├── _redirects           # Rotas limpas (/privacidade e /politica-de-privacidade)
├── package.json         # Manifesto Node.js e scripts de execução
├── .env.example         # Modelo de variáveis de ambiente locais
├── deploy-github.ps1    # Script PowerShell para sincronizar e atualizar no GitHub
├── deploy-github.bat    # Atalho Windows para atualizar no GitHub
└── README.md            # Documentação do projeto
```

---

## Como Rodar Localmente

```powershell
node server.js
```
Acesse em seguida: **http://localhost:8080**

---

## Como Atualizar no GitHub

Execute o script automatizado (ele sincroniza eventuais alterações remotas com `git pull --rebase` antes de enviar):

```powershell
.\deploy-github.ps1
```

Ou diretamente via Git no terminal:

```powershell
git add .
git commit -m "feat: update Amazon Green"
git pull --rebase origin main
git push -u origin main
```

---

## Segurança & Cloudflare Pages (`amazongreen.com`)

- **`_headers`**: Aplica automaticamente `Content-Security-Policy` estrita, `Strict-Transport-Security` (HSTS 1 ano), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` (bloqueio de geolocalização/câmera/microfone), `Cross-Origin-Opener-Policy` e `Cross-Origin-Resource-Policy`, além de `Cache-Control` adequado para HTML, CSS e JS.
- **`_redirects`**: Disponibiliza rotas limpas `/privacidade` e `/politica-de-privacidade` para `privacidade.html` (conformidade LGPD — Lei nº 13.709/2018).
- **SSL/TLS no Cloudflare**: Assim que os nameservers do domínio `amazongreen.com` finalizarem a propagação no painel da Cloudflare, configure **SSL/TLS → Overview → Full (strict)** e ative **Always Use HTTPS**.

---

## Tecnologias Utilizadas

- **HTML5 & CSS3** (Custom Properties, CSS Grid, Clip-Path Architecture)
- **Vanilla JavaScript (ES6+) & HTML5 Canvas 3D**
- **Leaflet.js (v1.9.4) + Esri ArcGIS Basemaps**
- **Open-Meteo CAMS Air Quality & Forecast API + OpenWeatherMap API**
- **Google Fonts (`Plus Jakarta Sans` & `JetBrains Mono`)**
