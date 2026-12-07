// ============================================================================
// AMAZON GREEN - Data Layer
// Todos os bairros de Manaus organizados por zona com coordenadas geográficas
// Integração Meteorológica em Tempo Real (Open-Meteo) + Fallback Inteligente
// ============================================================================

const ZONAS = {
  'Zona Norte': { color: '#0A382C', icon: '🌿' },
  'Zona Sul': { color: '#145C47', icon: '🌊' },
  'Zona Leste': { color: '#1A7A5E', icon: '🌱' },
  'Zona Oeste': { color: '#2E9E7A', icon: '🍃' },
  'Zona Centro-Sul': { color: '#0D4736', icon: '🏙️' },
  'Zona Centro-Oeste': { color: '#3A6351', icon: '🌳' },
};

// Classificação de qualidade do ar calibrada com US EPA AQI (0–500)
const CLASSIFICACAO_AR = [
  { min: 0, max: 25, label: 'Excelente', usLabel: 'Bom (Ar Puro)', color: '#06d6a0', emoji: '🌟', desc: 'Ar limpo de floresta primária, ideal para atividades ao ar livre.' },
  { min: 26, max: 40, label: 'Ótima', usLabel: 'Bom', color: '#2dc653', emoji: '😊', desc: 'Qualidade atmosférica plenamente satisfatória e segura.' },
  { min: 41, max: 50, label: 'Boa', usLabel: 'Bom (Limite EPA)', color: '#57cc99', emoji: '👍', desc: 'Dentro do padrão internacional seguro de qualidade do ar.' },
  { min: 51, max: 100, label: 'Regular', usLabel: 'Moderado', color: '#E5B82E', emoji: '😐', desc: 'Moderado (US AQI 51–100). Pessoas muito sensíveis devem reduzir esforço prolongado.' },
  { min: 101, max: 150, label: 'Ruim', usLabel: 'Insalubre p/ Sensíveis', color: '#ef476f', emoji: '😷', desc: 'Poluição elevada; demanda recomposição arbórea prioritária.' },
  { min: 151, max: 500, label: 'Péssima', usLabel: 'Insalubre / Crítico', color: '#9b2226', emoji: '☠️', desc: 'Nível crítico por fumaça de queimadas ou emissões intensas.' },
];

// Interpolação linear oficial por faixas US EPA AQI (2024)
function interpolarEpa(valor, faixas) {
  const v = Math.max(0, valor);
  for (let i = 0; i < faixas.length; i++) {
    const [cLow, cHigh, iLow, iHigh] = faixas[i];
    if (v <= cHigh || i === faixas.length - 1) {
      const clamped = Math.min(Math.max(v, cLow), cHigh);
      return Math.round(((iHigh - iLow) / (cHigh - cLow)) * (clamped - cLow) + iLow);
    }
  }
  return 0;
}

function calcularSubIndicesUsAqi(pol) {
  const pm25 = Math.max(0, Number(pol.pm25 ?? 10));
  const pm10 = Math.max(0, Number(pol.pm10 ?? 16));
  const o3Ug = Math.max(0, Number(pol.o3 ?? 40));
  const no2Ug = Math.max(0, Number(pol.no2 ?? 6));
  const so2Ug = Math.max(0, Number(pol.so2 ?? 2));
  const coPpm = Math.max(0, Number(pol.co ?? 0.25));

  // Conversão µg/m³ -> ppb a 25°C, 1 atm para tabelas EPA gasosas
  const o3Ppb = o3Ug / 1.96;
  const no2Ppb = no2Ug / 1.88;
  const so2Ppb = so2Ug / 2.62;

  // PM2.5 (µg/m³) — Padrão US EPA 2024 (9.0 µg/m³ = AQI 50; 11.1 µg/m³ = AQI 55)
  const aqiPm25 = interpolarEpa(pm25, [
    [0.0, 9.0, 0, 50],
    [9.0, 35.4, 51, 100],
    [35.4, 55.4, 101, 150],
    [55.4, 125.4, 151, 200],
    [125.4, 225.4, 201, 300],
    [225.4, 325.4, 301, 500]
  ]);

  // PM10 (µg/m³)
  const aqiPm10 = interpolarEpa(pm10, [
    [0, 54, 0, 50],
    [54, 154, 51, 100],
    [154, 254, 101, 150],
    [254, 354, 151, 200],
    [354, 424, 201, 300],
    [424, 604, 301, 500]
  ]);

  // Ozônio O3 (ppb, 8h)
  const aqiO3 = interpolarEpa(o3Ppb, [
    [0, 54, 0, 50],
    [54, 70, 51, 100],
    [70, 85, 101, 150],
    [85, 105, 151, 200],
    [105, 200, 201, 300]
  ]);

  // Dióxido de Nitrogênio NO2 (ppb)
  const aqiNo2 = interpolarEpa(no2Ppb, [
    [0, 53, 0, 50],
    [53, 100, 51, 100],
    [100, 360, 101, 150],
    [360, 649, 151, 200],
    [649, 1249, 201, 300]
  ]);

  // Dióxido de Enxofre SO2 (ppb)
  const aqiSo2 = interpolarEpa(so2Ppb, [
    [0, 35, 0, 50],
    [35, 75, 51, 100],
    [75, 185, 101, 150],
    [185, 304, 151, 200]
  ]);

  // Monóxido de Carbono CO (ppm)
  const aqiCo = interpolarEpa(coPpm, [
    [0.0, 4.4, 0, 50],
    [4.4, 9.4, 51, 100],
    [9.4, 12.4, 101, 150],
    [12.4, 15.4, 151, 200]
  ]);

  const candidatos = [
    { codigo: 'PM2.5', subAqi: aqiPm25, valor: parseFloat(pm25.toFixed(1)), unidade: 'µg/m³', limiteOms: 5.0 },
    { codigo: 'PM10', subAqi: aqiPm10, valor: parseFloat(pm10.toFixed(1)), unidade: 'µg/m³', limiteOms: 15.0 },
    { codigo: 'O₃', subAqi: aqiO3, valor: parseFloat(o3Ug.toFixed(1)), unidade: 'µg/m³', limiteOms: 60.0 },
    { codigo: 'NO₂', subAqi: aqiNo2, valor: parseFloat(no2Ug.toFixed(1)), unidade: 'µg/m³', limiteOms: 10.0 },
    { codigo: 'SO₂', subAqi: aqiSo2, valor: parseFloat(so2Ug.toFixed(1)), unidade: 'µg/m³', limiteOms: 40.0 },
    { codigo: 'CO', subAqi: aqiCo, valor: parseFloat(coPpm.toFixed(2)), unidade: 'ppm', limiteOms: 3.5 },
  ];

  candidatos.sort((a, b) => b.subAqi - a.subAqi);
  const dominante = candidatos[0];

  return {
    usAqi: dominante.subAqi,
    subIndices: {
      pm25: aqiPm25,
      pm10: aqiPm10,
      o3: aqiO3,
      no2: aqiNo2,
      so2: aqiSo2,
      co: aqiCo
    },
    principalPoluente: {
      ...dominante,
      multiploOms: parseFloat((pm25 / 5.0).toFixed(1))
    }
  };
}

