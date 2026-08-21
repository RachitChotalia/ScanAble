import dns from 'dns';
import { promisify } from 'util';
import net from 'net';

const dnsLookup = promisify(dns.lookup);

/**
 * Checks if an IPv4 address is in a private, reserved, or loopback range.
 */
function isPrivateIPv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some(isNaN)) return true;

  const [a, b, c, d] = parts;

  // 0.0.0.0/8
  if (a === 0) return true;
  // 127.0.0.0/8 (Loopback)
  if (a === 127) return true;
  // 10.0.0.0/8 (Private)
  if (a === 10) return true;
  // 172.16.0.0/12 (Private 172.16.0.0 – 172.31.255.255)
  if (a === 172 && b >= 16 && b <= 31) return true;
  // 192.168.0.0/16 (Private)
  if (a === 192 && b === 168) return true;
  // 169.254.0.0/16 (Link Local & AWS/GCP Metadata 169.254.169.254)
  if (a === 169 && b === 254) return true;
  // 100.64.0.0/10 (Carrier-grade NAT)
  if (a === 100 && b >= 64 && b <= 127) return true;
  // 192.0.2.0/24 (TEST-NET-1)
  if (a === 192 && b === 0 && c === 2) return true;
  // 198.51.100.0/24 (TEST-NET-2)
  if (a === 198 && b === 51 && c === 100) return true;
  // 203.0.113.0/24 (TEST-NET-3)
  if (a === 203 && b === 0 && c === 113) return true;
  // 224.0.0.0/4 (Multicast)
  if (a >= 224 && a <= 239) return true;
  // 240.0.0.0/4 (Reserved)
  if (a >= 240) return true;
  // 255.255.255.255 (Broadcast)
  if (a === 255 && b === 255 && c === 255 && d === 255) return true;

  return false;
}

/**
 * Checks if an IPv6 address is private, loopback, or link-local.
 */
function isPrivateIPv6(ip: string): boolean {
  const clean = ip.toLowerCase();
  if (clean === '::1' || clean === '::') return true;
  if (clean.startsWith('fe80:')) return true; // Link-local
  if (clean.startsWith('fc00:') || clean.startsWith('fd00:')) return true; // Unique local
  if (clean.startsWith('::ffff:')) {
    // IPv4 mapped IPv6
    const v4 = clean.replace('::ffff:', '');
    return isPrivateIPv4(v4);
  }
  return false;
}

/**
 * Blocked internal hostnames and cloud metadata endpoints
 */
const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  '127.0.0.1',
  '0.0.0.0',
  '::1',
  'metadata.google.internal',
  'instance-data',
  '169.254.169.254',
]);

export interface SSRFValidationResult {
  allowed: boolean;
  reason?: string;
  normalizedUrl?: string;
}

/**
 * Validates a user-supplied target URL against SSRF vulnerabilities.
 */
export async function validateTargetUrl(rawUrl: string): Promise<SSRFValidationResult> {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { allowed: false, reason: 'URL is required.' };
  }

  let formatted = rawUrl.trim();
  if (!/^https?:\/\//i.test(formatted)) {
    formatted = 'https://' + formatted;
  }

  let parsed: URL;
  try {
    parsed = new URL(formatted);
  } catch {
    return { allowed: false, reason: 'Invalid URL format.' };
  }

  // Protocol check
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { allowed: false, reason: 'Only HTTP and HTTPS protocols are permitted.' };
  }

  const hostname = parsed.hostname.toLowerCase();

  // Hostname blocklist
  if (BLOCKED_HOSTNAMES.has(hostname) || hostname.endsWith('.local') || hostname.endsWith('.internal')) {
    return { allowed: false, reason: 'Access to local, internal, or metadata hostnames is forbidden.' };
  }

  // Direct IP check
  const ipType = net.isIP(hostname);
  if (ipType === 4 && isPrivateIPv4(hostname)) {
    return { allowed: false, reason: 'Access to private and link-local IPv4 addresses is forbidden.' };
  }
  if (ipType === 6 && isPrivateIPv6(hostname)) {
    return { allowed: false, reason: 'Access to private and link-local IPv6 addresses is forbidden.' };
  }

  // DNS resolution check
  if (ipType === 0) {
    try {
      const addresses = await dns.promises.resolve(hostname);
      for (const addr of addresses) {
        if (net.isIPv4(addr) && isPrivateIPv4(addr)) {
          return { allowed: false, reason: `Target host resolves to restricted private IP (${addr}).` };
        }
        if (net.isIPv6(addr) && isPrivateIPv6(addr)) {
          return { allowed: false, reason: `Target host resolves to restricted IPv6 address (${addr}).` };
        }
      }
    } catch (err: any) {
      if (err.code === 'ENOTFOUND') {
        return { allowed: false, reason: 'Host domain could not be resolved (DNS ENOTFOUND).' };
      }
      // Continue if DNS resolve has partial query error but parsed URL is valid
    }
  }

  // Clean canonical URL without fragment
  parsed.hash = '';
  return {
    allowed: true,
    normalizedUrl: parsed.toString(),
  };
}
