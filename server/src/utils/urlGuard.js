const dns = require('dns').promises;
const net = require('net');
const ApiError = require('./ApiError');

// True for loopback, private, link-local and similar internal addresses (SSRF protection).
function isPrivateIp(ip) {
  if (ip.startsWith('::ffff:')) ip = ip.slice(7);
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return (
      a === 0 || a === 10 || a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    );
  }
  if (net.isIPv6(ip)) {
    const l = ip.toLowerCase();
    return l === '::1' || l === '::' || l.startsWith('fc') || l.startsWith('fd') || l.startsWith('fe80');
  }
  return true; // unknown format: refuse
}

async function assertPublicUrl(raw) {
  if (process.env.ALLOW_PRIVATE_TARGETS === 'true') return;
  const host = new URL(raw).hostname.replace(/^\[|\]$/g, '');
  let addresses;
  try {
    addresses = net.isIP(host) ? [{ address: host }] : await dns.lookup(host, { all: true });
  } catch {
    throw new ApiError(400, 'Hostname could not be resolved');
  }
  if (addresses.some((a) => isPrivateIp(a.address))) {
    throw new ApiError(400, 'Private or internal addresses cannot be monitored');
  }
}

module.exports = { isPrivateIp, assertPublicUrl };