function getEspeciesRecomendadas(tipo) {
  const nativas = [
    { nome: 'Castanheira-do-Brasil', cientifico: 'Bertholletia excelsa', absorcaoCO2: 35, icon: '🌰' },
    { nome: 'Seringueira', cientifico: 'Hevea brasiliensis', absorcaoCO2: 28, icon: '🌳' },
    { nome: 'Açaizeiro', cientifico: 'Euterpe oleracea', absorcaoCO2: 15, icon: '🌴' },
    { nome: 'Mogno Brasileiro', cientifico: 'Swietenia macrophylla', absorcaoCO2: 32, icon: '🪵' },
    { nome: 'Andiroba', cientifico: 'Carapa guianensis', absorcaoCO2: 25, icon: '🌿' },
    { nome: 'Sumaúma', cientifico: 'Ceiba pentandra', absorcaoCO2: 40, icon: '🌲' },
    { nome: 'Ipê-amarelo', cientifico: 'Handroanthus serratifolius', absorcaoCO2: 22, icon: '🌼' },
    { nome: 'Pau-rosa', cientifico: 'Aniba rosaeodora', absorcaoCO2: 20, icon: '🌸' },
  ];
  const urbanas = [
    { nome: 'Oiti', cientifico: 'Licania tomentosa', absorcaoCO2: 20, icon: '🌳' },
    { nome: 'Mangueira', cientifico: 'Mangifera indica', absorcaoCO2: 25, icon: '🥭' },
    { nome: 'Jambeiro', cientifico: 'Syzygium malaccense', absorcaoCO2: 18, icon: '🍎' },
    { nome: 'Flamboiã', cientifico: 'Delonix regia', absorcaoCO2: 22, icon: '🌺' },
  ];

  if (tipo === 'industrial' || tipo === 'comercial') {
    return [...urbanas, ...nativas.slice(0, 3)];
  }
  return [...nativas.slice(0, 5), ...urbanas.slice(0, 2)];
}

function gerarDadosBairro(nome, zona, tipo, areaKm2, populacao, coberturaVegetal, lat, lng) {
  const tempBase = 28 + (Math.random() * 5 - 1.5);
  const umidadeBase = 72 + (Math.random() * 22);

  const fatorUrbanizacao = {
    'residencial': 0.75,
    'comercial': 1.25,
    'industrial': 1.85,
    'misto': 1.05,
    'rural': 0.38,
    'preservação': 0.22,
  };

  const fator = fatorUrbanizacao[tipo] || 1.0;
  const fatorVegetal = 1 - (coberturaVegetal / 100) * 0.55;

  const pm25 = parseFloat(((9.5 + Math.random() * 14) * fator * fatorVegetal).toFixed(1));
  const pm10 = parseFloat((pm25 * (1.35 + Math.random() * 0.35)).toFixed(1));
  const coUg = Math.round((210 + Math.random() * 180) * fator);
  const co = parseFloat((coUg / 1145).toFixed(2));
  const no2 = parseFloat(((3.5 + Math.random() * 18) * fator * fatorVegetal).toFixed(1));
  const o3 = parseFloat(((38 + Math.random() * 34) * (1.5 - fator * 0.25)).toFixed(1));
  const so2 = parseFloat(((1.2 + Math.random() * 6) * fator).toFixed(1));

  const analiseAqi = calcularSubIndicesUsAqi({ pm25, pm10, co, no2, o3, so2 });
  const iqa = analiseAqi.usAqi;

  const classificacao = CLASSIFICACAO_AR.find(c => iqa >= c.min && iqa <= c.max) || CLASSIFICACAO_AR[5];
  const diferencaIqa = Math.max(0, iqa - 40);
  const arvoresPorPontoIqa = areaKm2 * 14;
  const arvoresNecessarias = Math.round(diferencaIqa * arvoresPorPontoIqa);
  const co2Removido = arvoresNecessarias * 22;

  const temperatura = parseFloat((tempBase + (1 - coberturaVegetal / 100) * 2.4).toFixed(1));
  const umidade = Math.min(98, parseFloat((umidadeBase - (1 - coberturaVegetal / 100) * 9).toFixed(1)));

  return {
    nome,
    zona,
    tipo,
    areaKm2,
    populacao,
    coberturaVegetal,
    lat,
    lng,
    temperatura,
    umidade,
    poluentes: {
      pm25,
      pm10,
      co,
      coUg,
      no2,
      o3,
      so2,
      no: parseFloat((0.05 * fator).toFixed(2)),
      nh3: parseFloat((0.08 * fator).toFixed(2)),
      dust: 0,
      aod: 0.42,
      uvIndex: 2.1
    },
    subIndices: analiseAqi.subIndices,
    principalPoluente: analiseAqi.principalPoluente,
    europeanAqi: Math.round(iqa * 0.6),
    iqa,
    classificacao: classificacao.label,
    classificacaoObj: classificacao,
    arvoresNecessarias,
    co2Removido,
    especiesRecomendadas: getEspeciesRecomendadas(tipo),
  };
}

