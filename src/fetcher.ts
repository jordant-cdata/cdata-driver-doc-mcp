const CONTENT_TTL_MS = 30 * 60 * 1000;
const MAX_CACHE_SIZE = 200;

interface CacheEntry {
  html: string | null;
  fetchedAt: number;
}

const cache = new Map<string, CacheEntry>();

function evictIfNeeded(): void {
  if (cache.size >= MAX_CACHE_SIZE) {
    const firstKey = cache.keys().next().value;
    if (firstKey) cache.delete(firstKey);
  }
}

const REDIRECT_HOSTS = ['www.cdata.com', 'cdata.com'];

export async function fetchHtml(url: string): Promise<string | null> {
  const cached = cache.get(url);
  if (cached && Date.now() - cached.fetchedAt < CONTENT_TTL_MS) {
    return cached.html;
  }

  try {
    const response = await fetch(url, {
      redirect: 'manual',
      headers: { 'User-Agent': 'peppy-pebble/1.0 (CData doc MCP server)' },
      signal: AbortSignal.timeout(15000),
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location') ?? '';
      try {
        const redirectHost = new URL(location).hostname;
        if (REDIRECT_HOSTS.some(h => redirectHost.endsWith(h))) {
          evictIfNeeded();
          cache.set(url, { html: null, fetchedAt: Date.now() });
          return null;
        }
      } catch {
        // malformed redirect URL — treat as not found
        return null;
      }
      return fetchHtml(location);
    }

    if (!response.ok) {
      evictIfNeeded();
      cache.set(url, { html: null, fetchedAt: Date.now() });
      return null;
    }

    const html = await response.text();
    evictIfNeeded();
    cache.set(url, { html, fetchedAt: Date.now() });
    return html;
  } catch {
    return null;
  }
}

export function clearCache(): void {
  cache.clear();
}
