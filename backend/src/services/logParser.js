const fs = require('fs');
const { getGeoInfo } = require('./geoip');

async function parseLogFile(filePath, fileName) {
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split('\n').filter(l => l.trim());
  const ext = fileName.toLowerCase().split('.').pop();
  if (ext === 'json') return await parseJSON(lines);
  return await parseCSVOrSyslog(lines);
}

async function parseJSON(lines) {
  const entries = [];
  for (const line of lines) {
    try {
      const obj = JSON.parse(line);
      const ip = obj.source_ip || obj.src_ip || obj.ip || '0.0.0.0';
      const geo = await getGeoInfo(ip);
      entries.push({ sourceIp: ip, destIp: obj.dest_ip || obj.dst_ip || '', sourcePort: obj.src_port || null, destPort: obj.dest_port || obj.dst_port || null, protocol: obj.protocol || 'TCP', method: obj.method || 'GET', url: obj.url || obj.uri || '/', statusCode: obj.status || obj.status_code || null, userAgent: obj.user_agent || '', bytesSent: obj.bytes_sent || 0, bytesReceived: obj.bytes_received || 0, timestamp: obj.timestamp || new Date().toISOString(), raw: line, ...geo });
    } catch (e) {}
  }
  return entries;
}

async function parseCSVOrSyslog(lines) {
  const entries = [];
  const ipRegex = /\b(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\b/g;
  for (const line of lines) {
    if (!line.trim() || line.startsWith('#')) continue;
    const ips = line.match(ipRegex) || [];
    const sourceIp = ips[0] || '0.0.0.0';
    const destIp = ips[1] || '';
    const statusMatch = line.match(/\b(200|201|400|401|403|404|500|503)\b/);
    const urlMatch = line.match(/\s(GET|POST|PUT|DELETE|HEAD)\s+(\S+)/i);
    const geo = await getGeoInfo(sourceIp);
    entries.push({ sourceIp, destIp, sourcePort: null, destPort: null, protocol: 'TCP', method: urlMatch?.[1] || 'GET', url: urlMatch?.[2] || '/', statusCode: statusMatch ? parseInt(statusMatch[1]) : null, userAgent: '', bytesSent: 0, bytesReceived: 0, timestamp: new Date().toISOString(), raw: line, ...geo });
  }
  return entries;
}

module.exports = { parseLogFile };