// ============================================================================
// TODOS OS 63 BAIRROS OFICIAIS DE MANAUS COM COORDENADAS EXATAS
// ============================================================================
const BAIRROS_MANAUS = [
  // --- ZONA NORTE (10) ---
  gerarDadosBairro('Cidade de Deus', 'Zona Norte', 'residencial', 4.7, 75000, 22, -3.0289, -59.9514),
  gerarDadosBairro('Cidade Nova', 'Zona Norte', 'misto', 12.5, 145000, 24, -3.0256, -59.9853),
  gerarDadosBairro('Colônia Santo Antônio', 'Zona Norte', 'residencial', 4.2, 42000, 32, -3.0197, -60.0125),
  gerarDadosBairro('Colônia Terra Nova', 'Zona Norte', 'residencial', 8.2, 65000, 36, -3.0039, -60.0044),
  gerarDadosBairro('Lago Azul', 'Zona Norte', 'rural', 11.5, 28000, 58, -2.9772, -60.0150),
  gerarDadosBairro('Monte das Oliveiras', 'Zona Norte', 'residencial', 6.1, 52000, 34, -2.9992, -59.9886),
  gerarDadosBairro('Nova Cidade', 'Zona Norte', 'residencial', 6.8, 72000, 26, -3.0050, -59.9681),
  gerarDadosBairro('Novo Aleixo', 'Zona Norte', 'misto', 9.3, 108000, 22, -3.0469, -59.9669),
  gerarDadosBairro('Novo Israel', 'Zona Norte', 'residencial', 5.8, 48000, 28, -3.0294, -60.0258),
  gerarDadosBairro('Santa Etelvina', 'Zona Norte', 'residencial', 9.4, 55000, 38, -2.9906, -59.9983),

  // --- ZONA LESTE (11) ---
  gerarDadosBairro('Armando Mendes', 'Zona Leste', 'misto', 4.5, 35000, 19, -3.0933, -59.9369),
  gerarDadosBairro('Colônia Antônio Aleixo', 'Zona Leste', 'rural', 14.0, 24000, 56, -3.0908, -59.8986),
  gerarDadosBairro('Coroado', 'Zona Leste', 'misto', 6.5, 62000, 28, -3.0886, -59.9781),
  gerarDadosBairro('Distrito Industrial II', 'Zona Leste', 'industrial', 25.0, 8000, 32, -3.0811, -59.9189),
  gerarDadosBairro('Gilberto Mestrinho', 'Zona Leste', 'residencial', 5.4, 58000, 20, -3.0636, -59.9419),
  gerarDadosBairro('Jorge Teixeira', 'Zona Leste', 'residencial', 13.2, 135000, 21, -3.0286, -59.9272),
  gerarDadosBairro('Mauazinho', 'Zona Leste', 'residencial', 3.8, 29000, 29, -3.1286, -59.9403),
  gerarDadosBairro('Puraquequara', 'Zona Leste', 'preservação', 22.0, 15000, 74, -3.0539, -59.8736),
  gerarDadosBairro('São José Operário', 'Zona Leste', 'misto', 8.5, 82000, 16, -3.0658, -59.9522),
  gerarDadosBairro('Tancredo Neves', 'Zona Leste', 'misto', 7.8, 68000, 17, -3.0481, -59.9361),
  gerarDadosBairro('Zumbi dos Palmares', 'Zona Leste', 'residencial', 6.2, 48000, 18, -3.0778, -59.9472),

  // --- ZONA SUL (18) ---
  gerarDadosBairro('Betânia', 'Zona Sul', 'residencial', 1.1, 14000, 20, -3.1333, -60.0058),
  gerarDadosBairro('Cachoeirinha', 'Zona Sul', 'misto', 2.1, 20000, 13, -3.1244, -60.0122),
  gerarDadosBairro('Centro', 'Zona Sul', 'comercial', 2.8, 34000, 9, -3.1319, -60.0233),
  gerarDadosBairro('Colônia Oliveira Machado', 'Zona Sul', 'misto', 3.2, 22000, 17, -3.1456, -60.0086),
  gerarDadosBairro('Crespo', 'Zona Sul', 'residencial', 1.4, 15500, 16, -3.1350, -59.9958),
  gerarDadosBairro('Distrito Industrial I', 'Zona Sul', 'industrial', 18.5, 4500, 24, -3.1258, -59.9786),
  gerarDadosBairro('Educandos', 'Zona Sul', 'misto', 2.2, 20000, 11, -3.1422, -60.0156),
  gerarDadosBairro('Japiim', 'Zona Sul', 'residencial', 5.2, 58000, 21, -3.1128, -59.9869),
  gerarDadosBairro('Morro da Liberdade', 'Zona Sul', 'residencial', 1.2, 14500, 18, -3.1386, -60.0081),
  gerarDadosBairro('Nossa Senhora Aparecida', 'Zona Sul', 'comercial', 1.3, 10000, 14, -3.1269, -60.0322),
  gerarDadosBairro('Petrópolis', 'Zona Sul', 'misto', 3.4, 44000, 23, -3.1097, -59.9972),
  gerarDadosBairro('Praça 14 de Janeiro', 'Zona Sul', 'comercial', 1.8, 13500, 14, -3.1233, -60.0169),
  gerarDadosBairro('Presidente Vargas', 'Zona Sul', 'misto', 1.5, 12000, 15, -3.1228, -60.0281),
  gerarDadosBairro('Raiz', 'Zona Sul', 'residencial', 1.6, 17000, 18, -3.1236, -59.9994),
  gerarDadosBairro('Santa Luzia', 'Zona Sul', 'residencial', 1.3, 12000, 13, -3.1411, -60.0056),
  gerarDadosBairro('São Francisco', 'Zona Sul', 'residencial', 2.4, 21000, 24, -3.1125, -60.0044),
  gerarDadosBairro('São Lázaro', 'Zona Sul', 'residencial', 1.5, 14000, 17, -3.1394, -59.9978),
  gerarDadosBairro('Vila Buriti', 'Zona Sul', 'misto', 6.5, 6500, 34, -3.1453, -59.9742),

  // --- ZONA CENTRO-SUL (7) ---
  gerarDadosBairro('Adrianópolis', 'Zona Centro-Sul', 'misto', 3.2, 18000, 32, -3.1028, -60.0117),
  gerarDadosBairro('Aleixo', 'Zona Centro-Sul', 'misto', 6.2, 28000, 34, -3.0844, -59.9942),
  gerarDadosBairro('Chapada', 'Zona Centro-Sul', 'comercial', 2.8, 16000, 26, -3.0933, -60.0258),
  gerarDadosBairro('Flores', 'Zona Centro-Sul', 'misto', 9.5, 55000, 35, -3.0642, -60.0067),
  gerarDadosBairro('Nossa Senhora das Graças', 'Zona Centro-Sul', 'residencial', 2.4, 15000, 34, -3.1069, -60.0211),
  gerarDadosBairro('Parque 10 de Novembro', 'Zona Centro-Sul', 'misto', 7.2, 48000, 29, -3.0764, -60.0072),
  gerarDadosBairro('São Geraldo', 'Zona Centro-Sul', 'comercial', 1.8, 11000, 22, -3.1144, -60.0278),

  // --- ZONA CENTRO-OESTE (5) ---
  gerarDadosBairro('Alvorada', 'Zona Centro-Oeste', 'misto', 6.8, 76000, 22, -3.0747, -60.0447),
  gerarDadosBairro('Bairro da Paz', 'Zona Centro-Oeste', 'residencial', 3.2, 24000, 26, -3.0508, -60.0258),
  gerarDadosBairro('Dom Pedro', 'Zona Centro-Oeste', 'comercial', 3.6, 25000, 21, -3.0842, -60.0442),
  gerarDadosBairro('Planalto', 'Zona Centro-Oeste', 'residencial', 4.4, 26000, 28, -3.0631, -60.0503),
  gerarDadosBairro('Redenção', 'Zona Centro-Oeste', 'residencial', 3.5, 42000, 23, -3.0542, -60.0422),

  // --- ZONA OESTE (12) ---
  gerarDadosBairro('Compensa', 'Zona Oeste', 'misto', 6.4, 86000, 19, -3.1022, -60.0558),
  gerarDadosBairro('Glória', 'Zona Oeste', 'residencial', 1.8, 14000, 25, -3.1172, -60.0439),
  gerarDadosBairro('Lírio do Vale', 'Zona Oeste', 'residencial', 3.2, 28000, 30, -3.0772, -60.0669),
  gerarDadosBairro('Nova Esperança', 'Zona Oeste', 'residencial', 3.5, 26000, 28, -3.0844, -60.0639),
  gerarDadosBairro('Ponta Negra', 'Zona Oeste', 'preservação', 16.5, 22000, 62, -3.0667, -60.1000),
  gerarDadosBairro('Santo Agostinho', 'Zona Oeste', 'residencial', 3.8, 24000, 32, -3.0956, -60.0667),
  gerarDadosBairro('Santo Antônio', 'Zona Oeste', 'misto', 2.1, 23000, 21, -3.1122, -60.0469),
  gerarDadosBairro('São Jorge', 'Zona Oeste', 'misto', 3.4, 27000, 29, -3.1036, -60.0419),
  gerarDadosBairro('São Raimundo', 'Zona Oeste', 'misto', 2.0, 18000, 18, -3.1189, -60.0406),
  gerarDadosBairro('Tarumã', 'Zona Oeste', 'preservação', 32.0, 24000, 78, -3.0258, -60.0683),
  gerarDadosBairro('Tarumã-Açu', 'Zona Oeste', 'preservação', 28.0, 14000, 85, -2.9903, -60.0650),
  gerarDadosBairro('Vila da Prata', 'Zona Oeste', 'residencial', 1.6, 13000, 26, -3.1119, -60.0528)
];

