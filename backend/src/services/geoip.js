const axios = require('axios');

const GEO_MAP = {
  '45.': { country: 'China', city: 'Beijing', lat: 39.9042, lon: 116.4074 },
  '103.': { country: 'India', city: 'Mumbai', lat: 19.076, lon: 72.8777 },
  '185.': { country: 'Germany', city: 'Frankfurt', lat: 50.1109, lon: 8.6821 },
  '5.1': { country: 'Russia', city: 'Moscow', lat: 55.7558, lon: 37.6176 },
  '198.': { country: 'USA', city: 'New York', lat: 40.7128, lon: -74.006 },
  '8.8': { country: 'USA', city: 'Mountain View', lat: 37.422, lon: -122.084 },
  '91.': { country: 'Netherlands', city: 'Amsterdam', lat: 52.3676, lon: 4.9041 },
  '80.': { country: 'Netherlands', city: 'Rotterdam', lat: 51.9225, lon: 4.4792 },
  '1.': { country: 'Thailand', city: 'Bangkok', lat: 13.7563, lon: 100.5018 },
  '223.': { country: 'China', city: 'Shenzhen', lat: 22.5431, lon: 114.0579 },
  '192.168': { country: 'Internal', city: 'LAN', lat: 0, lon: 0 },
  '10.': { country: 'Internal', city: 'LAN', lat: 0, lon: 0 },
};

const cache = new Map();

async function getGeoInfo(ip) {
  if (!ip || ip === '0.0.0.0' || ip === '127.0.0.1' || ip.startsWith('192.168.') || ip.startsWith('10.')) {
    return { country: 'Internal', city: 'LAN', lat: 0, lon: 0 };
  }

  if (cache.has(ip)) {
    return cache.get(ip);
  }

  try {
    const res = await axios.get(`http://ip-api.com/json/${ip}?fields=status,message,country,city,lat,lon`, { timeout: 1500 });
    if (res.data && res.data.status === 'success') {
      const geo = {
        country: res.data.country || 'Unknown',
        city: res.data.city || 'Unknown',
        lat: res.data.lat || 0,
        lon: res.data.lon || 0
      };
      cache.set(ip, geo);
      return geo;
    }
  } catch (err) {
    console.warn(`[GeoIP] API lookup failed for ${ip}, using local prefix fallback:`, err.message);
  }

  // Fallback to static prefix mapping
  for (const prefix of Object.keys(GEO_MAP)) {
    if (ip.startsWith(prefix)) return GEO_MAP[prefix];
  }
  return { country: 'Unknown', city: 'Unknown', lat: 0, lon: 0 };
}

module.exports = { getGeoInfo };
