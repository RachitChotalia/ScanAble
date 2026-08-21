/**
 * URL Utilities for Crawling and Canonicalization
 */

const EXCLUDED_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.ico', '.bmp', '.tiff',
  '.pdf', '.doc', '.docx', '.ppt', '.pptx', '.xls', '.xlsx', '.csv',
  '.zip', '.tar', '.gz', '.rar', '.7z', '.exe', '.dmg', '.iso',
  '.mp3', '.mp4', '.wav', '.avi', '.mov', '.webm', '.ogg',
  '.css', '.js', '.map', '.json', '.xml', '.rss', '.atom',
]);

const LOGOUT_PATTERNS = [
  /\/logout/i,
  /\/sign-?out/i,
  /\/deauth/i,
  /\/exit/i,
];

/**
 * Normalizes a URL by trimming trailing slashes, stripping hashes, and sorting query parameters.
 */
export function normalizeUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    
    // Only HTTP/HTTPS
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }

    // Strip hash fragment
    parsed.hash = '';

    // Normalize path trailing slash (except root)
    if (parsed.pathname.length > 1 && parsed.pathname.endsWith('/')) {
      parsed.pathname = parsed.pathname.slice(0, -1);
    }

    // Sort query parameters to avoid duplicate crawling loops
    const searchParams = new URLSearchParams(parsed.search);
    const sortedEntries = Array.from(searchParams.entries()).sort(([a], [b]) => a.localeCompare(b));
    parsed.search = new URLSearchParams(sortedEntries).toString();

    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Determines whether a candidate URL is allowed to be crawled based on origin and subdomain rules.
 */
export function isUrlAllowed(
  candidateUrl: string,
  baseOriginUrl: string,
  followSubdomains = false
): boolean {
  try {
    const candidate = new URL(candidateUrl);
    const base = new URL(baseOriginUrl);

    // Protocol check
    if (candidate.protocol !== 'http:' && candidate.protocol !== 'https:') return false;

    // Check file extension
    const pathname = candidate.pathname.toLowerCase();
    for (const ext of EXCLUDED_EXTENSIONS) {
      if (pathname.endsWith(ext)) return false;
    }

    // Check logout endpoints
    for (const pat of LOGOUT_PATTERNS) {
      if (pat.test(pathname)) return false;
    }

    const candidateHost = candidate.hostname.toLowerCase();
    const baseHost = base.hostname.toLowerCase();

    // Same origin check
    if (candidateHost === baseHost) return true;

    // Subdomain check if enabled
    if (followSubdomains) {
      const baseDomainParts = baseHost.split('.').slice(-2).join('.');
      if (candidateHost.endsWith('.' + baseDomainParts) || candidateHost === baseDomainParts) {
        return true;
      }
    }

    return false;
  } catch {
    return false;
  }
}
