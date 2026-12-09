const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;

// Load local .env if present (never served via HTTP)
const envPath = path.join(ROOT, '.env');
if (fs.existsSync(envPath)) {
  fs.readFileSync(envPath, 'utf8').split(/\r?\n/).forEach(line => {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (match && !process.env[match[1]]) {
      process.env[match[1]] = match[2].trim();
    }
  });
}

const PORT = process.env.PORT || 8080;
const OWM_KEY = process.env.OPENWEATHER_API_KEY || '';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
};

// Mirrors Cloudflare Pages _headers for localhost parity (omits HSTS and upgrade-insecure-requests on HTTP)
const LOCAL_SECURITY_HEADERS = {
  'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline' https://unpkg.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://unpkg.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https://server.arcgisonline.com https://unpkg.com; connect-src 'self' https://api.open-meteo.com https://air-quality-api.open-meteo.com https://server.arcgisonline.com; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'geolocation=(), camera=(), microphone=(), payment=(), usb=(), interest-cohort=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
};

function fetchJsonHttps(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { timeout: 6000 }, (res) => {
      let body = '';
      res.on('data', chunk => { body += chunk; });
      res.on('end', () => {
        if (res.statusCode < 200 || res.statusCode >= 300) {
          return reject(new Error(`HTTP ${res.statusCode}`));
        }
        try {
          resolve(JSON.parse(body));
        } catch (err) {
          reject(err);
        }
      });
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(new Error('Timeout')); });
  });
}

const server = http.createServer(async (req, res) => {
  let parsedUrl;
  try {
    parsedUrl = new URL(req.url || '/', `http://localhost:${PORT}`);
  } catch {
    res.writeHead(400);
    return res.end('Bad Request');
  }

  // Batch 63-neighborhood geospatial air quality & meteorology endpoint
  if (parsedUrl.pathname === '/api/bairros-batch') {
    const lats = parsedUrl.searchParams.get('lats') || '';
    const lons = parsedUrl.searchParams.get('lons') || '';
    if (!lats || !lons || !/^[-0-9.,]+$/.test(lats) || !/^[-0-9.,]+$/.test(lons)) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({ error: 'Invalid batch coordinates' }));
    }
    try {
      const aqBatchUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lats}&longitude=${lons}&current=us_aqi,european_aqi,pm2_5,pm10,ozone,nitrogen_dioxide,sulphur_dioxide,carbon_monoxide,aerosol_optical_depth,uv_index&timezone=America%2FManaus`;
      const wxBatchUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current=temperature_2m,relative_humidity_2m&timezone=America%2FManaus`;
      const [aqList, wxList] = await Promise.all([
        fetchJsonHttps(aqBatchUrl),
        fetchJsonHttps(wxBatchUrl)
      ]);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({ aqList, wxList }));
    } catch (err) {
      res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({ error: 'Batch upstream error' }));
    }
  }

  // Multi-source Air Quality & Meteorology proxy (OpenWeatherMap + Open-Meteo CAMS Air Quality)
  if (parsedUrl.pathname === '/api/openweather') {
    const lat = parseFloat(parsedUrl.searchParams.get('lat'));
    const lon = parseFloat(parsedUrl.searchParams.get('lon'));
    const includeHourly = parsedUrl.searchParams.get('hourly') === '1';

    if (Number.isNaN(lat) || Number.isNaN(lon)) {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({ error: 'Invalid coordinates' }));
    }

    try {
      const omAqHourly = includeHourly ? '&hourly=us_aqi,pm2_5,pm10,ozone&past_days=7' : '';
      const omAqUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi,european_aqi,pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,dust,uv_index,aerosol_optical_depth${omAqHourly}&timezone=America%2FManaus`;
      const omWxUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,visibility,temperature_80m,wind_speed_10m,surface_pressure${includeHourly ? '&hourly=temperature_2m,relative_humidity_2m,visibility,temperature_80m&past_days=7' : ''}&timezone=America%2FManaus`;

      const tasks = [
        fetchJsonHttps(omAqUrl).catch(() => null),
        fetchJsonHttps(omWxUrl).catch(() => null)
      ];

      if (OWM_KEY) {
        const wUrl = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${OWM_KEY}&units=metric&lang=pt_br`;
        const aUrl = `https://api.openweathermap.org/data/2.5/air_pollution?lat=${lat}&lon=${lon}&appid=${OWM_KEY}`;
        tasks.push(fetchJsonHttps(wUrl).catch(() => null));
        tasks.push(fetchJsonHttps(aUrl).catch(() => null));
      }

      const [openMeteoAir, openMeteoWeather, weatherData, airData] = await Promise.all(tasks);

      if (!openMeteoAir && !weatherData) {
        res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify({ error: 'Upstream weather/air APIs unavailable' }));
      }

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({
        weatherData: weatherData || null,
        airData: airData || null,
        openMeteoAir: openMeteoAir || null,
        openMeteoWeather: openMeteoWeather || null
      }));
    } catch (err) {
      res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
      return res.end(JSON.stringify({ error: 'Upstream error' }));
    }
  }

  let safePathname;
  try {
    safePathname = decodeURIComponent(parsedUrl.pathname);
  } catch {
    res.writeHead(400);
    return res.end('Bad Request');
  }

  let relReq = safePathname === '/' ? 'index.html' : safePathname.replace(/^\/+/, '');
  if (safePathname === '/privacidade' || safePathname === '/politica-de-privacidade') {
    relReq = 'privacidade.html';
  }
  const filePath = path.resolve(ROOT, relReq);
  const rel = path.relative(ROOT, filePath);
  const baseName = path.basename(filePath);

  if (!rel || rel.startsWith('..') || path.isAbsolute(rel) || rel.split(path.sep).some(p => p.startsWith('.')) || baseName === '_headers' || baseName === '_redirects') {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(err.code === 'ENOENT' ? 404 : 500);
      return res.end('Not Found');
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      ...LOCAL_SECURITY_HEADERS,
    });
    res.end(content);
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Amazon Green running at http://localhost:${PORT}`);
});
