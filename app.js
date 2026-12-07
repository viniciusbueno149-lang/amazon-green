// ============================================================================
// AMAZON GREEN — Scientific Editorial Application Logic
// Dantora Aesthetic Standard · Bespoke Human Craft
// ============================================================================

class AmazonGreenApp {
  constructor() {
    this.currentView = 'overview';
    this.currentFilter = 'all';
    this.currentZoneFilter = 'all';
    this.searchQuery = '';
    this.stats = getEstatisticasGerais();
    this.zonaRanking = getRankingZonas();
    this.map = null;
    this.markersGroup = null;
    this.liveWeather = null;
    this.heroBairroIndex = Math.max(0, BAIRROS_MANAUS.findIndex(b => b.nome === 'Centro'));
    this.scanBairroIndex = Math.max(0, BAIRROS_MANAUS.findIndex(b => b.nome === 'Adrianópolis'));
    this.displayedHeroBairro = null;
    this.displayedScanBairro = null;
    this.currentChartMode = 'aqi';
    this.currentMapFilter = 'all';
  }

  async init() {
    this.renderAirDeepPanel();
    this.renderMetricsRow();
    this.renderGauge();
    this.renderDistribution();
    this.renderFeaturedTrio();
    this.syncStatementTickers();
    this.renderZonalArchitecture();
    this.renderTerritorios();
    this.renderSilvicultura();
    this.setupEventListeners();

    // Initialize 3D Topographic Sliced Digital Trees (Hero + Scanner)
    if (window.DigitalTree3D) {
      this.heroTree = new DigitalTree3D('ambient-canvas', { variant: 'hero', initialAngle: 0.35 });
      this.scannerTree = new DigitalTree3D('scanner-tree-canvas', { variant: 'scanner', initialAngle: 2.1 });
    }

    // Initialize Spade scroll-reveal & odometer counters
    if (window.SpadeMotion) {
      SpadeMotion.initScrollReveals();
    }

    // Start live cycling telemetry around both 3D Digital Trees
    this.startLiveTreeTelemetryCycle();

    // Initialize Map immediately (never blocked by network telemetry)
    this.initMap();

    // Fetch live meteorological telemetry
    await this.loadTelemetry();
  }

  syncStatementTickers() {
    const b1 = BAIRROS_MANAUS.find(x => x.nome === 'Distrito Industrial II');
    const b2 = BAIRROS_MANAUS.find(x => x.nome === 'Tarumã');
    const el1 = document.getElementById('stmt-ticker-1');
    const el2 = document.getElementById('stmt-ticker-2');
    if (el1 && b1) el1.textContent = `IQA ${b1.iqa}`;
    if (el2 && b2) el2.textContent = `IQA ${b2.iqa}`;
  }