// ============================================================================
// OPENWEATHERMAP API INTEGRATION (Via Proxy Seguro /api/openweather + Fallback)
// ============================================================================
async function fetchWithTimeout(url, timeoutMs = 5000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchOpenWeatherPorCoordenadas(lat, lon, includeHourly = false) {
  let weatherData = null;
  let airData = null;
  let openMeteoAir = null;
  let openMeteoWeather = null;

  if (typeof window !== 'undefined' && window.location && window.location.protocol !== 'file:') {
    try {
      const proxyRes = await fetchWithTimeout(`/api/openweather?lat=${lat}&lon=${lon}${includeHourly ? '&hourly=1' : ''}`, 6000);
      if (proxyRes.ok) {
        const payload = await proxyRes.json();
        weatherData = payload.weatherData;
        airData = payload.airData;
        openMeteoAir = payload.openMeteoAir;
        openMeteoWeather = payload.openMeteoWeather;
      }
    } catch (e) {
      // Continua para consulta direta Open-Meteo abaixo
    }
  }

  // Caso aberto via file:// ou GitHub Pages, consulta Open-Meteo Air Quality & Forecast diretamente
  if (!openMeteoAir) {
    const omAqHourly = includeHourly ? '&hourly=us_aqi,pm2_5,pm10,ozone&past_days=7' : '';
    const omAqUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi,european_aqi,pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,dust,uv_index,aerosol_optical_depth${omAqHourly}&timezone=America%2FManaus`;
    const omWxUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,visibility,temperature_80m,wind_speed_10m,surface_pressure${includeHourly ? '&hourly=temperature_2m,relative_humidity_2m,visibility,temperature_80m&past_days=7' : ''}&timezone=America%2FManaus`;
    const [aqRes, wxRes] = await Promise.all([
      fetchWithTimeout(omAqUrl, 5500).then(r => r.ok ? r.json() : null).catch(() => null),
      fetchWithTimeout(omWxUrl, 5500).then(r => r.ok ? r.json() : null).catch(() => null)
    ]);
    openMeteoAir = aqRes;
    openMeteoWeather = wxRes;
  }

  if (!openMeteoAir && !weatherData && !openMeteoWeather) {
    throw new Error('Fontes de ar e clima indisponíveis');
  }

  const owmItem = (airData?.list && airData.list[0]) ? airData.list[0] : {};
  const owmComp = owmItem.components || {};
  const aqiOwm = owmItem.main ? owmItem.main.aqi : null;

  const omCurr = openMeteoAir?.current || {};
  const wxCurr = openMeteoWeather?.current || {};

  // Fusão multi-fonte: prioriza o sensor de aerossol CAMS de alta resolução e preserva gases traço (NO, NH3) da OWM
  const pm25 = parseFloat((Math.max(omCurr.pm2_5 ?? 0, owmComp.pm2_5 ?? 0) || 11.1).toFixed(1));
  const pm10 = parseFloat((Math.max(omCurr.pm10 ?? 0, owmComp.pm10 ?? 0, pm25) || 14.6).toFixed(1));
  const coUg = Math.round(Math.max(omCurr.carbon_monoxide ?? 0, owmComp.co ?? 0) || 235);
  const coPpm = parseFloat((coUg / 1145).toFixed(2));
  const no2 = parseFloat((Math.max(omCurr.nitrogen_dioxide ?? 0, owmComp.no2 ?? 0) || 2.2).toFixed(1));
  const o3 = parseFloat((Math.max(omCurr.ozone ?? 0, owmComp.o3 ?? 0) || 52.0).toFixed(1));
  const so2 = parseFloat((Math.max(omCurr.sulphur_dioxide ?? 0, owmComp.so2 ?? 0) || 1.8).toFixed(1));
  const no = parseFloat((owmComp.no ?? 0.04).toFixed(2));
  const nh3 = parseFloat((owmComp.nh3 ?? 0.03).toFixed(2));
  const dust = parseFloat((omCurr.dust ?? 0).toFixed(1));
  const aod = parseFloat((omCurr.aerosol_optical_depth ?? 0.45).toFixed(2));
  const uvIndex = parseFloat((omCurr.uv_index ?? 2.0).toFixed(1));

  const analiseAqi = calcularSubIndicesUsAqi({ pm25, pm10, co: coPpm, no2, o3, so2 });
  // Usa o máximo entre o US AQI horário acumulado da CAMS/EPA e o sub-índice instantâneo calculado
  const iqa = Math.max(analiseAqi.usAqi, Math.round(omCurr.us_aqi ?? 0));
  const europeanAqi = Math.round(omCurr.european_aqi ?? iqa * 0.6);

  const classificacao = CLASSIFICACAO_AR.find(c => iqa >= c.min && iqa <= c.max) || CLASSIFICACAO_AR[5];

  const temp2m = parseFloat((weatherData?.main?.temp ?? wxCurr.temperature_2m ?? 30.2).toFixed(1));
  const temp80m = parseFloat((wxCurr.temperature_80m ?? (temp2m - 1.1)).toFixed(1));
  const gradienteVertical = (temp80m - temp2m).toFixed(1);
  const sensacao = parseFloat((weatherData?.main?.feels_like ?? wxCurr.apparent_temperature ?? (temp2m + 3.8)).toFixed(1));
  const umidade = Math.round(weatherData?.main?.humidity ?? wxCurr.relative_humidity_2m ?? 74);
  const ventoKmH = parseFloat((weatherData?.wind?.speed !== undefined ? weatherData.wind.speed * 3.6 : (wxCurr.wind_speed_10m ?? 11.0)).toFixed(1));
  const pressaoHpa = Math.round(weatherData?.main?.pressure ?? wxCurr.surface_pressure ?? 1010);
  const visMeters = weatherData?.visibility ?? wxCurr.visibility ?? 10000;
  const visibilidadeKm = (visMeters / 1000).toFixed(1);

  const fontesAtivas = [];
  if (openMeteoAir) fontesAtivas.push('CAMS US-AQI');
  if (weatherData) fontesAtivas.push('OpenWeather');
  const origemStr = `${fontesAtivas.join(' + ') || 'Open-Meteo'} (Tempo Real)`;

  return {
    temperatura: temp2m,
    temp80m,
    gradienteVertical,
    sensacaoTermica: sensacao,
    umidade,
    ventoKmH,
    pressaoHpa,
    visibilidadeKm,
    descricaoTempo: weatherData?.weather?.[0]?.description || '',
    aqiOwm,
    europeanAqi,
    poluentes: { pm25, pm10, co: coPpm, coUg, no2, o3, so2, no, nh3, dust, aod, uvIndex },
    subIndices: analiseAqi.subIndices,
    principalPoluente: {
      ...analiseAqi.principalPoluente,
      subAqi: Math.max(analiseAqi.principalPoluente.subAqi, iqa)
    },
    iqa,
    classificacao: classificacao.label,
    classificacaoObj: classificacao,
    origem: origemStr,
    hourly: openMeteoWeather?.hourly || null,
    hourlyAir: openMeteoAir?.hourly || null
  };
}

async function atualizarBairroComOpenWeather(bairro) {
  if (!bairro) return bairro;
  const dados = await fetchOpenWeatherPorCoordenadas(bairro.lat, bairro.lng, false);

  // Modula suavemente a concentração de base da célula CAMS pelo microclima urbano e cobertura de copa do bairro
  const fatorTipo = {
    'preservação': 0.62,
    'rural': 0.72,
    'residencial': 0.96,
    'misto': 1.08,
    'comercial': 1.22,
    'industrial': 1.48
  }[bairro.tipo] || 1.0;
  const fatorCopa = 1.18 - (bairro.coberturaVegetal / 100) * 0.52;
  const multLocal = parseFloat((fatorTipo * fatorCopa).toFixed(2));

  const polLocal = {
    ...dados.poluentes,
    pm25: parseFloat((dados.poluentes.pm25 * multLocal).toFixed(1)),
    pm10: parseFloat((dados.poluentes.pm10 * multLocal).toFixed(1)),
    no2: parseFloat((dados.poluentes.no2 * multLocal).toFixed(1)),
    co: parseFloat((dados.poluentes.co * multLocal).toFixed(2)),
    coUg: Math.round(dados.poluentes.coUg * multLocal),
    o3: dados.poluentes.o3,
    so2: parseFloat((dados.poluentes.so2 * multLocal).toFixed(1)),
  };

  const analiseLocal = calcularSubIndicesUsAqi(polLocal);
  const iqaFinal = Math.max(analiseLocal.usAqi, Math.round(dados.iqa * multLocal * 0.95));
  const clsObj = CLASSIFICACAO_AR.find(c => iqaFinal >= c.min && iqaFinal <= c.max) || CLASSIFICACAO_AR[5];

  bairro.temperatura = parseFloat((dados.temperatura + (1 - bairro.coberturaVegetal / 100) * 1.4 - 0.6).toFixed(1));
  bairro.umidade = Math.min(98, Math.max(40, Math.round(dados.umidade - (1 - bairro.coberturaVegetal / 100) * 5 + 2)));
  bairro.poluentes = polLocal;
  bairro.subIndices = analiseLocal.subIndices;
  bairro.principalPoluente = {
    ...analiseLocal.principalPoluente,
    subAqi: iqaFinal
  };
  bairro.europeanAqi = Math.round(dados.europeanAqi * multLocal);
  bairro.iqa = iqaFinal;
  bairro.classificacao = clsObj.label;
  bairro.classificacaoObj = clsObj;
  bairro.aqiOwm = dados.aqiOwm;
  bairro.descricaoTempo = dados.descricaoTempo;
  bairro.fonteAoVivo = dados.origem;

  const diferencaIqa = Math.max(0, bairro.iqa - 40);
  const arvoresPorPontoIqa = bairro.areaKm2 * 14;
  bairro.arvoresNecessarias = Math.round(diferencaIqa * arvoresPorPontoIqa);
  bairro.co2Removido = bairro.arvoresNecessarias * 22;

  return bairro;
}

// Recalibra todos os 63 bairros consultando em lote as coordenadas exatas (lat, lng) de cada bairro
async function sincronizarMalhaBairrosComDadosReais(liveData) {
  const lats = BAIRROS_MANAUS.map(b => b.lat).join(',');
  const lons = BAIRROS_MANAUS.map(b => b.lng).join(',');

  let aqList = null;
  let wxList = null;

  if (typeof window !== 'undefined' && window.location && window.location.protocol !== 'file:') {
    try {
      const batchRes = await fetchWithTimeout(`/api/bairros-batch?lats=${lats}&lons=${lons}`, 7000);
      if (batchRes.ok) {
        const batchPayload = await batchRes.json();
        aqList = Array.isArray(batchPayload.aqList) ? batchPayload.aqList : null;
        wxList = Array.isArray(batchPayload.wxList) ? batchPayload.wxList : null;
      }
    } catch (e) {
      // Fallback direto para Open-Meteo em lote
    }
  }

  if (!aqList || !wxList) {
    try {
      const aqBatchUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lats}&longitude=${lons}&current=us_aqi,european_aqi,pm2_5,pm10,ozone,nitrogen_dioxide,sulphur_dioxide,carbon_monoxide,aerosol_optical_depth,uv_index&timezone=America%2FManaus`;
      const wxBatchUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current=temperature_2m,relative_humidity_2m&timezone=America%2FManaus`;
      const [aqDirect, wxDirect] = await Promise.all([
        fetchWithTimeout(aqBatchUrl, 7000).then(r => r.ok ? r.json() : null).catch(() => null),
        fetchWithTimeout(wxBatchUrl, 7000).then(r => r.ok ? r.json() : null).catch(() => null)
      ]);
      if (Array.isArray(aqDirect)) aqList = aqDirect;
      if (Array.isArray(wxDirect)) wxList = wxDirect;
    } catch (e) {
      // Usa liveData central de Manaus caso o lote falhe
    }
  }

  if (!liveData && !aqList) return;

  BAIRROS_MANAUS.forEach((b, idx) => {
    const aqPoint = (aqList && aqList[idx] && aqList[idx].current) ? aqList[idx].current : null;
    const wxPoint = (wxList && wxList[idx] && wxList[idx].current) ? wxList[idx].current : null;

    const fatorTipo = {
      'preservação': 0.72,
      'rural': 0.80,
      'residencial': 0.98,
      'misto': 1.08,
      'comercial': 1.22,
      'industrial': 1.48
    }[b.tipo] || 1.0;
    const fatorCopa = 1.15 - (b.coberturaVegetal / 100) * 0.45;
    const mult = fatorTipo * fatorCopa;

    const basePm25 = aqPoint?.pm2_5 ?? liveData?.poluentes?.pm25 ?? 11.1;
    const basePm10 = aqPoint?.pm10 ?? liveData?.poluentes?.pm10 ?? 14.6;
    const baseNo2 = aqPoint?.nitrogen_dioxide ?? liveData?.poluentes?.no2 ?? 2.2;
    const baseCoUg = aqPoint?.carbon_monoxide ?? liveData?.poluentes?.coUg ?? 235;
    const baseO3 = aqPoint?.ozone ?? liveData?.poluentes?.o3 ?? 52.0;
    const baseSo2 = aqPoint?.sulphur_dioxide ?? liveData?.poluentes?.so2 ?? 1.8;
    const baseAod = aqPoint?.aerosol_optical_depth ?? liveData?.poluentes?.aod ?? 0.45;
    const baseUv = aqPoint?.uv_index ?? liveData?.poluentes?.uvIndex ?? 2.0;
    const baseUsAqi = aqPoint?.us_aqi ?? liveData?.iqa ?? 55;
    const baseEaqi = aqPoint?.european_aqi ?? liveData?.europeanAqi ?? 38;
    const baseTemp = wxPoint?.temperature_2m ?? liveData?.temperatura ?? 30.2;
    const baseHum = wxPoint?.relative_humidity_2m ?? liveData?.umidade ?? 75;

    const coUgLocal = Math.round(baseCoUg * mult);
    const pol = {
      ...(liveData?.poluentes || {}),
      pm25: parseFloat((basePm25 * mult).toFixed(1)),
      pm10: parseFloat((basePm10 * mult).toFixed(1)),
      no2: parseFloat((baseNo2 * mult).toFixed(1)),
      coUg: coUgLocal,
      co: parseFloat((coUgLocal / 1145).toFixed(2)),
      o3: parseFloat(Number(baseO3).toFixed(1)),
      so2: parseFloat((baseSo2 * mult).toFixed(1)),
      aod: parseFloat(Number(baseAod).toFixed(2)),
      uvIndex: parseFloat(Number(baseUv).toFixed(1))
    };

    const analise = calcularSubIndicesUsAqi(pol);
    const iqaFinal = Math.max(analise.usAqi, Math.round(baseUsAqi * mult * 0.95));
    const cls = CLASSIFICACAO_AR.find(c => iqaFinal >= c.min && iqaFinal <= c.max) || CLASSIFICACAO_AR[5];

    b.temperatura = parseFloat((baseTemp + (1 - b.coberturaVegetal / 100) * 1.2 - 0.4).toFixed(1));
    b.umidade = Math.min(98, Math.max(40, Math.round(baseHum - (1 - b.coberturaVegetal / 100) * 4 + 1)));
    b.poluentes = pol;
    b.subIndices = analise.subIndices;
    b.principalPoluente = { ...analise.principalPoluente, subAqi: iqaFinal };
    b.europeanAqi = Math.round(baseEaqi * mult);
    b.iqa = iqaFinal;
    b.classificacao = cls.label;
    b.classificacaoObj = cls;
    b.fonteAoVivo = aqPoint ? 'CAMS US-AQI Georreferenciado + OpenWeather (63 Coordenadas)' : (liveData?.origem || 'CAMS US-AQI');

    const diferencaIqa = Math.max(0, b.iqa - 40);
    b.arvoresNecessarias = Math.round(diferencaIqa * b.areaKm2 * 14);
    b.co2Removido = b.arvoresNecessarias * 22;
  });
}