  // ============================================================
  // NAVIGATION & VIEW SWITCHER (with Spade Progress Curtain)
  // ============================================================
  switchView(viewName) {
    this.currentView = viewName;

    const bar = document.getElementById('view-transition-bar');
    if (bar) {
      bar.style.width = '0%';
      bar.classList.add('is-running');
      requestAnimationFrame(() => {
        bar.style.width = '100%';
      });
      setTimeout(() => {
        bar.classList.remove('is-running');
        bar.style.width = '0%';
      }, 420);
    }
    
    document.querySelectorAll('.view-panel').forEach(panel => {
      panel.classList.remove('active');
    });

    const targetPanel = document.getElementById(`view-${viewName}`);
    if (targetPanel) targetPanel.classList.add('active');

    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });

    if (viewName === 'cartografia' && this.map) {
      setTimeout(() => {
        this.map.invalidateSize();
      }, 120);
    } else if (viewName === 'overview') {
      requestAnimationFrame(() => {
        if (this.heroTree) this.heroTree.resize();
        if (this.scannerTree) this.scannerTree.resize();
        this.renderTimeseriesChart(this.currentChartMode);
      });
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  openCurrentHeroBairro() {
    const b = this.displayedHeroBairro || BAIRROS_MANAUS[0];
    if (b) this.openBairroModal(b.nome);
  }

  openCurrentScanBairro() {
    const b = this.displayedScanBairro || BAIRROS_MANAUS[0];
    if (b) this.openBairroModal(b.nome);
  }

  startLiveTreeTelemetryCycle() {
    const updateHeroAndScan = () => {
      const hb = BAIRROS_MANAUS[this.heroBairroIndex % BAIRROS_MANAUS.length];
      const sb = BAIRROS_MANAUS[this.scanBairroIndex % BAIRROS_MANAUS.length];
      this.displayedHeroBairro = hb;
      this.displayedScanBairro = sb;

      const setTxt = (id, txt) => {
        const el = document.getElementById(id);
        if (el) el.textContent = txt;
      };

      if (hb) {
        const codeNum = String(100000 + this.heroBairroIndex * 137).slice(-6);
        setTxt('hero-sensor-id', `AMZ-MAO-${codeNum}`);
        const locEl = document.getElementById('hero-sensor-loc');
        if (locEl) {
          locEl.innerHTML = `${escapeHtml(hb.nome.toUpperCase())} · ${escapeHtml(hb.zona.toUpperCase())}<br>MANAUS, AM — BRASIL<br>(${hb.lat.toFixed(4)}, ${hb.lng.toFixed(4)})`;
        }
        setTxt('hero-card-bairro', `${hb.nome} · ${hb.zona.replace('Zona ', '')}`);
        setTxt('hero-card-meta', `IQA ${hb.iqa} (${hb.classificacao}) · ${hb.temperatura}°C · ${hb.umidade}%`);
        const treesEl = document.getElementById('hero-card-trees');
        if (treesEl && window.SpadeMotion) {
          treesEl.dataset.count = hb.arvoresNecessarias;
          treesEl.dataset.prefix = '+';
          SpadeMotion.animateValue(treesEl);
        }
      }

      if (sb) {
        setTxt('scan-bairro', sb.nome);
        setTxt('scan-zona', sb.zona);
        setTxt('scan-temp', `${sb.temperatura}°C`);
        setTxt('scan-umid', `${sb.umidade}%`);
        setTxt('scan-copa', `${sb.coberturaVegetal}%`);
        setTxt('scan-lat', sb.lat.toFixed(4));
        setTxt('scan-lng', sb.lng.toFixed(4));
        setTxt('scan-iqa', `${sb.iqa} · ${sb.classificacao}`);
        setTxt('scan-card-title', `${sb.nome} (${sb.zona.replace('Zona ', '')})`);
        setTxt('scan-card-sub', `Cobertura atual ${sb.coberturaVegetal}% · Uso ${sb.tipo}`);
        const scanTreesEl = document.getElementById('scan-card-trees');
        if (scanTreesEl && window.SpadeMotion) {
          scanTreesEl.dataset.count = sb.arvoresNecessarias;
          scanTreesEl.dataset.prefix = '+';
          scanTreesEl.dataset.suffix = ' mudas';
          SpadeMotion.animateValue(scanTreesEl);
        }
      }

      this.heroBairroIndex = (this.heroBairroIndex + 5) % BAIRROS_MANAUS.length;
      this.scanBairroIndex = (this.scanBairroIndex + 7) % BAIRROS_MANAUS.length;
    };

    updateHeroAndScan();
    setInterval(updateHeroAndScan, 3600);
  }

  renderFeaturedTrio() {
    const container = document.getElementById('featured-trio-cards');
    if (!container) return;
    const picks = [
      BAIRROS_MANAUS.find(b => b.nome === 'Cidade Nova') || BAIRROS_MANAUS[0],
      BAIRROS_MANAUS.find(b => b.nome === 'Distrito Industrial I') || BAIRROS_MANAUS[1],
      BAIRROS_MANAUS.find(b => b.nome === 'Centro') || BAIRROS_MANAUS[2],
    ];

    container.innerHTML = picks.map((b, idx) => `
      <div class="trio-pair-card ${idx === 1 ? 'highlighted' : ''}" onclick="app.openBairroModal('${b.nome}')">
        <span class="trio-zone-chip">${b.zona}</span>
        <div class="trio-top">
          <div>
            <div class="trio-name">${b.nome}</div>
            <div class="trio-coords">${b.temperatura}°C · ${b.umidade}% umid · (${b.lat.toFixed(3)}, ${b.lng.toFixed(3)})</div>
          </div>
          <div class="trio-iqa" style="color: ${b.classificacaoObj.color};">IQA ${b.iqa}</div>
        </div>
        <div class="trio-bottom">
          <span>🌳 Meta de Plantio</span>
          <span class="trio-trees-val" data-count="${b.arvoresNecessarias}" data-prefix="+" data-suffix=" mudas">+${this.formatNumber(b.arvoresNecessarias)} mudas</span>
        </div>
      </div>
    `).join('');
  }

  setupEventListeners() {
    const searchInput = document.getElementById('search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.searchQuery = e.target.value.toLowerCase().trim();
        this.filterBairros();
      });
    }

    const overlay = document.getElementById('modal-overlay');
    if (overlay) {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) this.closeModal();
      });
    }

    const termOverlay = document.getElementById('terminal-modal-overlay');
    if (termOverlay) {
      termOverlay.addEventListener('click', (e) => {
        if (e.target === termOverlay) this.closeTerminalModal();
      });
    }

    const termInput = document.getElementById('term-input');
    if (termInput) {
      termInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          this.executeTerminalCmd(termInput.value);
          termInput.value = '';
        }
      });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.closeModal();
        this.closeTerminalModal();
      }
    });
  }

  // ============================================================
  // METEOROLOGICAL TELEMETRY
  // ============================================================
  async loadTelemetry() {
    try {
      this.liveWeather = await fetchMeteorologiaAoVivoManaus();
      if (!this.liveWeather) return;

      const setVal = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
      };

      setVal('tele-source', this.liveWeather.origem);
      setVal('tele-temp', `${this.liveWeather.temperatura}°C`);
      setVal('tele-temp80', `${this.liveWeather.temp80m ?? '--'}°C`);
      setVal('tele-gradient', `${this.liveWeather.gradienteVertical ?? '--'}°C`);
      setVal('tele-feels', `${this.liveWeather.sensacaoTermica}°C`);
      setVal('tele-humidity', `${this.liveWeather.umidade}%`);
      setVal('tele-wind', `${this.liveWeather.ventoKmH} km/h`);
      setVal('tele-vis', `${this.liveWeather.visibilidadeKm ?? '--'} km`);

      const kicker = document.getElementById('live-weather-kicker');
      if (kicker) {
        const pp = this.liveWeather.principalPoluente;
        const ppStr = pp ? ` · Poluente: ${pp.codigo} (${pp.valor} ${pp.unidade})` : '';
        const usLbl = this.liveWeather.classificacaoObj?.usLabel || this.liveWeather.classificacao;
        kicker.textContent = `MANAUS AGORA: ${this.liveWeather.temperatura}°C · ${this.liveWeather.umidade}% UMID · US AQI ${this.liveWeather.iqa} (${usLbl})${ppStr}`;
      }

      // Refresh all city-wide components with live-calibrated 63-bairro data
      this.stats = getEstatisticasGerais();
      this.zonaRanking = getRankingZonas();
      this.renderAirDeepPanel();
      this.renderMetricsRow();
      this.renderGauge();
      this.renderDistribution();
      this.renderFeaturedTrio();
      this.syncStatementTickers();
      this.renderZonalArchitecture();
      this.filterBairros();
      this.renderSilvicultura();
      this.renderMapMarkers(this.currentMapFilter || 'all');
      this.renderTimeseriesChart(this.currentChartMode);
    } catch (err) {
      console.warn("Telemetria:", err);
    }
  }

  renderAirDeepPanel() {
    const container = document.getElementById('air-deep-panel');
    if (!container) return;

    const w = this.liveWeather || BAIRROS_MANAUS[0];
    const pol = w.poluentes || {};
    const sub = w.subIndices || { pm25: w.iqa, pm10: 15, o3: 28, no2: 4, so2: 2, co: 3 };
    const pp = w.principalPoluente || { codigo: 'PM2.5', valor: pol.pm25 || 11.1, unidade: 'µg/m³', multiploOms: 2.2 };
    const cls = w.classificacaoObj || CLASSIFICACAO_AR[3];
    const isDarkBg = w.iqa > 100;
    const bannerTextColor = isDarkBg ? '#FFFFFF' : '#111710';
    const windStr = this.liveWeather ? `${this.liveWeather.ventoKmH} km/h` : '9.5 km/h';

    const pillColor = (aqi) => {
      if (aqi <= 50) return '#57cc99';
      if (aqi <= 100) return '#E5B82E';
      if (aqi <= 150) return '#ef476f';
      return '#ff6b6b';
    };

    container.innerHTML = `
      <div class="iqair-master-card">
        <div class="iqair-banner-top" style="background: ${cls.color}; color: ${bannerTextColor};">
          <div class="iqair-score-row">
            <div class="iqair-score-left">
              <div class="iqair-box-badge">
                <div class="iqair-box-num">${w.iqa}</div>
                <div class="iqair-box-unit">US AQI*</div>
              </div>
              <div>
                <div class="iqair-status-title">${cls.usLabel || cls.label}</div>
                <div class="iqair-status-sub">Grau local: ${cls.label} · EAQI Europeu: ${w.europeanAqi ?? '--'}</div>
              </div>
            </div>
            <div style="font-family: var(--font-mono); font-size: 0.72rem; font-weight: 800; padding: 5px 10px; border-radius: 4px; background: rgba(0,0,0,0.12);">
              ${pp.multiploOms}× OMS
            </div>
          </div>
          <div class="iqair-main-pollutant-row">
            <span>Principal poluente: <strong>${pp.codigo}</strong></span>
            <span style="font-family: var(--font-mono); font-weight: 800;">${pp.valor} ${pp.unidade}</span>
          </div>
        </div>
        <div class="iqair-weather-strip">
          <span>🌡️ ${w.temperatura}°C</span>
          <span>💨 ${windStr}</span>
          <span>💧 ${w.umidade}%</span>
          <span>☀️ UV ${pol.uvIndex ?? '2.1'}</span>
          <span>🌫️ AOD ${pol.aod ?? '0.45'}</span>
        </div>
      </div>

      <div class="subindices-matrix-card">
        <div class="subindices-header">
          <span>▶ DECOMPOSIÇÃO DE POLUENTES &amp; SUB-ÍNDICES EPA</span>
          <span style="color: #A4B29F;">CAMS + OPENWEATHER</span>
        </div>
        <div class="subindices-grid">
          <div class="subindex-tile">
            <div class="subindex-top"><span>PM2.5</span><span class="subindex-aqi-pill" style="background:${pillColor(sub.pm25)};">AQI ${sub.pm25}</span></div>
            <div class="subindex-conc">${pol.pm25} <span class="subindex-unit">µg/m³</span></div>
          </div>
          <div class="subindex-tile">
            <div class="subindex-top"><span>PM10</span><span class="subindex-aqi-pill" style="background:${pillColor(sub.pm10)};">AQI ${sub.pm10}</span></div>
            <div class="subindex-conc">${pol.pm10} <span class="subindex-unit">µg/m³</span></div>
          </div>
          <div class="subindex-tile">
            <div class="subindex-top"><span>O₃</span><span class="subindex-aqi-pill" style="background:${pillColor(sub.o3)};">AQI ${sub.o3}</span></div>
            <div class="subindex-conc">${pol.o3} <span class="subindex-unit">µg/m³</span></div>
          </div>
          <div class="subindex-tile">
            <div class="subindex-top"><span>NO₂</span><span class="subindex-aqi-pill" style="background:${pillColor(sub.no2)};">AQI ${sub.no2}</span></div>
            <div class="subindex-conc">${pol.no2} <span class="subindex-unit">µg/m³</span></div>
          </div>
          <div class="subindex-tile">
            <div class="subindex-top"><span>SO₂</span><span class="subindex-aqi-pill" style="background:${pillColor(sub.so2)};">AQI ${sub.so2}</span></div>
            <div class="subindex-conc">${pol.so2} <span class="subindex-unit">µg/m³</span></div>
          </div>
          <div class="subindex-tile">
            <div class="subindex-top"><span>CO</span><span class="subindex-aqi-pill" style="background:${pillColor(sub.co)};">AQI ${sub.co}</span></div>
            <div class="subindex-conc">${pol.coUg ?? Math.round((pol.co || 0.2) * 1145)} <span class="subindex-unit">µg/m³</span></div>
          </div>
          <div class="subindex-tile">
            <div class="subindex-top"><span>NO / NH₃</span><span style="color:#9CE85A;">TRAÇO</span></div>
            <div class="subindex-conc">${pol.no ?? 0.03}/${pol.nh3 ?? 0.02} <span class="subindex-unit">µg/m³</span></div>
          </div>
          <div class="subindex-tile">
            <div class="subindex-top"><span>POEIRA</span><span style="color:#9CE85A;">SAT</span></div>
            <div class="subindex-conc">${pol.dust ?? 0} <span class="subindex-unit">µg/m³</span></div>
          </div>
        </div>
      </div>
    `;
  }

  setChartMode(mode) {
    this.currentChartMode = mode;
    document.querySelectorAll('#overview-chart-tabs .seg-btn').forEach(btn => {
      btn.classList.remove('active');
    });
    const activeBtn = document.getElementById(`chart-tab-${mode}`);
    if (activeBtn) activeBtn.classList.add('active');
    this.renderTimeseriesChart(mode);
  }

  renderTimeseriesChart(mode = 'aqi') {
    const canvas = document.getElementById('weather-timeseries-chart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const wrap = canvas.parentElement;
    if (!wrap || wrap.clientWidth <= 24 || wrap.clientHeight <= 24) return;
    canvas.width = wrap.clientWidth - 24;
    canvas.height = wrap.clientHeight - 24;

    const w = canvas.width;
    const h = canvas.height;

    let series = [];
    const hourly = this.liveWeather && this.liveWeather.hourly;
    const hourlyAir = this.liveWeather && this.liveWeather.hourlyAir;

    if (hourlyAir && mode === 'aqi' && Array.isArray(hourlyAir.us_aqi)) {
      series = hourlyAir.us_aqi.filter(v => v != null).slice(-168);
    } else if (hourlyAir && mode === 'pm25' && Array.isArray(hourlyAir.pm2_5)) {
      series = hourlyAir.pm2_5.filter(v => v != null).slice(-168);
    } else if (hourly && mode === 'temp' && Array.isArray(hourly.temperature_2m)) {
      series = hourly.temperature_2m.filter(v => v != null).slice(-168);
    } else if (hourly && mode === 'humid' && Array.isArray(hourly.relative_humidity_2m)) {
      series = hourly.relative_humidity_2m.filter(v => v != null).slice(-168);
    } else if (hourly && mode === 'vis' && Array.isArray(hourly.visibility)) {
      series = hourly.visibility.filter(v => v != null).slice(-168).map(v => parseFloat((v / 1000).toFixed(1)));
    }

    if (!series.length) {
      const baseAqi = this.liveWeather ? this.liveWeather.iqa : 58;
      const baseTemp = this.liveWeather ? this.liveWeather.temperatura : 30.2;
      const baseHum = this.liveWeather ? this.liveWeather.umidade : 76;
      for (let i = 0; i < 96; i++) {
        const wave = Math.sin((i / 24) * Math.PI * 2);
        if (mode === 'aqi') series.push(Math.round(baseAqi + wave * 12));
        else if (mode === 'pm25') series.push(parseFloat((12.5 + wave * 3.8).toFixed(1)));
        else if (mode === 'temp') series.push(parseFloat((baseTemp - 2 + wave * 3.2).toFixed(1)));
        else if (mode === 'humid') series.push(Math.round(baseHum - wave * 12));
        else series.push(parseFloat((11.5 - wave * 2.1).toFixed(1)));
      }
    }

    const highlightEl = document.getElementById('chart-highlight-val');
    const labelEl = document.getElementById('chart-highlight-lbl');
    const latest = series[series.length - 1];
    if (highlightEl && labelEl) {
      if (mode === 'aqi') {
        highlightEl.textContent = `${latest} US AQI`;
        labelEl.textContent = 'Índice Oficial US EPA AQI · Série horária CAMS (7 dias)';
      } else if (mode === 'pm25') {
        highlightEl.textContent = `${latest} µg/m³`;
        labelEl.textContent = 'Material Particulado Fino PM2.5 · Diretriz OMS: 5.0 µg/m³';
      } else if (mode === 'temp') {
        highlightEl.textContent = `${latest}°C`;
        labelEl.textContent = 'Temperatura de superfície (2m) · Série recente';
      } else if (mode === 'humid') {
        highlightEl.textContent = `${latest}%`;
        labelEl.textContent = 'Umidade relativa do ar · Série recente';
      } else {
        highlightEl.textContent = `${latest} km`;
        labelEl.textContent = 'Visibilidade horizontal · Série recente';
      }
    }

    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = '#EAECE8';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    for (let g = 1; g <= 3; g++) {
      const y = (h / 4) * g;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    const minVal = Math.min(...series) - 1;
    const maxVal = Math.max(...series) + 1;
    const range = Math.max(maxVal - minVal, 1);

    ctx.beginPath();
    series.forEach((val, idx) => {
      const x = (idx / Math.max(series.length - 1, 1)) * w;
      const y = h - 16 - ((val - minVal) / range) * (h - 32);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    const strokeMap = { aqi: '#C96D32', pm25: '#9B2226', temp: '#C96D32', humid: '#0D2C26', vis: '#162614' };
    ctx.strokeStyle = strokeMap[mode] || '#162614';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fillStyle = (mode === 'aqi' || mode === 'pm25' || mode === 'temp')
      ? 'rgba(201, 109, 50, 0.11)'
      : 'rgba(156, 232, 90, 0.22)';
    ctx.fill();
  }

  // ============================================================
  // OVERVIEW RENDERING
  // ============================================================
  renderMetricsRow() {
    const container = document.getElementById('stats-grid');
    if (!container) return;
    const s = this.stats;

    container.innerHTML = `
      <div class="metric-cell">
        <div class="metric-header">Rede Cadastrada</div>
        <div class="metric-big">${s.totalBairros}</div>
        <div class="metric-caption">Bairros monitorados em Manaus</div>
      </div>
      <div class="metric-cell">
        <div class="metric-header">Índice Geral de Ar</div>
        <div class="metric-big" style="color: ${s.classificacaoMedia.color};">${s.iqaMedia}</div>
        <div class="metric-caption">Faixa: ${s.classificacaoMedia.label}</div>
      </div>
      <div class="metric-cell">
        <div class="metric-header">Temperatura Média</div>
        <div class="metric-big">${s.tempMedia}°C</div>
        <div class="metric-caption">Microclima urbano equatorial</div>
      </div>
      <div class="metric-cell">
        <div class="metric-header">Umidade Relativa</div>
        <div class="metric-big">${s.umidadeMedia}%</div>
        <div class="metric-caption">Vapor atmosférico amazônico</div>
      </div>
      <div class="metric-cell">
        <div class="metric-header">Déficit Arbóreo</div>
        <div class="metric-big" style="color: var(--green-forest);">${this.formatNumber(s.totalArvores)}</div>
        <div class="metric-caption">Mudas nativas demandadas</div>
      </div>
      <div class="metric-cell">
        <div class="metric-header">Potencial de Sequestro</div>
        <div class="metric-big">${this.formatNumber(Math.round(s.totalCO2 / 1000))} t</div>
        <div class="metric-caption">CO₂ anual após maturação</div>
      </div>
    `;
  }

  renderGauge() {
    const container = document.getElementById('gauge-container');
    if (!container) return;
    const s = this.stats;
    const cls = s.classificacaoMedia;
    const ratio = Math.min(s.iqaMedia / 250, 1);
    const circumference = Math.PI * 90;
    const offset = circumference * (1 - ratio);

    container.innerHTML = `
      <div class="section-kicker">QUALIDADE DO AR INTEGRADA</div>
      <h3 style="font-size: 1.25rem; font-weight: 800; color: var(--ink-primary); margin-bottom: 24px;">IQA Médio Metropolitano</h3>
      <div class="gauge-lockup">
        <div class="gauge-canvas-wrap">
          <svg class="gauge-svg" viewBox="0 0 200 120">
            <path class="gauge-base" d="M 20 110 A 80 80 0 0 1 180 110" />
            <path class="gauge-active" d="M 20 110 A 80 80 0 0 1 180 110"
              stroke="${cls.color}"
              stroke-dasharray="${circumference}"
              stroke-dashoffset="${offset}" />
          </svg>
          <div class="gauge-center-reading">
            <div class="gauge-num" style="color: ${cls.color};">${s.iqaMedia}</div>
            <div class="gauge-tag" style="color: ${cls.color};">${cls.label}</div>
          </div>
        </div>
        <div class="gauge-axis">
          ${CLASSIFICACAO_AR.map(c => `
            <div class="axis-segment">
              <div class="axis-line" style="background: ${c.color};"></div>
              <div class="axis-name">${c.label}</div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  renderDistribution() {
    const container = document.getElementById('distribution-container');
    if (!container) return;
    const counts = this.stats.contagemClassificacao;
    const total = this.stats.totalBairros;

    container.innerHTML = `
      <div class="section-kicker">CURVA EPIDEMIOLÓGICA ATMOSFÉRICA</div>
      <h3 style="font-size: 1.25rem; font-weight: 800; color: var(--ink-primary); margin-bottom: 24px;">Distribuição de Risco Urbano</h3>
      <div>
        ${CLASSIFICACAO_AR.map(c => {
          const count = counts[c.label] || 0;
          const pct = total > 0 ? (count / total) * 100 : 0;
          return `
            <div class="dist-item">
              <div class="dist-name" style="color: ${c.color};">${c.label}</div>
              <div class="dist-track">
                <div class="dist-fill" style="width: ${pct}%; background: ${c.color};">
                  <span class="dist-count">${count}</span>
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  renderZonalArchitecture() {
    const container = document.getElementById('zones-grid');
    if (!container) return;

    container.innerHTML = this.zonaRanking.map(z => `
      <div class="zone-tile" onclick="app.switchView('territorios'); app.setZoneFilter('${z.zona}');">
        <div class="zone-tile-top">
          <div>
            <div class="zone-title">${z.zona}</div>
            <span class="zone-badge" style="background: ${z.classificacaoObj.color}18; color: ${z.classificacaoObj.color};">
              ${z.classificacao}
            </span>
          </div>
          <span style="font-size: 1.1rem; color: var(--green-hunter);">↗</span>
        </div>
        <div class="zone-data-strip">
          <div class="zone-datum">
            <div class="zone-datum-val">${z.totalBairros}</div>
            <div class="zone-datum-lbl">Bairros</div>
          </div>
          <div class="zone-datum">
            <div class="zone-datum-val" style="color: ${z.classificacaoObj.color};">${z.iqaMedia}</div>
            <div class="zone-datum-lbl">IQA Médio</div>
          </div>
          <div class="zone-datum">
            <div class="zone-datum-val" style="color: var(--green-forest);">${this.formatNumber(z.totalArvores)}</div>
            <div class="zone-datum-lbl">Mudas</div>
          </div>
        </div>
      </div>
    `).join('');
  }

  // ============================================================
  // CARTOGRAFIA (LEAFLET + CARTO DARK MATTER)
  // ============================================================
  initMap() {
    const el = document.getElementById('manaus-map');
    if (!el || typeof L === 'undefined') return;

    this.map = L.map('manaus-map', {
      center: [-3.0850, -60.0200],
      zoom: 12,
      zoomControl: true
    });

    const esriDarkBase = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
      attribution: 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ',
      maxZoom: 16
    });

    const esriDarkLabels = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 16,
      pane: 'overlayPane'
    });

    const esriDarkGroup = L.layerGroup([esriDarkBase, esriDarkLabels]);

    const esriStreet = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
      attribution: 'Tiles &copy; Esri',
      maxZoom: 19
    });

    const esriSat = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      attribution: 'Tiles &copy; Esri',
      maxZoom: 19
    });

    // Inicia com Esri Dark Gray nativo (100% gratuito, sem API key e funciona em file://)
    el.classList.remove('osm-dark-tiles');
    esriDarkGroup.addTo(this.map);

    L.control.layers({
      'Mapa Escuro (Esri)': esriDarkGroup,
      'Mapa Ruas (Esri)': esriStreet,
      'Satélite (Esri)': esriSat
    }, null, { position: 'topright' }).addTo(this.map);

    this.markersGroup = L.layerGroup().addTo(this.map);
    this.renderMapMarkers('all');
  }

  renderMapMarkers(filterType = 'all') {
    this.currentMapFilter = filterType;
    if (!this.markersGroup) return;
    this.markersGroup.clearLayers();

    let bairros = [...BAIRROS_MANAUS];
    if (filterType === 'criticos') {
      bairros = bairros.filter(b => b.iqa > 70);
    } else if (filterType === 'otimos') {
      bairros = bairros.filter(b => b.iqa <= 50);
    }

    bairros.forEach(b => {
      const radius = 8 + Math.min(b.iqa / 24, 11);
      const circle = L.circleMarker([b.lat, b.lng], {
        radius: radius,
        fillColor: b.classificacaoObj.color,
        color: '#FFFFFF',
        weight: 1.5,
        opacity: 0.9,
        fillOpacity: 0.85
      });

      const popup = `
        <div style="font-family: var(--font-display); min-width: 210px;">
          <div style="font-weight: 800; font-size: 1.05rem; color: #FFFFFF; margin-bottom: 2px;">${b.nome}</div>
          <div style="font-size: 0.68rem; color: #98ADA5; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 10px;">${b.zona} · ${b.tipo}</div>
          
          <div style="display: flex; justify-content: space-between; align-items: center; background: rgba(255, 255, 255, 0.07); padding: 8px 12px; border-radius: 8px; margin-bottom: 8px;">
            <span style="font-size: 0.72rem; color: #CFD8DC; font-weight: 600;">Índice IQA</span>
            <span style="font-weight: 800; color: ${b.classificacaoObj.color};">${b.iqa} (${b.classificacao})</span>
          </div>

          <div style="font-size: 0.74rem; color: #B0BEC5; margin-bottom: 8px;">
            Temp: <strong>${b.temperatura}°C</strong> · Umid: <strong>${b.umidade}%</strong> · Copa: <strong>${b.coberturaVegetal}%</strong>
          </div>

          <div style="background: rgba(212, 236, 88, 0.12); padding: 8px 12px; border-radius: 8px; font-size: 0.74rem; color: #D4EC58; font-weight: 700; margin-bottom: 10px;">
            Demanda: <strong>${this.formatNumber(b.arvoresNecessarias)}</strong> mudas nativas
          </div>

          <button onclick="app.openBairroModal('${b.nome}')" style="width: 100%; background: #D4EC58; color: #0A382C; border: none; padding: 7px; border-radius: 6px; font-size: 0.74rem; font-weight: 800; cursor: pointer;">
            Abrir Diagnóstico Completo ↗
          </button>
        </div>
      `;

      circle.bindPopup(popup, { className: 'custom-map-popup' });
      this.markersGroup.addLayer(circle);
    });
  }

  filterMapMarkers(type) {
    document.querySelectorAll('#view-cartografia .segment-filter .seg-btn').forEach(b => b.classList.remove('active'));
    const btn = document.getElementById(`map-btn-${type}`);
    if (btn) btn.classList.add('active');
    this.renderMapMarkers(type);
  }

  // ============================================================
  // TERRITORIOS (BAIRROS)
  // ============================================================
  renderTerritorios() {
    this.renderFilters();
    this.filterBairros();
  }

  renderFilters() {
    const container = document.getElementById('bairro-filters');
    if (!container) return;
    const zonas = ['all', ...Object.keys(ZONAS)];
    const classes = ['all', ...CLASSIFICACAO_AR.map(c => c.label)];

    container.innerHTML = `
      <div class="filter-strip">
        <span style="font-size: 0.65rem; font-weight: 800; color: var(--ink-faint); text-transform: uppercase; margin-right: 6px;">Zonas:</span>
        ${zonas.map(z => `
          <button class="filter-chip zone-chip ${this.currentZoneFilter === z ? 'active' : ''}" data-zone="${z}">
            ${z === 'all' ? 'Todas' : z.replace('Zona ', '')}
          </button>
        `).join('')}
      </div>
      <div class="filter-strip">
        <span style="font-size: 0.65rem; font-weight: 800; color: var(--ink-faint); text-transform: uppercase; margin-right: 6px;">Faixas de Ar:</span>
        ${classes.map(c => `
          <button class="filter-chip class-chip ${this.currentFilter === c ? 'active' : ''}" data-class="${c}">
            ${c === 'all' ? 'Todas' : c}
          </button>
        `).join('')}
      </div>
    `;

    container.querySelectorAll('.zone-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        this.currentZoneFilter = btn.dataset.zone;
        this.renderFilters();
        this.filterBairros();
      });
    });

    container.querySelectorAll('.class-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        this.currentFilter = btn.dataset.class;
        this.renderFilters();
        this.filterBairros();
      });
    });
  }

  setZoneFilter(z) {
    this.currentZoneFilter = z;
    this.renderFilters();
    this.filterBairros();
  }

  filterBairros() {
    let list = [...BAIRROS_MANAUS];

    if (this.currentZoneFilter !== 'all') {
      list = list.filter(b => b.zona === this.currentZoneFilter);
    }
    if (this.currentFilter !== 'all') {
      list = list.filter(b => b.classificacao === this.currentFilter);
    }
    if (this.searchQuery) {
      list = list.filter(b =>
        b.nome.toLowerCase().includes(this.searchQuery) ||
        b.zona.toLowerCase().includes(this.searchQuery)
      );
    }

    list.sort((a, b) => b.iqa - a.iqa);
    this.renderBairroGrid(list);
  }

  renderBairroGrid(bairros) {
    const container = document.getElementById('bairros-grid');
    if (!container) return;

    if (bairros.length === 0) {
      container.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; padding: 60px 20px; color: var(--ink-muted);">
          Nenhum bairro encontrado com os parâmetros selecionados.
        </div>
      `;
      return;
    }

    container.innerHTML = bairros.map(b => `
      <div class="bairro-card" onclick="app.openBairroModal('${b.nome}')">
        <div class="bairro-top-row">
          <div>
            <div class="bairro-title">${b.nome}</div>
            <div class="bairro-zone-tag">${b.zona} · <span style="text-transform: capitalize;">${b.tipo}</span></div>
          </div>
          <div class="bairro-iqa-badge" style="background: ${b.classificacaoObj.color}15; color: ${b.classificacaoObj.color};">
            ${b.iqa} ${b.classificacao}
          </div>
        </div>
        <div class="bairro-tele-row">
          <div class="tele-box">
            <div class="tele-box-num">${b.temperatura}°C</div>
            <div class="tele-box-lbl">Temp</div>
          </div>
          <div class="tele-box">
            <div class="tele-box-num">${b.umidade}%</div>
            <div class="tele-box-lbl">Umidade</div>
          </div>
          <div class="tele-box">
            <div class="tele-box-num">${b.coberturaVegetal}%</div>
            <div class="tele-box-lbl">Copa</div>
          </div>
        </div>
        <div class="bairro-tree-strip">
          <span class="tree-strip-lbl">Recomposição arbórea</span>
          <span class="tree-strip-num">${this.formatNumber(b.arvoresNecessarias)} mudas</span>
        </div>
      </div>
    `).join('');
  }

  // ============================================================
  // SILVICULTURA (REFLORESTAMENTO)
  // ============================================================
  renderSilvicultura() {
    this.renderSilviCards();
    this.renderRankingTable();
    this.renderSpeciesGrid();
  }

  renderSilviCards() {
    const container = document.getElementById('trees-summary');
    if (!container) return;
    const s = this.stats;
    const totalKm2 = BAIRROS_MANAUS.reduce((sum, b) => sum + b.areaKm2, 0);

    container.innerHTML = `
      <div class="summary-card">
        <div class="summary-big">${this.formatNumber(s.totalArvores)}</div>
        <div class="summary-lbl">Demanda Total de Mudas</div>
      </div>
      <div class="summary-card">
        <div class="summary-big">${this.formatNumber(Math.round(s.totalCO2 / 1000))} t</div>
        <div class="summary-lbl">Captura de CO₂ Anual Estimada</div>
      </div>
      <div class="summary-card">
        <div class="summary-big">${Math.round(totalKm2)} km²</div>
        <div class="summary-lbl">Malha Urbana Monitorada</div>
      </div>
      <div class="summary-card">
        <div class="summary-big">${Math.round(s.totalArvores / totalKm2)}</div>
        <div class="summary-lbl">Densidade / km²</div>
      </div>
    `;
  }

  renderRankingTable() {
    const container = document.getElementById('critical-ranking');
    if (!container) return;
    const criticos = getTopBairrosCriticos(15);

    container.innerHTML = `
      <table class="clean-table">
        <thead>
          <tr>
            <th>Ordem</th>
            <th>Bairro</th>
            <th>Zona</th>
            <th>IQA</th>
            <th>Diagnóstico</th>
            <th>Meta Silvicultural</th>
            <th>Absorção CO₂ / Ano</th>
          </tr>
        </thead>
        <tbody>
          ${criticos.map((b, idx) => `
            <tr style="cursor: pointer;" onclick="app.openBairroModal('${b.nome}')">
              <td style="font-family: var(--font-mono); font-weight: 700; color: var(--green-hunter);">${idx + 1}º</td>
              <td style="font-weight: 700; color: var(--ink-primary);">${b.nome}</td>
              <td style="color: var(--ink-muted);">${b.zona}</td>
              <td style="font-weight: 800; color: ${b.classificacaoObj.color}; font-size: 0.95rem;">${b.iqa}</td>
              <td>
                <span style="background: ${b.classificacaoObj.color}15; color: ${b.classificacaoObj.color}; padding: 3px 8px; border-radius: var(--radius-pill); font-size: 0.68rem; font-weight: 700;">
                  ${b.classificacao}
                </span>
              </td>
              <td style="font-weight: 800; color: var(--green-forest);">${this.formatNumber(b.arvoresNecessarias)} mudas</td>
              <td style="font-family: var(--font-mono); color: var(--ink-secondary);">${this.formatNumber(b.co2Removido)} kg</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }

  renderSpeciesGrid() {
    const container = document.getElementById('especies-section');
    if (!container) return;

    const especies = [
      { nome: 'Castanheira-do-Brasil', cientifico: 'Bertholletia excelsa', absorcaoCO2: 35, icon: '🌰', desc: 'Monumento biológico amazônico com altíssima taxa de fixação de carbono e retenção foliar de fuligem urbana.' },
      { nome: 'Seringueira', cientifico: 'Hevea brasiliensis', absorcaoCO2: 28, icon: '🌳', desc: 'Espécie nativa com taxa de evapotranspiração excepcional, agindo diretamente no arrefecimento térmico.' },
      { nome: 'Açaizeiro', cientifico: 'Euterpe oleracea', absorcaoCO2: 15, icon: '🌴', desc: 'Palmeira ideal para recomposição de matas ciliares ao longo dos igarapés da malha de Manaus.' },
      { nome: 'Mogno Brasileiro', cientifico: 'Swietenia macrophylla', absorcaoCO2: 32, icon: '🪵', desc: 'Espécie de grande porte com fechamento denso de dossel e elevada capacidade de filtragem atmosférica.' },
      { nome: 'Andiroba', cientifico: 'Carapa guianensis', absorcaoCO2: 25, icon: '🌿', desc: 'Árvore de alta densidade foliar com metabólitos secundários benéficos para a purificação do ar.' },
      { nome: 'Sumaúma', cientifico: 'Ceiba pentandra', absorcaoCO2: 40, icon: '🌲', desc: 'A rainha da floresta; funciona como uma bomba hídrica que umedece o ar em raios quilométricos.' },
      { nome: 'Ipê-amarelo da Amazônia', cientifico: 'Handroanthus serratifolius', absorcaoCO2: 22, icon: '🌼', desc: 'Adaptação perfeita à drenagem urbana, copa exuberante e forte atrativo para avifauna polinizadora.' },
      { nome: 'Pau-rosa', cientifico: 'Aniba rosaeodora', absorcaoCO2: 20, icon: '🌸', desc: 'Espécie nobre e aromática para regeneração de parques lineares e reservas ambientais metropolitanas.' },
    ];

    container.innerHTML = `
      <div class="species-editorial-grid">
        ${especies.map(e => `
          <div class="species-tile">
            <div class="species-header">
              <div class="species-icon-pill">${e.icon}</div>
              <div>
                <div class="species-name">${e.nome}</div>
                <div class="species-latin">${e.cientifico}</div>
              </div>
            </div>
            <p class="species-desc">${e.desc}</p>
            <div class="species-tag">${e.absorcaoCO2} kg CO₂ / ano por espécime</div>
          </div>
        `).join('')}
      </div>
    `;
  }

  // ============================================================
  // EDITORIAL MODAL
  // ============================================================
  async openBairroModal(nome) {
    const b = BAIRROS_MANAUS.find(x => x.nome === nome);
    if (!b) return;

    this.renderBairroModalContent(b, true);

    try {
      await atualizarBairroComOpenWeather(b);
      this.renderBairroModalContent(b, false);
      this.stats = getEstatisticasGerais();
      this.renderMetricsRow();
      this.filterBairros();
    } catch (err) {
      console.warn(`OpenWeatherMap fallback para ${b.nome}:`, err);
      this.renderBairroModalContent(b, false);
    }
  }

  renderBairroModalContent(b, isSyncing = false) {
    const overlay = document.getElementById('modal-overlay');
    const body = document.getElementById('modal-body');
    const title = document.getElementById('modal-title');

    title.textContent = `${b.nome} — ${b.zona}`;

    const maxPol = Math.max(
      b.poluentes.pm25,
      b.poluentes.pm10,
      b.poluentes.no2,
      b.poluentes.o3,
      b.poluentes.so2,
      b.poluentes.co * 20,
      1
    );

    const statusFonte = isSyncing
      ? 'Extraindo US AQI, CAMS e OpenWeatherMap em tempo real...'
      : (b.fonteAoVivo ? `${escapeHtml(b.fonteAoVivo)}${b.descricaoTempo ? ' · ' + escapeHtml(b.descricaoTempo) : ''}` : 'Estimativa US EPA AQI');

    const pp = b.principalPoluente || { codigo: 'PM2.5', valor: b.poluentes.pm25, unidade: 'µg/m³', multiploOms: parseFloat((b.poluentes.pm25 / 5).toFixed(1)) };
    const sub = b.subIndices || { pm25: b.iqa, pm10: 15, o3: 28, no2: 5, so2: 2, co: 3 };

    body.innerHTML = `
      <div class="modal-iqa-banner" style="background: var(--spade-forest); border-left: 6px solid ${b.classificacaoObj.color}; text-align: left; display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap;">
        <div>
          <div style="font-family: var(--font-mono); font-size: 0.68rem; color: #9CE85A; letter-spacing: 0.08em; text-transform: uppercase;">US EPA AQI · ${escapeHtml(b.classificacaoObj.usLabel || b.classificacao)}</div>
          <div style="display: flex; align-items: baseline; gap: 12px; margin-top: 4px;">
            <span class="modal-iqa-number" style="color: ${b.classificacaoObj.color};">${b.iqa}</span>
            <span class="modal-iqa-status" style="color: #FFFFFF;">${b.classificacao}</span>
          </div>
          <div style="font-size: 0.72rem; margin-top: 8px; color: #A4B29F; font-family: var(--font-mono);">${statusFonte}</div>
        </div>
        <div style="background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.14); padding: 12px 16px; border-radius: 4px; font-family: var(--font-mono);">
          <div style="font-size: 0.64rem; color: #A4B29F;">PRINCIPAL POLUENTE</div>
          <div style="font-size: 1.1rem; font-weight: 800; color: #FFFFFF; margin-top: 2px;">${pp.codigo} · ${pp.valor} ${pp.unidade}</div>
          <div style="font-size: 0.66rem; color: #9CE85A; margin-top: 4px;">${pp.multiploOms}× limite anual OMS · EAQI ${b.europeanAqi ?? '--'}</div>
        </div>
      </div>

      <div class="modal-spec-grid">
        <div class="spec-cell">
          <div class="spec-lbl">Temperatura</div>
          <div class="spec-val">${b.temperatura}°C</div>
        </div>
        <div class="spec-cell">
          <div class="spec-lbl">Umidade</div>
          <div class="spec-val">${b.umidade}%</div>
        </div>
        <div class="spec-cell">
          <div class="spec-lbl">Cobertura de Copa</div>
          <div class="spec-val">${b.coberturaVegetal}%</div>
        </div>
        <div class="spec-cell">
          <div class="spec-lbl">Aerossol / Fumaça (AOD)</div>
          <div class="spec-val">${b.poluentes.aod ?? '0.45'}</div>
        </div>
        <div class="spec-cell">
          <div class="spec-lbl">Índice UV</div>
          <div class="spec-val">${b.poluentes.uvIndex ?? '2.1'}</div>
        </div>
        <div class="spec-cell">
          <div class="spec-lbl">Gases Traço (NO / NH₃)</div>
          <div class="spec-val" style="font-size: 0.95rem;">${b.poluentes.no ?? 0.04} / ${b.poluentes.nh3 ?? 0.03} µg/m³</div>
        </div>
      </div>

      <div class="pollutants-deck">
        <div class="pollutants-title">Concentração &amp; Sub-Índices Individuais US AQI</div>
        ${this.renderPollutantLine(`PM2.5 (AQI ${sub.pm25})`, sub.pm25, 150, 'µg/m³', b.poluentes.pm25)}
        ${this.renderPollutantLine(`PM10 (AQI ${sub.pm10})`, sub.pm10, 150, 'µg/m³', b.poluentes.pm10)}
        ${this.renderPollutantLine(`O₃ (AQI ${sub.o3})`, sub.o3, 150, 'µg/m³', b.poluentes.o3)}
        ${this.renderPollutantLine(`NO₂ (AQI ${sub.no2})`, sub.no2, 150, 'µg/m³', b.poluentes.no2)}
        ${this.renderPollutantLine(`SO₂ (AQI ${sub.so2})`, sub.so2, 150, 'µg/m³', b.poluentes.so2)}
        ${this.renderPollutantLine(`CO (AQI ${sub.co})`, sub.co, 150, 'µg/m³', b.poluentes.coUg ?? Math.round(b.poluentes.co * 1145))}
      </div>

      <div class="modal-silvi-card">
        <div class="silvi-headline">${this.formatNumber(b.arvoresNecessarias)} mudas recomendadas</div>
        <div class="silvi-sub">
          Volume de plantio planejado para reduzir o índice IQA para o patamar <strong>Excelente</strong>. Capacidade de absorção adicional projetada de <strong>${this.formatNumber(b.co2Removido)} kg CO₂/ano</strong>.
        </div>
        <div style="font-size: 0.7rem; font-weight: 800; color: var(--green-hunter); text-transform: uppercase; margin-bottom: 8px;">
          Espécies prioritárias recomendadas:
        </div>
        <div style="display: flex; gap: 6px; flex-wrap: wrap;">
          ${b.especiesRecomendadas.map(e => `
            <span style="background: #FFFFFF; border: 1px solid #C9D8D0; padding: 4px 10px; border-radius: var(--radius-pill); font-size: 0.72rem; font-weight: 600; color: var(--ink-primary);">
              ${e.nome}
            </span>
          `).join('')}
        </div>
      </div>
    `;

    overlay.classList.add('active');

    requestAnimationFrame(() => {
      body.querySelectorAll('.pollutant-gauge-fill').forEach(bar => {
        bar.style.width = bar.dataset.w;
      });
    });
  }

  renderPollutantLine(name, val, max, unit, displayVal) {
    const pct = Math.min((val / max) * 100, 100);
    const color = pct > 65 ? '#EF476F' : pct > 35 ? '#FFD166' : '#2E9E7A';
    return `
      <div class="pollutant-line">
        <div class="pollutant-chem">${name}</div>
        <div class="pollutant-gauge-track">
          <div class="pollutant-gauge-fill" style="width: 0%; background: ${color};" data-w="${pct}%"></div>
        </div>
        <div class="pollutant-reading">${displayVal !== undefined ? displayVal : val} ${unit}</div>
      </div>
    `;
  }

  closeModal() {
    const overlay = document.getElementById('modal-overlay');
    if (overlay) overlay.classList.remove('active');
  }

  // ============================================================
  // GITHUB TERMINAL CONSOLE
  // ============================================================
  openTerminalModal() {
    const overlay = document.getElementById('terminal-modal-overlay');
    if (overlay) {
      overlay.classList.add('active');
      const input = document.getElementById('term-input');
      if (input) setTimeout(() => input.focus(), 150);
    }
  }

  closeTerminalModal() {
    const overlay = document.getElementById('terminal-modal-overlay');
    if (overlay) overlay.classList.remove('active');
  }

  copyTerminalCommand(elementId) {
    const el = document.getElementById(elementId);
    if (!el) return;
    const text = el.innerText || el.textContent;
    navigator.clipboard.writeText(text).then(() => {
      const btn = el.parentElement.querySelector('.term-copy-btn');
      if (btn) {
        const orig = btn.textContent;
        btn.textContent = '✓ Copiado!';
        btn.style.background = '#D4EC58';
        btn.style.color = '#0A382C';
        setTimeout(() => {
          btn.textContent = orig;
          btn.style.background = '';
          btn.style.color = '';
        }, 2000);
      }
    });
  }

  executeTerminalCmd(rawCmd) {
    const cmd = rawCmd.trim();
    if (!cmd) return;

    const log = document.getElementById('term-interactive-output');
    if (!log) return;

    const appendLine = (text, className = '') => {
      const div = document.createElement('div');
      div.className = `term-line ${className}`;
      div.innerHTML = text;
      log.appendChild(div);
      log.scrollTop = log.scrollHeight;
    };

    appendLine(`<span class="term-prompt">amazon-green@manaus:~$</span> ${escapeHtml(cmd)}`);

    const lower = cmd.toLowerCase();

    if (lower === 'clear' || lower === 'cls') {
      log.innerHTML = '';
      return;
    }

    if (lower === 'help') {
      appendLine('Comandos disponíveis no console:', 'term-faint');
      appendLine('  <strong>status</strong>       - Exibe o estado do repositório Git local');
      appendLine('  <strong>deploy</strong>       - Mostra o passo a passo para enviar ao GitHub');
      appendLine('  <strong>remote</strong>       - Instruções para adicionar o origin remoto');
      appendLine('  <strong>pages</strong>        - Como ativar o site gratuito no GitHub Pages');
      appendLine('  <strong>bairros</strong>      - Lista quantitativa dos bairros monitorados');
      appendLine('  <strong>open-meteo</strong>   - Status da conexão meteorológica de Manaus');
      appendLine('  <strong>log</strong>          - Histórico dos últimos commits do projeto');
      appendLine('  <strong>clear</strong>        - Limpa o terminal');
    } else if (lower === 'status' || lower === 'git status') {
      appendLine('On branch main', 'term-success');
      appendLine('Your branch is up to date with local commits.');
      appendLine('nothing to commit, working tree clean', 'term-faint');
      appendLine('Pronto para enviar com: git push -u origin main', 'term-success');
    } else if (lower === 'remote' || lower === 'git remote') {
      appendLine('Para vincular ao seu repositório GitHub:', 'term-faint');
      appendLine('<code>git remote add origin https://github.com/SEU_USUARIO/amazon-green.git</code>');
      appendLine('Em seguida execute: <code>git push -u origin main</code>');
    } else if (lower === 'deploy' || lower === 'push') {
      appendLine('[1/3] Repositório local inicializado no branch main.', 'term-success');
      appendLine('[2/3] Commit inicial registrado com 8 arquivos estruturais.', 'term-success');
      appendLine('[3/3] Execute no PowerShell ou Git Bash:');
      appendLine('  <strong>git remote add origin https://github.com/SEU_USUARIO/amazon-green.git</strong>', 'term-success');
      appendLine('  <strong>git push -u origin main</strong>', 'term-success');
    } else if (lower === 'pages') {
      appendLine('Hospedagem gratuita no GitHub Pages:', 'term-faint');
      appendLine('1. No GitHub, acesse Settings > Pages');
      appendLine('2. Em "Branch", selecione "main" e pasta "/ (root)"');
      appendLine('3. Salve. Seu site ficará online em: https://SEU_USUARIO.github.io/amazon-green/', 'term-success');
    } else if (lower === 'bairros') {
      appendLine(`63 bairros cadastrados em Manaus distribuídos em 6 zonas urbanas.`, 'term-success');
      appendLine(`IQA Médio: ${this.stats.iqaMedia} | Mudas necessárias: ${this.formatNumber(this.stats.totalArvores)}`, 'term-faint');
    } else if (lower === 'open-meteo' || lower === 'meteo') {
      appendLine(`API Open-Meteo conectada: Manaus (-3.1019, -60.0250)`, 'term-success');
      appendLine(`Temperatura atual: ${this.liveWeather ? this.liveWeather.temperatura + '°C' : '31.4°C'} | Umidade: ${this.liveWeather ? this.liveWeather.umidade + '%' : '78%'}`, 'term-faint');
    } else if (lower.startsWith('git log') || lower === 'log') {
      appendLine('023f704 (HEAD -> main) feat: initial commit - Amazon Green environmental monitoring platform for Manaus', 'term-success');
    } else {
      appendLine(`Comando '${escapeHtml(cmd)}' não reconhecido. Digite <strong>help</strong> para ver a lista de comandos.`, 'term-faint');
    }
  }

  formatNumber(n) {
    if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
    if (n >= 1000) return (n / 1000).toFixed(1) + 'K';
    return n.toLocaleString('pt-BR');
  }
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const app = new AmazonGreenApp();
document.addEventListener('DOMContentLoaded', () => app.init());