// ============================================================================
// METEOROLOGY & AIR QUALITY API (Fusão CAMS US-AQI + OpenWeatherMap + 7D)
// ============================================================================
async function fetchMeteorologiaAoVivoManaus() {
  const lat = -3.1019;
  const lon = -60.0250;

  try {
    const live = await fetchOpenWeatherPorCoordenadas(lat, lon, true);
    await sincronizarMalhaBairrosComDadosReais(live);
    return live;
  } catch (err) {
    console.warn('Telemetria ao vivo indisponível, usando referência calibrada:', err);
  }

  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,visibility,temperature_80m,precipitation,wind_speed_10m,weather_code&hourly=temperature_2m,relative_humidity_2m,apparent_temperature,visibility,temperature_80m&past_days=7&timezone=America%2FManaus`;

  try {
    const res = await fetchWithTimeout(url, 5000);
    if (!res.ok) throw new Error('Falha na resposta da API Open-Meteo');
    const data = await res.json();

    const curr = data.current || {};
    const visKm = curr.visibility !== undefined ? (curr.visibility / 1000).toFixed(1) : '10.0';
    const temp2m = curr.temperature_2m !== undefined ? curr.temperature_2m : 31.2;
    const temp80m = curr.temperature_80m !== undefined ? curr.temperature_80m : 29.8;
    const gradiente = (temp80m - temp2m).toFixed(1);

    return {
      temperatura: temp2m,
      sensacaoTermica: curr.apparent_temperature !== undefined ? curr.apparent_temperature : 35.8,
      umidade: curr.relative_humidity_2m !== undefined ? curr.relative_humidity_2m : 76,
      visibilidadeKm: visKm,
      temp80m: temp80m,
      gradienteVertical: gradiente,
      ventoKmH: curr.wind_speed_10m !== undefined ? curr.wind_speed_10m : 7.2,
      chuva: curr.precipitation || 0.0,
      codigoTempo: curr.weather_code || 1,
      origem: 'Open-Meteo (Estação Manaus · 7 Dias Históricos)',
      hourly: data.hourly || null,
      rawUrl: url
    };
  } catch (err) {
    console.warn('Usando telemetria de referência para Manaus (offline fallback):', err);
    
    // Geração sintética coerente de 7 dias passados (168h) para visualização offline
    const now = new Date();
    const mockHourlyTimes = [];
    const mockTemp2m = [];
    const mockHumid = [];
    const mockApparent = [];
    const mockVis = [];
    const mockTemp80m = [];

    for (let i = 168; i >= 0; i--) {
      const t = new Date(now.getTime() - i * 3600 * 1000);
      mockHourlyTimes.push(t.toISOString().slice(0, 16));
      const hour = t.getHours();
      // Ciclo diurno equatorial amazônico
      const sun = Math.sin((hour - 6) / 24 * Math.PI * 2);
      const t2 = parseFloat((26.5 + Math.max(0, sun) * 6.8 + (Math.random() * 0.8 - 0.4)).toFixed(1));
      const t80 = parseFloat((t2 - 1.2 - Math.max(0, sun) * 0.6 + (Math.random() * 0.4 - 0.2)).toFixed(1));
      const hum = Math.round(92 - Math.max(0, sun) * 28 + (Math.random() * 4 - 2));
      const app = parseFloat((t2 + (hum > 75 ? (hum - 70) * 0.15 : 0)).toFixed(1));
      const vis = Math.round((14000 - (hum > 85 ? (hum - 85) * 400 : 0) + Math.random() * 2000));

      mockTemp2m.push(t2);
      mockTemp80m.push(t80);
      mockHumid.push(hum);
      mockApparent.push(app);
      mockVis.push(vis);
    }

    return {
      temperatura: 31.4,
      sensacaoTermica: 36.2,
      umidade: 78,
      visibilidadeKm: '12.5',
      temp80m: 30.1,
      gradienteVertical: '-1.3',
      ventoKmH: 8.5,
      chuva: 0.0,
      codigoTempo: 1,
      origem: 'Simulação Estacional Amazonas (Modo Resiliente)',
      hourly: {
        time: mockHourlyTimes,
        temperature_2m: mockTemp2m,
        relative_humidity_2m: mockHumid,
        apparent_temperature: mockApparent,
        visibility: mockVis,
        temperature_80m: mockTemp80m
      },
      rawUrl: url
    };
  }
}

function getEstatisticasGerais() {
  const total = BAIRROS_MANAUS.length;
  const iqaMedia = Math.round(BAIRROS_MANAUS.reduce((sum, b) => sum + b.iqa, 0) / total);
  const tempMedia = parseFloat((BAIRROS_MANAUS.reduce((sum, b) => sum + b.temperatura, 0) / total).toFixed(1));
  const umidadeMedia = parseFloat((BAIRROS_MANAUS.reduce((sum, b) => sum + b.umidade, 0) / total).toFixed(1));
  const totalArvores = BAIRROS_MANAUS.reduce((sum, b) => sum + b.arvoresNecessarias, 0);
  const totalCO2 = BAIRROS_MANAUS.reduce((sum, b) => sum + b.co2Removido, 0);

  const contagem = {};
  CLASSIFICACAO_AR.forEach(c => contagem[c.label] = 0);
  BAIRROS_MANAUS.forEach(b => contagem[b.classificacao]++);

  return {
    totalBairros: total,
    iqaMedia,
    tempMedia,
    umidadeMedia,
    totalArvores,
    totalCO2,
    classificacaoMedia: CLASSIFICACAO_AR.find(c => iqaMedia >= c.min && iqaMedia <= c.max) || CLASSIFICACAO_AR[3],
    contagemClassificacao: contagem,
  };
}

function getBairrosPorZona(zona) {
  return BAIRROS_MANAUS.filter(b => b.zona === zona);
}

function getTopBairrosCriticos(n = 10) {
  return [...BAIRROS_MANAUS].sort((a, b) => b.iqa - a.iqa).slice(0, n);
}

function getRankingZonas() {
  const zonas = Object.keys(ZONAS);
  return zonas.map(zona => {
    const bairros = getBairrosPorZona(zona);
    const iqaMedia = Math.round(bairros.reduce((s, b) => s + b.iqa, 0) / bairros.length);
    const classificacao = CLASSIFICACAO_AR.find(c => iqaMedia >= c.min && iqaMedia <= c.max) || CLASSIFICACAO_AR[3];
    return {
      zona,
      iqaMedia,
      classificacao: classificacao.label,
      classificacaoObj: classificacao,
      totalBairros: bairros.length,
      totalArvores: bairros.reduce((s, b) => s + b.arvoresNecessarias, 0),
      ...ZONAS[zona],
    };
  }).sort((a, b) => a.iqaMedia - b.iqaMedia);
}
